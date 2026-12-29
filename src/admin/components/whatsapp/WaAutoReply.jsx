// Admin → WhatsApp → Auto-reply: welcome message (+ buttons), office hours / away message and keyword replies.
// Rules run on the server for every incoming customer message (WhatsAppAutoReply.cs); this page only edits them.
import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Bot, Clock, ExternalLink, KeyRound, MessageSquareReply, Plus, RotateCcw, Save, Trash2, UserRound } from 'lucide-react';
import api from '@/services/api';
import { Badge, Button, Card, Field, Segmented, Skeleton, cn } from '@/admin/ui';
import { errMsg, unwrap, waFormat } from './waUtils';

const DAYS = [['1', 'Mon'], ['2', 'Tue'], ['3', 'Wed'], ['4', 'Thu'], ['5', 'Fri'], ['6', 'Sat'], ['0', 'Sun']];
const MAX_BUTTONS = 3;
const MAX_RULES = 30;
const SAMPLE_NAME = 'Rahul';

const fill = (text = '', name = SAMPLE_NAME) =>
  text.replace(/\{name\}/gi, name).replace(/[ \t]+([,!.?])/g, '$1').replace(/[ \t]{2,}/g, ' ');
const words = (s = '') => [...new Set(s.split(',').map((w) => w.trim().toLowerCase()).filter(Boolean))];

/** Same checks as the server (WaAutoReply.Validate) so mistakes show before saving. */
function validate(c) {
  const w = c.welcome; const o = c.officeHours;
  if (c.pauseAfterAgentMinutes < 0 || c.pauseAfterAgentMinutes > 1440) return ['general', 'Pause must be between 0 and 1440 minutes.'];
  if (w.enabled && !w.text.trim()) return ['welcome', 'Write the welcome message.'];
  if (w.text.length > 1024) return ['welcome', 'The welcome message can be at most 1024 characters.'];
  if (w.gapHours < 1 || w.gapHours > 720) return ['welcome', 'Gap must be between 1 and 720 hours.'];
  if (w.buttonMode === 'reply') {
    const b = w.buttons.filter((x) => x.title.trim());
    if (!b.length) return ['welcome', 'Add at least one quick-reply button, or choose “No buttons”.'];
    if (b.some((x) => x.title.trim().length > 20)) return ['welcome', 'Button names can be at most 20 characters.'];
    if (new Set(b.map((x) => x.title.trim().toLowerCase())).size !== b.length) return ['welcome', 'Button names must be different.'];
    if (b.some((x) => !x.reply.trim())) return ['welcome', 'Write the answer for every button.'];
  }
  if (w.buttonMode === 'url') {
    if (!w.urlTitle.trim() || w.urlTitle.trim().length > 20) return ['welcome', 'Website button name must be 1–20 characters.'];
    if (!/^https:\/\/\S+$/.test(w.url.trim())) return ['welcome', 'The website link must start with https://'];
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(o.open) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(o.close)) return ['hours', 'Set the opening and closing time.'];
  if (o.open === o.close) return ['hours', 'Opening and closing time can’t be the same.'];
  if (o.enabled && !o.days.length) return ['hours', 'Pick at least one working day.'];
  if (o.enabled && !o.awayText.trim()) return ['hours', 'Write the away message.'];
  if (o.gapHours < 1 || o.gapHours > 168) return ['hours', 'Gap must be between 1 and 168 hours.'];
  for (let i = 0; i < c.keywords.length; i += 1) {
    const k = c.keywords[i];
    if (!k.words.trim() && !k.reply.trim()) continue;
    if (!words(k.words).length) return [`kw${i}`, 'Add at least one word.'];
    if (!k.reply.trim()) return [`kw${i}`, 'Write the answer.'];
  }
  return null;
}

