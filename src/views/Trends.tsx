// 趋势统计视图（由 App.tsx 抽出，React.lazy 按需加载）
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { addDays, isoDay, startOfWeek } from '../date';
import { formatMilkVolume } from '../format';
import { InfoPopover, SegmentedControl } from '../ui';
import FeedingRhythmChart from './FeedingRhythmChart';
import type { CareItem, CareRecord } from '../types';
import { activeMeals, compareSevenDays, feedingStats, recentMealMonths, sevenDayWindow } from '../trendStats';
import SolidFoodTrends from './SolidFoodTrends';

type TrendMode = 'seven' | 'month' | 'total';

interface TrendBucket extends ReturnType<typeof summarizeTrendRecords> {
  key: string;
  label: string;
  axis: string;
}

function summarizeTrendRecords(items: CareRecord[], careNames: string[]) {
  return {
    breast: items.reduce((sum, record) => sum + (record.breastMilkMl || 0), 0),
    formula: items.reduce((sum, record) => sum + (record.formulaMl || 0), 0),
    feeds: items.filter(record => record.type === 'feeding').length,
    meals: activeMeals(items),
    bowel: items.filter(record => record.type === 'bowel').length,
    supplements: items.filter(record => record.type === 'supplement').length,
    careCounts: Object.fromEntries(careNames.map(name => [name, items.filter(record => record.type === 'supplement' && record.supplement === name).length]))
  };
}

