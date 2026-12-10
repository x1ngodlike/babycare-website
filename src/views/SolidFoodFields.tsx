import { useSolidFoodPresets } from '../hooks/useSolidFoodPresets';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { api } from '../api';
import { DateTimeField } from '../DateField';
import { solidFoodUnits, solidFoodUnitLabels, type SolidFoodMeal } from '../../shared/solid-food';

export function SolidFoodFields({ meal, showRecent, onChange }: {
  meal: SolidFoodMeal;
  showRecent: boolean;
  onChange(value: SolidFoodMeal | ((current: SolidFoodMeal) => SolidFoodMeal)): void;
}) {
  const { presets, loaded, busy, error, updatePresets } = useSolidFoodPresets();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [visibleCount, setVisibleCount] = useState<number | null>(null);
  const [hasTruncatedName, setHasTruncatedName] = useState(false);
  const previewRow = useRef<HTMLDivElement>(null);
  const choicesId = useId();

  useEffect(() => {
    if (!showRecent) return;
    let active = true;
    api.recentSolidFoods().then(names => { if (active) setRecent(names); }).catch(() => {});
    return () => { active = false; };
  }, [showRecent]);

  useLayoutEffect(() => {
    const row = previewRow.current;
    if (!row) return;
    const buttons = [...row.querySelectorAll('button')];
    const measure = () => {
      const right = row.getBoundingClientRect().right;
      const firstClipped = buttons.findIndex(button => button.getBoundingClientRect().right > right + 0.5);
      const count = firstClipped < 0 ? buttons.length : firstClipped;
      setVisibleCount(count);
      setHasTruncatedName(buttons.slice(0, count).some(button => button.scrollWidth > button.clientWidth));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    buttons.forEach(button => observer.observe(button));
    return () => observer.disconnect();
  }, [expanded, meal.foods, presets, recent, showRecent]);

  const matchingPreset = presets.find(preset => preset.name.toLowerCase() === name.trim().toLowerCase());

  async function addFood() {
    const food = matchingPreset?.name ?? name.trim();
    if (!loaded || busy || !food || meal.foods.length >= 10) return;
    if (!matchingPreset || matchingPreset.hidden) {
      const saved = await updatePresets(() => matchingPreset
        ? api.updateSolidFoodPreset(food, { hidden: false })
        : api.addSolidFoodPreset(food));
      if (!saved) return;
    }
    onChange(current => {
      if (current.foods.length >= 10 || current.foods.some(item => item.toLowerCase() === food.toLowerCase())) return current;
      return { ...current, foods: [...current.foods, food] };
    });
    setExpanded(true);
    setName('');
    setAdding(false);
  }

  const selected = new Set(meal.foods.map(food => food.toLowerCase()));
  const visibleNames = presets.filter(preset => !preset.hidden).map(preset => preset.name);
  const visibleKeys = new Set(visibleNames.map(food => food.toLowerCase()));
  const recentFoods = showRecent ? recent.filter(food => visibleKeys.has(food.toLowerCase())) : [];
  const recentKeys = new Set(recentFoods.map(food => food.toLowerCase()));
  const otherFoods = visibleNames.filter(food => !recentKeys.has(food.toLowerCase()));
  otherFoods.push(...meal.foods.filter(food => !visibleKeys.has(food.toLowerCase())));
  const previewFoods = [...recentFoods, ...otherFoods];
  if (!showRecent) previewFoods.sort((a, b) => Number(selected.has(b.toLowerCase())) - Number(selected.has(a.toLowerCase())));
  const remainingFoods = previewFoods.slice(visibleCount ?? previewFoods.length);
  const remainingRecent = remainingFoods.filter(food => recentKeys.has(food.toLowerCase()));
  const remainingOther = remainingFoods.filter(food => !recentKeys.has(food.toLowerCase()));
  const canToggle = expanded || hasTruncatedName || remainingFoods.length > 0;

  function renderFoodChoices(foods: string[], preview = false) {
    return <div className={`choice-group solid-food-choices${preview ? ' solid-food-choices-preview' : ''}`} ref={preview ? previewRow : undefined}>
      {foods.map((food, index) => {
        const key = food.toLowerCase();
        const checked = selected.has(key);
        const clipped = preview && visibleCount !== null && index >= visibleCount;
        return <button type="button" key={key} aria-pressed={checked} aria-hidden={clipped || undefined} className={checked ? 'selected' : ''} disabled={clipped || busy || (!checked && meal.foods.length >= 10)} onClick={() => {
          const foods = checked ? meal.foods.filter(item => item.toLowerCase() !== key) : [...meal.foods, food];
          onChange({ ...meal, foods });
        }}>{checked && <span aria-hidden="true">✓ </span>}{food}</button>;
      })}
    </div>;
  }

  const observation = meal.observation;
  return <>
    <fieldset className="solid-food-choice-field">
      <legend>吃了什么（必填）</legend>
      <div className="solid-food-preset-heading">
        <small>已选 {meal.foods.length}/10</small>
        <button className="text-button" type="button" aria-expanded={adding} disabled={busy || meal.foods.length >= 10} onClick={() => setAdding(value => !value)}>{adding ? '取消新增' : '＋ 新增食物'}</button>
      </div>
      {adding && <div className="solid-food-input">
        <input aria-label="食物名称" maxLength={30} placeholder="输入新食物名称" disabled={busy} value={name} onChange={event => setName(event.target.value)} onKeyDown={event => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          void addFood();
        }} />
        <button className="btn secondary" type="button" disabled={!loaded || busy || !name.trim() || meal.foods.length >= 10} onClick={() => void addFood()}>{matchingPreset?.hidden ? '恢复并选中' : matchingPreset ? '直接选中' : '添加并选中'}</button>
      </div>}
      {previewFoods.length > 0 ? <div className="solid-food-choice-list">
        <div className={`solid-food-first-row${expanded ? ' solid-food-first-row-expanded' : ''}`}>
          {renderFoodChoices(previewFoods, true)}
          <button className="solid-food-expand" type="button" disabled={!canToggle} aria-label={expanded ? '收起' : '展开全部'} aria-controls={choicesId} aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
            <ChevronDown size={18} aria-hidden="true" />
          </button>
        </div>
        <div id={choicesId} hidden={!expanded}>
          {expanded && remainingRecent.length > 0 && <div className="solid-food-choice-section" role="group" aria-label="最近选过">
            <small>最近选过</small>
            {renderFoodChoices(remainingRecent)}
          </div>}
          {expanded && remainingOther.length > 0 && <div className="solid-food-choice-section" role="group" aria-label={recentFoods.length ? '其他食物' : '可选食物'}>
            {recentFoods.length > 0 && <small>其他食物</small>}
            {renderFoodChoices(remainingOther)}
          </div>}
        </div>
      </div> : <small>暂无可选食物，可点「新增食物」。</small>}
      {error && <p className="error-text" role="alert">{error}</p>}
    </fieldset>
    <div className="input-pair">
      <label>实际吃下的量（选填）
        <input aria-label="实际吃下的量" type="number" inputMode="decimal" min="0" max="9999" step="any" placeholder="填写食量" value={meal.amount?.value ?? ''} onChange={event => onChange({
          ...meal, amount: event.target.value === '' ? null : { value: Number(event.target.value), unit: meal.amount?.unit ?? 'g' }
        })} />
      </label>
      <label>单位
        <select aria-label="单位" disabled={!meal.amount} value={meal.amount?.unit ?? 'g'} onChange={event => {
          if (meal.amount) onChange({ ...meal, amount: { ...meal.amount, unit: event.target.value as NonNullable<SolidFoodMeal['amount']>['unit'] } });
        }}>{solidFoodUnits.map(unit => <option key={unit} value={unit}>{solidFoodUnitLabels[unit]}</option>)}</select>
      </label>
    </div>
    {observation ? <fieldset className="solid-food-observation">
      <legend>吃后观察</legend>
      <DateTimeField label="观察时间" value={observation.occurredAt} max={new Date(Date.now() + 10 * 60_000).toISOString()} onChange={occurredAt => onChange({ ...meal, observation: { ...observation, occurredAt } })} />
      <label>观察描述<textarea rows={2} maxLength={200} placeholder="记录实际看到的情况" value={observation.description} onChange={event => onChange({ ...meal, observation: { ...observation, description: event.target.value } })} /></label>
      <button type="button" className="text-button" onClick={() => onChange({ ...meal, observation: null })}>移除观察</button>
    </fieldset> : <button type="button" className="btn secondary" onClick={() => onChange({ ...meal, observation: { occurredAt: new Date().toISOString(), description: '' } })}>＋ 添加吃后观察（选填）</button>}
  </>;
}
