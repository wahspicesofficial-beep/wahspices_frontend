import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { CalendarRange, Eye, Save, Check, Clock, Search, MapPin, RotateCcw } from 'lucide-react';
import api from '@/services/api';
import { PageHeader, Card, Button, Segmented, Field, Badge, Skeleton, cn } from '@/admin/ui';
import { FESTIVALS, CATEGORIES, resolveFestival, fillYear, nextOccurrence, fmtDate } from '@/festival/festivals';

const KEY = 'festival';
const DEFAULT_CFG = { mode: 'off', active: 'newyear', startDate: '', endDate: '', colors: true, effects: true, banner: true, festivals: {} };
const errMsg = (err, fallback) => err?.response?.data?.error?.message || fallback;
const DAY = 86400000;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function Switch({ label, hint, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-[6px] border border-[color:var(--border)] p-3 hover:bg-[color:var(--surface-secondary)]">
      <input type="checkbox" className="mt-0.5 size-4 accent-[#1a5c2e]" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="block text-[13px] font-bold text-[color:var(--text-primary)]">{label}</span>
        {hint && <span className="block text-[12px] text-[color:var(--text-muted)]">{hint}</span>}
      </span>
    </label>
  );
}

const dateRange = (occ) => (!occ ? 'No date set' : +occ.from === +occ.to ? fmtDate(occ.from) : `${fmtDate(occ.from)} – ${fmtDate(occ.to)}`);
const daysAway = (occ) => {
  if (!occ) return null;
  if (occ.ongoing) return 'Happening today';
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const d = Math.round((occ.from - today) / DAY);
  return d === 1 ? 'Tomorrow' : `In ${d} days`;
};