/** Which rule would answer a test message — mirrors the server order. */
function simulate(c, text, outside) {
  const t = text.trim().toLowerCase();
  if (!t) return null;
  const b = c.welcome.buttonMode === 'reply' ? c.welcome.buttons.findIndex((x) => x.title.trim().toLowerCase() === t) : -1;
  if (b >= 0) return { kind: 'button', index: b };
  for (let i = 0; i < c.keywords.length; i += 1) {
    const k = c.keywords[i];
    if (!k.enabled) continue;
    for (const w of words(k.words)) {
      const hit = k.match === 'exact' ? t === w : new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u').test(t);
      if (hit) return { kind: 'keyword', index: i };
    }
  }
  if (outside && c.officeHours.enabled) return { kind: 'away' };
  return c.welcome.enabled ? { kind: 'welcome' } : { kind: 'none' };
}

export default function WaAutoReply() {
  const [cfg, setCfg] = useState(null);
  const [saved, setSaved] = useState('');
  const [stats, setStats] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [focus, setFocus] = useState({ kind: 'welcome' });

  const load = useCallback(async () => {
    try {
      const d = unwrap(await api.get('/admin/whatsapp/auto-reply'));
      setCfg(d.config); setSaved(JSON.stringify(d.config)); setStats(d.last30 || {});
    } catch (e) { toast.error(errMsg(e, 'Auto-reply settings could not be loaded')); setCfg(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const dirty = cfg && JSON.stringify(cfg) !== saved;
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const patch = (fn) => { setCfg((c) => { const n = structuredClone(c); fn(n); return n; }); setErr(null); };

  const save = async (override) => {
    const next = override || cfg;
    const v = validate(next);
    if (v) { setErr(v); toast.error(v[1]); return; }
    setBusy(true);
    try {
      const d = unwrap(await api.put('/admin/whatsapp/auto-reply', next));
      setCfg(d.config); setSaved(JSON.stringify(d.config));
      toast.success(d.config.enabled ? 'Auto-reply is ON — customers will get these replies' : 'Saved — auto-reply is OFF');
    } catch (e) { toast.error(errMsg(e, 'Could not save')); } finally { setBusy(false); }
  };

  if (cfg === null) return <div className="grid gap-4 xl:grid-cols-[1fr_380px]"><Skeleton className="h-96 w-full" /><Skeleton className="h-96 w-full" /></div>;
  if (cfg === false) return <Card title="Auto-reply"><div className="p-4 text-[13px]"><Button size="sm" onClick={load}><RotateCcw className="size-3.5" />Try again</Button></div></Card>;

  const w = cfg.welcome; const o = cfg.officeHours;
  const errFor = (key) => (err && err[0] === key ? <p className="text-[12.5px] text-[color:var(--danger)]">{err[1]}</p> : null);

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-4">
        {/* Master switch */}
        <Card title="Auto-reply" actions={<>
          {dirty && <Badge tone="warning">Unsaved changes</Badge>}
          {dirty && <Button size="sm" variant="tertiary" onClick={() => { setCfg(JSON.parse(saved)); setErr(null); }}>Discard</Button>}
          <Button size="sm" loading={busy} disabled={!dirty} onClick={() => save()}><Save className="size-3.5" />Save</Button>
        </>}>
          <div className="space-y-3 p-3 text-[13px]">
            <div className="flex flex-wrap items-center gap-3">
              <Toggle checked={cfg.enabled} onChange={(v) => patch((c) => { c.enabled = v; })} label="Auto-reply on/off" />
              <div className="min-w-[220px] flex-1">
                <div className="font-bold text-[color:var(--text-primary)]">{cfg.enabled ? 'Auto-reply is ON' : 'Auto-reply is OFF'}</div>
                <div className="text-[12px] text-[color:var(--text-muted)]">When a customer messages your WhatsApp number, these replies go out instantly. They are free — they are sent inside the 24-hour chat the customer opened.</div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 rounded-[6px] bg-[color:var(--surface-secondary)] px-3 py-2 text-[12.5px]">
              <UserRound className="size-4 text-[color:var(--text-muted)]" />
              Stay quiet for
              <input type="number" min={0} max={1440} className="input-field h-7 w-20 text-[12.5px]" value={cfg.pauseAfterAgentMinutes}
                onChange={(e) => patch((c) => { c.pauseAfterAgentMinutes = Math.max(0, Math.min(1440, Number(e.target.value) || 0)); })} />
              minutes after a team member replies in the chat <span className="text-[color:var(--text-muted)]">(0 = never pause)</span>
            </div>
            {errFor('general')}
            <div className="flex flex-wrap gap-2 text-[12px] text-[color:var(--text-muted)]">
              Last 30 days:
              <Badge tone="neutral">{stats.welcome || 0} welcome</Badge>
              <Badge tone="neutral">{stats.button || 0} button answers</Badge>
              <Badge tone="neutral">{stats.keyword || 0} keyword answers</Badge>
              <Badge tone="neutral">{stats.away || 0} away</Badge>
            </div>
          </div>
        </Card>

        {/* Welcome */}
        <Card title={<span className="inline-flex items-center gap-1.5"><MessageSquareReply className="size-4" />Welcome message</span>}
          actions={<Toggle checked={w.enabled} onChange={(v) => patch((c) => { c.welcome.enabled = v; })} label="Welcome message on/off" />}>
          <div className={cn('space-y-3 p-3', !w.enabled && 'opacity-60')} onFocus={() => setFocus({ kind: 'welcome' })}>
            <Field label="Message" hint={`${w.text.length}/1024`}>
              <textarea className="input-field min-h-32 w-full py-2 text-[13px]" maxLength={1024} value={w.text}
                onChange={(e) => patch((c) => { c.welcome.text = e.target.value; })} />
            </Field>
            <FormatHelp onName={() => patch((c) => { c.welcome.text = `${c.welcome.text}{name}`; })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Send it">
                <select className="input-field w-full" value={w.trigger} onChange={(e) => patch((c) => { c.welcome.trigger = e.target.value; })}>
                  <option value="gap">When a customer writes after a quiet gap</option>
                  <option value="first">Only on a customer’s very first message</option>
                </select>
              </Field>
              {w.trigger === 'gap' && (
                <Field label="Quiet gap (hours)" hint="24 = once a day at most">
                  <input type="number" min={1} max={720} className="input-field w-full" value={w.gapHours}
                    onChange={(e) => patch((c) => { c.welcome.gapHours = Number(e.target.value) || 1; })} />
                </Field>
              )}
            </div>
            <div>
              <div className="mb-1 text-[12px] font-bold text-[color:var(--text-secondary)]">Buttons under the message</div>
              <Segmented size="sm" value={w.buttonMode} onChange={(v) => patch((c) => { c.welcome.buttonMode = v; })}
                options={[{ value: 'none', label: 'No buttons' }, { value: 'reply', label: 'Quick replies (up to 3)' }, { value: 'url', label: 'Website button' }]} />
            </div>
            {w.buttonMode === 'reply' && (
              <div className="space-y-2">
                {w.buttons.map((b, i) => (
                  <div key={i} className="rounded-[6px] border border-[color:var(--border)] p-2.5" onFocus={(e) => { e.stopPropagation(); setFocus({ kind: 'button', index: i }); }}>
                    <div className="flex items-center gap-2">
                      <input className="input-field h-8 flex-1 text-[13px] font-bold" maxLength={20} placeholder={`Button ${i + 1} name`} value={b.title}
                        onChange={(e) => patch((c) => { c.welcome.buttons[i].title = e.target.value; })} />
                      <span className="w-10 text-right text-[11px] text-[color:var(--text-muted)]">{b.title.length}/20</span>
                      <Button size="sm" variant="tertiary" aria-label="Remove button" onClick={() => patch((c) => { c.welcome.buttons.splice(i, 1); })}><Trash2 className="size-3.5" /></Button>
                    </div>
                    <textarea className="input-field mt-2 min-h-16 w-full py-2 text-[13px]" placeholder="Answer sent when the customer taps this button" value={b.reply}
                      onChange={(e) => patch((c) => { c.welcome.buttons[i].reply = e.target.value; })} />
                  </div>
                ))}
                {w.buttons.length < MAX_BUTTONS && (
                  <Button size="sm" variant="secondary" onClick={() => patch((c) => { c.welcome.buttons.push({ title: '', reply: '' }); })}><Plus className="size-3.5" />Add button</Button>
                )}
              </div>
            )}
            {w.buttonMode === 'url' && (
              <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
                <Field label="Button name" hint={`${w.urlTitle.length}/20`}>
                  <input className="input-field w-full" maxLength={20} value={w.urlTitle} onChange={(e) => patch((c) => { c.welcome.urlTitle = e.target.value; })} />
                </Field>
                <Field label="Opens link">
                  <input className="input-field w-full" placeholder="https://www.wahspices.in" value={w.url} onChange={(e) => patch((c) => { c.welcome.url = e.target.value.trim(); })} />
                </Field>
              </div>
            )}
            {errFor('welcome')}
          </div>
        </Card>

        {/* Office hours */}
        <Card title={<span className="inline-flex items-center gap-1.5"><Clock className="size-4" />Office hours &amp; away message</span>}
          actions={<Toggle checked={o.enabled} onChange={(v) => patch((c) => { c.officeHours.enabled = v; })} label="Office hours on/off" />}>
          <div className={cn('space-y-3 p-3', !o.enabled && 'opacity-60')} onFocus={() => setFocus({ kind: 'away' })}>
            <p className="text-[12px] text-[color:var(--text-muted)]">Outside these hours (India time) customers get the away message instead of the welcome message. Keyword and button answers still work.</p>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map(([d, label]) => {
                const on = o.days.includes(Number(d));
                return (
                  <button key={d} type="button" onClick={() => patch((c) => { const n = Number(d); c.officeHours.days = on ? c.officeHours.days.filter((x) => x !== n) : [...c.officeHours.days, n]; })}
                    className={cn('h-8 w-12 rounded-[6px] border text-[12.5px] font-bold transition-colors', on ? 'border-[#25d366] bg-[#25d366]/15 text-[color:var(--text-primary)]' : 'border-[color:var(--border)] text-[color:var(--text-muted)]')}>
                    {label}
                  </button>
                );
              })}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Opens at"><input type="time" className="input-field w-full" value={o.open} onChange={(e) => patch((c) => { c.officeHours.open = e.target.value; })} /></Field>
              <Field label="Closes at"><input type="time" className="input-field w-full" value={o.close} onChange={(e) => patch((c) => { c.officeHours.close = e.target.value; })} /></Field>
              <Field label="Repeat away after (hours)">
                <input type="number" min={1} max={168} className="input-field w-full" value={o.gapHours} onChange={(e) => patch((c) => { c.officeHours.gapHours = Number(e.target.value) || 1; })} />
              </Field>
            </div>
            <Field label="Away message">
              <textarea className="input-field min-h-24 w-full py-2 text-[13px]" value={o.awayText} onChange={(e) => patch((c) => { c.officeHours.awayText = e.target.value; })} />
            </Field>
            {errFor('hours')}
          </div>
        </Card>

        {/* Keywords */}
        <Card title={<span className="inline-flex items-center gap-1.5"><KeyRound className="size-4" />Keyword replies</span>}
          actions={cfg.keywords.length < MAX_RULES && (
            <Button size="sm" variant="secondary" onClick={() => { patch((c) => { c.keywords.push({ enabled: true, words: '', match: 'contains', reply: '' }); }); setFocus({ kind: 'keyword', index: cfg.keywords.length }); }}>
              <Plus className="size-3.5" />Add keyword reply
            </Button>
          )}>
          <div className="space-y-2 p-3">
            <p className="text-[12px] text-[color:var(--text-muted)]">If a customer’s message contains one of these words, this answer is sent instead of the welcome message. Separate words with commas — Hindi, Gujarati and English all work.</p>
            {cfg.keywords.length === 0 && <p className="py-4 text-center text-[12.5px] text-[color:var(--text-muted)]">No keyword replies yet.</p>}
            {cfg.keywords.map((k, i) => (
              <div key={i} className={cn('rounded-[6px] border border-[color:var(--border)] p-2.5', focus.kind === 'keyword' && focus.index === i && 'border-[#25d366]')}
                onFocus={() => setFocus({ kind: 'keyword', index: i })}>
                <div className="flex flex-wrap items-center gap-2">
                  <Toggle checked={k.enabled} onChange={(v) => patch((c) => { c.keywords[i].enabled = v; })} label={`Keyword reply ${i + 1} on/off`} />
                  <input className="input-field h-8 min-w-[200px] flex-1 text-[13px]" placeholder="price, rate, price list" value={k.words}
                    onChange={(e) => patch((c) => { c.keywords[i].words = e.target.value; })} />
                  <select className="input-field h-8 w-40 text-[12.5px]" value={k.match} onChange={(e) => patch((c) => { c.keywords[i].match = e.target.value; })}>
                    <option value="contains">Message contains</option>
                    <option value="exact">Message is exactly</option>
                  </select>
                  <Button size="sm" variant="tertiary" aria-label="Delete keyword reply" onClick={() => { patch((c) => { c.keywords.splice(i, 1); }); setFocus({ kind: 'welcome' }); }}><Trash2 className="size-3.5" /></Button>
                </div>
                <textarea className={cn('input-field mt-2 min-h-16 w-full py-2 text-[13px]', !k.enabled && 'opacity-60')} placeholder="Answer" value={k.reply}
                  onChange={(e) => patch((c) => { c.keywords[i].reply = e.target.value; })} />
                {errFor(`kw${i}`)}
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Preview cfg={cfg} focus={focus} setFocus={setFocus} />
    </div>
  );
}

function Preview({ cfg, focus, setFocus }) {
  const [test, setTest] = useState('');
  const [outside, setOutside] = useState(false);
  const sim = useMemo(() => simulate(cfg, test, outside), [cfg, test, outside]);
  const shown = sim || focus;
  const w = cfg.welcome;

  let customer = test.trim() || 'Hi';
  let body = ''; let buttons = null; let url = null; let label = '';
  if (shown.kind === 'button' && w.buttons[shown.index]) {
    customer = test.trim() || w.buttons[shown.index].title || 'Button';
    body = w.buttons[shown.index].reply; label = `Answer to button “${w.buttons[shown.index].title || shown.index + 1}”`;
  } else if (shown.kind === 'keyword' && cfg.keywords[shown.index]) {
    customer = test.trim() || words(cfg.keywords[shown.index].words)[0] || 'price';
    body = cfg.keywords[shown.index].reply; label = `Keyword reply ${shown.index + 1}`;
  } else if (shown.kind === 'away') {
    body = cfg.officeHours.awayText; label = 'Away message (outside office hours)';
  } else if (shown.kind === 'none') {
    body = ''; label = 'No reply — welcome message is off';
  } else {
    body = w.text; label = 'Welcome message';
    if (w.buttonMode === 'reply') buttons = w.buttons.filter((b) => b.title.trim());
    if (w.buttonMode === 'url' && w.urlTitle.trim()) url = w.urlTitle;
  }

  return (
    <div className="space-y-3 xl:sticky xl:top-4">
      <Card title={<span className="inline-flex items-center gap-1.5"><Bot className="size-4" />Preview</span>}>
        <div className="space-y-2 border-b border-[color:var(--border)] p-3">
          <input className="input-field h-8 w-full text-[13px]" placeholder="Type a test message, e.g. price" value={test} onChange={(e) => setTest(e.target.value)} />
          <label className="flex items-center gap-2 text-[12px] text-[color:var(--text-muted)]">
            <input type="checkbox" checked={outside} onChange={(e) => setOutside(e.target.checked)} /> Pretend it’s outside office hours
          </label>
          {!test && (
            <div className="flex flex-wrap gap-1">
              <Chip on={focus.kind === 'welcome'} onClick={() => setFocus({ kind: 'welcome' })}>Welcome</Chip>
              {w.buttonMode === 'reply' && w.buttons.map((b, i) => <Chip key={i} on={focus.kind === 'button' && focus.index === i} onClick={() => setFocus({ kind: 'button', index: i })}>{b.title || `Button ${i + 1}`}</Chip>)}
              <Chip on={focus.kind === 'away'} onClick={() => setFocus({ kind: 'away' })}>Away</Chip>
              {cfg.keywords.map((k, i) => <Chip key={`k${i}`} on={focus.kind === 'keyword' && focus.index === i} onClick={() => setFocus({ kind: 'keyword', index: i })}>{words(k.words)[0] || `Keyword ${i + 1}`}</Chip>)}
            </div>
          )}
        </div>
        <div className="min-h-[320px] space-y-2 bg-[#efeae2] p-3 text-[13px]">
          <div className="text-center text-[11px] text-black/50">{label}{!cfg.enabled && ' · auto-reply is OFF'}</div>
          <div className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-[8px] rounded-tr-none bg-[#d9fdd3] px-3 py-1.5 text-black shadow-sm">{customer}</div>
          {body && (
            <div className="max-w-[90%]">
              <div className="whitespace-pre-wrap rounded-[8px] rounded-tl-none bg-white px-3 py-2 text-black shadow-sm">{waFormat(fill(body))}</div>
              {url && <div className="mt-0.5 flex items-center justify-center gap-1.5 rounded-[8px] bg-white py-2 text-[13px] font-bold text-[#027eb5] shadow-sm"><ExternalLink className="size-3.5" />{url}</div>}
              {buttons?.map((b, i) => <div key={i} className="mt-0.5 rounded-[8px] bg-white py-2 text-center text-[13px] font-bold text-[#027eb5] shadow-sm">{b.title}</div>)}
            </div>
          )}
        </div>
      </Card>
      <p className="px-1 text-[11.5px] text-[color:var(--text-muted)]"><b>{'{name}'}</b> becomes the customer’s WhatsApp first name (shown here as “{SAMPLE_NAME}”). STOP / START messages are always handled automatically.</p>
    </div>
  );
}

function FormatHelp({ onName }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[color:var(--text-muted)]">
      <Button size="sm" variant="secondary" onClick={onName}>+ Customer name</Button>
      <span><b>*bold*</b> · <i>_italic_</i> · <s>~strike~</s> · links work as typed</span>
    </div>
  );
}

function Chip({ on, onClick, children }) {
  return (
    <button type="button" onClick={onClick}
      className={cn('max-w-[140px] truncate rounded-full border px-2 py-0.5 text-[11.5px] font-bold', on ? 'border-[#25d366] bg-[#25d366]/15 text-[color:var(--text-primary)]' : 'border-[color:var(--border)] text-[color:var(--text-muted)]')}>
      {children}
    </button>
  );
}

function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cn('relative h-5 w-9 shrink-0 rounded-full transition-colors', checked ? 'bg-[#25d366]' : 'bg-[color:var(--border-strong,#c9c9c9)]')}>
      <span className={cn('absolute top-0.5 size-4 rounded-full bg-white shadow transition-all', checked ? 'left-[18px]' : 'left-0.5')} />
    </button>
  );
}
