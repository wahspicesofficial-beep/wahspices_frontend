// Mandi Price Tracker — live agri-mandi prices from data.gov.in, proxied through /api/admin/mandi (key stored server-side).
import { useState, useEffect, useCallback, useMemo } from 'react';
import { KeyRound, Search, TrendingUp } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/services/api';
import { PageHeader, Card, Button, Badge, EmptyState } from '@/admin/ui';

const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'NCT of Delhi', 'Nagaland', 'Odisha', 'Pondicherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
const SPICES = ['Ajwan', 'Bay leaf(Tejpatta)', 'Black pepper', 'Cardamoms', 'Cinamon(Dalchini)', 'Cloves', 'Corriander seed', 'Cummin Seed(Jeera)', 'Dry Chillies', 'Garlic', 'Ginger(Dry)', 'Mace', 'Methi Seeds', 'Mustard', 'Nutmeg', 'Saffron', 'Sesamum(Sesame,Gingelly,Til)', 'Soanf', 'Suva(Dill Seed)', 'Turmeric'];
const inr = (n) => (n || n === 0 ? '₹' + Number(n).toLocaleString('en-IN') : '—');

const query = async (resource, params) => {
  const res = await api.get('/admin/mandi/query', { params: { resource, ...params } });
  return res.data || {};  // raw data.gov.in JSON { records, total }
};

export default function AdminMandi() {
  return (
    <div className="space-y-4">
      <PageHeader title="Mandi Price Tracker" description="Live agricultural mandi prices from data.gov.in" />
      <KeyCard />
      <Tracker />
    </div>
  );
}

function KeyCard() {
  const [key, setKey] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get('/admin/mandi/key').then((r) => setKey(r.data?.data?.key || '')).catch(() => {}); }, []);
  const save = async () => {
    setBusy(true);
    try { await api.put('/admin/mandi/key', { key: key.trim() }); toast.success('API key saved'); setOpen(false); }
    catch (e) { toast.error(e.response?.data?.error?.message || 'Could not save the key'); }
    finally { setBusy(false); }
  };
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-3">
        <KeyRound className="h-4 w-4 text-[color:var(--text-muted)]" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium">data.gov.in API key</div>
          <div className="truncate text-xs text-[color:var(--text-muted)]">{open ? 'Editing…' : (key ? key.slice(0, 6) + '••••••••' + key.slice(-4) : 'Not set')}</div>
        </div>
        {!open
          ? <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>Change</Button>
          : (
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="Paste data.gov.in API key"
                className="flex-1 rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-green-500 focus:outline-none sm:w-80" />
              <Button size="sm" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
            </div>
          )}
      </div>
      <p className="mt-2 text-xs text-[color:var(--text-muted)]">Get a free key at data.gov.in → My Account → APIs. Stored on the server and shared by the web & mobile admin.</p>
    </Card>
  );
}

function Tracker() {
  const [state, setState] = useState('Gujarat');
  const [district, setDistrict] = useState('');
  const [commodity, setCommodity] = useState('');
  const [market, setMarket] = useState('');
  const [stateRows, setStateRows] = useState([]);   // current-day records for the whole state (to build dropdowns)
  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);

  // Load the state's current records once (to populate district / commodity / market dropdowns).
  const loadState = useCallback(async (st) => {
    setErr(null); setStateRows([]); setDistrict(''); setCommodity(''); setMarket('');
    if (!st) return;
    try {
      const j = await query('current', { 'filters[state.keyword]': st, limit: 4000 });
      setStateRows(j.records || []);
      if (!(j.records || []).length) setErr('No current-day data for this state (markets may be closed). You can still pick a commodity and search history.');
    } catch (e) { setErr(e.response?.data?.error?.message || 'Could not reach data.gov.in. Check the API key.'); }
  }, []);
  useEffect(() => { loadState(state); }, [state, loadState]);

  const districts = useMemo(() => [...new Set(stateRows.map((r) => r.district).filter(Boolean))].sort(), [stateRows]);
  const commodities = useMemo(() => {
    const list = [...new Set(stateRows.filter((r) => !district || r.district === district).map((r) => r.commodity).filter(Boolean))].sort();
    return list.length ? list : SPICES;
  }, [stateRows, district]);
  const markets = useMemo(() => [...new Set(stateRows.filter((r) => (!district || r.district === district)).map((r) => r.market).filter(Boolean))].sort(), [stateRows, district]);

  const search = useCallback(async () => {
    if (!state || !district || !commodity) { toast.error('Select state, district and commodity'); return; }
    setLoading(true); setErr(null); setRows(null);
    try {
      const params = { 'filters[state.keyword]': state, 'filters[district]': district, 'filters[commodity]': commodity, limit: 200 };
      if (market) params['filters[market]'] = market;
      const j = await query('current', params);
      setRows(j.records || []);
      if (!(j.records || []).length) setErr('No current prices for this combination today. Try another market/date.');
    } catch (e) { setErr(e.response?.data?.error?.message || 'Could not load prices'); setRows([]); }
    finally { setLoading(false); }
  }, [state, district, commodity, market]);

  const avg = useMemo(() => {
    const vals = (rows || []).map((r) => Number(r.modal_price)).filter((n) => n > 0);
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  }, [rows]);

  const Select = ({ value, onChange, options, placeholder, disabled }) => (
    <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}
      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none disabled:bg-gray-100">
      <option value="">{placeholder}</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );

  return (
    <Card className="space-y-4 p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Select value={state} onChange={setState} options={STATES} placeholder="— State —" />
        <Select value={district} onChange={setDistrict} options={districts} placeholder="— District —" disabled={!districts.length} />
        <Select value={commodity} onChange={setCommodity} options={commodities} placeholder="— Commodity —" />
        <Select value={market} onChange={setMarket} options={markets} placeholder="All markets" disabled={!markets.length} />
      </div>
      <div className="flex items-center gap-2">
        <Button onClick={search} disabled={loading}><Search className="h-4 w-4" /> {loading ? 'Loading…' : 'Show prices'}</Button>
        {avg != null && <Badge tone="success"><TrendingUp className="h-3 w-3" /> Avg modal ₹{avg.toLocaleString('en-IN')}/quintal</Badge>}
      </div>

      {err && <div className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">{err}</div>}

      {rows === null ? null : rows.length === 0 ? (
        <EmptyState title="No prices" />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr><th className="p-2">Market</th><th className="p-2">Variety</th><th className="p-2">Grade</th><th className="p-2 text-right">Min</th><th className="p-2 text-right">Max</th><th className="p-2 text-right">Modal</th><th className="p-2">Date</th></tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r, i) => (
                <tr key={i} className="hover:bg-gray-50">
                  <td className="p-2 font-medium">{r.market}</td>
                  <td className="p-2">{r.variety || '—'}</td>
                  <td className="p-2">{r.grade || '—'}</td>
                  <td className="p-2 text-right">{inr(r.min_price)}</td>
                  <td className="p-2 text-right">{inr(r.max_price)}</td>
                  <td className="p-2 text-right font-semibold text-green-700">{inr(r.modal_price)}</td>
                  <td className="p-2 text-gray-500">{r.arrival_date || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-[color:var(--text-muted)]">Prices are ₹ per quintal (100 kg), from data.gov.in agmarknet. Today's data appears after markets report (usually afternoon).</p>
    </Card>
  );
}
