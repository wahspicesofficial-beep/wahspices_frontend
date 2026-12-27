// Field Sales — areas (beats), salesperson scope and performance reports.
//   • Admin / partner (role has "Field Sales — all salespeople" or Super Admin): manage areas, assign salespeople,
//     see everyone's orders and the performance report.
//   • Salesperson (Field Sales only): own areas' shops, own orders, own performance.
// API: /api/admin/sales/areas (+ /me, /salespeople, /performance).
import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { BarChart3, Edit2, MapPin, Plus, Trash2, TrendingUp, Users } from 'lucide-react';
import api from '@/services/api';
import AdminModal from '@/admin/components/AdminModal';
import {
  Badge, Button, Card, DialogPanel, EmptyState, Field, IconButton, Segmented, Stat, Toolbar,
} from '@/admin/ui';

const inp = 'input-field';
const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const apiErr = (e, f) => e?.response?.data?.error?.message || f;

/** Caller's scope ({ manageAll, isSalesperson, areas }) + the salesperson list (managers only). */
export function useFieldSalesScope() {
  const [scope, setScope] = useState(null);
  const [salespeople, setSalespeople] = useState([]);
  const reload = useCallback(async () => {
    try {
      const me = (await api.get('/admin/sales/areas/me')).data?.data;
      setScope(me);
      if (me?.manageAll) setSalespeople((await api.get('/admin/sales/areas/salespeople')).data?.data || []);
    } catch { setScope({ manageAll: true, isSalesperson: false, areas: [] }); }   // the API still enforces the real scope
  }, []);
  useEffect(() => { reload(); }, [reload]);
  return { scope, salespeople, reload };
}

