// Admin → WhatsApp → Templates: list Meta templates, submit the built-in WAH! set, create / delete custom ones.
import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, RefreshCw, Sparkles, Trash2, X } from 'lucide-react';
import api from '@/services/api';
import AdminModal from '@/admin/components/AdminModal';
import { Badge, Button, Card, DialogPanel, EmptyState, Field, Segmented, Skeleton } from '@/admin/ui';
import { errMsg, unwrap, waFormat } from './waUtils';

const STATUS_TONE = { APPROVED: 'success', PENDING: 'warning', IN_APPEAL: 'warning', REJECTED: 'danger', PAUSED: 'danger', DISABLED: 'danger' };

export default function WaTemplates({ status }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [create, setCreate] = useState(false);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    setError('');
    try { setData(unwrap(await api.get('/admin/whatsapp/templates'))); }
    catch (e) { setData({ items: [], missingDefaults: [] }); setError(errMsg(e, 'Templates could not be loaded')); }
  }, []);
  useEffect(() => { if (status?.canManage) load(); }, [status?.canManage, load]);

  const createDefaults = async () => {
    setBusy('defaults');
    try {
      const r = await api.post('/admin/whatsapp/templates/defaults');
      const res = unwrap(r) || [];
      const failed = res.filter((x) => !x.ok);
      if (failed.length) toast.error(`${failed.length} failed: ${failed.map((f) => `${f.name} — ${f.error}`).join('; ')}`, { duration: 9000 });
      else toast.success(r.data?.message || 'Templates submitted');
      load();
    } catch (e) { toast.error(errMsg(e, 'Could not submit templates')); } finally { setBusy(''); }
  };
  const remove = async (t) => {
    if (!window.confirm(`Delete template “${t.name}” (${t.language})? Automatic messages using it will stop until you choose another.`)) return;
    setBusy(t.id);
    try { await api.delete(`/admin/whatsapp/templates/${encodeURIComponent(t.name)}`, { params: { id: t.id } }); toast.success('Template deleted'); load(); }
    catch (e) { toast.error(errMsg(e, 'Delete failed')); } finally { setBusy(''); }
  };

  const items = useMemo(() => (data?.items || []).filter((t) => !q || t.name.includes(q.toLowerCase())), [data, q]);

  if (!status?.canManage) {
    return <Card><EmptyState title="Connect WhatsApp first">Templates are managed on Meta. Add the access token, phone number ID and WhatsApp Business Account ID on the server (see the <b>Setup</b> tab).</EmptyState></Card>;
  }

  return (
    <div className="space-y-4">
      {data?.missingDefaults?.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-[8px] border border-[#b7e4c7] bg-[#ecfdf3] px-4 py-3">
          <Sparkles className="size-5 text-[#1fa855]" />
          <div className="min-w-[240px] flex-1 text-[13px]">
            <b>{data.missingDefaults.length} WAH! templates are not on your account yet</b>
            <div className="text-[12px] text-[color:var(--text-muted)]">{data.missingDefaults.map((t) => t.label).join(' · ')}</div>
          </div>
          <Button loading={busy === 'defaults'} onClick={createDefaults}>Submit all for approval</Button>
        </div>
      )}
      <Card title={`Templates on Meta${data ? ` (${data.items?.length || 0})` : ''}`} actions={<>
        <Button size="sm" variant="tertiary" onClick={load}><RefreshCw className="size-3.5" /></Button>
        <Button size="sm" onClick={() => setCreate(true)}><Plus className="size-3.5" />New template</Button>
      </>}>
        <div className="border-b border-[color:var(--border)] p-3"><input className="input-field h-8 w-full max-w-xs" placeholder="Search templates…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {data == null ? <div className="p-3"><Skeleton className="h-24 w-full" /></div> : error ? <div className="p-4 text-[13px] text-[color:var(--danger)]">{error}</div> : items.length === 0 ? (
          <EmptyState title="No templates">Create your first template, or submit the built-in WAH! set above.</EmptyState>
        ) : (
          <div className="grid gap-3 p-3 md:grid-cols-2 xl:grid-cols-3">
            {items.map((t) => {
              const body = t.components?.find((c) => c.type === 'BODY')?.text;
              const header = t.components?.find((c) => c.type === 'HEADER');
              const footer = t.components?.find((c) => c.type === 'FOOTER')?.text;
              const buttons = t.components?.find((c) => c.type === 'BUTTONS')?.buttons || [];
              return (
                <div key={t.id} className="flex flex-col rounded-[8px] border border-[color:var(--border)]">
                  <div className="flex items-start gap-2 border-b border-[color:var(--border)] px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-mono text-[12.5px] font-bold">{t.name}</div>
                      <div className="text-[11.5px] text-[color:var(--text-muted)]">{t.category?.toLowerCase()} · {t.language}{t.quality_score?.score && t.quality_score.score !== 'UNKNOWN' ? ` · quality ${t.quality_score.score.toLowerCase()}` : ''}</div>
                    </div>
                    <Badge tone={STATUS_TONE[t.status] || 'neutral'}>{t.status?.toLowerCase()}</Badge>
                    {t.name !== 'hello_world' && <Button size="sm" variant="tertiary" loading={busy === t.id} onClick={() => remove(t)} title="Delete"><Trash2 className="size-3.5" /></Button>}
                  </div>
                  <div className="flex-1 bg-[#efeae2] p-3">
                    <div className="whitespace-pre-wrap rounded-[8px] rounded-tl-none bg-white px-2.5 py-2 text-[12.5px] shadow-sm">
                      {header?.format === 'TEXT' && <div className="mb-1 font-bold">{header.text}</div>}
                      {header && header.format !== 'TEXT' && <div className="mb-1.5 rounded bg-black/5 px-2 py-1 text-[11px] text-[#667781]">{header.format.toLowerCase()} header</div>}
                      {t.category === 'AUTHENTICATION' ? '{{1}} is your verification code. For your security, do not share this code.' : waFormat(body || '')}
                      {footer && <div className="mt-1 text-[11px] text-[#667781]">{footer}</div>}
                    </div>
                    {buttons.map((b, i) => <div key={i} className="mt-1 rounded-[8px] bg-white py-1.5 text-center text-[12px] font-bold text-[#027eb5] shadow-sm">{b.text}</div>)}
                  </div>
                  {t.status === 'REJECTED' && t.rejected_reason && <div className="px-3 py-2 text-[12px] text-[color:var(--danger)]">Rejected: {t.rejected_reason.replace(/_/g, ' ').toLowerCase()}</div>}
                </div>
              );
            })}
          </div>
        )}
      </Card>
      {create && <CreateTemplate onClose={() => setCreate(false)} onCreated={() => { setCreate(false); load(); }} />}
    </div>
  );
}

