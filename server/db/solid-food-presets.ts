import { defaultSolidFoodPresets, type SolidFoodPreset } from '../../shared/solid-food.js';
import { db } from './connection.js';

export function listSolidFoodPresets(): SolidFoodPreset[] {
  const row = db.prepare('SELECT names FROM solid_food_presets WHERE id = 1').get() as { names: string } | undefined;
  const entries = row ? JSON.parse(row.names) as (string | SolidFoodPreset)[] : defaultSolidFoodPresets;
  return entries.map(entry => typeof entry === 'string' ? { name: entry, hidden: false } : entry);
}

export function saveSolidFoodPresets(presets: SolidFoodPreset[]) {
  db.prepare('INSERT INTO solid_food_presets (id, names) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET names=excluded.names')
    .run(JSON.stringify(presets));
  return presets;
}

export function listRecentSolidFoods(presets: SolidFoodPreset[], limit: number): string[] {
  const remaining = new Map(presets.filter(preset => !preset.hidden).map(({ name }) => [name.toLowerCase(), name]));
  const recent: string[] = [];
  if (!remaining.size) return recent;

  const rows = db.prepare(`
    SELECT solid_food_json AS meal FROM care_records
    WHERE type = 'solid_food' AND deleted_at IS NULL AND solid_food_json IS NOT NULL AND occurred_at <= ?
    ORDER BY occurred_at DESC, created_at DESC, id DESC
  `).iterate(new Date().toISOString()) as Iterable<{ meal: string }>;

  for (const row of rows) {
    const { foods } = JSON.parse(row.meal) as { foods: string[] };
    for (const food of foods) {
      const key = food.toLowerCase();
      const name = remaining.get(key);
      if (name === undefined) continue;
      recent.push(name);
      remaining.delete(key);
      if (recent.length === limit || remaining.size === 0) return recent;
    }
  }
  return recent;
}