/* ── Areas tab (managers) ─────────────────────────────────────────────── */
export function AreasPanel({ salespeople, onChanged }) {
  const [items, setItems] = useState(null);
  const [edit, setEdit] = useState(null);   // null | {} (new) | area
  const load = useCallback(async () => {
    try { setItems((await api.get('/admin/sales/areas')).data?.data?.items || []); }
    catch (e) { toast.error(apiErr(e, 'Failed to load areas')); setItems([]); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const remove = async (a) => {
    if (!window.confirm(`Delete area ${a.name}?`)) return;
    try { const r = await api.delete(`/admin/sales/areas/${a.id}`); toast.success(r.data?.message || 'Area deleted'); load(); onChanged?.(); }
    catch (e) { toast.error(apiErr(e, 'Could not delete area')); }
  };

  return (
    <Card>
      <div className="p-3">
        <Toolbar>
          <p className="text-[13px] text-[color:var(--text-muted)]">Each shop belongs to one area. A salesperson sees and takes orders only for shops in their areas.</p>
          <Button className="ml-auto" onClick={() => setEdit({})}><Plus className="size-4" /> Add area</Button>
        </Toolbar>
        {items === null ? <p className="p-6 text-center text-[color:var(--text-muted)]">Loading…</p>
          : items.length === 0 ? <EmptyState icon={MapPin} title="No areas yet">Create areas (beats) like “Varachha” or “Adajan–Pal” and assign salespeople.</EmptyState>
          : (
            <div className="overflow-x-auto">
              <table>
                <thead><tr><th className="text-left">Area</th><th className="text-left">Salespeople</th><th className="text-right">Shops</th><th className="text-right">Orders</th><th className="text-right">Order value</th><th className="text-left">Status</th><th /></tr></thead>
                <tbody>
                  {items.map((a) => (
                    <tr key={a.id}>
                      <td><div className="font-bold">{a.name}</div><div className="text-[12px] text-[color:var(--text-muted)]">{[a.code, a.city].filter(Boolean).join(' · ') || '—'}</div></td>
                      <td>{a.salespeople?.length ? a.salespeople.map((s) => <Badge key={s.id} tone="primary" className="mr-1">{s.name}</Badge>) : <span className="text-[color:var(--warning)]">Not assigned</span>}</td>
                      <td className="text-right">{a.shopCount}</td>
                      <td className="text-right">{a.orderCount}</td>
                      <td className="text-right font-bold">{inr(a.orderValue)}</td>
                      <td><Badge tone={a.isActive ? 'success' : 'neutral'}>{a.isActive ? 'Active' : 'Inactive'}</Badge></td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <IconButton label="Edit area" tone="primary" onClick={() => setEdit(a)}><Edit2 className="size-4" /></IconButton>
                          <IconButton label="Delete area" tone="danger" onClick={() => remove(a)}><Trash2 className="size-4" /></IconButton>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>
      {edit && <AreaModal area={edit.id ? edit : null} salespeople={salespeople} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); onChanged?.(); }} />}
    </Card>
  );
}

function AreaModal({ area, salespeople, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: area?.name || '', code: area?.code || '', city: area?.city || '', description: area?.description || '',
    isActive: area?.isActive ?? true, salespersonIds: area?.salespersonIds || [],
  });
  const [saving, setSaving] = useState(false);
  const f = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const toggle = (id) => f('salespersonIds', form.salespersonIds.includes(id) ? form.salespersonIds.filter((x) => x !== id) : [...form.salespersonIds, id]);
  const reps = salespeople.filter((s) => !s.isManager);

  const save = async () => {
    if (!form.name.trim()) { toast.error('Area name is required'); return; }
    setSaving(true);
    try {
      const body = { ...form, name: form.name.trim() };
      const r = area ? await api.put(`/admin/sales/areas/${area.id}`, body) : await api.post('/admin/sales/areas', body);
      toast.success(r.data?.message || 'Saved');
      onSaved();
    } catch (e) { toast.error(apiErr(e, 'Could not save area')); }
    setSaving(false);
  };

  return (
    <AdminModal onClose={onClose}>
      <DialogPanel title={area ? `Edit ${area.name}` : 'Add area'} onClose={onClose} width="max-w-lg"
        footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={saving}>Save</Button></>}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Area name" required className="col-span-2"><input className={inp} value={form.name} maxLength={100} onChange={(e) => f('name', e.target.value)} placeholder="e.g. Varachha" /></Field>
          <Field label="Code"><input className={inp} value={form.code} maxLength={30} onChange={(e) => f('code', e.target.value)} placeholder="e.g. SRT-VR" /></Field>
          <Field label="City"><input className={inp} value={form.city} maxLength={100} onChange={(e) => f('city', e.target.value)} /></Field>
          <Field label="Description" className="col-span-2"><input className={inp} value={form.description} maxLength={500} onChange={(e) => f('description', e.target.value)} /></Field>
          <Field label="Salespeople in this area" className="col-span-2">
            {reps.length === 0 ? (
              <p className="text-[12px] text-[color:var(--text-muted)]">No salespeople yet. Create an admin user whose role has <b>Field Sales</b> (without “all salespeople”) in Access Control.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {reps.map((s) => {
                  const on = form.salespersonIds.includes(s.id);
                  return (
                    <button key={s.id} type="button" onClick={() => toggle(s.id)}
                      className={`rounded-[6px] border px-3 py-1.5 text-[13px] ${on ? 'border-[color:var(--primary)] bg-[color:var(--primary-soft)] font-bold text-[color:var(--primary)]' : 'border-[color:var(--border)]'}`}>
                      {on ? '✓ ' : ''}{s.name}
                    </button>
                  );
                })}
              </div>
            )}
          </Field>
          <label className="col-span-2 flex items-center gap-2 text-[13px]"><input type="checkbox" checked={form.isActive} onChange={(e) => f('isActive', e.target.checked)} /> Active</label>
        </div>
      </DialogPanel>
    </AdminModal>
  );
}

/* ── Performance tab ─────────────────────────────────────────────────── */
const ymd = (d) => d.toISOString().slice(0, 10);
const RANGES = () => {
  const n = new Date();
  const fy = n.getMonth() >= 3 ? n.getFullYear() : n.getFullYear() - 1;
  return {
    today: { label: 'Today', from: ymd(n), to: ymd(n) },
    '7d': { label: '7 days', from: ymd(new Date(Date.now() - 6 * 864e5)), to: ymd(n) },
    month: { label: 'This month', from: ymd(new Date(n.getFullYear(), n.getMonth(), 1)), to: ymd(n) },
    last: { label: 'Last month', from: ymd(new Date(n.getFullYear(), n.getMonth() - 1, 1)), to: ymd(new Date(n.getFullYear(), n.getMonth(), 0)) },
    fy: { label: 'This FY', from: `${fy}-04-01`, to: ymd(n) },
  };
};

export function PerformancePanel({ scope, salespeople }) {
  const [range, setRange] = useState('month');
  const [sp, setSp] = useState('');
  const [area, setArea] = useState('');
  const [data, setData] = useState(null);
  const r = RANGES()[range];
  useEffect(() => {
    let alive = true;
    setData(null);
    api.get('/admin/sales/areas/performance', { params: { from: r.from, to: r.to, salespersonId: sp || undefined, areaId: area || undefined } })
      .then((res) => alive && setData(res.data?.data))
      .catch((e) => { toast.error(apiErr(e, 'Failed to load performance')); if (alive) setData({}); });
    return () => { alive = false; };
  }, [r.from, r.to, sp, area]);
  const t = data?.totals || {};
  const maxSp = useMemo(() => Math.max(1, ...(data?.bySalesperson || []).map((x) => x.value)), [data]);
  const maxDay = useMemo(() => Math.max(1, ...(data?.byDay || []).map((x) => x.value)), [data]);

  return (
    <div className="space-y-4">
      <Toolbar>
        <Segmented options={Object.entries(RANGES()).map(([value, x]) => ({ value, label: x.label }))} value={range} onChange={setRange} />
        {scope?.manageAll && (
          <>
            <select className={`${inp} !w-auto`} value={sp} onChange={(e) => setSp(e.target.value)}>
              <option value="">All salespeople</option>
              {salespeople.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select className={`${inp} !w-auto`} value={area} onChange={(e) => setArea(e.target.value)}>
              <option value="">All areas</option>
              {(scope.areas || []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </>
        )}
      </Toolbar>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Orders" value={data ? t.orders ?? 0 : '…'} icon={BarChart3} tone="primary" />
        <Stat label="Order value" value={data ? inr(t.value) : '…'} icon={TrendingUp} tone="success" />
        <Stat label="Shops ordered" value={data ? t.shops ?? 0 : '…'} icon={MapPin} />
        <Stat label="Avg order" value={data ? inr(t.avgOrder) : '…'} icon={Users} tone="info" hint={scope?.manageAll ? `${t.salespeople ?? 0} salespeople` : 'Your orders'} />
      </div>

      <Card title={scope?.manageAll ? 'By salesperson' : 'Your performance'}>
        {!data ? <p className="p-4 text-[color:var(--text-muted)]">Loading…</p> : (data.bySalesperson || []).length === 0 ? <EmptyState icon={BarChart3} title="No orders in this period" /> : (
          <div className="overflow-x-auto">
            <table>
              <thead><tr><th className="text-left">Salesperson</th><th className="text-right">Orders</th><th className="text-right">Delivered</th><th className="text-right">Shops</th><th className="text-left">Value</th><th className="text-right">Billed</th><th className="text-left">Last order</th></tr></thead>
              <tbody>
                {data.bySalesperson.map((x) => (
                  <tr key={`${x.salespersonId}-${x.name}`}>
                    <td className="font-bold">{x.name}{!x.salespersonId && <span className="ml-1 text-[11px] text-[color:var(--text-muted)]">(typed name)</span>}</td>
                    <td className="text-right">{x.orders}</td>
                    <td className="text-right">{x.delivered}</td>
                    <td className="text-right">{x.shops}</td>
                    <td className="min-w-[180px]"><div className="flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[color:var(--surface-hover)]"><div className="h-full rounded-full bg-[color:var(--primary)]" style={{ width: `${(x.value / maxSp) * 100}%` }} /></div><b>{inr(x.value)}</b></div></td>
                    <td className="text-right">{inr(x.billedValue)}</td>
                    <td>{fmtDate(x.lastOrderAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="By area">
          {(data?.byArea || []).length === 0 ? <p className="p-4 text-[13px] text-[color:var(--text-muted)]">No data</p> : (
            <div className="overflow-x-auto"><table><thead><tr><th className="text-left">Area</th><th className="text-right">Orders</th><th className="text-right">Shops</th><th className="text-right">Value</th></tr></thead>
              <tbody>{data.byArea.map((x) => <tr key={`${x.areaId}`}><td className="font-bold">{x.name}</td><td className="text-right">{x.orders}</td><td className="text-right">{x.shops}</td><td className="text-right font-bold">{inr(x.value)}</td></tr>)}</tbody></table></div>
          )}
        </Card>
        <Card title="Top shops">
          {(data?.topShops || []).length === 0 ? <p className="p-4 text-[13px] text-[color:var(--text-muted)]">No data</p> : (
            <div className="overflow-x-auto"><table><thead><tr><th className="text-left">Shop</th><th className="text-left">Area</th><th className="text-right">Orders</th><th className="text-right">Value</th></tr></thead>
              <tbody>{data.topShops.map((x) => <tr key={x.clientId}><td className="font-bold">{x.name}</td><td>{x.area || '—'}</td><td className="text-right">{x.orders}</td><td className="text-right font-bold">{inr(x.value)}</td></tr>)}</tbody></table></div>
          )}
        </Card>
      </div>

      {(data?.byDay || []).length > 1 && (
        <Card title="Day by day">
          <div className="flex h-36 items-end gap-1 p-3">
            {data.byDay.map((d) => (
              <div key={d.date} className="flex flex-1 flex-col items-center justify-end" title={`${fmtDate(d.date)} · ${d.orders} orders · ${inr(d.value)}`}>
                <div className="w-full rounded-t bg-[color:var(--primary)]" style={{ height: `${Math.max(3, (d.value / maxDay) * 100)}%` }} />
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
