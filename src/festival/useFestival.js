import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useSiteContent } from '@/content/useSiteContent';
import { resolveFestival } from '@/festival/festivals';

const PREVIEW_KEY = 'wah-festival-preview';

/** ?festival=newyear previews a theme for this tab (kept while browsing); ?festival=off ends the preview. */
function readPreview(search) {
  let value = null;
  try {
    const q = new URLSearchParams(search).get('festival');
    if (q !== null) {
      const v = q.trim().toLowerCase();
      if (v === '' || v === 'none' || v === 'clear') sessionStorage.removeItem(PREVIEW_KEY);
      else sessionStorage.setItem(PREVIEW_KEY, v);
    }
    value = sessionStorage.getItem(PREVIEW_KEY);
  } catch { /* storage blocked — preview only works on the page that has the query */
    value = new URLSearchParams(search).get('festival');
  }
  return /^[a-z-]{2,30}$/.test(value || '') ? value : null;
}

/** The festival theme to show now (or null): saved admin setting, or a preview from the URL. */
export default function useFestival() {
  const { search } = useLocation();
  const { block } = useSiteContent();
  const cfgKey = JSON.stringify(block('festival') || {});   // block() returns a fresh object each render
  const preview = readPreview(search);
  return useMemo(() => resolveFestival(JSON.parse(cfgKey), preview), [cfgKey, preview]);
}