function CreateTemplate({ onClose, onCreated }) {
  const [f, setF] = useState({ name: '', category: 'MARKETING', language: 'en', headerText: '', body: '', footer: 'Wah Spices · Pehle bite mein — WAH!' });
  const [exampleMap, setExampleMap] = useState({});   // variable number → example value
  const [buttons, setButtons] = useState([]);
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const vars = useMemo(() => [...new Set((f.body.match(/\{\{(\d+)\}\}/g) || []).map((m) => Number(m.slice(2, -2))))].sort((a, b) => a - b), [f.body]);
  const examples = vars.map((v) => exampleMap[v] || '');
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setErrs((x) => ({ ...x, [k]: null })); };
  const addVar = () => setF((x) => ({ ...x, body: `${x.body}{{${vars.length + 1}}}` }));
  const preview = f.body.replace(/\{\{(\d+)\}\}/g, (m, n) => examples[n - 1] || m);

  const validate = () => {
    const e = {};
    if (!/^[a-z0-9_]{1,512}$/.test(f.name)) e.name = 'Lowercase letters, numbers and _ only (e.g. diwali_offer)';
    if (!f.body.trim()) e.body = 'Body is required';
    else if (f.body.length > 1024) e.body = 'Max 1024 characters';
    else if (vars.length && vars.some((v, i) => v !== i + 1)) e.body = 'Number variables in order: {{1}}, {{2}} …';
    else if (/^\s*\{\{\d+\}\}|\{\{\d+\}\}\s*$/.test(f.body)) e.body = "The body can't start or end with a variable";
    if (examples.some((x) => !x.trim())) e.examples = 'Give an example value for every variable';
    if (f.headerText.length > 60) e.headerText = 'Max 60 characters';
    if (f.footer.length > 60) e.footer = 'Max 60 characters';
    buttons.forEach((b, i) => {
      if (!b.text.trim()) e[`b${i}`] = 'Button text is required';
      else if (b.type === 'URL' && !/^https:\/\/\S+$/.test(b.url)) e[`b${i}`] = 'Link must start with https://';
      else if (b.type === 'PHONE_NUMBER' && !/^\+?\d{10,15}$/.test(b.phone)) e[`b${i}`] = 'Phone with country code, e.g. +919723185650';
    });
    setErrs(e);
    return !Object.keys(e).length;
  };
  const submit = async () => {
    if (!validate()) return;
    setBusy(true);
    try {
      await api.post('/admin/whatsapp/templates', { ...f, headerText: f.headerText || null, footer: f.footer || null, examples, buttons });
      toast.success('Template submitted to Meta for review'); onCreated();
    } catch (e) { setErrs({ submit: errMsg(e, 'Template could not be created') }); } finally { setBusy(false); }
  };

  return (
    <AdminModal onClose={onClose}>
      <DialogPanel title="New message template" width="max-w-4xl" onClose={onClose}
        footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={submit}>Submit for review</Button></>}>
        <div className="grid gap-5 md:grid-cols-[1fr_300px]">
          <div className="space-y-3">
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <Field label="Name" required error={errs.name}><input className="input-field w-full font-mono" value={f.name} placeholder="diwali_offer" onChange={(e) => { setF((x) => ({ ...x, name: e.target.value.toLowerCase().replace(/\s+/g, '_') })); setErrs((x) => ({ ...x, name: null })); }} /></Field>
              <Field label="Language"><select className="input-field" value={f.language} onChange={set('language')}><option value="en">English</option><option value="hi">Hindi</option><option value="gu">Gujarati</option></select></Field>
            </div>
            <Field label="Category" hint={f.category === 'MARKETING' ? 'Offers, new products, festive wishes (₹0.80+ per message).' : 'Order / account updates the customer expects (cheaper). Meta may re-categorise promotional text.'}>
              <Segmented options={[{ value: 'MARKETING', label: 'Marketing' }, { value: 'UTILITY', label: 'Utility' }]} value={f.category} onChange={(v) => setF((x) => ({ ...x, category: v }))} />
            </Field>
            <Field label="Header (optional)" error={errs.headerText}><input className="input-field w-full" value={f.headerText} maxLength={60} onChange={set('headerText')} placeholder="🪔 Diwali Special" /></Field>
            <Field label="Body" required error={errs.body} hint="*bold*  _italic_  ~strike~ · variables {{1}}, {{2}} are filled when sending">
              <textarea className="input-field min-h-28 w-full py-2" value={f.body} maxLength={1024} onChange={set('body')} placeholder="Hi {{1}}, celebrate Diwali with 20% off on all masalas. Use code {{2}} at checkout." />
              <Button size="sm" variant="secondary" className="mt-1" onClick={addVar}>+ Add variable</Button>
            </Field>
            {vars.length > 0 && (
              <Field label="Example values (for Meta's review)" required error={errs.examples}>
                <div className="grid grid-cols-2 gap-2">
                  {vars.map((v) => <input key={v} className="input-field w-full" placeholder={`{{${v}}}`} value={exampleMap[v] || ''} onChange={(e) => setExampleMap((m) => ({ ...m, [v]: e.target.value }))} />)}
                </div>
              </Field>
            )}
            <Field label="Footer (optional)" error={errs.footer}><input className="input-field w-full" value={f.footer} maxLength={60} onChange={set('footer')} /></Field>
            <div>
              <div className="mb-1 text-[12px] font-bold text-[color:var(--text-secondary)]">Buttons (optional)</div>
              {buttons.map((b, i) => (
                <div key={i} className="mb-2 flex flex-wrap items-start gap-1.5">
                  <select className="input-field h-9 w-36" value={b.type} onChange={(e) => setButtons((bs) => bs.map((x, j) => (j === i ? { ...x, type: e.target.value } : x)))}>
                    <option value="URL">Visit website</option><option value="PHONE_NUMBER">Call</option><option value="QUICK_REPLY">Quick reply</option>
                  </select>
                  <input className="input-field h-9 w-36" placeholder="Button text" maxLength={25} value={b.text} onChange={(e) => setButtons((bs) => bs.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
                  {b.type === 'URL' && <input className="input-field h-9 min-w-[180px] flex-1" placeholder="https://www.wahspices.in/products" value={b.url} onChange={(e) => setButtons((bs) => bs.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />}
                  {b.type === 'PHONE_NUMBER' && <input className="input-field h-9 min-w-[180px] flex-1" placeholder="+919723185650" value={b.phone} onChange={(e) => setButtons((bs) => bs.map((x, j) => (j === i ? { ...x, phone: e.target.value } : x)))} />}
                  <Button variant="tertiary" size="md" onClick={() => setButtons((bs) => bs.filter((_, j) => j !== i))}><X className="size-4" /></Button>
                  {errs[`b${i}`] && <div className="w-full text-[12px] text-[color:var(--danger)]">{errs[`b${i}`]}</div>}
                </div>
              ))}
              {buttons.length < 3 && <Button size="sm" variant="secondary" onClick={() => setButtons((bs) => [...bs, { type: 'URL', text: '', url: '', phone: '' }])}>+ Add button</Button>}
            </div>
            {errs.submit && <div className="rounded-[6px] bg-[color:var(--danger-bg)] px-3 py-2 text-[12.5px] text-[color:var(--danger)]">{errs.submit}</div>}
          </div>
          <div>
            <div className="mb-1.5 text-[12px] font-bold text-[color:var(--text-secondary)]">Preview</div>
            <div className="rounded-[10px] bg-[#efeae2] p-3">
              <div className="whitespace-pre-wrap rounded-[8px] rounded-tl-none bg-white px-2.5 py-2 text-[13px] shadow-sm">
                {f.headerText && <div className="mb-1 font-bold">{f.headerText}</div>}
                {f.body ? waFormat(preview) : <span className="text-[#8696a0]">Your message…</span>}
                {f.footer && <div className="mt-1 text-[11px] text-[#667781]">{f.footer}</div>}
              </div>
              {buttons.filter((b) => b.text).map((b, i) => <div key={i} className="mt-1 rounded-[8px] bg-white py-1.5 text-center text-[12.5px] font-bold text-[#027eb5] shadow-sm">{b.text}</div>)}
            </div>
            <p className="mt-2 text-[11.5px] text-[color:var(--text-muted)]">Meta reviews new templates — usually within minutes, at most 24 hours. Only approved templates can be sent.</p>
          </div>
        </div>
      </DialogPanel>
    </AdminModal>
  );
}
