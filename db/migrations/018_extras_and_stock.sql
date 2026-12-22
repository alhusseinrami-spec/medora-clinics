-- Paid extras per workspace, and stock management.
--
-- Extras: a plan says what it includes; MEDORA can switch single features on (a paid extra) or off for one workspace.
-- The switches are stored on the subscription and merged over the plan's features, so every existing check
-- (API guard, menus) follows them. An extra the plan does not include adds its monthly price to the subscription.
--
-- Stock: a clinic's supplies. Quantities live per batch (lot and expiry date) and change only through stock_move(),
-- which writes an append-only movement each time. Nothing here refers to patients.

-- ---------- Features ----------
ALTER TABLE plan_features ADD COLUMN monthly_price numeric(10,2) CHECK (monthly_price >= 0);  -- NULL: not sold as an extra
UPDATE plan_features SET description = 'Reports and Excel export' WHERE code = 'advanced_analytics';
INSERT INTO plan_features (code, description) VALUES
  ('laboratory','Laboratory results: lab reports and values'),
  ('session_packages','Session packages'),
  ('stock','Stock management');
UPDATE plan_features SET monthly_price = 25 WHERE code IN ('specialty_templates','finance','insurance','whatsapp','advanced_analytics','laboratory','session_packages','stock');
UPDATE plan_features SET monthly_price = 100 WHERE code = 'patient_app';

-- Plans that already include every feature include the new ones; on Solo they are extras.
UPDATE plans SET features = features || jsonb_build_object('laboratory', on_, 'session_packages', on_, 'stock', on_), updated_at = now()
  FROM (SELECT code AS c, coalesce((features->>'advanced_analytics')::boolean, false) AS on_ FROM plans) x WHERE x.c = plans.code;

ALTER TABLE subscriptions ADD COLUMN feature_overrides jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(feature_overrides) = 'object');

