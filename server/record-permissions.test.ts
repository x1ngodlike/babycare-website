import { afterAll, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Express, Request, RequestHandler, Response } from 'express';
import type { FamilyId } from './types.js';
import type { RouteContext } from './routes/context.js';
const directory = mkdtempSync(join(tmpdir(), 'record-permissions-'));
process.env.DATABASE_PATH = join(directory, 'test.db');
const db = await import('./db/index.js');
const { registerRecordRoutes } = await import('./routes/records.js');
const { createSession } = await import('./auth.js');
const handlers = new Map<string, RequestHandler[]>();
const app = Object.fromEntries(['get', 'post', 'put', 'patch', 'delete'].map(method => [method, (path: string, ...callbacks: RequestHandler[]) => {
  handlers.set(`${method} ${path}`, callbacks);
}])) as unknown as Express;
registerRecordRoutes(app, { changeHub: { broadcast: vi.fn() } } as unknown as RouteContext);

function call(route: string, body: unknown, id?: string, identity: FamilyId | null = 'grandmother') {
  let cookie = '';
  if (identity) createSession({ cookie: (_name: string, value: string) => { cookie = value; } } as Response, { id: identity, name: identity, role: db.getFamilyRole(identity) });
  const req = { body, params: { id, name: id }, cookies: { baby_session: cookie } } as unknown as Request;
  const res = { setHeader: vi.fn(), statusCode: 200, data: null as unknown, status(code: number) { this.statusCode = code; return this; }, json(data: unknown) { this.data = data; return this; } };
  const chain = handlers.get(route)!;
  let index = 0;
  const next = () => chain[index++](req, res as unknown as Response, next);
  next();
  return res;
}
function create() {
  const input = { id: crypto.randomUUID(), type: 'feeding', occurredAt: new Date().toISOString(), breastMilkMl: null, formulaMl: 120 };
  expect(call('post /api/records', input, undefined, 'father').statusCode).toBe(201);
  return input;
}
afterAll(() => { db.closeDatabaseForTests(); rmSync(directory, { recursive: true, force: true }); });
describe('喂奶桌面小组件接口', () => {
  it('仅返回登录后可见的喂奶时间，并排除未来和已删除的记录', () => {
    const route = 'get /api/widget/feeding';
    expect(call(route, {}, undefined, null).statusCode).toBe(401);
    expect(call(route, {}).data).toEqual({ lastFeedAt: null, nextFeedAt: null });

    const now = Date.now();
    const saveFeeding = (offset: number) => {
      const record = { id: crypto.randomUUID(), type: 'feeding', occurredAt: new Date(now + offset).toISOString(), formulaMl: 120 };
      expect(call('post /api/records', record).statusCode).toBe(201);
      return record;
    };
    const latest = saveFeeding(-60_000);
    const removed = saveFeeding(-30_000);
    saveFeeding(120_000);
    db.removeRecord(removed.id, 'grandmother');

    expect(call(route, {}).data).toEqual({ lastFeedAt: latest.occurredAt, nextFeedAt: null });
    saveFeeding(-3 * 3600_000);
    expect(call(route, {}).data).toEqual({ lastFeedAt: latest.occurredAt, nextFeedAt: expect.any(String) });
  });
});

describe('照护记录接口', () => {
  it('重试同一请求只创建一条记录和一条审计', () => {
    const input = create();
    expect(call('post /api/records', input, undefined, 'father').statusCode).toBe(200);
    expect(db.listAudit(input.id)).toHaveLength(1);
    expect(call('post /api/records', { ...input, formulaMl: 150 }, undefined, 'father').statusCode).toBe(409);
    expect(db.getRecord(input.id)?.formulaMl).toBe(120);
  });
  it.each(['grandfather', 'grandmother'] as const)('%s 可软删除家庭照护记录，由管理员恢复', identity => {
    const input = create();
    expect(call('delete /api/records/:id', {}, input.id, identity)).toMatchObject({ statusCode: 200, data: { deleted: true } });
    expect(db.getRecord(input.id)?.deletedBy).toBe(identity);
    expect(call('get /api/records/deleted', {}, undefined, identity).statusCode).toBe(403);
    expect(call('post /api/records/:id/restore', {}, input.id, identity).statusCode).toBe(403);
    expect(call('delete /api/records/:id/permanent', {}, input.id, identity).statusCode).toBe(403);
    expect(call('post /api/records/:id/restore', {}, input.id, 'father').statusCode).toBe(200);
    expect(db.getRecord(input.id)?.deletedAt).toBeNull();
  });
  it('未登录和普通身份的妈妈不能删除', () => {
    const input = create();
    db.setFamilyRole('mother', 'member');
    expect(call('delete /api/records/:id', {}, input.id, null).statusCode).toBe(401);
    expect(call('delete /api/records/:id', {}, input.id, 'mother').statusCode).toBe(403);
    expect(db.getRecord(input.id)?.deletedAt).toBeNull();
  });
});

