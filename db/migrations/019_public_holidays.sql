-- Lebanese public holidays fetched from caldays (https://caldays.com, data under CC BY 4.0).
--
-- One list per workspace. A fetched holiday that is on removes free slots for every doctor on that day (in the
-- workspace's time zone). Staff can turn a fetched holiday off when the clinic stays open. Holidays typed in by hand
-- live in availability_exceptions as before and are never changed by a fetch.
CREATE TABLE public_holidays (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  day             date NOT NULL,
  name            text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  source          text NOT NULL DEFAULT 'caldays',
  is_off          boolean NOT NULL DEFAULT false,      -- true: turned off by staff, the clinic is open that day
  fetched_at      timestamptz NOT NULL DEFAULT now(),
  changed_by      uuid REFERENCES users(id),           -- set when staff turn it off or on again; a fetch never removes it then
  changed_at      timestamptz,
  UNIQUE (organization_id, day, name)
);
CREATE INDEX public_holidays_day ON public_holidays (organization_id, day);

GRANT SELECT, INSERT, DELETE ON public_holidays TO medora_app;
REVOKE UPDATE ON public_holidays FROM medora_app;
GRANT UPDATE (is_off, fetched_at, changed_by, changed_at) ON public_holidays TO medora_app;

ALTER TABLE public_holidays ENABLE ROW LEVEL SECURITY;
CREATE POLICY public_holidays_read ON public_holidays FOR SELECT USING (app_is_member(organization_id));
CREATE POLICY public_holidays_insert ON public_holidays FOR INSERT WITH CHECK (app_is_member(organization_id) AND app_has_perm('org.manage'));
CREATE POLICY public_holidays_update ON public_holidays FOR UPDATE USING (app_is_member(organization_id) AND app_has_perm('org.manage'))
  WITH CHECK (app_is_member(organization_id) AND app_has_perm('org.manage'));
CREATE POLICY public_holidays_delete ON public_holidays FOR DELETE USING (app_is_member(organization_id) AND app_has_perm('org.manage') AND changed_by IS NULL);
