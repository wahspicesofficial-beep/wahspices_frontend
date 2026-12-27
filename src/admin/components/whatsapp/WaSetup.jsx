// Admin → WhatsApp → Setup: connection status, webhook, test message, business profile, QR codes.
import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Camera, CheckCircle2, Circle, Copy, ExternalLink, Link2, QrCode, RefreshCw, Send, Store, Trash2, XCircle } from 'lucide-react';
import api from '@/services/api';
import { Badge, Button, Card, Field, Skeleton } from '@/admin/ui';
import { errMsg, unwrap } from './waUtils';

const copy = (t) => navigator.clipboard?.writeText(t).then(() => toast.success('Copied'), () => toast.error('Copy failed'));
// WhatsApp business categories (value sent to Meta → label customers see).
const VERTICALS = [
  ['RETAIL', 'Shopping & retail'], ['GROCERY', 'Grocery store / supermarket'], ['RESTAURANT', 'Restaurant / food'],
  ['APPAREL', 'Clothing & apparel'], ['BEAUTY', 'Beauty, spa & salon'], ['HEALTH', 'Medical & health'], ['EDU', 'Education'],
  ['ENTERTAIN', 'Entertainment'], ['EVENT_PLAN', 'Event planning & service'], ['FINANCE', 'Finance & banking'],
  ['HOTEL', 'Hotel & lodging'], ['TRAVEL', 'Travel & transportation'], ['AUTO', 'Automotive'],
  ['PROF_SERVICES', 'Professional services'], ['NONPROFIT', 'Non-profit'], ['GOVT', 'Public service'], ['OTHER', 'Other'],
];
const PHOTO_MAX = 5 * 1024 * 1024;

export default function WaSetup({ status, reload }) {
  if (!status) return <Skeleton className="h-64 w-full" />;
  const s = status;
  const cfg = [
    ['WhatsApp:Enabled = true', s.enabled],
    ['WhatsApp:AccessToken (permanent system-user token)', !s.missing.some((m) => m.includes('AccessToken'))],
    ['WhatsApp:PhoneNumberId', !s.missing.some((m) => m.includes('PhoneNumberId'))],
    ['WhatsApp:BusinessAccountId (WABA ID)', !s.missing.some((m) => m.includes('BusinessAccountId'))],
    ['WhatsApp:AppSecret (checks webhook signatures)', s.appSecretSet],
    ['WhatsApp:VerifyToken (your secret word for the webhook)', s.verifyTokenSet],
    ['WhatsApp:AppId (only for the invoice PDF template)', !s.missing.some((m) => m.includes('AppId'))],
  ];
  const p = s.phone;
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card title="Connection" actions={<Button size="sm" variant="tertiary" onClick={reload}><RefreshCw className="size-3.5" /></Button>}>
        <div className="space-y-3 p-3 text-[13px]">
          <div className="flex items-center gap-2">
            {s.configured ? <Badge tone="success">Connected</Badge> : <Badge tone="danger">Not connected</Badge>}
            {s.configured && s.phoneError && <Badge tone="danger">Meta rejected the token / number</Badge>}
          </div>
          {p && (
            <div className="grid grid-cols-2 gap-2 rounded-[6px] bg-[color:var(--surface-secondary)] p-3">
              <Info k="Number" v={p.display_phone_number} />
              <Info k="Display name" v={`${p.verified_name || '—'}${p.name_status ? ` (${String(p.name_status).toLowerCase().replace(/_/g, ' ')})` : ''}`} />
              <Info k="Quality" v={p.quality_rating} tone={p.quality_rating === 'GREEN' ? 'success' : p.quality_rating === 'RED' ? 'danger' : 'warning'} />
              <Info k="Daily limit" v={(p.messaging_limit_tier || '').replace('TIER_', '').replace('UNLIMITED', 'Unlimited') || '—'} />
              <Info k="Verification" v={p.code_verification_status} />
              <Info k="API" v={`Cloud API ${s.apiVersion}`} />
            </div>
          )}
          {s.phoneError && <div className="rounded-[6px] bg-[color:var(--danger-bg)] px-3 py-2 text-[12.5px] text-[color:var(--danger)]">{s.phoneError}</div>}
          <div>
            <div className="mb-1 text-[12px] font-bold text-[color:var(--text-secondary)]">Server settings (appsettings.json → "WhatsApp")</div>
            <ul className="space-y-1">
              {cfg.map(([label, ok]) => (
                <li key={label} className="flex items-center gap-2">{ok ? <CheckCircle2 className="size-4 text-[#1fa855]" /> : <XCircle className="size-4 text-[color:var(--danger)]" />}<span className={ok ? '' : 'text-[color:var(--text-muted)]'}>{label}</span></li>
              ))}
            </ul>
            <p className="mt-2 text-[12px] text-[color:var(--text-muted)]">These secrets live only in the server's appsettings.json — they are never shown or edited here. Restart the API after changing them.</p>
          </div>
        </div>
      </Card>

      <Card title="Webhook (customer replies + delivery ticks)">
        <div className="space-y-3 p-3 text-[13px]">
          <Field label="Callback URL" hint="Meta Developer App → WhatsApp → Configuration → Webhook">
            <div className="flex gap-1.5"><input readOnly className="input-field w-full font-mono text-[12px]" value={s.webhookUrl} /><Button variant="secondary" onClick={() => copy(s.webhookUrl)}><Copy className="size-4" /></Button></div>
          </Field>
          <div className="text-[12.5px]">Verify token: {s.verifyTokenSet ? <Badge tone="success">set on server</Badge> : <Badge tone="danger">missing</Badge>} — type the same word in Meta.</div>
          <div className="text-[12.5px]">Subscribe these fields: <code className="rounded bg-black/5 px-1">messages</code>, <code className="rounded bg-black/5 px-1">message_template_status_update</code></div>
          <div className="flex flex-wrap items-center gap-2">
            {s.subscribedApps?.length ? <Badge tone="success">App subscribed to this WhatsApp account</Badge> : <Badge tone="warning">App not subscribed yet</Badge>}
            <SubscribeButton disabled={!s.canManage} onDone={reload} />
          </div>
        </div>
      </Card>

      <TestCard disabled={!s.configured} />
      <ProfileCard disabled={!s.configured} />
      <QrCard disabled={!s.configured} />
      <Guide />
    </div>
  );
}