describe('辅食记录', () => {
  it('保存、重试、修改、删除恢复和备份均保留结构化内容，且不改变喂奶小组件', async () => {
    const { exportPayload } = await import('./export-payload.js');
    const { backupPayloadSchema } = await import('./schemas.js');
    const { normalizeRecord } = await import('./normalize.js');
    const widgetBefore = call('get /api/widget/feeding', {}).data;
    const id = crypto.randomUUID();
    const occurredAt = new Date(Date.now() - 60_000).toISOString();
    const meal = {
      foods: ['南瓜泥', '米粉'],
      amount: { value: 2.5, unit: 'spoon' },
      observation: { occurredAt: new Date().toISOString(), description: '吃后在玩耍' }
    };
    const input = { id, type: 'solid_food', occurredAt, solidFood: meal };
    expect(call('post /api/records', { ...input, solidFood: { ...meal, foods: [] } }).statusCode).toBe(400);
    expect(call('post /api/records', input)).toMatchObject({ statusCode: 201, data: { solidFood: meal } });
    expect(call('post /api/records', input).statusCode).toBe(200);
    expect(db.listAudit(id)).toHaveLength(1);
    const edited = { ...meal, amount: { value: 60, unit: 'g' } };
    expect(call('put /api/records/:id', { ...input, solidFood: edited }, id).statusCode).toBe(200);
    expect(db.listAudit(id)[0].changes).toContainEqual({ field: 'solidFood', old: meal, new: edited });
    expect(call('delete /api/records/:id', {}, id).statusCode).toBe(200);
    expect(db.listDeletedRecords().find(record => record.id === id)?.solidFood).toEqual(edited);
    expect(call('post /api/records/:id/restore', {}, id, 'father').statusCode).toBe(200);
    expect(call('get /api/widget/feeding', {}).data).toEqual(widgetBefore);

    const backup = exportPayload();
    const parsed = backupPayloadSchema.parse({ records: backup.records.filter(record => record.id === id) });
    const records = parsed.records.map(record => normalizeRecord(record, 'father', true));
    db.replaceBackup({ profile: backup.profile, records });
    expect(db.getRecord(id)?.solidFood).toEqual(edited);
    db.importBackup({ records: [{ ...records[0], solidFood: null, type: 'note', subject: '补记' }] });
    expect(db.getRecord(id)?.solidFood).toBeNull();
  });
});

describe('家庭辅食预设', () => {
  it('支持家庭成员增删改查，随备份恢复，并保留历史食物名称', async () => {
    const route = '/api/solid-food-presets';
    expect(call(`get ${route}`, {}, undefined, null).statusCode).toBe(401);
    expect(call(`get ${route}`, {}).data).toContainEqual({ name: '米粉', hidden: false });
    expect(call(`post ${route}`, { name: '  紫薯泥  ' }).statusCode).toBe(201);
    expect(call(`post ${route}`, { name: '紫薯泥' }).statusCode).toBe(409);
    const id = crypto.randomUUID();
    const input = { id, type: 'solid_food', occurredAt: new Date().toISOString(), solidFood: { foods: ['紫薯泥'] } };
    expect(call('post /api/records', input).statusCode).toBe(201);
    expect(call(`patch ${route}/preset-:name`, { name: '米粉' }, '紫薯泥').statusCode).toBe(409);
    const renamed = call(`patch ${route}/preset-:name`, { name: ' 紫薯糊 ' }, '紫薯泥', 'grandfather');
    expect(renamed.statusCode).toBe(200);
    expect(renamed.data).toContainEqual({ name: '紫薯糊', hidden: false });
    expect(renamed.data).not.toContainEqual({ name: '紫薯泥', hidden: false });
    expect(call(`patch ${route}/preset-:name`, { name: '南瓜糊' }, '紫薯泥').statusCode).toBe(404);
    const { exportPayload } = await import('./export-payload.js');
    expect(call(`patch ${route}/preset-:name`, { hidden: true }, '紫薯糊').statusCode).toBe(200);
    const names = exportPayload().solidFoodPresets.map(({ name }) => name).reverse();
    expect(call(`put ${route}/order`, { names: names.slice(1) }).statusCode).toBe(409);
    expect(call(`put ${route}/order`, { names }).statusCode).toBe(200);
    const backup = exportPayload();
    expect(call(`delete ${route}/preset-:name`, {}, '紫薯糊', 'grandfather').data).not.toContainEqual({ name: '紫薯糊', hidden: true });
    expect(db.getRecord(id)?.solidFood?.foods).toEqual(['紫薯泥']);
    db.replaceBackup(backup);
    expect(call(`get ${route}`, {}).data).toEqual(backup.solidFoodPresets);
    expect(call(`patch ${route}/preset-:name`, { hidden: false }, '紫薯糊').data)
      .toEqual(backup.solidFoodPresets.map(item => item.name === '紫薯糊' ? { ...item, hidden: false } : item));
    const { backupPayloadSchema } = await import('./schemas.js');
    expect(backupPayloadSchema.parse({ ...backup, solidFoodPresets: ['米粉'] }).solidFoodPresets)
      .toEqual([{ name: '米粉', hidden: false }]);
  });

  it('按实际进食时间返回最近五种可见食物，去重并跳过删除、隐藏和未来记录', () => {
    const recentRoute = 'get /api/solid-food-recent';
    const presetRoute = 'patch /api/solid-food-presets/preset-:name';
    const now = Date.now();
    function add(foods: string[], minutes: number, member: FamilyId = 'grandmother') {
      const id = crypto.randomUUID();
      expect(call('post /api/records', {
        id, type: 'solid_food', occurredAt: new Date(now + 60_000 * minutes).toISOString(), solidFood: { foods },
      }, undefined, member).statusCode).toBe(201);
      return id;
    }
    add(['蒸蛋', '小米粥'], -4);
    add(['米粉', '香蕉泥'], -3, 'father');
    add(['胡萝卜泥', '苹果泥'], -2);
    add(['南瓜泥', '米粉', '已删除预设'], -1);
    add(['土豆泥'], 1);
    db.removeRecord(add(['土豆泥'], 0), 'grandmother');
    expect(call(presetRoute, { hidden: true }, '苹果泥').statusCode).toBe(200);
    expect(call(recentRoute, {}, undefined, null).statusCode).toBe(401);
    expect(call(recentRoute, {}, undefined, 'grandfather').data).toEqual(['南瓜泥', '米粉', '胡萝卜泥', '香蕉泥', '蒸蛋']);
  });

});
