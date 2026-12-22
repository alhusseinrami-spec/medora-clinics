import { BadRequestException, Body, Controller, Get, HttpCode, Module, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { Db, Tx } from '../db/db.service.js';
import { Ctx, RequireFeature, RequirePerm } from '../common/decorators.js';
import type { TenantInfo } from '../common/types.js';
import { parse, v } from '../common/validate.js';
import { audit } from '../common/audit.js';

const uid = (x: string) => parse({ id: v.uuid() }, { id: x }).id;
const CATEGORIES = ['medication', 'vaccine', 'consumable', 'instrument', 'office', 'other'] as const;
/** Batches that expire within this many days are flagged. */
const EXPIRY_DAYS = 60;

/**
 * Clinic supplies. Quantities are held per batch (lot and expiry) and change only through stock_move() in the
 * database, which checks the permission, locks the item, takes what expires first and keeps every movement.
 * Expired batches do not count as available stock.
 */
@RequireFeature('stock')
@Controller('stock')
export class StockController {
  constructor(private db: Db) {}

  private items(t: Tx, c: TenantInfo, id: string | null = null) {
    return t.q(`WITH d AS (SELECT (now() AT TIME ZONE coalesce(timezone, 'Asia/Beirut'))::date AS today FROM organizations WHERE id = $1),
      b AS (SELECT b.*, coalesce(b.expires_on < d.today, false) AS expired, coalesce(b.expires_on BETWEEN d.today AND d.today + $3::int, false) AS expiring
              FROM stock_batches b, d WHERE b.organization_id = $1 AND b.quantity > 0),
      q AS (SELECT item_id, sum(quantity) FILTER (WHERE NOT expired) AS available, bool_or(expired) AS has_expired, bool_or(expiring) AS has_expiring,
              json_agg(json_build_object('id', id, 'lot', lot, 'expires_on', expires_on, 'quantity', quantity::float, 'expired', expired, 'expiring', expiring)
                ORDER BY expires_on NULLS LAST, created_at) AS batches FROM b GROUP BY item_id)
      SELECT i.id, i.name, i.category, i.unit, i.sku, i.supplier, i.min_quantity::float, i.note, i.archived_at,
             coalesce(q.available, 0)::float AS quantity, (i.min_quantity > 0 AND coalesce(q.available, 0) <= i.min_quantity) AS low,
             coalesce(q.has_expired, false) AS expired, coalesce(q.has_expiring, false) AS expiring, coalesce(q.batches, '[]'::json) AS batches
        FROM stock_items i LEFT JOIN q ON q.item_id = i.id
       WHERE i.organization_id = $1 AND (i.id = $2 OR ($2::uuid IS NULL AND i.archived_at IS NULL)) ORDER BY lower(i.name)`, [c.orgId, id, EXPIRY_DAYS]);
  }
  private async item(t: Tx, c: TenantInfo, id: string) {
    const r = (await this.items(t, c, id))[0];
    if (!r) throw new NotFoundException('Item not found');
    return r;
  }

  @RequirePerm('stock.use') @Get('items')
  list(@Ctx() c: TenantInfo) { return this.db.tx(c, (t) => this.items(t, c)); }

  @RequirePerm('stock.manage') @Post('items')
  create(@Body() body: unknown, @Ctx() c: TenantInfo) {
    const b = parse({ name: v.str(1, 160), category: v.enum(...CATEGORIES), unit: v.str(1, 30), sku: v.str(1, 60).nullable(), supplier: v.str(1, 160).nullable(),
      minQuantity: v.num(0, 1e8).optional(), note: v.str(1, 500).nullable() }, body);
    return this.db.tx(c, async (t) => {
      const r = await t.one(`INSERT INTO stock_items (organization_id, name, category, unit, sku, supplier, min_quantity, note, created_by)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`, [c.orgId, b.name, b.category, b.unit, b.sku ?? null, b.supplier ?? null, b.minQuantity ?? 0, b.note ?? null, c.userId]);
      await audit(t, c.userId, c.orgId, 'stock.item.create', 'stock_item', r.id, { name: b.name });
      return this.item(t, c, r.id);
    });
  }

  @RequirePerm('stock.manage') @Patch('items/:id')
  update(@Param('id') id: string, @Body() body: unknown, @Ctx() c: TenantInfo) {
    const b = parse({ name: v.str(1, 160).optional(), category: v.enum(...CATEGORIES).optional(), unit: v.str(1, 30).optional(), sku: v.str(1, 60).nullable(),
      supplier: v.str(1, 160).nullable(), minQuantity: v.num(0, 1e8).optional(), note: v.str(1, 500).nullable(), archived: v.bool().optional() }, body);
    const set: [string, unknown][] = [];
    for (const [k, col] of [['name', 'name'], ['category', 'category'], ['unit', 'unit'], ['sku', 'sku'], ['supplier', 'supplier'], ['minQuantity', 'min_quantity'], ['note', 'note']] as const) {
      if (b[k] !== undefined) set.push([col, b[k]]);
    }
    if (b.archived !== undefined) set.push(['archived_at', b.archived ? new Date().toISOString() : null]);
    if (!set.length) throw new BadRequestException('Nothing to update');
    return this.db.tx(c, async (t) => {
      const r = await t.q(`UPDATE stock_items SET ${set.map(([col], i) => `${col}=$${i + 2}`).join(', ')} WHERE id=$1 RETURNING id`, [uid(id), ...set.map(([, x]) => x)]);
      if (!r.length) throw new NotFoundException('Item not found');
      await audit(t, c.userId, c.orgId, 'stock.item.update', 'stock_item', id, { fields: set.map(([col]) => col) });
      return this.item(t, c, id);
    });
  }

  @RequirePerm('stock.use') @Get('items/:id/movements')
  movements(@Param('id') id: string, @Ctx() c: TenantInfo) {
    return this.db.tx(c, (t) => t.q(`SELECT m.id, m.kind, m.quantity::float, m.unit_cost::float, m.note, m.created_at, b.lot, b.expires_on, u.full_name AS recorded_by
      FROM stock_movements m JOIN stock_batches b ON b.id = m.batch_id LEFT JOIN users u ON u.id = m.recorded_by
      WHERE m.item_id = $1 AND m.organization_id = $2 ORDER BY m.id DESC LIMIT 200`, [uid(id), c.orgId]));
  }

  /** Recording use needs stock.use; deliveries, write-offs and counts need stock.manage (checked by stock_move). */
  @RequirePerm('stock.use') @Post('items/:id/movements') @HttpCode(200)
  move(@Param('id') id: string, @Body() body: unknown, @Ctx() c: TenantInfo) {
    const b = parse({ kind: v.enum('receive', 'use', 'waste', 'count'), quantity: v.num(0, 1e8), batchId: v.uuid().nullable(), lot: v.str(1, 60).nullable(),
      expiresOn: v.date().nullable(), unitCost: v.num(0, 1e8).nullable(), note: v.str(1, 300).nullable() }, body);
    if (Math.abs(b.quantity * 100 - Math.round(b.quantity * 100)) > 1e-6) throw new BadRequestException('Quantities have at most two decimals');
    return this.db.tx(c, async (t) => {
      const it = await this.item(t, c, uid(id));
      await t.q(`SELECT stock_move($1,$2,$3,$4,$5,$6,$7,$8)`, [it.id, b.kind, b.quantity, b.batchId ?? null, b.lot ?? null, b.expiresOn ?? null,
        b.kind === 'receive' ? b.unitCost ?? null : null, b.note ?? null]);
      await audit(t, c.userId, c.orgId, `stock.${b.kind}`, 'stock_item', it.id, { quantity: b.quantity });
      return this.item(t, c, it.id);
    });
  }
}

@Module({ controllers: [StockController] })
export class StockModule {}
