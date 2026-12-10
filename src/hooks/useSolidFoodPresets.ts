import { useEffect, useState } from 'react';
import { defaultSolidFoodPresets, type SolidFoodPreset } from '../../shared/solid-food';
import { api } from '../api';

const presetCacheKey = 'babycare:solid-food-presets';

function readCachedPresets(): SolidFoodPreset[] {
  try {
    const cached: unknown = JSON.parse(localStorage.getItem(presetCacheKey) ?? 'null');
    if (Array.isArray(cached) && cached.every(entry =>
      typeof entry === 'string' || (typeof entry?.name === 'string' && typeof entry.hidden === 'boolean')
    )) return cached.map(entry => typeof entry === 'string' ? { name: entry, hidden: false } : entry);
  } catch { /* cache is optional */ }
  return defaultSolidFoodPresets.map(name => ({ name, hidden: false }));
}

function cachePresets(names: SolidFoodPreset[]) {
  try { localStorage.setItem(presetCacheKey, JSON.stringify(names)); } catch { /* cache is optional */ }
}

export function useSolidFoodPresets() {
  const [presets, setPresets] = useState(readCachedPresets);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    api.solidFoodPresets().then(names => {
      if (!active) return;
      cachePresets(names);
      setPresets(names);
      setLoaded(true);
    }).catch(() => {
      if (active) setError('暂时无法同步预设，当前显示本机已有的食物。');
    });
    return () => { active = false; };
  }, []);

  async function updatePresets(action: () => Promise<SolidFoodPreset[]>) {
    setBusy(true);
    setError('');
    try {
      const names = await action();
      cachePresets(names);
      setPresets(names);
      return names;
    } catch (err) {
      setError(err instanceof Error ? err.message : '食物预设保存失败');
      return null;
    } finally { setBusy(false); }
  }

  return { presets, busy, error, loaded, updatePresets };
}