export default function TrendsView({ records, careItems }: { records: CareRecord[]; careItems: CareItem[] }) {
  const [mode, setMode] = useState<TrendMode>('seven');
  const [careBreakdownOpen, setCareBreakdownOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(() => { const value = new Date(); return new Date(value.getFullYear(), value.getMonth(), 1); });
  const [selectedDay, setSelectedDay] = useState(() => new Date());
  const selectedIso = isoDay(selectedDay);
  const now = new Date();
  const todayMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const todayMonthKey = `${todayMonth.getFullYear()}-${todayMonth.getMonth()}`;
  const todayIso = isoDay(now);
  const careNames = useMemo(() => {
    const configured = [...careItems].sort((a, b) => a.sortOrder - b.sortOrder).map(item => item.name);
    const historical = records.filter(record => record.type === 'supplement' && record.supplement).map(record => record.supplement!);
    return [...new Set([...configured, ...historical])];
  }, [careItems, records]);
  const sevenWindow = useMemo(() => sevenDayWindow(records, selectedDay, now), [records, selectedIso, todayIso]);
  const sevenDays = sevenWindow.days;
  const comparison = mode === 'seven' ? compareSevenDays(records, selectedDay, now) : null;
  const changeLabel = (value: number | null | undefined, unit: string, digits = 0) => {
    if (value == null) return '— 暂无对比';
    const rounded = Number(value.toFixed(digits));
    return `${rounded > 0 ? '+' : rounded < 0 ? '−' : '±'}${Math.abs(rounded).toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${unit}`;
  };
  const milkChange = changeLabel(comparison?.delta, 'mL');
  const dailyMilkChange = changeLabel(comparison?.averages.dailyMilkDelta, 'mL');
  const gapChange = changeLabel(comparison?.averages.gapHoursDelta, '小时', 1);
  const comparisonDescription = comparison ? `较前七日${comparison.includesToday ? '同期（上期末日截至同一时刻）' : ''}：${isoDay(comparison.previous.days[0])} 至 ${isoDay(comparison.previous.days[6])}。本期有喂奶记录 ${comparison.current.stats.days}/7 天，上期 ${comparison.previous.stats.days}/7 天。${comparison.comparable ? '有记录不代表当天记录完整。' : '两期均需每天有喂奶记录才显示增减。'}` : '';

  const averageComparisonDescription = comparison ? `较前期同范围：${isoDay(comparison.previous.days[0])} 至 ${isoDay(comparison.previous.days[comparison.averages.days - 1])}。${comparison.includesToday ? '本期排除今天，上期排除对应末日。' : ''}本期有记录 ${comparison.averages.current.days}/${comparison.averages.days} 天，上期 ${comparison.averages.previous.days}/${comparison.averages.days} 天。${comparison.averages.comparable ? '有记录不代表当天记录完整。' : '两期对应日期均需有喂奶记录才显示增减。'}` : '';
  const [todayYear, todayMon] = todayMonthKey.split('-').map(Number);
  const aggregated = useMemo(() => {
    // ===== 七日：按天生成图表 buckets =====
    const sevenData: TrendBucket[] = sevenDays.map(day => ({ key: isoDay(day), label: day.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric', weekday: 'short' }), axis: day.toLocaleDateString('zh-CN', { weekday: 'short' }), ...summarizeTrendRecords(records.filter(record => isoDay(new Date(record.occurredAt)) === isoDay(day)), careNames) }));

    // ===== 月数据：按周生成图表 buckets（跨月周按完整周展示） =====
    const monthYear = selectedMonth.getFullYear(); const monthIndex = selectedMonth.getMonth();
    const isCurrentMonth = selectedMonth.getFullYear() === todayYear && selectedMonth.getMonth() === todayMon;
    const firstWeek = startOfWeek(new Date(monthYear, monthIndex, 1));
    const lastVisibleDay = isCurrentMonth ? new Date(`${todayIso}T23:59:59.999`) : new Date(monthYear, monthIndex + 1, 0);
    const lastWeek = startOfWeek(lastVisibleDay);
    const weekCount = Math.round((lastWeek.getTime() - firstWeek.getTime()) / 604800000) + 1;
    const compact = (date: Date) => `${date.getMonth() + 1}/${date.getDate()}`;
    const monthData: TrendBucket[] = Array.from({ length: weekCount }, (_, index) => {
      const monday = addDays(firstWeek, index * 7); const sunday = addDays(monday, 6);
      return { key: isoDay(monday), label: `${compact(monday)}–${compact(sunday)}`, axis: compact(monday), ...summarizeTrendRecords(records.filter(record => { const date = new Date(record.occurredAt); return date >= monday && date < addDays(monday, 7); }), careNames) };
    });

    // ===== 总数据：按月生成图表 buckets，图表仅展示最近 6 个月 =====
    const monthKeys = [...new Set(records.map(record => { const date = new Date(record.occurredAt); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`; }))].sort();
    const totalData: TrendBucket[] = monthKeys.map(key => {
      const [year, month] = key.split('-').map(Number);
      return { key, label: `${year}年${month}月`, axis: `${month}月`, ...summarizeTrendRecords(records.filter(record => { const date = new Date(record.occurredAt); return date.getFullYear() === year && date.getMonth() === month - 1; }), careNames) };
    });

    // 七日总量严格对应图表的七个日期；日均和间隔只使用范围内已结束的日期。
    const sevenSummary = summarizeTrendRecords(sevenWindow.records, careNames);

    // 月数据：汇总自然月全量（含今日），日均统计仅取当月里今天之前的完整日
    const naturalMonthStart = new Date(monthYear, monthIndex, 1);
    const naturalMonthEnd = isCurrentMonth
      ? new Date(`${todayIso}T23:59:59.999`)
      : new Date(monthYear, monthIndex + 1, 0, 23, 59, 59, 999);
    const monthCompleteEnd = isCurrentMonth
      ? new Date(`${isoDay(addDays(now, -1))}T23:59:59.999`)
      : naturalMonthEnd;
    const monthAllRecords = records.filter(r => { const d = new Date(r.occurredAt); return d >= naturalMonthStart && d <= naturalMonthEnd; });
    const monthRecords = records.filter(r => { const d = new Date(r.occurredAt); return d >= naturalMonthStart && d <= monthCompleteEnd; });
    const monthSummary = summarizeTrendRecords(monthAllRecords, careNames);
    const monthStats = feedingStats(monthRecords);

    // 总数据：汇总全部历史记录（含今日），日均统计排除今日
    const totalRecords = records.filter(r => isoDay(new Date(r.occurredAt)) < todayIso);
    const totalSummary = summarizeTrendRecords(records, careNames);
    const totalStats = feedingStats(totalRecords);

    return {
      sevenData, monthData, totalData,
      mealMonths: recentMealMonths(totalSummary.meals, now),
      sevenSummary: { ...sevenSummary, stats: sevenWindow.stats },
      monthSummary: { ...monthSummary, stats: monthStats },
      totalSummary: { ...totalSummary, stats: totalStats },
    };
  }, [records, sevenWindow, selectedMonth, todayYear, todayMon, todayIso, careNames]);
  const buckets = mode === 'seven' ? aggregated.sevenData : mode === 'month' ? aggregated.monthData : aggregated.totalData.slice(-6);
  // 节奏图时间桶：与奶量图共用 buckets（月=周桶起始；总=月桶起始，节奏图内按整月聚合）
  const weekStarts = mode === 'month' ? aggregated.monthData.map(bucket => new Date(`${bucket.key}T00:00:00`)) : mode === 'total' ? aggregated.totalData.slice(-6).map(bucket => { const [year, month] = bucket.key.split('-').map(Number); return new Date(year, month - 1, 1); }) : [];
  const chartData = buckets;
  const detailData = [...buckets].reverse();
  const mealHistory = aggregated.totalSummary.meals;
  const countRows = [
    { name: '喂奶', values: buckets.map(item => item.feeds) },
    ...(mealHistory.length ? [{ name: '辅食', values: buckets.map(item => item.meals.length) }] : []),
    { name: '排便', values: buckets.map(item => item.bowel) },
    ...careNames.map(name => ({ name, values: buckets.map(item => item.careCounts[name] || 0) }))
  ];
  const maxMilk = Math.max(1, ...chartData.map(item => item.breast + item.formula));
  const scopeSummary = mode === 'seven' ? aggregated.sevenSummary : mode === 'month' ? aggregated.monthSummary : aggregated.totalSummary;
  const scopeGap = scopeSummary.stats.gapHours;
  const activeSummary = { breast: scopeSummary.breast, formula: scopeSummary.formula, feeds: scopeSummary.feeds, bowel: scopeSummary.bowel, supplements: scopeSummary.supplements };
  const careBreakdown = careNames.map(name => ({ name, count: scopeSummary.careCounts[name] || 0 }));
  const totalMilk = activeSummary.breast + activeSummary.formula;
  const activeDays = scopeSummary.stats.days;
  const totalMilkDisplay = formatMilkVolume(totalMilk);
  const dailyMilkDisplay = formatMilkVolume(Math.round(scopeSummary.stats.dailyMilk ?? 0));
  const breastDisplay = formatMilkVolume(activeSummary.breast);
  const formulaDisplay = formatMilkVolume(activeSummary.formula);
  const chartTitle = mode === 'seven' ? '每日奶量' : mode === 'month' ? '每周奶量' : '最近六个月奶量';
  const detailLabel = mode === 'seven' ? '查看每日数据' : mode === 'month' ? '查看每周数据' : '查看每月数据';
  const totalLabel = mode === 'seven' ? '七日总奶量' : mode === 'month' ? '本月总奶量' : '累计总奶量';
  const description = mode === 'seven' ? '近 7 天喂养趋势。' : mode === 'month' ? '本月喂养趋势。' : '全部喂养数据汇总。';
  const averageExcludesToday = mode === 'seven' ? selectedIso === todayIso : mode === 'month' ? selectedMonth.getFullYear() === todayYear && selectedMonth.getMonth() === todayMon : true;
  const sevenRangeLabel = `${sevenDays[0].toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })} – ${sevenDays[6].toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })}`;
  const canShiftForward = selectedIso < todayIso;
  const shiftDay = (offset: number) => setSelectedDay(value => addDays(value, offset));
  const shiftMonth = (offset: number) => setSelectedMonth(value => new Date(value.getFullYear(), value.getMonth() + offset, 1));
  return <div className="page-stack trends-page"><header className="page-head"><h1>趋势统计</h1><p>{description}</p></header>
    <SegmentedControl<TrendMode> className="trend-tabs" label="趋势统计范围" value={mode} options={[{ value: 'seven', label: '七日' }, { value: 'month', label: '月数据' }, { value: 'total', label: '总数据' }]} onChange={setMode} />
    {mode === 'seven' && <div className="trend-period-nav"><button type="button" onClick={() => shiftDay(-1)} aria-label="往前一天"><ChevronLeft size={18} strokeWidth={2.2} /></button><strong>{sevenRangeLabel}</strong><button type="button" onClick={() => shiftDay(1)} disabled={!canShiftForward} aria-label="往后一天"><ChevronRight size={18} strokeWidth={2.2} /></button></div>}
    {mode === 'month' && <div className="trend-period-nav"><button onClick={() => shiftMonth(-1)} aria-label="上一个月"><ChevronLeft size={18} strokeWidth={2.2} /></button><strong>{selectedMonth.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' })}</strong><button onClick={() => shiftMonth(1)} disabled={selectedMonth >= todayMonth} aria-label="下一个月"><ChevronRight size={18} strokeWidth={2.2} /></button></div>}
    <section className="trend-summary">
      <div>
        <span>{totalLabel}<InfoPopover content={<>
          <strong>{totalLabel}</strong>
          <p>{mode === 'seven' ? `所选七天（${isoDay(sevenDays[0])} 至 ${isoDay(sevenDays[6])}）每天记录的奶量之和，母乳 + 奶粉。今日记录截至当前时刻。` : mode === 'month' ? '所选自然月全部喂奶记录的奶量之和（母乳 + 奶粉）。' : '全部历史喂奶记录的奶量之和（母乳 + 奶粉）。'}</p>
        </>} /></span>
        <strong>{totalMilkDisplay.amount}</strong><small>{totalMilkDisplay.unit}</small>
        {comparison && <small className="trend-milk-change" title={comparisonDescription} aria-label={`${milkChange}。${comparisonDescription}`}>{milkChange}</small>}
      </div>
      <div>
        <span>记录日均奶量<InfoPopover content={<>
          <strong>记录日均奶量</strong>
          <p>范围内有喂奶记录的 {activeDays} 天的平均奶量，{averageExcludesToday ? '排除今天' : '包含今天已记录的数据'}。无记录的日期不按零计算；有记录不代表当天记录完整。</p>
        </>} /></span>
        <strong>{activeDays ? dailyMilkDisplay.amount : '—'}</strong><small>{activeDays ? dailyMilkDisplay.unit : ''}</small>
        {comparison && <small className="trend-milk-change" title={averageComparisonDescription} aria-label={`${dailyMilkChange}。${averageComparisonDescription}`}>{dailyMilkChange}</small>}
      </div>
      <div>
        <span>平均记录间隔<InfoPopover content={<>
          <strong>平均记录间隔</strong>
          <p>范围内{averageExcludesToday ? '今天之前' : ''}相邻喂奶记录的平均时间，包含夜间及可能漏记的时段。不足两条记录时显示“—”。</p>
        </>} /></span>
        <strong>{scopeGap === null ? '—' : scopeGap.toFixed(1)}</strong><small>小时</small>
        {comparison && <small className="trend-milk-change" title={averageComparisonDescription} aria-label={`${gapChange}。${averageComparisonDescription}`}>{gapChange}</small>}
      </div>
    </section>
    {mode === 'total' && <section className={`trend-total-details${careBreakdownOpen ? ' expanded' : ''}`} aria-label="累计分类数据"><div title={`${activeSummary.breast} mL`}><span>母乳</span><b>{breastDisplay.amount}</b><small>{breastDisplay.unit}</small></div><div title={`${activeSummary.formula} mL`}><span>奶粉</span><b>{formulaDisplay.amount}</b><small>{formulaDisplay.unit}</small></div><div><span>排便</span><b>{activeSummary.bowel}</b><small>次</small></div><button type="button" className="trend-care-total" aria-expanded={careBreakdownOpen} aria-controls="trend-care-breakdown" onClick={() => setCareBreakdownOpen(value => !value)}><span className="trend-care-label">护理<ChevronDown aria-hidden="true" /></span><b>{activeSummary.supplements}</b><small>次</small></button>{careBreakdownOpen && <div className="trend-care-breakdown" id="trend-care-breakdown"><div className="trend-care-breakdown-head"><b>项目明细</b><small>合计 {activeSummary.supplements} 次</small></div>{careBreakdown.length ? <ul>{careBreakdown.map(item => <li key={item.name}><span>{item.name}</span><b>{item.count}<small>次</small></b></li>)}</ul> : <p>暂无护理项目</p>}</div>}</section>}
    <section className="chart-card"><div className="section-title"><h2>{chartTitle}</h2><div className="legend"><i className="formula" />奶粉<i className="breast" />母乳</div></div><div className="bar-chart" style={{ gridTemplateColumns: `repeat(${Math.max(1, chartData.length)}, minmax(30px, 1fr))` }}>{chartData.map(item => { const hasFeedingRecord = item.feeds > 0; const bucketMilk = item.breast + item.formula; const bucketDisplay = formatMilkVolume(bucketMilk); const bucketLabel = bucketDisplay.unit === 'L' ? `${bucketDisplay.amount} L` : `${bucketDisplay.amount}`; return <div className={`bar-day ${hasFeedingRecord ? '' : 'no-data'}`} key={item.key} aria-label={hasFeedingRecord ? `${item.label}，母乳${item.breast} mL，奶粉${item.formula} mL` : `${item.label}，无喂奶记录`}><div className="bar-value" title={hasFeedingRecord ? `${bucketMilk} mL` : undefined}>{hasFeedingRecord ? bucketLabel : '—'}</div><div className="bar-track"><i className="formula" style={{ height: `${item.formula / maxMilk * 100}%` }} /><i className="breast" style={{ height: `${item.breast / maxMilk * 100}%` }} /></div><span>{item.axis}</span></div>; })}</div><details className="chart-details"><summary>{detailLabel}</summary><div className="chart-values">{detailData.map(item => { const breast = formatMilkVolume(item.breast); const formula = formatMilkVolume(item.formula); return <div key={item.key}><time>{item.label}</time><span title={`${item.formula} mL`}>奶粉 {formula.amount} {formula.unit}</span><span title={`${item.breast} mL`}>母乳 {breast.amount} {breast.unit}</span></div>; })}</div></details></section>
    <FeedingRhythmChart records={records} mode={mode} weekStarts={weekStarts} />
    {mealHistory.length > 0 && <SolidFoodTrends
      history={mealHistory}
      selected={scopeSummary.meals}
      mode={mode}
      buckets={mode === 'total' ? aggregated.mealMonths : buckets}
    />}
    <section className="rhythm-list"><div className="section-title"><h2>{mode === 'seven' ? '次数概览' : mode === 'month' ? '每周次数' : '月度次数'}</h2><span>横向对比</span></div><div className="rhythm-matrix-wrap"><table className="rhythm-matrix"><thead><tr><th scope="col">项目</th>{buckets.map(item => <th scope="col" key={item.key}>{mode === 'seven' ? <><b>{Number(item.key.slice(5, 7))}/{Number(item.key.slice(8, 10))}</b><small>{item.axis}</small></> : item.label}</th>)}</tr></thead><tbody>{countRows.map(row => { const total = row.values.reduce((sum, value) => sum + value, 0); return <tr key={row.name}><th scope="row"><b>{row.name}</b><small>合计 {total}</small></th>{row.values.map((value, index) => <td className={value ? '' : 'zero'} key={buckets[index].key}>{value}</td>)}</tr>; })}</tbody></table></div></section>
  </div>;
}
