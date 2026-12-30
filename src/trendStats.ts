import { addDays, isoDay } from './date';
import type { CareRecord } from './types';

type MealRecord = Pick<CareRecord, 'type' | 'occurredAt' | 'solidFood' | 'deletedAt'>;

export function activeMeals<T extends MealRecord>(records: T[]) {
  return records.filter(record => record.type === 'solid_food' && !record.deletedAt);
}

export function recentMealMonths<T extends MealRecord>(meals: T[], today: Date) {
  const byMonth = new Map<string, T[]>();
  for (const meal of meals) {
    const key = isoDay(new Date(meal.occurredAt)).slice(0, 7);
    const entries = byMonth.get(key) ?? [];
    entries.push(meal);
    byMonth.set(key, entries);
  }
  return Array.from({ length: 6 }, (_, index) => {
    const start = new Date(today.getFullYear(), today.getMonth() - 5 + index, 1);
    const key = isoDay(start).slice(0, 7);
    return {
      key,
      label: start.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' }),
      axis: start.getMonth() + 1 + '月',
      meals: byMonth.get(key) ?? [],
    };
  });
}

export function mealAmounts(meals: MealRecord[]) {
  const amounts = { g: 0, ml: 0, spoon: 0 };
  for (const meal of meals) {
    const amount = meal.solidFood?.amount;
    if (amount) amounts[amount.unit] += amount.value;
  }
  return amounts;
}

export function mealStats<T extends MealRecord>(history: T[], selected: T[]) {
  const days = new Set<string>();
  const firstDates = new Map<string, string>();
  const byFood = new Map<string, { entries: T[]; singles: T[] }>();
  const namesOf = (record: T) => new Set(record.solidFood?.foods.map(name => name.trim()).filter(Boolean));
  for (const record of history) {
    const day = isoDay(new Date(record.occurredAt));
    for (const name of namesOf(record)) {
      const first = firstDates.get(name);
      if (!first || day < first) firstDates.set(name, day);
    }
  }
  const meals = [...selected].sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
  for (const record of meals) {
    days.add(isoDay(new Date(record.occurredAt)));
    const names = namesOf(record);
    for (const name of names) {
      const food = byFood.get(name) ?? { entries: [], singles: [] };
      food.entries.push(record);
      // 混合餐只记录整餐用量，不能归到任一单品。
      if (names.size === 1) food.singles.push(record);
      byFood.set(name, food);
    }
  }
  const foods = Array.from(byFood, ([name, { entries, singles }]) => {
    const first = firstDates.get(name)!;
    return { name, entries, first, isNew: days.has(first), amounts: mealAmounts(singles), mixedOnly: singles.length === 0 };
  }).sort((a, b) => b.entries.length - a.entries.length);
  const observations = meals.filter(meal => meal.solidFood?.observation)
    .sort((a, b) => Date.parse(b.solidFood!.observation!.occurredAt) - Date.parse(a.solidFood!.observation!.occurredAt));
  return { meals, foods, observations, days: days.size, amounts: mealAmounts(meals) };
}

type FeedingRecord = Pick<CareRecord, 'type' | 'occurredAt' | 'breastMilkMl' | 'formulaMl'>;

/** 有记录的日期并不代表完整记录；无记录时返回 null，不折算为零。 */
export function feedingStats(records: FeedingRecord[]) {
  const feeds = records.filter(record => record.type === 'feeding');
  const days = new Set(feeds.map(record => isoDay(new Date(record.occurredAt)))).size;
  const milk = feeds.reduce((sum, record) => sum + (record.breastMilkMl ?? 0) + (record.formulaMl ?? 0), 0);
  const times = feeds.map(record => new Date(record.occurredAt).getTime()).sort((a, b) => a - b);
  return {
    days,
    feeds: feeds.length,
    milk,
    dailyMilk: days ? milk / days : null,
    gapHours: times.length < 2 ? null : (times[times.length - 1] - times[0]) / (times.length - 1) / 3_600_000,
  };
}

export function sevenDayWindow<T extends FeedingRecord>(records: T[], end: Date, today: Date) {
  const days = Array.from({ length: 7 }, (_, index) => addDays(end, index - 6));
  const keys = new Set(days.map(isoDay));
  const selected = records.filter(record => keys.has(isoDay(new Date(record.occurredAt))));
  const complete = selected.filter(record => isoDay(new Date(record.occurredAt)) < isoDay(today));
  return { days, records: selected, stats: feedingStats(complete) };
}

/** 与所选七日总量对应；包含今天时，上期末日只取截至同一时刻的记录。 */
export function compareSevenDays<T extends FeedingRecord>(records: T[], selected: Date, today: Date) {
  const current = sevenDayWindow(records, selected, today);
  const previous = sevenDayWindow(records, addDays(selected, -7), today);
  const includesToday = isoDay(selected) === isoDay(today);
  const previousCutoff = addDays(today, -7).getTime();
  const currentStats = feedingStats(current.records);
  const previousStats = feedingStats(previous.records.filter(record => !includesToday || new Date(record.occurredAt).getTime() <= previousCutoff));
  const comparable = currentStats.days === 7 && previousStats.days === 7;
  // 日均与间隔跟随上方指标排除今天，上期也排除对应末日，保持相同日期进度。
  const averageDays = includesToday ? 6 : 7;
  const currentAverage = current.stats;
  const previousAverage = feedingStats(previous.records.filter(record => !includesToday || isoDay(new Date(record.occurredAt)) < isoDay(previous.days[6])));
  const averagesComparable = currentAverage.days === averageDays && previousAverage.days === averageDays;

  return {
    current: { ...current, stats: currentStats },
    previous: { ...previous, stats: previousStats },
    comparable,
    delta: comparable ? currentStats.milk - previousStats.milk : null,
    includesToday,
    averages: {
      current: currentAverage,
      previous: previousAverage,
      days: averageDays,
      comparable: averagesComparable,
      dailyMilkDelta: averagesComparable && currentAverage.dailyMilk !== null && previousAverage.dailyMilk !== null ? currentAverage.dailyMilk - previousAverage.dailyMilk : null,
      gapHoursDelta: averagesComparable && currentAverage.gapHours !== null && previousAverage.gapHours !== null ? currentAverage.gapHours - previousAverage.gapHours : null,
    },
  };
}
