// B2B / Online Ordering — manage WAH! Business accounts, tier & per-client prices, and self-service orders.
// Self-contained: talks to /api/admin/b2b/* directly. Does not touch the existing Field Sales page.
import { useState, useEffect, useCallback } from 'react';
import { KeyRound, RefreshCw, IndianRupee, Power, Copy, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/services/api';
import { PageHeader, Card, Button, Badge, Tabs, SearchInput, EmptyState, DialogPanel } from '@/admin/ui';

const TIERS = ['Retailer', 'Wholesaler', 'Distributor'];
const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

function Input({ label, value, onChange, placeholder, disabled, inputMode }) {
  return (
    <label className="block">
      {label && <span className="mb-1 block text-xs font-medium text-gray-600">{label}</span>}
      <input value={value} onChange={onChange} placeholder={placeholder} disabled={disabled} inputMode={inputMode}
        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-green-500 focus:outline-none disabled:bg-gray-100" />
    </label>
  );
}

export default function AdminB2B() {
  const [tab, setTab] = useState('accounts');
  return (
    <div className="space-y-4">
      <PageHeader title="B2B / Online Ordering" description="WAH! Business — retailer / wholesaler / distributor self-service" />
      <Tabs
        value={tab} onChange={setTab}
        items={[{ value: 'accounts', label: 'Accounts' }, { value: 'prices', label: 'Tier prices' }, { value: 'orders', label: 'Orders' }]}
      />
      {tab === 'accounts' && <AccountsTab />}
      {tab === 'prices' && <TierPricesTab />}
      {tab === 'orders' && <OrdersTab />}
    </div>
  );
}

// ── Accounts ────────────────────────────────────────────────────────────────
function AccountsTab() {
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState(null);
  const [credFor, setCredFor] = useState(null);      // client being given credentials
  const [priceFor, setPriceFor] = useState(null);    // client whose overrides we edit

  const load = useCallback(async () => {
    try {
      const res = await api.get('/admin/b2b/clients', { params: { search: search || undefined, limit: 200 } });
      setRows(res.data?.data?.items || []);
    } catch (e) { toast.error(e.response?.data?.error?.message || 'Failed to load clients'); setRows([]); }
  }, [search]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const toggleSelfService = async (c) => {
    try {
      await api.put(`/admin/b2b/clients/${c.id}/self-service`, { enabled: !c.selfServiceEnabled });
      toast.success(!c.selfServiceEnabled ? 'Online ordering enabled' : 'Online ordering disabled');
      load();
    } catch (e) { toast.error(e.response?.data?.error?.message || 'Failed'); }
  };

  if (!rows) return <Card className="p-6 text-sm text-gray-500">Loading…</Card>;

  return (
    <div className="space-y-3">
      <SearchInput value={search} onChange={setSearch} placeholder="Search by name, username or phone…" />
      {rows.length === 0 ? <EmptyState title="No clients" /> : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="p-3">Client</th><th className="p-3">Type</th><th className="p-3">Login</th>
                <th className="p-3">Online</th><th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((c) => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="p-3">
                    <div className="font-medium text-gray-900">{c.name}</div>
                    <div className="text-xs text-gray-500">{[c.city, c.state].filter(Boolean).join(', ')}</div>
                  </td>
                  <td className="p-3"><Badge>{c.clientType}</Badge></td>
                  <td className="p-3">{c.hasLogin ? <span className="text-gray-700">{c.username}</span> : <span className="text-gray-400">—</span>}</td>
                  <td className="p-3">
                    {c.hasLogin
                      ? <Badge tone={c.selfServiceEnabled ? 'success' : 'neutral'}>{c.selfServiceEnabled ? 'Enabled' : 'Disabled'}</Badge>
                      : <span className="text-gray-400 text-xs">No login</span>}
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="secondary" onClick={() => setCredFor(c)}>
                        <KeyRound className="w-3.5 h-3.5" /> {c.hasLogin ? 'Reset' : 'Set login'}
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setPriceFor(c)} disabled={!c.hasLogin}>
                        <IndianRupee className="w-3.5 h-3.5" /> Prices
                      </Button>
                      {c.hasLogin && (
                        <Button size="sm" variant={c.selfServiceEnabled ? 'ghost' : 'primary'} onClick={() => toggleSelfService(c)}>
                          <Power className="w-3.5 h-3.5" /> {c.selfServiceEnabled ? 'Disable' : 'Enable'}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {credFor && <CredentialsModal client={credFor} onClose={() => setCredFor(null)} onDone={() => { setCredFor(null); load(); }} />}
      {priceFor && <ClientPricesModal client={priceFor} onClose={() => setPriceFor(null)} />}
    </div>
  );
}

function CredentialsModal({ client, onClose, onDone }) {
  const [username, setUsername] = useState(client.username || '');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);   // { username, tempPassword }
  const [copied, setCopied] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const res = client.hasLogin && !usernameChanged()
        ? await api.post(`/admin/b2b/clients/${client.id}/reset-password`)
        : await api.post(`/admin/b2b/clients/${client.id}/credentials`, { username: username.trim() });
      setResult(res.data?.data);
      toast.success('Credentials ready — share them with the client.');
    } catch (e) { toast.error(e.response?.data?.error?.message || 'Failed'); }
    finally { setBusy(false); }
  };
  const usernameChanged = () => username.trim() !== (client.username || '');

  const copy = () => {
    const text = `WAH! Business login\nUsername: ${result.username}\nTemp password: ${result.tempPassword}\nDownload: (app link)\nPlease change the password on first login.`;
    navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  };

  return (
    <DialogPanel title={`${client.hasLogin ? 'Reset' : 'Set'} login — ${client.name}`} onClose={onClose}>
      {!result ? (
        <div className="space-y-4">
          <Input label="Username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. sharma_traders" disabled={client.hasLogin} />
          {client.hasLogin && <p className="text-xs text-gray-500">Leave the username as-is to just regenerate the password. A new temp password will be shown once and the client must change it on next login.</p>}
          {!client.hasLogin && <p className="text-xs text-gray-500">3–40 chars: letters, numbers, . _ - . This enables online ordering and forces a password change on first login.</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button onClick={save} disabled={busy || !username.trim()}>{busy ? 'Saving…' : client.hasLogin ? 'Regenerate password' : 'Create login'}</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm">
            <div className="mb-2 font-semibold text-green-800">Share these with the client (shown once):</div>
            <div className="font-mono text-gray-900">Username: {result.username}</div>
            <div className="font-mono text-gray-900">Temp password: {result.tempPassword}</div>
          </div>
          <p className="text-xs text-gray-500">The client must change this password on first login. You won't be able to see it again — copy it now.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={copy}>{copied ? <><Check className="w-4 h-4" /> Copied</> : <><Copy className="w-4 h-4" /> Copy</>}</Button>
            <Button onClick={onDone}>Done</Button>
          </div>
        </div>
      )}
    </DialogPanel>
  );
}

// ── Tier prices ───────────────────────────────────────────────────────────────
function TierPricesTab() {
  const [data, setData] = useState(null);
  const [edits, setEdits] = useState({});   // `${variantId}:${tier}` -> string
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { const res = await api.get('/admin/b2b/tier-prices'); setData(res.data?.data || []); setEdits({}); }
    catch (e) { toast.error(e.response?.data?.error?.message || 'Failed to load'); setData([]); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const key = (vid, tier) => `${vid}:${tier}`;
  const valueOf = (v, tier) => edits[key(v.id, tier)] ?? (v.tiers[tier] != null ? String(v.tiers[tier]) : '');
  const setVal = (vid, tier, val) => setEdits((e) => ({ ...e, [key(vid, tier)]: val.replace(/[^\d.]/g, '') }));

  const save = async () => {
    const rows = Object.entries(edits).map(([k, val]) => {
      const [variantId, clientType] = k.split(':');
      return { variantId: Number(variantId), clientType, price: val === '' ? null : Number(val) };
    });
    if (rows.length === 0) { toast('Nothing changed'); return; }
    setBusy(true);
    try { await api.put('/admin/b2b/tier-prices', { rows }); toast.success('Tier prices saved'); load(); }
    catch (e) { toast.error(e.response?.data?.error?.message || 'Failed to save'); }
    finally { setBusy(false); }
  };

  if (!data) return <Card className="p-6 text-sm text-gray-500">Loading…</Card>;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">Set each pack size's base (taxable) rate per tier. Blank = that tier pays the consumer price. GST is added on top at checkout.</p>
        <Button onClick={save} disabled={busy || Object.keys(edits).length === 0}>{busy ? 'Saving…' : 'Save changes'}</Button>
      </div>
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
            <tr><th className="p-3">Product / pack</th><th className="p-3">Consumer</th>{TIERS.map((t) => <th key={t} className="p-3">{t}</th>)}</tr>
          </thead>
          <tbody className="divide-y">
            {data.map((p) => p.variants.map((v, i) => (
              <tr key={v.id} className="hover:bg-gray-50">
                <td className="p-3">{i === 0 && <div className="font-medium text-gray-900">{p.name}</div>}<div className="text-xs text-gray-500">{v.weight}</div></td>
                <td className="p-3 text-gray-500">{inr(v.consumerPrice)}</td>
                {TIERS.map((t) => (
                  <td key={t} className="p-2">
                    <input value={valueOf(v, t)} onChange={(e) => setVal(v.id, t, e.target.value)} inputMode="decimal"
                      className="w-24 rounded-md border border-gray-300 px-2 py-1 text-sm focus:border-green-500 focus:outline-none" placeholder="—" />
                  </td>
                ))}
              </tr>
            )))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function ClientPricesModal({ client, onClose }) {
  const [data, setData] = useState(null);
  const [edits, setEdits] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get(`/admin/b2b/clients/${client.id}/prices`).then((res) => setData(res.data?.data)).catch((e) => { toast.error(e.response?.data?.error?.message || 'Failed'); setData({ products: [] }); });
  }, [client.id]);

  const valueOf = (v) => edits[v.id] ?? (v.overridePrice != null ? String(v.overridePrice) : '');
  const effective = (v) => v.overridePrice ?? v.tierPrice ?? v.consumerPrice;

  const save = async () => {
    const rows = Object.entries(edits).map(([variantId, val]) => ({ variantId: Number(variantId), price: val === '' ? null : Number(val) }));
    if (rows.length === 0) { toast('Nothing changed'); return; }
    setBusy(true);
    try { await api.put(`/admin/b2b/clients/${client.id}/prices`, { rows }); toast.success('Client prices saved'); onClose(); }
    catch (e) { toast.error(e.response?.data?.error?.message || 'Failed'); }
    finally { setBusy(false); }
  };

  return (
    <DialogPanel title={`Special prices — ${client.name} (${client.clientType})`} onClose={onClose} width="max-w-3xl">
      {!data ? <div className="p-4 text-sm text-gray-500">Loading…</div> : (
        <div className="space-y-3">
          <p className="text-xs text-gray-500">Override the {client.clientType} tier price for this client only. Blank = use the tier price. Effective = what the client sees.</p>
          <div className="max-h-[60vh] overflow-y-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-50 text-left text-xs uppercase text-gray-500">
                <tr><th className="p-2">Product / pack</th><th className="p-2">Tier</th><th className="p-2">Override</th><th className="p-2">Effective</th></tr>
              </thead>
              <tbody className="divide-y">
                {data.products.map((p) => p.variants.map((v, i) => (
                  <tr key={v.id}>
                    <td className="p-2">{i === 0 && <div className="font-medium text-gray-900">{p.name}</div>}<div className="text-xs text-gray-500">{v.weight}</div></td>
                    <td className="p-2 text-gray-500">{v.tierPrice != null ? inr(v.tierPrice) : <span className="text-gray-400">consumer</span>}</td>
                    <td className="p-2"><input value={valueOf(v)} onChange={(e) => setEdits((x) => ({ ...x, [v.id]: e.target.value.replace(/[^\d.]/g, '') }))} inputMode="decimal" className="w-24 rounded-md border border-gray-300 px-2 py-1 text-sm focus:border-green-500 focus:outline-none" placeholder="—" /></td>
                    <td className="p-2 font-medium text-green-700">{inr(edits[v.id] !== undefined ? (edits[v.id] === '' ? (v.tierPrice ?? v.consumerPrice) : Number(edits[v.id])) : effective(v))}</td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>Close</Button>
            <Button onClick={save} disabled={busy || Object.keys(edits).length === 0}>{busy ? 'Saving…' : 'Save prices'}</Button>
          </div>
        </div>
      )}
    </DialogPanel>
  );
}

// ── Orders ────────────────────────────────────────────────────────────────────
function OrdersTab() {
  const [rows, setRows] = useState(null);
  const [payFilter, setPayFilter] = useState('');
  const [detail, setDetail] = useState(null);

  const load = useCallback(async () => {
    try { const res = await api.get('/admin/b2b/orders', { params: { paymentStatus: payFilter || undefined, limit: 100 } }); setRows(res.data?.data?.items || []); }
    catch (e) { toast.error(e.response?.data?.error?.message || 'Failed'); setRows([]); }
  }, [payFilter]);
  useEffect(() => { load(); }, [load]);

  if (!rows) return <Card className="p-6 text-sm text-gray-500">Loading…</Card>;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <select value={payFilter} onChange={(e) => setPayFilter(e.target.value)} className="rounded-md border border-gray-300 px-3 py-1.5 text-sm">
          <option value="">All payments</option><option value="Unpaid">Unpaid</option><option value="PartialPaid">Part-paid</option><option value="Paid">Paid</option>
        </select>
        <Button size="sm" variant="secondary" onClick={load}><RefreshCw className="w-3.5 h-3.5" /> Refresh</Button>
      </div>
      {rows.length === 0 ? <EmptyState title="No self-service orders yet" /> : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr><th className="p-3">Order</th><th className="p-3">Client</th><th className="p-3">Date</th><th className="p-3">Mode</th><th className="p-3">Payment</th><th className="p-3 text-right">Total</th><th className="p-3"></th></tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((o) => (
                <tr key={o.id} className="hover:bg-gray-50">
                  <td className="p-3 font-medium">{o.orderNumber}</td>
                  <td className="p-3">{o.clientName} <span className="text-xs text-gray-400">· {o.clientType}</span></td>
                  <td className="p-3 text-gray-500">{new Date(o.orderDate).toLocaleDateString('en-IN')}</td>
                  <td className="p-3">{o.paymentMode}</td>
                  <td className="p-3"><Badge tone={o.paymentStatus === 'Paid' ? 'success' : o.paymentStatus === 'PartialPaid' ? 'warning' : 'danger'}>{o.paymentStatus}</Badge></td>
                  <td className="p-3 text-right font-semibold">{inr(o.totalAmount)}</td>
                  <td className="p-3 text-right"><Button size="sm" variant="secondary" onClick={() => setDetail(o)}>Manage</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {detail && <OrderModal order={detail} onClose={() => setDetail(null)} onSaved={() => { setDetail(null); load(); }} />}
    </div>
  );
}

function OrderModal({ order, onClose, onSaved }) {
  const [full, setFull] = useState(null);
  const [status, setStatus] = useState(order.paymentStatus);
  const [amount, setAmount] = useState(String(order.amountPaid ?? 0));
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get(`/admin/b2b/orders/${order.id}`).then((r) => setFull(r.data?.data)).catch(() => {}); }, [order.id]);

  const save = async () => {
    setBusy(true);
    try { await api.put(`/admin/b2b/orders/${order.id}/payment`, { paymentStatus: status, amountPaid: Number(amount) || 0 }); toast.success('Payment updated'); onSaved(); }
    catch (e) { toast.error(e.response?.data?.error?.message || 'Failed'); }
    finally { setBusy(false); }
  };

  return (
    <DialogPanel title={order.orderNumber} onClose={onClose} width="max-w-3xl">
      <div className="space-y-4">
        {full && (
          <div className="rounded-lg border p-3 text-sm">
            <div className="font-medium text-gray-900">{full.client?.name} · {full.client?.clientType}</div>
            <div className="text-xs text-gray-500">{[full.client?.address, full.client?.city, full.client?.state].filter(Boolean).join(', ')}{full.client?.gstNumber ? ` · GST ${full.client.gstNumber}` : ''}</div>
            <div className="mt-2 divide-y">
              {full.items?.map((it, i) => (
                <div key={i} className="flex justify-between py-1"><span>{it.productName} · {it.unit} × {it.quantity}</span><span>{inr(it.totalAmount)}</span></div>
              ))}
            </div>
            <div className="mt-2 flex justify-between font-semibold"><span>Total (incl. GST)</span><span>{inr(full.totalAmount)}</span></div>
            {full.notes && <div className="mt-1 text-xs text-gray-500">Note: {full.notes}</div>}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Payment status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm">
              <option value="Unpaid">Unpaid</option><option value="PartialPaid">Part-paid</option><option value="Paid">Paid</option>
            </select>
          </div>
          <Input label="Amount paid" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" />
        </div>
        <p className="text-xs text-gray-500">To change the order status (Confirmed → Dispatched → Delivered) or cancel, use the Field Sales page.</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Update payment'}</Button>
        </div>
      </div>
    </DialogPanel>
  );
}