CREATE OR REPLACE FUNCTION org_subscription(p_org uuid)
RETURNS TABLE (plan_code text, plan_name text, status text, effective_status text, usable boolean, billing_cycle text,
  trial_ends_at timestamptz, current_period_end timestamptz, cancel_at_period_end boolean, features jsonb,
  max_doctors int, max_assistants int, max_locations int, max_patients int, price numeric, currency text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH s AS (
    SELECT s.*, p.name, p.features || s.feature_overrides AS features, p.max_doctors, p.max_assistants, p.max_locations, p.max_patients, p.currency,
           -- A negotiated price covers everything. Otherwise: the plan plus each extra it does not include (12 months when yearly).
           coalesce(s.price_override, CASE WHEN s.billing_cycle = 'yearly' THEN p.yearly_price ELSE p.monthly_price END
             + (CASE WHEN s.billing_cycle = 'yearly' THEN 12 ELSE 1 END)
             * (SELECT coalesce(sum(f.monthly_price), 0) FROM plan_features f
                 WHERE s.feature_overrides->f.code = 'true'::jsonb AND p.features->f.code IS DISTINCT FROM 'true'::jsonb)) AS price,
           make_interval(days => coalesce((platform_setting('grace_days'))::int, 7)) AS grace
      FROM subscriptions s JOIN plans p ON p.code = s.plan_code WHERE s.organization_id = p_org)
  SELECT plan_code, name, status,
         CASE WHEN status = 'trial' AND trial_ends_at <= now() THEN 'trial_expired'
              WHEN status IN ('active','past_due') AND current_period_end IS NOT NULL AND current_period_end + grace <= now() THEN 'expired'
              WHEN status = 'active' AND current_period_end IS NOT NULL AND current_period_end <= now() THEN 'past_due'
              ELSE status END,
         CASE WHEN status = 'trial' THEN trial_ends_at > now()
              WHEN status IN ('active','past_due') THEN current_period_end IS NULL OR current_period_end + grace > now()
              ELSE false END,
         billing_cycle, trial_ends_at, current_period_end, cancel_at_period_end, features,
         max_doctors, max_assistants, max_locations, max_patients, price, currency
    FROM s
$$;

-- What is on for a workspace and why: part of the plan, or an extra. For its administrators and MEDORA.
CREATE FUNCTION org_extras(p_org uuid)
RETURNS TABLE (code text, description text, monthly_price numeric, in_plan boolean, enabled boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT f.code, f.description, f.monthly_price, coalesce((p.features->>f.code)::boolean, false),
         coalesce(((p.features || s.feature_overrides)->>f.code)::boolean, false)
    FROM subscriptions s JOIN plans p ON p.code = s.plan_code CROSS JOIN plan_features f
   WHERE s.organization_id = p_org AND (app_is_platform_admin() OR (app_is_member(p_org) AND app_has_perm('org.manage')))
   ORDER BY f.monthly_price NULLS LAST, f.description
$$;

CREATE FUNCTION admin_set_feature(p_org uuid, p_feature text, p_on boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s record; base boolean; before boolean;
BEGIN
  PERFORM admin_assert();
  IF NOT EXISTS (SELECT 1 FROM plan_features WHERE code = p_feature) THEN RAISE EXCEPTION 'Unknown feature'; END IF;
  SELECT * INTO s FROM subscriptions WHERE organization_id = p_org FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Workspace not found'; END IF;
  SELECT coalesce((features->>p_feature)::boolean, false) INTO base FROM plans WHERE code = s.plan_code;
  before := coalesce((s.feature_overrides->>p_feature)::boolean, base);
  IF before = p_on THEN RETURN; END IF;
  -- Only differences from the plan are stored.
  UPDATE subscriptions SET updated_at = now(),
    feature_overrides = CASE WHEN p_on = base THEN feature_overrides - p_feature ELSE feature_overrides || jsonb_build_object(p_feature, p_on) END
   WHERE organization_id = p_org;
  PERFORM sub_event(p_org, CASE WHEN p_on THEN 'feature_on' ELSE 'feature_off' END, s.plan_code, s.plan_code, s.status, s.status, jsonb_build_object('feature', p_feature));
  INSERT INTO audit_log (actor_user_id, organization_id, action, entity_type, entity_id, details)
  VALUES (app_user_id(), p_org, 'admin.feature_switch', 'organization', p_org, jsonb_build_object('feature', p_feature, 'on', p_on));
END $$;

CREATE FUNCTION admin_set_feature_price(p_feature text, p_price numeric) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM admin_assert();
  UPDATE plan_features SET monthly_price = p_price WHERE code = p_feature;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown feature'; END IF;
  INSERT INTO audit_log (actor_user_id, action, entity_type, details) VALUES (app_user_id(), 'admin.feature_price', 'plan_feature', jsonb_build_object('feature', p_feature, 'price', p_price));
END $$;

-- Moving to another plan keeps the extras that were switched on. A feature switched off on the old plan does not
-- follow, and an extra the new plan includes stops being an extra.
CREATE FUNCTION subscriptions_clean_overrides() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  SELECT coalesce(jsonb_object_agg(o.key, o.value), '{}'::jsonb) INTO NEW.feature_overrides
    FROM jsonb_each(NEW.feature_overrides) o, plans p
   WHERE p.code = NEW.plan_code AND o.value = 'true'::jsonb AND p.features->o.key IS DISTINCT FROM 'true'::jsonb;
  RETURN NEW;
END $$;
CREATE TRIGGER subscriptions_clean_overrides BEFORE UPDATE OF plan_code ON subscriptions FOR EACH ROW
  WHEN (OLD.plan_code IS DISTINCT FROM NEW.plan_code) EXECUTE FUNCTION subscriptions_clean_overrides();

-- ---------- Stock permissions ----------
INSERT INTO permissions (code, description) VALUES
  ('stock.use','See stock and record what is used'),
  ('stock.manage','Manage stock items, deliveries and counts');
INSERT INTO role_default_permissions (role_code, permission_code) VALUES
  ('center_owner','stock.use'), ('center_owner','stock.manage'), ('center_admin','stock.use'), ('center_admin','stock.manage'),
  ('doctor','stock.use'), ('doctor','stock.manage'), ('assistant','stock.use'), ('receptionist','stock.use');
-- Current staff get the same defaults as new staff.
INSERT INTO membership_permissions (membership_id, permission_code)
SELECT m.id, d.permission_code FROM memberships m JOIN role_default_permissions d ON d.role_code = m.role_code
 WHERE d.permission_code IN ('stock.use','stock.manage') ON CONFLICT DO NOTHING;

-- ---------- Stock tables ----------
CREATE TABLE stock_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  name            text NOT NULL CHECK (length(name) BETWEEN 1 AND 160),
  category        text NOT NULL DEFAULT 'consumable' CHECK (category IN ('medication','vaccine','consumable','instrument','office','other')),
  unit            text NOT NULL CHECK (length(unit) BETWEEN 1 AND 30),            -- box, vial, piece...
  sku             text CHECK (length(sku) <= 60),
  supplier        text CHECK (length(supplier) <= 160),
  min_quantity    numeric(12,2) NOT NULL DEFAULT 0 CHECK (min_quantity >= 0),     -- 0: no low-stock alert
  note            text CHECK (length(note) <= 500),
  created_by      uuid NOT NULL REFERENCES users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  archived_at     timestamptz,
  UNIQUE (id, organization_id)
);
CREATE UNIQUE INDEX stock_items_name_uq ON stock_items (organization_id, lower(name)) WHERE archived_at IS NULL;

CREATE TABLE stock_batches (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  item_id         uuid NOT NULL,
  lot             text CHECK (length(lot) BETWEEN 1 AND 60),
  expires_on      date,
  quantity        numeric(12,2) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  created_at      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (item_id, organization_id) REFERENCES stock_items(id, organization_id),
  UNIQUE NULLS NOT DISTINCT (item_id, lot, expires_on)
);

CREATE TABLE stock_movements (
  id              bigserial PRIMARY KEY,
  organization_id uuid NOT NULL,
  item_id         uuid NOT NULL,
  batch_id        uuid NOT NULL REFERENCES stock_batches(id),
  kind            text NOT NULL CHECK (kind IN ('receive','use','waste','count')),
  quantity        numeric(12,2) NOT NULL CHECK (quantity <> 0),                   -- signed: what was added or taken
  unit_cost       numeric(12,2) CHECK (unit_cost >= 0),                           -- USD, deliveries only
  note            text CHECK (length(note) <= 300),
  recorded_by     uuid NOT NULL REFERENCES users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (item_id, organization_id) REFERENCES stock_items(id, organization_id),
  CHECK ((kind = 'receive' AND quantity > 0) OR (kind IN ('use','waste') AND quantity < 0) OR kind = 'count'),
  CHECK (unit_cost IS NULL OR kind = 'receive')
);
CREATE INDEX stock_movements_item_idx ON stock_movements (item_id, id DESC);

GRANT SELECT ON stock_items, stock_batches, stock_movements TO medora_app;
GRANT INSERT ON stock_items TO medora_app;
GRANT UPDATE (name, category, unit, sku, supplier, min_quantity, note, archived_at) ON stock_items TO medora_app;
-- Batches and movements are written by stock_move() only; movements are history.
ALTER TABLE stock_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY stock_items_read ON stock_items FOR SELECT USING (app_is_member(organization_id) AND app_has_perm('stock.use'));
CREATE POLICY stock_items_insert ON stock_items FOR INSERT WITH CHECK (app_is_member(organization_id) AND app_has_perm('stock.manage') AND created_by = app_user_id());
CREATE POLICY stock_items_update ON stock_items FOR UPDATE USING (app_is_member(organization_id) AND app_has_perm('stock.manage'))
  WITH CHECK (app_is_member(organization_id) AND app_has_perm('stock.manage'));
CREATE POLICY stock_batches_read ON stock_batches FOR SELECT USING (app_is_member(organization_id) AND app_has_perm('stock.use'));
CREATE POLICY stock_movements_read ON stock_movements FOR SELECT USING (app_is_member(organization_id) AND app_has_perm('stock.use'));

-- An item that still holds stock stays in the list.
CREATE FUNCTION stock_items_archive_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM stock_batches WHERE item_id = NEW.id AND quantity > 0) THEN
    RAISE EXCEPTION 'This item still has stock. Use it, write it off or count it to zero first.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER stock_items_archive_guard BEFORE UPDATE OF archived_at ON stock_items FOR EACH ROW
  WHEN (NEW.archived_at IS NOT NULL AND OLD.archived_at IS NULL) EXECUTE FUNCTION stock_items_archive_guard();

-- The only way stock changes. The item row is locked, so two people cannot take the same last box.
--   receive  adds p_quantity to the batch with this lot and expiry date (created when new)
--   use      takes from the given batch, or from the batches that expire first; expired batches are skipped
--   waste    writes off from the given batch, or from the batches that expire first, expired ones included
--   count    sets the given batch to p_quantity
CREATE FUNCTION stock_move(p_item uuid, p_kind text, p_quantity numeric, p_batch uuid, p_lot text, p_expires date, p_unit_cost numeric, p_note text)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE it record; b record; bid uuid; org uuid := app_org_id(); today date; before numeric; after_ numeric; rest numeric; take numeric;
BEGIN
  IF p_kind NOT IN ('receive','use','waste','count') THEN RAISE EXCEPTION 'Unknown stock movement'; END IF;
  IF NOT app_is_member(org) OR NOT app_has_perm(CASE WHEN p_kind = 'use' THEN 'stock.use' ELSE 'stock.manage' END) THEN
    RAISE EXCEPTION 'You cannot change stock here' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO it FROM stock_items WHERE id = p_item AND organization_id = org FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Item not found'; END IF;
  IF it.archived_at IS NOT NULL THEN RAISE EXCEPTION 'This item is archived'; END IF;
  IF p_quantity IS NULL OR p_quantity < 0 OR (p_quantity = 0 AND p_kind <> 'count') THEN RAISE EXCEPTION 'Enter a quantity above zero'; END IF;
  IF p_batch IS NOT NULL AND NOT EXISTS (SELECT 1 FROM stock_batches WHERE id = p_batch AND item_id = p_item) THEN RAISE EXCEPTION 'Batch not found'; END IF;
  SELECT (now() AT TIME ZONE coalesce(timezone, 'Asia/Beirut'))::date INTO today FROM organizations WHERE id = org;
  SELECT coalesce(sum(quantity), 0) INTO before FROM stock_batches WHERE item_id = p_item AND (expires_on IS NULL OR expires_on >= today);

  IF p_kind = 'receive' THEN
    INSERT INTO stock_batches (organization_id, item_id, lot, expires_on, quantity) VALUES (org, p_item, nullif(trim(p_lot), ''), p_expires, p_quantity)
    ON CONFLICT (item_id, lot, expires_on) DO UPDATE SET quantity = stock_batches.quantity + EXCLUDED.quantity RETURNING id INTO bid;
    INSERT INTO stock_movements (organization_id, item_id, batch_id, kind, quantity, unit_cost, note, recorded_by)
    VALUES (org, p_item, bid, 'receive', p_quantity, p_unit_cost, p_note, app_user_id());
  ELSIF p_kind = 'count' THEN
    IF p_batch IS NULL THEN RAISE EXCEPTION 'Choose the batch you counted'; END IF;
    SELECT * INTO b FROM stock_batches WHERE id = p_batch;
    IF b.quantity <> p_quantity THEN
      UPDATE stock_batches SET quantity = p_quantity WHERE id = b.id;
      INSERT INTO stock_movements (organization_id, item_id, batch_id, kind, quantity, note, recorded_by)
      VALUES (org, p_item, b.id, 'count', p_quantity - b.quantity, p_note, app_user_id());
    END IF;
  ELSE
    rest := p_quantity;
    FOR b IN SELECT * FROM stock_batches WHERE item_id = p_item AND quantity > 0 AND (p_batch IS NULL OR id = p_batch)
                AND (p_kind = 'waste' OR expires_on IS NULL OR expires_on >= today)
              ORDER BY expires_on NULLS LAST, created_at LOOP
      EXIT WHEN rest = 0;
      take := least(rest, b.quantity); rest := rest - take;
      UPDATE stock_batches SET quantity = quantity - take WHERE id = b.id;
      INSERT INTO stock_movements (organization_id, item_id, batch_id, kind, quantity, note, recorded_by)
      VALUES (org, p_item, b.id, p_kind, -take, p_note, app_user_id());
    END LOOP;
    IF rest > 0 THEN
      RAISE EXCEPTION 'Not enough stock: % % available', trim_scale(p_quantity - rest), it.unit;
    END IF;
  END IF;

  -- Low-stock alert, once, when usable stock falls to the minimum or below.
  SELECT coalesce(sum(quantity), 0) INTO after_ FROM stock_batches WHERE item_id = p_item AND (expires_on IS NULL OR expires_on >= today);
  IF it.min_quantity > 0 AND before > it.min_quantity AND after_ <= it.min_quantity THEN
    INSERT INTO notifications (user_id, kind, payload)
    SELECT DISTINCT m.user_id, 'stock_low', jsonb_build_object('organization_id', org, 'item_id', p_item, 'name', it.name)
      FROM memberships m JOIN membership_permissions mp ON mp.membership_id = m.id
     WHERE m.organization_id = org AND m.status = 'active' AND mp.permission_code = 'stock.manage';
  END IF;
  RETURN after_;
END $$;

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO medora_app;