const Info = ({ k, v, tone }) => (
  <div><div className="text-[11.5px] text-[color:var(--text-muted)]">{k}</div>{tone ? <Badge tone={tone}>{v || '—'}</Badge> : <div className="font-bold">{v || '—'}</div>}</div>
);

function SubscribeButton({ disabled, onDone }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button size="sm" variant="secondary" disabled={disabled} loading={busy} onClick={async () => {
      setBusy(true);
      try { const r = await api.post('/admin/whatsapp/subscribe-app'); toast.success(r.data?.message || 'Subscribed'); onDone(); }
      catch (e) { toast.error(errMsg(e, 'Subscription failed')); } finally { setBusy(false); }
    }}><Link2 className="size-3.5" />Subscribe app</Button>
  );
}

function TestCard({ disabled }) {
  const [phone, setPhone] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    const d = phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (!/^[6-9]\d{9}$/.test(d)) { setErr('Enter a valid 10-digit mobile number.'); return; }
    setBusy(true);
    try { const r = await api.post('/admin/whatsapp/test', { phone: d }); toast.success(r.data?.message || 'Test message sent'); }
    catch (e) { setErr(errMsg(e, 'Test message failed')); } finally { setBusy(false); }
  };
  return (
    <Card title="Send a test message">
      <div className="space-y-2 p-3">
        <p className="text-[12.5px] text-[color:var(--text-muted)]">Sends Meta's built-in “hello_world” template — the quickest way to check the token and number work.</p>
        <Field error={err}>
          <div className="flex gap-1.5">
            <input className="input-field w-full" inputMode="numeric" placeholder="Your WhatsApp number" value={phone} onChange={(e) => { setPhone(e.target.value); setErr(''); }} onKeyDown={(e) => e.key === 'Enter' && send()} />
            <Button disabled={disabled} loading={busy} onClick={send}><Send className="size-4" />Send</Button>
          </div>
        </Field>
      </div>
    </Card>
  );
}

