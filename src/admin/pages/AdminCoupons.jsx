// Coupons — create/edit every kind of coupon (welcome, festival, free-delivery, selected-customers, user-wise,
// one-time-per-user) and see who used each. Coupons are consumed only on a completed order.
import { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, Users, BarChart3 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/services/api';
import { PageHeader, Card, Button, Badge, EmptyState, DialogPanel } from '@/admin/ui';

const money = (n) => (n || n === 0 ? '₹' + Number(n).toLocaleString('en-IN') : '—');
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN') : '—');
const discountText = (c) => {
  const p = [];
  if (c.discountValue > 0) p.push(c.discountType === 'percentage' ? `${c.discountValue}%` : money(c.discountValue));
  if (c.freeDelivery) p.push('Free delivery');
  return p.join(' + ') || '—';
};

export default function AdminCoupons() {
  const [rows, setRows] = useState(null);
  const [edit, setEdit] = useState(null);   // coupon object (or {} for new)
  const [usage, setUsage] = useState(null);

  const load = useCallback(async () => {
    try { const r = await api.get('/admin/coupons'); setRows(r.data?.data || []); }
    catch (e) { toast.error(e.response?.data?.error?.message || 'Failed to load coupons'); setRows([]); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const del = async (c) => {
    if (!window.confirm(`Delete coupon ${c.code}?`)) return;
    try { await api.delete(`/admin/coupons/${c.id}`); toast.success('Coupon deleted'); load(); }
    catch (e) { toast.error(e.response?.data?.error?.message || 'Failed'); }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Coupons" description="Offers & discount codes — welcome, festival, free delivery, targeted, one-time"
        actions={<Button onClick={() => setEdit({})}><Plus className="h-4 w-4" /> New coupon</Button>} />
      {!rows ? <Card className="p-6 text-sm text-gray-500">Loading…</Card>
        : rows.length === 0 ? <EmptyState title="No coupons yet">Create your first offer.</EmptyState>
          : (
            <Card className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                  <tr><th className="p-3">Code</th><th className="p-3">Discount</th><th className="p-3">Kind</th><th className="p-3">Audience</th><th className="p-3">Usage</th><th className="p-3">Validity</th><th className="p-3"></th></tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((c) => (
                    <tr key={c.id} className={`hover:bg-gray-50 ${!c.isActive ? 'opacity-50' : ''}`}>
                      <td className="p-3"><span className="font-mono font-semibold">{c.code}</span>{c.minCartValue ? <div className="text-xs text-gray-500">min {money(c.minCartValue)}</div> : null}</td>
                      <td className="p-3">{discountText(c)}{c.maxDiscount ? <div className="text-xs text-gray-500">up to {money(c.maxDiscount)}</div> : null}</td>
                      <td className="p-3"><Badge tone={c.kind === 'welcome' ? 'info' : c.kind === 'festival' ? 'warning' : 'neutral'}>{c.kind}</Badge>{c.firstOrderOnly ? <div className="text-xs text-gray-500">first order</div> : null}</td>
                      <td className="p-3">{c.audienceType === 'selected' ? <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" />{c.targeted} selected</span> : 'All'}</td>
                      <td className="p-3">{c.redemptions}{c.maxUses ? ` / ${c.maxUses}` : ''} used{c.perUserLimit ? <div className="text-xs text-gray-500">{c.perUserLimit}×/user</div> : null}</td>
                      <td className="p-3 text-xs text-gray-500">{c.startsAt ? `${fmtDate(c.startsAt)} → ` : ''}{c.expiresAt ? fmtDate(c.expiresAt) : 'No expiry'}</td>
                      <td className="p-3"><div className="flex justify-end gap-1">
                        <Button size="sm" variant="secondary" onClick={() => setUsage(c)}><BarChart3 className="h-3.5 w-3.5" /></Button>
                        <Button size="sm" variant="secondary" onClick={() => setEdit(c)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="sm" variant="danger" onClick={() => del(c)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
      {edit && <CouponForm coupon={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
      {usage && <UsageModal coupon={usage} onClose={() => setUsage(null)} />}
    </div>
  );
}

const T = ({ label, children }) => <label className="block"><span className="mb-1 block text-xs font-medium text-gray-600">{label}</span>{children}</label>;
const inputCls = 'w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none';

function CouponForm({ coupon, onClose, onSaved }) {
  const isNew = !coupon.id;
  const [f, setF] = useState({
    code: '', discountType: 'percentage', discountValue: '', minCartValue: '', maxDiscount: '',
    kind: 'general', description: '', freeDelivery: false, perUserLimit: '', maxUses: '',
    audienceType: 'all', firstOrderOnly: false, isActive: true, startsAt: '', expiresAt: '', userIds: [],
  });
  const [picked, setPicked] = useState([]);       // [{id,name,phone}]
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (!coupon.id) return;
    api.get(`/admin/coupons/${coupon.id}`).then(async (r) => {
      const d = r.data?.data || {};
      const toLocal = (s) => (s ? new Date(s).toISOString().slice(0, 10) : '');
      setF({
        code: d.code || '', discountType: d.discountType || 'percentage', discountValue: d.discountValue ?? '',
        minCartValue: d.minCartValue ?? '', maxDiscount: d.maxDiscount ?? '', kind: d.kind || 'general',
        description: d.description || '', freeDelivery: !!d.freeDelivery, perUserLimit: d.perUserLimit ?? '',
        maxUses: d.maxUses ?? '', audienceType: d.audienceType || 'all', firstOrderOnly: !!d.firstOrderOnly,
        isActive: d.isActive !== false, startsAt: toLocal(d.startsAt), expiresAt: toLocal(d.expiresAt), userIds: d.userIds || [],
      });
    }).catch(() => {});
  }, [coupon.id]);

  const save = async () => {
    setBusy(true);
    try {
      const body = {
        code: f.code, discountType: f.discountType, discountValue: Number(f.discountValue) || 0,
        minCartValue: f.minCartValue === '' ? null : Number(f.minCartValue),
        maxDiscount: f.maxDiscount === '' ? null : Number(f.maxDiscount),
        startsAt: f.startsAt || null, expiresAt: f.expiresAt || null,
        maxUses: f.maxUses === '' ? null : Number(f.maxUses), isActive: f.isActive,
        kind: f.kind, description: f.description || null, freeDelivery: f.freeDelivery,
        perUserLimit: f.perUserLimit === '' ? null : Number(f.perUserLimit),
        audienceType: f.audienceType, firstOrderOnly: f.firstOrderOnly,
        userIds: f.audienceType === 'selected' ? f.userIds : [],
      };
      if (isNew) await api.post('/admin/coupons', body);
      else await api.put(`/admin/coupons/${coupon.id}`, body);
      toast.success(isNew ? 'Coupon created' : 'Coupon updated');
      onSaved();
    } catch (e) { toast.error(e.response?.data?.error?.message || 'Could not save'); }
    finally { setBusy(false); }
  };

  return (
    <DialogPanel title={isNew ? 'New coupon' : `Edit ${coupon.code}`} onClose={onClose} width="max-w-2xl">
      <div className="max-h-[70vh] space-y-3 overflow-y-auto pr-1">
        <div className="grid grid-cols-2 gap-3">
          <T label="Code"><input value={f.code} onChange={(e) => set('code')(e.target.value.toUpperCase())} placeholder="WELCOME10" className={inputCls} /></T>
          <T label="Kind"><select value={f.kind} onChange={(e) => set('kind')(e.target.value)} className={inputCls}><option value="general">General</option><option value="welcome">Welcome</option><option value="festival">Festival</option></select></T>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <T label="Discount type"><select value={f.discountType} onChange={(e) => set('discountType')(e.target.value)} className={inputCls}><option value="percentage">Percentage %</option><option value="flat">Flat ₹</option></select></T>
          <T label="Value"><input value={f.discountValue} onChange={(e) => set('discountValue')(e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" className={inputCls} /></T>
          <T label="Max discount (₹, optional)"><input value={f.maxDiscount} onChange={(e) => set('maxDiscount')(e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" className={inputCls} placeholder="cap" /></T>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <T label="Min cart value (₹, optional)"><input value={f.minCartValue} onChange={(e) => set('minCartValue')(e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" className={inputCls} /></T>
          <label className="flex items-end gap-2 pb-2"><input type="checkbox" checked={f.freeDelivery} onChange={(e) => set('freeDelivery')(e.target.checked)} /> <span className="text-sm">Also free delivery</span></label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <T label="Starts (optional)"><input type="date" value={f.startsAt} onChange={(e) => set('startsAt')(e.target.value)} className={inputCls} /></T>
          <T label="Expires (optional)"><input type="date" value={f.expiresAt} onChange={(e) => set('expiresAt')(e.target.value)} className={inputCls} /></T>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <T label="Total uses limit (optional)"><input value={f.maxUses} onChange={(e) => set('maxUses')(e.target.value.replace(/\D/g, ''))} inputMode="numeric" className={inputCls} placeholder="unlimited" /></T>
          <T label="Per-user limit (1 = one-time)"><input value={f.perUserLimit} onChange={(e) => set('perUserLimit')(e.target.value.replace(/\D/g, ''))} inputMode="numeric" className={inputCls} placeholder="unlimited" /></T>
        </div>
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.firstOrderOnly} onChange={(e) => set('firstOrderOnly')(e.target.checked)} /> <span className="text-sm">First order only (welcome)</span></label>
        <T label="Description (shown to customer)"><input value={f.description} onChange={(e) => set('description')(e.target.value)} placeholder="e.g. 10% off your first order" className={inputCls} /></T>

        <T label="Audience"><select value={f.audienceType} onChange={(e) => set('audienceType')(e.target.value)} className={inputCls}><option value="all">All customers</option><option value="selected">Selected customers only</option></select></T>
        {f.audienceType === 'selected' && (
          <CustomerPicker selectedIds={f.userIds} picked={picked} setPicked={setPicked} onChange={(ids) => set('userIds')(ids)} couponId={coupon.id} />
        )}

        <label className="flex items-center gap-2"><input type="checkbox" checked={f.isActive} onChange={(e) => set('isActive')(e.target.checked)} /> <span className="text-sm">Active</span></label>
      </div>
      <div className="mt-3 flex justify-end gap-2 border-t pt-3">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={save} disabled={busy}>{busy ? 'Saving…' : isNew ? 'Create' : 'Save'}</Button>
      </div>
    </DialogPanel>
  );
}

function CustomerPicker({ selectedIds, picked, setPicked, onChange, couponId }) {
  const [search, setSearch] = useState('');
  const [all, setAll] = useState([]);          // all customers (shown as a scrollable list)
  const [results, setResults] = useState([]);  // server search matches
  const [loading, setLoading] = useState(true);

  // Load all customers once (response shape is { customers, pagination }).
  useEffect(() => {
    api.get('/admin/customers', { params: { limit: 500 } })
      .then((r) => { setAll(r.data?.data?.customers || []); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
  // Preload the already-selected users' details (on edit) so their chips show names.
  useEffect(() => {
    if (!couponId || !selectedIds.length || picked.length || !all.length) return;
    setPicked(all.filter((u) => selectedIds.includes(u.id)));
  }, [couponId, selectedIds, picked.length, all, setPicked]);
  // Server search (finds customers beyond the first 500 too).
  useEffect(() => {
    if (!search.trim()) { setResults([]); return undefined; }
    const t = setTimeout(() => api.get('/admin/customers', { params: { search: search.trim(), limit: 50 } })
      .then((r) => setResults(r.data?.data?.customers || [])).catch(() => {}), 300);
    return () => clearTimeout(t);
  }, [search]);

  const toggle = (u) => {
    if (selectedIds.includes(u.id)) { const np = picked.filter((x) => x.id !== u.id); setPicked(np); onChange(np.map((x) => x.id)); }
    else { const np = [...picked, u]; setPicked(np); onChange(np.map((x) => x.id)); }
  };
  const remove = (id) => { const np = picked.filter((x) => x.id !== id); setPicked(np); onChange(np.map((x) => x.id)); };

  // List to show: search results when searching, else all customers. Selected users always included at the top.
  const base = search.trim() ? results : all;
  const merged = [...picked.filter((p) => !base.some((b) => b.id === p.id)), ...base];

  return (
    <div className="rounded-md border border-gray-200 p-3">
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name / phone / email…" className={inputCls} />
      {picked.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {picked.map((u) => <span key={u.id} className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs text-green-800">{u.name}<button type="button" onClick={() => remove(u.id)} className="font-bold">×</button></span>)}
        </div>
      )}
      <div className="mt-2 max-h-56 overflow-y-auto rounded border divide-y">
        {loading ? <div className="px-3 py-3 text-sm text-gray-400">Loading customers…</div>
          : merged.length === 0 ? <div className="px-3 py-3 text-sm text-gray-400">No customers found</div>
            : merged.map((u) => {
              const on = selectedIds.includes(u.id);
              return (
                <button type="button" key={u.id} onClick={() => toggle(u)} className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-gray-50 ${on ? 'bg-green-50' : ''}`}>
                  <input type="checkbox" readOnly checked={on} className="pointer-events-none" />
                  <span className="flex-1">{u.name} <span className="text-gray-400">· {u.phone || u.email}</span></span>
                </button>
              );
            })}
      </div>
      <div className="mt-1 text-xs text-gray-400">{picked.length} selected{all.length ? ` · ${all.length} customers` : ''}</div>
    </div>
  );
}

function UsageModal({ coupon, onClose }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { api.get(`/admin/coupons/${coupon.id}/usage`).then((r) => setRows(r.data?.data || [])).catch(() => setRows([])); }, [coupon.id]);
  return (
    <DialogPanel title={`Who used ${coupon.code}`} onClose={onClose} width="max-w-xl">
      {!rows ? <div className="p-4 text-sm text-gray-500">Loading…</div>
        : rows.length === 0 ? <EmptyState title="Not used yet" />
          : (
            <div className="max-h-[60vh] overflow-y-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="p-2">Customer</th><th className="p-2">Order</th><th className="p-2 text-right">Discount</th><th className="p-2">Date</th></tr></thead>
                <tbody className="divide-y">
                  {rows.map((r) => (
                    <tr key={r.id}><td className="p-2">{r.userName || `#${r.userId}`}<div className="text-xs text-gray-400">{r.userPhone}</div></td><td className="p-2 font-mono text-xs">{r.orderNumber || '—'}</td><td className="p-2 text-right">{money(r.discountAmount)}</td><td className="p-2 text-gray-500">{fmtDate(r.redeemedAt)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
    </DialogPanel>
  );
}
