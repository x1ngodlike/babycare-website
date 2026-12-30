import { ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { solidFoodSummary, solidFoodUnitLabels, solidFoodUnits } from '../../shared/solid-food';
import { isoDay } from '../date';
import { mealAmounts, mealStats } from '../trendStats';
import type { CareRecord } from '../types';
import { Modal, SegmentedControl } from '../ui';

type Bucket = { key: string; label: string; axis: string; meals: CareRecord[] };
type Detail = 'foods' | 'observations';
type Props = {
  history: CareRecord[];
  selected: CareRecord[];
  mode: 'seven' | 'month' | 'total';
  buckets: Bucket[];
};

function amountText(amounts: ReturnType<typeof mealAmounts>) {
  return solidFoodUnits.filter(unit => amounts[unit] > 0).map(unit =>
    amounts[unit].toLocaleString('zh-CN', { maximumFractionDigits: 6 }) + ' ' + solidFoodUnitLabels[unit]
  ).join(' / ');
}

const foodAmountNote = '次数含混合餐，用量只统计单独记录的食物。';

function MealTotal({ total }: { total: string }) {
  return total ? <p className="meal-amount">已记录食用量 <strong>{total}</strong></p> : null;
}

function FoodCount({ food }: { food: ReturnType<typeof mealStats>['foods'][number] }) {
  return <span className="meal-count">
    <b>{food.entries.length} 次</b>
    <small>{food.mixedOnly ? '仅混合餐' : amountText(food.amounts) || '未记用量'}</small>
  </span>;
}

function timestamp(value: string) {
  const date = new Date(value);
  return isoDay(date) + ' ' + date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function Meals({ entries }: { entries: CareRecord[] }) {
  return <ul className="meal-entries">
    {entries.map(entry => {
      const observation = entry.solidFood?.observation;
      return <li key={entry.id}>
        <time dateTime={entry.occurredAt}>{timestamp(entry.occurredAt)}</time>
        <strong>{solidFoodSummary(entry.solidFood)}</strong>
        {entry.note && <p>{entry.note}</p>}
        {observation && <p>
          <time dateTime={observation.occurredAt}>吃后观察 · {timestamp(observation.occurredAt)}</time>
          {observation.description}
        </p>}
      </li>;
    })}
  </ul>;
}

export default function SolidFoodTrends({ history, selected, mode, buckets }: Props) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [bucketKey, setBucketKey] = useState<string | null>(null);
  const { meals, foods, days, observations, amounts } = useMemo(() => mealStats(history, selected), [history, selected]);
  const groups = useMemo(() => buckets.map(({ key, label, axis, meals }) => {
    const amounts = mealAmounts(meals);
    const total = amountText(amounts);
    const title = `${label} · 辅食 ${meals.length} 次`;
    return { key, axis, meals, title, total, grams: amounts.g };
  }), [buckets]);
  const bucket = groups.find(item => item.key === bucketKey);
  const max = Math.max(1, ...buckets.map(item => item.meals.length));
  const title = { seven: '每日次数', month: '每周次数', total: '近六个月次数' }[mode];
  const total = amountText(amounts);
  const hasGrams = groups.some(item => item.grams > 0);
  const newFoods = foods.filter(food => food.isNew).length;
  const weekNote = mode === 'month' && <p className="rhythm-caption">汇总按自然月，跨月周按周一至周日统计。</p>;

  return <section className="chart-card meal-trends" aria-label="辅食记录">
    <div className="section-title">
      <h2>辅食记录</h2>
      {meals.length > 0 && <button className="text-button meal-link" onClick={() => setDetail('foods')}>
        查看全部食物<ChevronRight size={14} aria-hidden="true" />
      </button>}
    </div>
    {!meals.length ? <p className="rhythm-empty">所选时段暂无辅食记录</p> : <>
      <div className="trend-summary">
        <div><span>辅食次数</span><strong>{meals.length}</strong><small>次</small></div>
        <div><span>记录天数</span><strong>{days}</strong><small>天</small></div>
        <div><span>食物种类</span><strong>{foods.length}</strong><small>种</small></div>
      </div>
      <MealTotal total={total} />
      <h3>{title}{hasGrams && '与克数'}</h3>
      {hasGrams && <p className="rhythm-caption">柱高表示次数，横线表示未记录克数。</p>}
      {weekNote}
      <div className={hasGrams ? "bar-chart meal-bars with-grams" : "bar-chart meal-bars"} style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}>
        {groups.map(item => <button key={item.key} className="bar-day" disabled={!item.meals.length}
          aria-label={[item.title, item.total].filter(Boolean).join('，')} onClick={() => setBucketKey(item.key)}>
          <span className="bar-value">{item.meals.length} 次
            {hasGrams && <b>{item.grams ? +item.grams.toFixed(6) + 'g' : '—'}</b>}
          </span>
          <span className="bar-track"><i style={{ height: `${item.meals.length / max * 100}%` }} /></span>
          <span>{item.axis}</span>
        </button>)}
      </div>
      {foods.length > 0 && <>
        <h3>常吃食物</h3>
        <p className="rhythm-caption">{foodAmountNote}</p>
      </>}
      {foods.slice(0, 3).map(food => <button className="meal-rank" key={food.name} onClick={() => {
        setDetail('foods');
        setExpanded(food.name);
      }}>
        <span>{food.name}</span>
        <span className="meal-track"><i style={{ width: `${food.entries.length / foods[0].entries.length * 100}%` }} /></span>
        <FoodCount food={food} />
      </button>)}
    </>}
    {bucket && <Modal title={bucket.title} onClose={() => setBucketKey(null)}>
      {weekNote}
      <MealTotal total={bucket.total} />
      <Meals entries={[...bucket.meals].sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))} />
    </Modal>}
    {detail && <Modal title="辅食详情" onClose={() => { setDetail(null); setExpanded(null); }}>
      <div className="meal-detail">
        <SegmentedControl<Detail> label="辅食详情" value={detail} onChange={setDetail} options={[
          { value: 'foods', label: '食物统计' },
          { value: 'observations', label: `吃后观察（${observations.length}）` },
        ]} />
        {detail === 'observations' ? <>
          <p className="rhythm-caption">按进餐日期筛选，按观察时间排序。</p>
          {observations.length ? <Meals entries={observations} /> : <p className="rhythm-empty">暂无吃后观察</p>}
        </> : <>
          <strong>{mode === 'total' ? `累计 ${foods.length} 种食物` : `共 ${foods.length} 种食物 · 本期新增 ${newFoods} 种`}</strong>
          <MealTotal total={total} />
          <p className="rhythm-caption">{foodAmountNote}</p>
          {foods.map(food => <div className="meal-food" key={food.name}>
            <button aria-expanded={expanded === food.name} onClick={() => setExpanded(expanded === food.name ? null : food.name)}>
              <b>{food.name}</b>{mode !== 'total' && food.isNew && <small>本期新增</small>}
              <FoodCount food={food} />
              <ChevronRight size={14} aria-hidden="true" />
            </button>
            <p className="rhythm-caption">首次记录 {food.first} · 本期最近 {isoDay(new Date(food.entries[0].occurredAt))}</p>
            {expanded === food.name && <Meals entries={food.entries} />}
          </div>)}
        </>}
      </div>
    </Modal>}
  </section>;
}