export default function AdminFestival() {
  const [state, setState] = useState('loading');
  const [saved, setSaved] = useState(DEFAULT_CFG);
  const [cfg, setCfg] = useState(DEFAULT_CFG);
  const [meta, setMeta] = useState(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [focus, setFocus] = useState('newyear');   // festival whose settings are open

  useEffect(() => {
    let alive = true;
    api.get(`/admin/site-content/${KEY}`)
      .then((res) => {
        if (!alive) return;
        const row = res.data?.data;
        const data = { ...DEFAULT_CFG, ...(row?.data || {}) };
        setSaved(data); setCfg(data); setFocus(data.active || 'newyear');
        setMeta(row ? { updatedAt: row.updatedAt, updatedBy: row.updatedBy } : null);
        setState('ready');
      })
      .catch((err) => {
        if (!alive) return;
        if (err?.response?.status === 404) { setState('ready'); return; }   // never saved yet → defaults
        setState('error');
        toast.error(errMsg(err, 'Could not load the festival settings'));
      });
    return () => { alive = false; };
  }, []);

  const dirty = JSON.stringify(cfg) !== JSON.stringify(saved);
  const set = (patch) => setCfg((c) => ({ ...c, ...patch }));
  const extraOf = (k) => cfg.festivals?.[k] || {};
  const setExtra = (k, patch) => setCfg((c) => ({ ...c, festivals: { ...c.festivals, [k]: { ...(c.festivals?.[k] || {}), ...patch } } }));

  // every festival with its next date (admin overrides applied), sorted soonest first
  const list = useMemo(() => FESTIVALS
    .map((f) => ({ f, occ: nextOccurrence(f, new Date(), cfg.festivals?.[f.key] || {}) }))
    .sort((a, b) => (a.occ ? +a.occ.from : Infinity) - (b.occ ? +b.occ.from : Infinity)), [cfg.festivals]);

  const upcoming = list.filter((x) => x.occ && x.occ.from - Date.now() < 45 * DAY).slice(0, 8);
  const filtered = list.filter(({ f }) => (cat === 'All' || f.cat === cat)
    && (!q.trim() || `${f.name} ${f.region} ${f.cat}`.toLowerCase().includes(q.trim().toLowerCase())));
  const byMonth = filtered.reduce((acc, x) => {
    const label = x.occ ? `${MONTHS[x.occ.from.getMonth()]} ${x.occ.from.getFullYear()}` : 'No date set';
    (acc[label] ||= []).push(x);
    return acc;
  }, {});

  const selected = FESTIVALS.find((f) => f.key === focus) || FESTIVALS[0];
  const selExtra = extraOf(selected.key);
  const selOcc = nextOccurrence(selected, new Date(), selExtra);
  const liveNow = useMemo(() => resolveFestival(cfg, null), [cfg]);

  const save = async () => {
    if (cfg.mode === 'manual' && cfg.startDate && cfg.endDate && cfg.startDate > cfg.endDate) {
      toast.error('The end date must be after the start date'); return;
    }
    const badDate = Object.entries(cfg.festivals || {}).find(([, x]) => x.from && x.to && x.from > x.to);
    if (badDate) { toast.error(`${FESTIVALS.find((f) => f.key === badDate[0])?.name}: the "To" date must be after the "From" date`); return; }
    const badCoupon = Object.entries(cfg.festivals || {}).find(([, x]) => x.couponCode && !/^[A-Za-z0-9_-]{2,30}$/.test(x.couponCode));
    if (badCoupon) { toast.error('Coupon code can only have letters, numbers, - and _ (2–30 characters)'); return; }
    setBusy(true);
    try {
      const res = await api.put(`/admin/site-content/${KEY}`, { data: cfg, isPublic: true });
      const row = res.data?.data;
      setSaved(cfg);
      setMeta({ updatedAt: row?.updatedAt, updatedBy: row?.updatedBy });
      const now = resolveFestival(cfg, null);
      toast.success(now ? `Saved — the ${now.festival.name} theme is now live on the website` : 'Saved — no festival theme is showing on the website right now');
    } catch (err) {
      toast.error(errMsg(err, 'Could not save'));
    } finally { setBusy(false); }
  };

  const preview = (key) => window.open(`/?festival=${encodeURIComponent(key)}`, '_blank', 'noopener');
  const choose = (key) => { setFocus(key); if (cfg.mode !== 'auto') set({ active: key }); };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Festival Theme"
        description={`${FESTIVALS.length} festivals from across India — each with its own colours, banner and animation. Pick a festival, set the mode and save.`}
        actions={(
          <>
            <Button variant="secondary" onClick={() => preview(selected.key)}><Eye className="size-4" /> Preview</Button>
            <Button onClick={save} loading={busy} disabled={!dirty || state !== 'ready'}><Save className="size-4" /> Save</Button>
          </>
        )}
      />

      {state === 'loading' && <Skeleton className="h-64" />}
      {state === 'error' && <Card bodyClassName="p-3"><p className="text-[13px] text-[color:var(--text-muted)]">Could not load the settings. Reload the page and try again.</p></Card>}

      {state === 'ready' && (
        <>
          <Card bodyClassName="p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className={cn('inline-block size-2.5 rounded-full', liveNow ? 'bg-emerald-500' : 'bg-gray-300')} />
                {liveNow
                  ? <span>With these settings the website shows the <b>{liveNow.festival.emoji} {liveNow.festival.name}</b> theme today.</span>
                  : <span>With these settings <b>no</b> festival theme shows on the website today.</span>}
                {dirty && <Badge tone="warning">Unsaved changes</Badge>}
              </div>
              {meta?.updatedAt && <span className="text-[12px] text-[color:var(--text-muted)]">Last saved {new Date(meta.updatedAt).toLocaleString('en-IN')} {meta.updatedBy ? `· ${meta.updatedBy}` : ''}</span>}
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card bodyClassName="p-3 space-y-3" title="When to show">
              <Segmented
                value={cfg.mode}
                onChange={(mode) => set({ mode })}
                options={[{ value: 'off', label: 'Off' }, { value: 'manual', label: 'Manual' }, { value: 'auto', label: 'Auto (by calendar)' }]}
              />
              {cfg.mode === 'off' && <p className="text-[13px] text-[color:var(--text-muted)]">The website stays in its normal green theme.</p>}
              {cfg.mode === 'manual' && (
                <>
                  <p className="text-[13px]">On the website: <b>{(FESTIVALS.find((f) => f.key === cfg.active) || {}).emoji} {(FESTIVALS.find((f) => f.key === cfg.active) || {}).name}</b> <span className="text-[color:var(--text-muted)]">— click any festival below to change it.</span></p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Start date (optional)" hint="Empty = starting now">
                      <input type="date" className="input-field w-full" value={cfg.startDate || ''} onChange={(e) => set({ startDate: e.target.value })} />
                    </Field>
                    <Field label="End date (optional)" hint="Switches off automatically after this day">
                      <input type="date" className="input-field w-full" value={cfg.endDate || ''} onChange={(e) => set({ endDate: e.target.value })} />
                    </Field>
                  </div>
                </>
              )}
              {cfg.mode === 'auto' && (
                <p className="text-[13px] text-[color:var(--text-muted)]">
                  Each festival switches on automatically a few days before its date and off when it ends. If two festivals fall on
                  the same day, the one happening today wins, then national → all-India → regional. Untick "Include in auto mode" for any festival you don't want.
                </p>
              )}
            </Card>

            <Card bodyClassName="p-3 space-y-2" title="What changes">
              <Switch label="Change website colours" hint="Header, buttons, footer and sections — the whole site in the festival's colours" checked={cfg.colors} onChange={(colors) => set({ colors })} />
              <Switch label="Animations" hint="Festival animation in the hero + confetti on the first visit. Not shown to users who prefer reduced motion." checked={cfg.effects} onChange={(effects) => set({ effects })} />
              <Switch label="Top banner" hint="Greeting, coupon code and a countdown to the festival above the header" checked={cfg.banner} onChange={(banner) => set({ banner })} />
            </Card>
          </div>

          {upcoming.length > 0 && (
            <Card bodyClassName="p-3" title="Upcoming festivals (next 45 days)">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {upcoming.map(({ f, occ }) => (
                  <button key={f.key} type="button" onClick={() => choose(f.key)}
                    className={cn('shrink-0 rounded-[8px] border px-3 py-2 text-left hover:bg-[color:var(--surface-secondary)]', focus === f.key ? 'border-[#1a5c2e]' : 'border-[color:var(--border)]')}>
                    <div className="text-[13px] font-bold">{f.emoji} {f.name}</div>
                    <div className="text-[11px] text-[color:var(--text-muted)]">{fmtDate(occ.from)} · {daysAway(occ)}</div>
                  </button>
                ))}
              </div>
            </Card>
          )}

          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
            <Card bodyClassName="p-3 space-y-3" title={`All festivals (${filtered.length})`}>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-[color:var(--text-muted)]" />
                  <input className="input-field w-full !pl-8" placeholder="Search a festival or state… (e.g. Gujarat, Diwali)" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['All', ...CATEGORIES].map((c) => (
                  <button key={c} type="button" onClick={() => setCat(c)}
                    className={cn('rounded-full border px-2.5 py-1 text-[12px] font-bold', cat === c ? 'border-[#1a5c2e] bg-[#1a5c2e] text-white' : 'border-[color:var(--border)] text-[color:var(--text-secondary)] hover:bg-[color:var(--surface-secondary)]')}>
                    {c}
                  </button>
                ))}
              </div>

              {Object.keys(byMonth).length === 0 && <p className="py-6 text-center text-[13px] text-[color:var(--text-muted)]">No festival found.</p>}
              {Object.entries(byMonth).map(([month, items]) => (
                <div key={month}>
                  <div className="mb-1.5 mt-2 text-[11px] font-bold uppercase tracking-wider text-[color:var(--text-muted)]">{month}</div>
                  <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
                    {items.map(({ f, occ }) => {
                      const isFocus = focus === f.key;
                      const isLive = cfg.mode === 'manual' && cfg.active === f.key;
                      const autoOff = extraOf(f.key).auto === false;
                      return (
                        <button key={f.key} type="button" onClick={() => choose(f.key)}
                          className={cn('relative rounded-[8px] border p-2.5 text-left transition-colors hover:bg-[color:var(--surface-secondary)]',
                            isFocus ? 'border-[#1a5c2e] ring-2 ring-[rgba(26,92,46,0.2)]' : 'border-[color:var(--border)]')}>
                          {isLive && <span className="absolute right-2 top-2 rounded-full bg-[#1a5c2e] p-0.5 text-white" title="This one is live on the website"><Check className="size-3" /></span>}
                          <div className="flex items-center gap-2">
                            <div className="flex shrink-0 -space-x-1">{f.swatch.map((c) => <span key={c} className="h-4 w-4 rounded-full border border-white shadow-sm" style={{ background: c }} />)}</div>
                            <div className="min-w-0 truncate text-[13px] font-bold">{f.emoji} {f.name}</div>
                          </div>
                          <div className="mt-1 flex items-center gap-1 truncate text-[11px] text-[color:var(--text-muted)]"><MapPin className="size-3 shrink-0" />{f.region}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="inline-flex items-center gap-1 text-[color:var(--text-secondary)]"><CalendarRange className="size-3" />{dateRange(occ)}</span>
                            {f.approx && !extraOf(f.key).from && <Badge tone="warning" className="!text-[10px]">approx</Badge>}
                            {cfg.mode === 'auto' && autoOff && <Badge className="!text-[10px]">not in auto</Badge>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </Card>

            <Card bodyClassName="p-3 space-y-3" title={`${selected.emoji} ${selected.name}`} className="xl:sticky xl:top-4">
              <div className="flex gap-1.5">{selected.swatch.map((c) => <span key={c} className="h-7 flex-1 rounded-[6px] border border-black/10" style={{ background: c }} />)}</div>
              <p className="text-[12px] text-[color:var(--text-secondary)]">{selected.desc}</p>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <Badge>{selected.cat}</Badge>
                <span className="inline-flex items-center gap-1 text-[color:var(--text-muted)]"><MapPin className="size-3" />{selected.region}</span>
              </div>
              <div className="rounded-[6px] bg-[color:var(--surface-secondary)] p-2.5 text-[12px]">
                <div className="flex items-center gap-1.5 font-bold"><CalendarRange className="size-3.5" />{dateRange(selOcc)} {selOcc && <span className="font-normal text-[color:var(--text-muted)]">· {daysAway(selOcc)}</span>}</div>
                {selected.approx && !selExtra.from && <p className="mt-1 text-[color:var(--warning)]">This date is an estimate (depends on the moon / panchang). Enter the exact date below.</p>}
                <p className="mt-1 text-[color:var(--text-muted)]">In auto mode it switches on {selected.lead ?? 3} days before{selected.after ? ` and stays on for ${selected.after} days after` : ''}.</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Field label="From date" hint="For this year only">
                  <input type="date" className="input-field w-full" value={selExtra.from || ''} onChange={(e) => setExtra(selected.key, { from: e.target.value })} />
                </Field>
                <Field label="To date">
                  <input type="date" className="input-field w-full" value={selExtra.to || ''} onChange={(e) => setExtra(selected.key, { to: e.target.value })} />
                </Field>
              </div>
              {(selExtra.from || selExtra.to) && (
                <button type="button" className="inline-flex items-center gap-1 text-[12px] font-bold text-[color:var(--text-secondary)] hover:underline" onClick={() => setExtra(selected.key, { from: '', to: '' })}>
                  <RotateCcw className="size-3" /> Reset to default date
                </button>
              )}

              <Field label="Banner message" hint="Empty = default. Type {{year}} to insert the year automatically.">
                <input className="input-field w-full" maxLength={140} value={selExtra.bannerText || ''} placeholder={fillYear(selected.banner)} onChange={(e) => setExtra(selected.key, { bannerText: e.target.value })} />
              </Field>
              <Field label="Coupon code (optional)" hint="Shown on the banner. Create the coupon in Marketing / Coupons first.">
                <input className="input-field w-full uppercase" maxLength={30} value={selExtra.couponCode || ''} placeholder="e.g. DIWALI27" onChange={(e) => setExtra(selected.key, { couponCode: e.target.value.toUpperCase().replace(/\s/g, '') })} />
              </Field>
              <label className="flex cursor-pointer items-center gap-2 text-[13px]">
                <input type="checkbox" className="size-4 accent-[#1a5c2e]" checked={selExtra.auto !== false} onChange={(e) => setExtra(selected.key, { auto: e.target.checked })} />
                Include in auto mode
              </label>

              <div className="flex flex-wrap gap-2 border-t border-[color:var(--border)] pt-3">
                <Button variant="secondary" onClick={() => preview(selected.key)}><Eye className="size-4" /> Preview on website</Button>
                {cfg.mode !== 'auto' && cfg.active !== selected.key && <Button variant="secondary" onClick={() => set({ active: selected.key, mode: 'manual' })}><Check className="size-4" /> Use this</Button>}
              </div>
              {selected.countdown === 'newyear' && <p className="flex items-center gap-1.5 text-[12px] text-[color:var(--text-muted)]"><Clock className="size-3.5" /> The banner counts down to midnight (IST) on 1 January.</p>}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
