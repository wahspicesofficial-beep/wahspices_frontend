import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import api from '@/services/api';
import { normalizeList, minPrice } from '@/utils/product';

/** Value that settles `delay` ms after the last change (typing → one request per pause, not per key). */
export function useDebounced(value, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

const ROW_H = 'h-14';   // every state (loading / results / empty) uses the same row height → the panel never jumps

/**
 * Live product suggestions under the header search box.
 * Debounced 300 ms, at least 2 characters, stale responses cancelled (AbortController), max 6 results.
 */
export default function SearchSuggestions({ query, onPick }) {
  const q = useDebounced(query.trim(), 300);
  const [state, setState] = useState({ q: '', items: [], loading: false, error: false });

  useEffect(() => {
    if (q.length < 2) { setState({ q, items: [], loading: false, error: false }); return undefined; }
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true, error: false }));
    api.get('/products', { params: { search: q, limit: 6, page: 1 }, signal: ctrl.signal })
      .then((r) => setState({ q, items: normalizeList(r.data?.data), loading: false, error: false }))
      .catch((e) => { if (e?.code !== 'ERR_CANCELED' && e?.name !== 'CanceledError') setState({ q, items: [], loading: false, error: true }); });
    return () => ctrl.abort();
  }, [q]);

  if (query.trim().length < 2) return null;
  const typing = query.trim() !== q;

  if (state.loading || (typing && state.items.length === 0)) {
    return (
      <ul className="mt-4 divide-y divide-gray-100" aria-busy="true" aria-label="Searching">
        {[0, 1, 2].map((i) => (
          <li key={i} className={`flex items-center gap-3 ${ROW_H}`}>
            <div className="sk w-10 h-10 rounded-lg flex-shrink-0" />
            <div className="flex-1 space-y-1.5"><div className="sk w-1/2 h-3.5" /><div className="sk w-16 h-3" /></div>
          </li>
        ))}
      </ul>
    );
  }

  if (state.error) return <p className="mt-4 text-sm text-gray-500 font-body">Couldn&apos;t load suggestions — press Search to see all results.</p>;

  if (state.items.length === 0) {
    return (
      <div className="mt-4 flex items-center gap-3 rounded-xl bg-brand-cream/60 px-4 py-3" role="status">
        <SearchX className="w-5 h-5 text-gray-400 flex-shrink-0" />
        <p className="text-sm text-gray-600 font-body">No spices match &ldquo;{q}&rdquo;. Try another name, like &ldquo;garam&rdquo; or &ldquo;haldi&rdquo;.</p>
      </div>
    );
  }

  return (
    <ul className="mt-4 divide-y divide-gray-100" aria-label="Suggested products">
      {state.items.map((p) => (
        <li key={p.id}>
          <Link to={`/product/${p.slug}`} onClick={onPick} className={`flex items-center gap-3 ${ROW_H} rounded-lg px-1 hover:bg-gray-50`}>
            {p.thumb
              ? <img src={p.thumb} alt="" width="40" height="40" loading="lazy" decoding="async" className="w-10 h-10 rounded-lg object-cover bg-gray-100 flex-shrink-0" />
              : <span className="w-10 h-10 rounded-lg bg-gray-100 flex-shrink-0" />}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-gray-800 font-body">{p.name}</span>
              <span className="block text-xs text-gray-500 font-body">from ₹{minPrice(p)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
