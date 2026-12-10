import { useRef, useState, type FormEvent } from 'react';
import { api } from '../../api';
import { useSolidFoodPresets } from '../../hooks/useSolidFoodPresets';
import { ActionMenu, confirmAction, SegmentedControl } from '../../ui';

export function SolidFoodPresetsCard() {
  const { presets, loaded, busy, error, updatePresets } = useSolidFoodPresets();
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'visible' | 'hidden'>('visible');
  const [order, setOrder] = useState<string[] | null>(null);
  const drag = useRef<{ name: string; original: string[]; pointerId: number } | null>(null);
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const sortList = useRef<HTMLUListElement>(null);
  const search = query.trim().toLowerCase();
  const visibleNames = presets.filter(preset => !preset.hidden).map(preset => preset.name);
  const foods = presets.filter(preset => preset.hidden === (view === 'hidden') && preset.name.toLowerCase().includes(search));

  function resetForm() {
    setName('');
    setEditing(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = name.trim();
    if (!loaded || busy || !next || next === editing) return;
    const saved = await updatePresets(() => editing ? api.updateSolidFoodPreset(editing, { name: next }) : api.addSolidFoodPreset(next));
    if (!saved) return;
    if (!editing) setView('visible');
    if (search && !next.toLowerCase().includes(search)) setQuery('');
    setMessage(editing ? '食物名称已更新。' : '食物已新增。');
    resetForm();
  }

  async function remove(food: string) {
    const confirmed = await confirmAction({
      title: `删除「${food}」预设？`,
      description: '所有家人的辅食选项都会更新。已保存的辅食记录仍保留原名称。',
      confirmLabel: '删除预设',
      danger: true,
    });
    if (!confirmed) return;
    const saved = await updatePresets(() => api.deleteSolidFoodPreset(food));
    if (!saved) return;
    if (editing === food) resetForm();
    setMessage(`已删除「${food}」。`);
  }

  async function updateVisibility(food: string, hidden: boolean) {
    if (!loaded || busy) return;
    const saved = await updatePresets(() => api.updateSolidFoodPreset(food, { hidden }));
    if (!saved) return;
    if (editing === food) resetForm();
    setMessage(`已${hidden ? '隐藏' : '恢复'}「${food}」。`);
  }

  function move(food: string, target: string) {
    setOrder(current => {
      if (!current || food === target) return current;
      const from = current.indexOf(food);
      const to = current.indexOf(target);
      if (from < 0 || to < 0) return current;
      const next = [...current];
      next.splice(from, 1);
      next.splice(to, 0, food);
      return next;
    });
  }

  async function saveOrder() {
    if (!order || busy || drag.current) return;
    const visible = order.values();
    const names = presets.map(preset => preset.hidden ? preset.name : visible.next().value ?? preset.name);
    if (await updatePresets(() => api.reorderSolidFoodPresets(names))) {
      setOrder(null);
      setMessage('预设顺序已保存。');
    }
  }

  if (order) return <section className="settings-card food-presets-card" aria-label="调整食物顺序">
    <p>拖动手柄或点上移、下移。保存后全家共用这个顺序。</p>
    <ul className="food-presets-list" ref={sortList} onPointerMove={event => {
      const state = drag.current;
      if (!state || event.pointerId !== state.pointerId) return;
      const row = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-sort-food]');
      if (row?.dataset.sortFood) move(state.name, row.dataset.sortFood);
    }} onPointerUp={event => {
      if (event.pointerId === drag.current?.pointerId) drag.current = null;
    }} onLostPointerCapture={event => {
      if (event.pointerId !== drag.current?.pointerId) return;
      setOrder(drag.current.original);
      drag.current = null;
    }}>
      {order.map((food, index) => <li key={food} data-sort-food={food} className="food-presets-sort-row">
        <button type="button" className="btn secondary food-presets-drag" aria-label={`拖动 ${food}`} tabIndex={-1} disabled={busy} onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return;
          sortList.current?.setPointerCapture(event.pointerId);
          drag.current = { name: food, original: order, pointerId: event.pointerId };
        }}>≡</button>
        <span>{food}</span>
        <button type="button" className="btn secondary" aria-label={`上移 ${food}`} disabled={busy || index === 0} onClick={() => move(food, order[index - 1])}>上移</button>
        <button type="button" className="btn secondary" aria-label={`下移 ${food}`} disabled={busy || index === order.length - 1} onClick={() => move(food, order[index + 1])}>下移</button>
      </li>)}
    </ul>
    {error && <p className="error-text" role="alert">{error}</p>}
    <div className="food-presets-toolbar">
      <button type="button" className="btn primary" disabled={busy || order.every((food, index) => food === visibleNames[index])} onClick={() => void saveOrder()}>保存顺序</button>
      <button type="button" className="btn secondary" disabled={busy} onClick={() => { drag.current = null; setOrder(null); }}>取消排序</button>
    </div>
  </section>;

  return <section className="settings-card food-presets-card" aria-label="管理食物预设">
    <p>全家共用这些食物选项，记录辅食时可以直接点选。</p>
    <form className="food-presets-form" onSubmit={event => void save(event)}>
      <label>{editing ? '修改食物名称' : '新食物名称'}
        <input ref={input} maxLength={30} placeholder="例如：红薯泥" value={name} disabled={busy} onChange={event => setName(event.target.value)} />
      </label>
      <button type="submit" className="btn primary" disabled={!loaded || busy || !name.trim() || name.trim() === editing}>{editing ? '保存改名' : '新增食物'}</button>
      {editing && <button type="button" className="btn secondary" disabled={busy} onClick={resetForm}>取消</button>}
    </form>
    <label>搜索食物
      <input type="search" placeholder="输入食物名称" value={query} onChange={event => setQuery(event.target.value)} />
    </label>
    <div className="food-presets-toolbar">
      <SegmentedControl<'visible' | 'hidden'> label="食物显示状态" value={view} options={[{ value: 'visible', label: '显示中' }, { value: 'hidden', label: '已隐藏' }]} onChange={setView} />
      {view === 'visible' && <button type="button" className="btn secondary" disabled={!loaded || busy || visibleNames.length < 2} onClick={() => setOrder(visibleNames)}>排序</button>}
    </div>
    {error && <p className="error-text" role="alert">{error}</p>}
    {message && !error && <p role="status">{message}</p>}
    {foods.length > 0 ? <ul className="food-presets-list">
      {foods.map(({ name: food, hidden }) => <li key={food}>
        <span>{food}</span>
        {loaded && !busy && <ActionMenu label={`${food}更多操作`} items={[
          { label: hidden ? '恢复显示' : '隐藏', onSelect: () => updateVisibility(food, !hidden) },
          { label: '改名', onSelect: () => {
            setEditing(food);
            setName(food);
            input.current?.focus();
            input.current?.scrollIntoView({ block: 'nearest' });
          } },
          { label: '删除', danger: true, onSelect: () => remove(food) },
        ]} />}
      </li>)}
    </ul> : <p>{search ? '没有找到匹配的食物。' : view === 'hidden' ? '暂无隐藏的食物。' : '暂无可选食物。'}</p>}
  </section>;
}
