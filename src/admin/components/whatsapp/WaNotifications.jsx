// Admin → WhatsApp → Notifications: automatic messages per event (on/off + template) and the send log.
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ChevronDown, ChevronRight, FileText, RefreshCw, Save } from 'lucide-react';
import api from '@/services/api';
import { Badge, Button, Card, EmptyState, Pagination, Skeleton, cn } from '@/admin/ui';
import { EVENT_LABELS, STATUS_TONE, errMsg, fmtDateTime, fmtPhone, unwrap, waFormat } from './waUtils';

const GROUPS = [
  ['Account', ['otp', 'welcome']],
  ['Orders & payment', ['order_placed', 'payment_received', 'payment_failed', 'invoice']],
  ['Delivery', ['order_update', 'order_shipped', 'order_out_for_delivery', 'order_delivered', 'order_cancelled']],
  ['Refunds & returns', ['refund_issued', 'return_update']],
];

export default function WaNotifications() {
  const [rows, setRows] = useState(null);
  const [saved, setSaved] = useState(null);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});

  const load = useCallback(async () => {
    try { const d = unwrap(await api.get('/admin/whatsapp/notifications/settings')); setRows(d); setSaved(JSON.stringify(d.map(pick))); }
    catch (e) { setRows([]); toast.error(errMsg(e, 'Settings could not be loaded')); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const dirty = rows && saved !== JSON.stringify(rows.map(pick));
  const set = (event, patch) => { setRows((rs) => rs.map((r) => (r.event === event ? { ...r, ...patch } : r))); setErrors((e) => ({ ...e, [event]: null })); };

  const save = async () => {
    const errs = {};
    rows.forEach((r) => { if (!/^[a-z0-9_]{1,512}$/.test(r.templateName)) errs[r.event] = 'Lowercase letters, numbers and _ only'; });
    setErrors(errs);
    if (Object.keys(errs).length) { toast.error('Fix the highlighted template names'); return; }
    setBusy(true);
    try { await api.put('/admin/whatsapp/notifications/settings', rows.map(pick)); toast.success('Notification settings saved'); load(); }
    catch (e) { toast.error(errMsg(e, 'Could not save')); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <Card title="Automatic messages" actions={<Button size="sm" loading={busy} disabled={!dirty} onClick={save}><Save className="size-3.5" />Save changes</Button>}>
        {rows == null ? <div className="space-y-2 p-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : (
          <div className="divide-y divide-[color:var(--border)]">
            {GROUPS.map(([title, events]) => (
              <div key={title}>
                <div className="bg-[color:var(--surface-secondary)] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-[color:var(--text-muted)]">{title}</div>
                {events.map((ev) => {
                  const r = rows.find((x) => x.event === ev);
                  if (!r) return null;
                  const isOpen = open === ev;
                  return (
                    <div key={ev} className="border-t border-[color:var(--border)] first:border-t-0">
                      <div className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                        <button type="button" className="text-[color:var(--text-muted)]" onClick={() => setOpen(isOpen ? null : ev)} aria-label="Preview">
                          {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        </button>
                        <Toggle checked={r.enabled} onChange={(v) => set(ev, { enabled: v })} />
                        <div className="min-w-[200px] flex-1">
                          <div className="flex items-center gap-2 text-[13px] font-bold text-[color:var(--text-primary)]">
                            {r.label}{r.hasDocument && <FileText className="size-3.5 text-[#e5484d]" title="Sends the invoice PDF" />}
                            <Badge tone={r.category === 'AUTHENTICATION' ? 'info' : 'neutral'} className="!text-[10.5px]">{r.category.toLowerCase()}</Badge>
                          </div>
                          <div className="text-[12px] text-[color:var(--text-muted)]">{r.description}</div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input className={cn('input-field h-8 w-52 font-mono text-[12px]', errors[ev] && '!border-[color:var(--danger)]')} value={r.templateName}
                            onChange={(e) => set(ev, { templateName: e.target.value.trim() })} title={errors[ev] || 'Approved template name on Meta'} />
                          <input className="input-field h-8 w-16 text-[12px]" value={r.language} onChange={(e) => set(ev, { language: e.target.value.trim() })} title="Template language code" />
                        </div>
                        <div className="w-40 text-right text-[11.5px] text-[color:var(--text-muted)]">
                          30 days: <b className="text-[color:var(--text-primary)]">{r.last30.sent}</b> sent · {r.last30.read} read
                          {r.last30.failed > 0 && <span className="text-[color:var(--danger)]"> · {r.last30.failed} failed</span>}
                        </div>
                      </div>
                      {errors[ev] && <div className="px-12 pb-2 text-[12px] text-[color:var(--danger)]">{errors[ev]}</div>}
                      {isOpen && (
                        <div className="bg-[#efeae2] px-12 py-3">
                          <div className="max-w-md whitespace-pre-wrap rounded-[8px] rounded-tl-none bg-white px-3 py-2 text-[13px] shadow-sm">
                            {r.hasDocument && <div className="mb-1.5 flex items-center gap-2 rounded bg-black/5 px-2 py-1.5 text-[12px]"><FileText className="size-5 text-[#e5484d]" />Invoice-WAH-26-27-001.pdf</div>}
                            {waFormat(r.preview)}
                            {r.defaultTemplate !== r.templateName && <div className="mt-1 text-[11px] text-[color:var(--warning)]">Using your own template “{r.templateName}” — its text may differ.</div>}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </Card>
      <NotificationLog />
    </div>
  );
}
const pick = (r) => ({ event: r.event, enabled: r.enabled, templateName: r.templateName, language: r.language });

function Toggle({ checked, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className={cn('relative h-5 w-9 shrink-0 rounded-full transition-colors', checked ? 'bg-[#25d366]' : 'bg-[color:var(--border-strong,#c9c9c9)]')}>
      <span className={cn('absolute top-0.5 size-4 rounded-full bg-white shadow transition-all', checked ? 'left-[18px]' : 'left-0.5')} />
    </button>
  );
}

function NotificationLog() {
  const [evt, setEvt] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState(null);
  const load = useCallback(async () => {
    try { setData(unwrap(await api.get('/admin/whatsapp/notifications/log', { params: { event: evt || undefined, status: status || undefined, search: search || undefined, page, pageSize } }))); }
    catch (e) { setData({ items: [], total: 0 }); toast.error(errMsg(e, 'Log could not be loaded')); }
  }, [evt, status, search, page, pageSize]);
  useEffect(() => { const t = setTimeout(load, search ? 300 : 0); return () => clearTimeout(t); }, [load, search]);
  useEffect(() => { setPage(1); }, [evt, status, search]);
  const pages = Math.max(1, Math.ceil((data?.total || 0) / pageSize));
  return (
    <Card title="Send log" actions={<Button size="sm" variant="tertiary" onClick={load}><RefreshCw className="size-3.5" /></Button>}>
      <div className="flex flex-wrap gap-2 border-b border-[color:var(--border)] p-3">
        <input className="input-field h-8 min-w-[200px] flex-1" placeholder="Search number, name or text…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="input-field h-8 w-44" value={evt} onChange={(e) => setEvt(e.target.value)}>
          <option value="">All events</option>
          {Object.entries(EVENT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="input-field h-8 w-36" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {['queued', 'sent', 'delivered', 'read', 'failed', 'skipped'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      {data == null ? <div className="p-3"><Skeleton className="h-24 w-full" /></div> : data.items.length === 0 ? (
        <EmptyState title="No messages yet">Automatic WhatsApp messages will be listed here once they are sent.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-[color:var(--surface-secondary)] text-left text-[12px] text-[color:var(--text-muted)]">
              <tr><th className="px-3 py-2">When</th><th className="px-3 py-2">Customer</th><th className="px-3 py-2">Event</th><th className="px-3 py-2">Message</th><th className="px-3 py-2">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-[color:var(--border)]">
              {data.items.map((m) => (
                <tr key={m.id} className="align-top">
                  <td className="whitespace-nowrap px-3 py-2 text-[color:var(--text-muted)]">{fmtDateTime(m.createdAt)}</td>
                  <td className="whitespace-nowrap px-3 py-2"><div className="font-bold">{m.name || '—'}</div><div className="text-[12px] text-[color:var(--text-muted)]">{fmtPhone(m.waId)}</div></td>
                  <td className="whitespace-nowrap px-3 py-2">{EVENT_LABELS[m.event] || m.event}<div className="font-mono text-[11px] text-[color:var(--text-muted)]">{m.templateName}</div></td>
                  <td className="max-w-md px-3 py-2"><div className="line-clamp-2 text-[12.5px]">{(m.body || '').replace(/\*/g, '')}</div></td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <Badge tone={STATUS_TONE[m.status] || 'neutral'}>{m.status}</Badge>
                    {m.error && <div className="mt-0.5 max-w-[220px] whitespace-normal text-[11.5px] text-[color:var(--danger)]">{m.error}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data?.total > 0 && <Pagination page={page} pages={pages} total={data.total} pageSize={pageSize} setPage={setPage} setPageSize={(n) => { setPageSize(n); setPage(1); }} noun="messages" className="border-t border-[color:var(--border)]" />}
    </Card>
  );
}