function ProfileCard({ disabled }) {
  const [f, setF] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (disabled) return;
    try { const d = unwrap(await api.get('/admin/whatsapp/profile')) || {}; setF({ about: d.about || '', address: d.address || '', description: d.description || '', email: d.email || '', websites: (d.websites || []).join('\n'), vertical: d.vertical && d.vertical !== 'UNDEFINED' ? d.vertical : 'RETAIL', picture: d.profile_picture_url }); }
    catch (e) { setErr(errMsg(e, 'Profile could not be loaded')); }
  }, [disabled]);
  useEffect(() => { load(); }, [load]);
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setErr(''); };
  const save = async () => {
    const websites = f.websites.split(/\s+/).map((w) => w.trim()).filter(Boolean);
    if (f.about.length > 139) { setErr('About can be at most 139 characters.'); return; }
    if (websites.length > 2 || websites.some((w) => !/^https?:\/\/\S+$/.test(w))) { setErr('Up to 2 websites, each starting with https://'); return; }
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) { setErr('Enter a valid email.'); return; }
    setBusy(true);
    try { await api.put('/admin/whatsapp/profile', { about: f.about, address: f.address, description: f.description, email: f.email, websites, vertical: f.vertical }); toast.success('Business profile updated'); }
    catch (e) { setErr(errMsg(e, 'Could not save the profile')); } finally { setBusy(false); }
  };
  return (
    <Card title="WhatsApp business profile" actions={f && <Button size="sm" loading={busy} onClick={save}>Save</Button>}>
      <div className="space-y-2.5 p-3">
        {disabled ? <p className="text-[12.5px] text-[color:var(--text-muted)]">Available once WhatsApp is connected.</p> : !f ? (err ? <p className="text-[12.5px] text-[color:var(--danger)]">{err}</p> : <Skeleton className="h-40 w-full" />) : (
          <>
            <ProfilePhoto url={f.picture} onChange={(url) => setF((x) => ({ ...x, picture: url }))} />
            <Field label="About (status line)" hint={`${f.about.length}/139`}><input className="input-field w-full" maxLength={139} value={f.about} onChange={set('about')} /></Field>
            <Field label="Description"><textarea className="input-field min-h-16 w-full py-2" maxLength={512} value={f.description} onChange={set('description')} /></Field>
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Email"><input className="input-field w-full" value={f.email} onChange={set('email')} /></Field>
              <Field label="Category"><select className="input-field w-full" value={f.vertical} onChange={set('vertical')}>{VERTICALS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></Field>
            </div>
            <Field label="Address"><input className="input-field w-full" maxLength={256} value={f.address} onChange={set('address')} /></Field>
            <Field label="Websites (one per line, max 2)"><textarea className="input-field min-h-14 w-full py-2" value={f.websites} onChange={set('websites')} /></Field>
            {err && <p className="text-[12.5px] text-[color:var(--danger)]">{err}</p>}
          </>
        )}
      </div>
    </Card>
  );
}

function ProfilePhoto({ url, onChange }) {
  const input = useRef(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErr('');
    if (!['image/jpeg', 'image/png'].includes(file.type)) { setErr('Use a JPG or PNG photo.'); return; }
    if (file.size > PHOTO_MAX) { setErr('The photo must be smaller than 5 MB.'); return; }
    const local = URL.createObjectURL(file);
    const dims = await new Promise((ok) => { const img = new Image(); img.onload = () => ok([img.naturalWidth, img.naturalHeight]); img.onerror = () => ok([0, 0]); img.src = local; });
    if (dims[0] < 192 || dims[1] < 192) { URL.revokeObjectURL(local); setErr('The photo is too small — use at least 640 × 640 px.'); return; }
    setPreview(local);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const d = unwrap(await api.post('/admin/whatsapp/profile/photo', fd, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 }));
      onChange(d?.pictureUrl || url);
      toast.success('Profile photo updated on WhatsApp');
    } catch (ex) { setPreview(null); setErr(errMsg(ex, 'The photo could not be updated')); } finally { setBusy(false); }
  };
  const shown = preview || url;
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={() => input.current?.click()} disabled={busy} aria-label="Change profile photo"
        className="group relative size-16 shrink-0 overflow-hidden rounded-full border border-[color:var(--border)] bg-[color:var(--surface-secondary)]">
        {shown ? <img loading="lazy" decoding="async" src={shown} alt="" className="size-full object-cover" /> : <Store className="m-auto size-7 text-[color:var(--text-muted)]" />}
        <span className={`absolute inset-0 flex items-center justify-center bg-black/45 text-white transition-opacity ${busy ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
          {busy ? <RefreshCw className="size-5 animate-spin" /> : <Camera className="size-5" />}
        </span>
      </button>
      <div className="min-w-0 text-[12px] text-[color:var(--text-muted)]">
        <Button size="sm" variant="secondary" loading={busy} onClick={() => input.current?.click()}><Camera className="size-3.5" />{url ? 'Change photo' : 'Upload photo'}</Button>
        <div className="mt-1">Square JPG/PNG, 640 × 640 px recommended, under 5 MB. Shown as a circle — keep the logo centred.</div>
        {err && <div className="mt-1 text-[color:var(--danger)]">{err}</div>}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png" className="hidden" onChange={pick} />
    </div>
  );
}

function QrCard({ disabled }) {
  const [list, setList] = useState(null);
  const [msg, setMsg] = useState('Hi Wah Spices! I would like to order masalas.');
  const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    if (disabled) return;
    try { setList(unwrap(await api.get('/admin/whatsapp/qr-codes')) || []); } catch (e) { setList([]); toast.error(errMsg(e, 'QR codes could not be loaded')); }
  }, [disabled]);
  useEffect(() => { load(); }, [load]);
  const create = async () => {
    if (!msg.trim() || msg.length > 140) { toast.error('Message is required (max 140 characters)'); return; }
    setBusy('new');
    try { await api.post('/admin/whatsapp/qr-codes', { message: msg.trim() }); toast.success('QR code created'); load(); }
    catch (e) { toast.error(errMsg(e, 'QR code could not be created')); } finally { setBusy(''); }
  };
  const remove = async (code) => {
    if (!window.confirm('Delete this QR code? Printed copies will stop working.')) return;
    setBusy(code);
    try { await api.delete(`/admin/whatsapp/qr-codes/${code}`); load(); } catch (e) { toast.error(errMsg(e, 'Delete failed')); } finally { setBusy(''); }
  };
  return (
    <Card title="QR codes & chat links">
      <div className="space-y-3 p-3">
        <p className="text-[12.5px] text-[color:var(--text-muted)]">Print on packets, the shop counter or flyers — scanning opens WhatsApp with your message typed in.</p>
        <div className="flex gap-1.5"><input className="input-field w-full" maxLength={140} value={msg} onChange={(e) => setMsg(e.target.value)} disabled={disabled} /><Button disabled={disabled} loading={busy === 'new'} onClick={create}><QrCode className="size-4" />Create</Button></div>
        {list?.map((q) => (
          <div key={q.code} className="flex items-center gap-3 rounded-[6px] border border-[color:var(--border)] p-2">
            {q.qr_image_url ? <img loading="lazy" decoding="async" src={q.qr_image_url} alt="" className="size-16 rounded bg-white" /> : <QrCode className="size-10" />}
            <div className="min-w-0 flex-1 text-[12.5px]">
              <div className="truncate font-bold">{q.prefilled_message}</div>
              <a href={q.deep_link_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#027eb5]">{q.deep_link_url}<ExternalLink className="size-3" /></a>
            </div>
            <Button size="sm" variant="tertiary" onClick={() => copy(q.deep_link_url)}><Copy className="size-3.5" /></Button>
            <Button size="sm" variant="tertiary" loading={busy === q.code} onClick={() => remove(q.code)}><Trash2 className="size-3.5" /></Button>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Guide() {
  const steps = [
    'business.facebook.com → create the Wah Spices business account and fill in Business Info.',
    'developers.facebook.com → My Apps → Create App (type “Business”) → add the WhatsApp product.',
    'WhatsApp → API Setup → Add phone number: display name “Wah Spices”, category Food & Grocery, verify the number by SMS / call (the number must NOT be active in any WhatsApp app).',
    'Business Settings → Security Center → Start verification (GST / Udyam / shop licence) — lifts the 250-customers-a-day limit.',
    'Business Settings → System users → Add (Admin) → assign the app + WhatsApp account (full control) → Generate token: whatsapp_business_messaging + whatsapp_business_management, expiry Never.',
    'WhatsApp Manager → Payment settings → add a card / UPI for message charges.',
    'Copy Phone number ID, WhatsApp Business Account ID, App ID, App Secret and the token into the server appsettings.json "WhatsApp" section with Enabled = true and your own VerifyToken; restart the API.',
    'Developer App → WhatsApp → Configuration → Webhook: paste the callback URL + verify token, subscribe “messages”, then press “Subscribe app” here and switch the app to Live.',
    'Templates tab → “Submit all for approval”. Once approved, OTP, order, payment, delivery and invoice messages go out automatically.',
  ];
  return (
    <Card title="Setup steps" className="xl:col-span-2">
      <ol className="space-y-1.5 p-3 text-[13px]">
        {steps.map((t, i) => <li key={i} className="flex gap-2"><Circle className="mt-1 size-3 shrink-0 fill-[#25d366] text-[#25d366]" /><span><b>Step {i + 1}.</b> {t}</span></li>)}
      </ol>
    </Card>
  );
}
