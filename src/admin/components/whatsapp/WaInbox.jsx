// Admin → WhatsApp → Inbox: WhatsApp-Web style chat with customers (Cloud API).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Archive, ArchiveRestore, ArrowLeft, Ban, Check, CheckCheck, Clock, Download, FileText, Info, LayoutTemplate, Loader2, MapPin,
  MessageSquarePlus, MousePointerClick, Paperclip, Reply, Send, SmilePlus, X, AlertCircle, Bell, Image as ImageIcon, Mic, Video,
} from 'lucide-react';
import api from '@/services/api';
import AdminModal from '@/admin/components/AdminModal';
import { Badge, Button, DialogPanel, EmptyState, Field, Segmented, Skeleton, cn } from '@/admin/ui';
import {
  dayLabel, errMsg, fmtDateTime, fmtPhone, initials, listTime, msgTime, unwrap, useMediaUrl, waFormat, windowLeft, EVENT_LABELS,
} from './waUtils';

const FILTERS = [
  { value: 'all', label: 'All' }, { value: 'unread', label: 'Unread' }, { value: 'open', label: 'Open 24h' }, { value: 'archived', label: 'Archived' },
];
const REACTIONS = ['👍', '❤️', '😂', '🙏', '😮', '😢'];
const SHOP_LOCATION = { latitude: '21.2408', longitude: '72.8806', name: 'Wah Spices', address: 'Shop No. 17-18, Krishna Township, Mota Varachha, Surat, Gujarat 394101' };

export default function WaInbox({ status, onUnread }) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [list, setList] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [newChat, setNewChat] = useState(false);

  const loadList = useCallback(async () => {
    try {
      const r = unwrap(await api.get('/admin/whatsapp/conversations', { params: { filter, search: search || undefined, pageSize: 100 } }));
      setList(r.items);
      onUnread?.(r.items.filter((c) => c.unreadCount > 0).length);
    } catch (e) { setList((l) => l || []); toast.error(errMsg(e, 'Chats could not be loaded')); }
  }, [filter, search, onUnread]);
  useEffect(() => { const t = setTimeout(loadList, search ? 300 : 0); return () => clearTimeout(t); }, [loadList, search]);
  useEffect(() => { const t = setInterval(loadList, 8000); return () => clearInterval(t); }, [loadList]);

  const active = list?.find((c) => c.id === activeId);

  return (
    <div className="flex h-[calc(100vh-190px)] min-h-[520px] overflow-hidden rounded-[8px] border border-[color:var(--border)] bg-[color:var(--surface)]">
      {/* Chat list */}
      <aside className={cn('flex w-full flex-col border-r border-[color:var(--border)] md:w-[340px] md:shrink-0', activeId && 'hidden md:flex')}>
        <div className="space-y-2 border-b border-[color:var(--border)] p-3">
          <div className="flex gap-2">
            <input className="input-field h-9 flex-1" placeholder="Search name or number…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Button size="md" onClick={() => setNewChat(true)} title="New chat"><MessageSquarePlus className="size-4" /></Button>
          </div>
          <Segmented size="sm" options={FILTERS} value={filter} onChange={setFilter} className="w-full [&>button]:flex-1" />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {list == null ? (
            <div className="space-y-3 p-3">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : list.length === 0 ? (
            <EmptyState title={filter === 'all' && !search ? 'No chats yet' : 'No chats match'}>
              {filter === 'all' && !search ? 'When customers message your WhatsApp number, their chats appear here.' : 'Try another filter or search.'}
            </EmptyState>
          ) : list.map((c) => (
            <button key={c.id} type="button" onClick={() => setActiveId(c.id)}
              className={cn('flex w-full items-center gap-3 border-b border-[color:var(--border)] px-3 py-2.5 text-left transition-colors hover:bg-[color:var(--surface-hover)]',
                c.id === activeId && 'bg-[color:var(--primary-soft)]')}>
              <Avatar name={c.name} waId={c.waId} open={c.windowOpen} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="truncate text-[14px] font-bold text-[color:var(--text-primary)]">{c.name || fmtPhone(c.waId)}</span>
                  <span className={cn('ml-auto shrink-0 text-[11px]', c.unreadCount ? 'font-bold text-[#1fa855]' : 'text-[color:var(--text-muted)]')}>{listTime(c.lastMessageAt)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="truncate text-[12.5px] text-[color:var(--text-muted)]">
                    {c.lastDirection === 'out' && <CheckCheck className="mr-0.5 inline size-3.5 -translate-y-px" />}
                    {(c.lastMessagePreview || '').replace(/\*/g, '').split('\n')[0]}
                  </span>
                  {c.optedOut && <Ban className="size-3.5 shrink-0 text-[color:var(--danger)]" title="Opted out (STOP)" />}
                  {c.unreadCount > 0 && <span className="ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#25d366] px-1.5 text-[11px] font-bold text-white">{c.unreadCount}</span>}
                </div>
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* Conversation */}
      <section className={cn('min-w-0 flex-1', !activeId && 'hidden md:flex')}>
        {activeId ? (
          <Conversation key={activeId} id={activeId} summary={active} configured={status?.configured} onBack={() => setActiveId(null)} onChanged={loadList} />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#efeae2] p-8 text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-white/80 text-[#25d366]"><WhatsAppGlyph className="size-9" /></div>
            <div className="text-[16px] font-bold text-[color:var(--text-primary)]">WAH! Spices on WhatsApp</div>
            <p className="max-w-sm text-[13px] text-[color:var(--text-muted)]">Pick a chat to read and reply. You can reply freely for 24 hours after the customer's last message; after that, start with an approved template.</p>
          </div>
        )}
      </section>

      {newChat && <NewChatModal onClose={() => setNewChat(false)} onCreated={(id) => { setNewChat(false); setFilter('all'); loadList(); setActiveId(id); }} />}
    </div>
  );
}

function Avatar({ name, waId, open, size = 'md' }) {
  return (
    <span className={cn('relative flex shrink-0 items-center justify-center rounded-full bg-[#dfe5e7] font-bold text-[#54656f]', size === 'lg' ? 'size-12 text-[16px]' : 'size-10 text-[13px]')}>
      {initials(name, waId)}
      {open && <span className="absolute bottom-0 right-0 size-2.5 rounded-full border-2 border-white bg-[#25d366]" title="24-hour window open" />}
    </span>
  );
}

export function WhatsAppGlyph({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.8h-.01a9.8 9.8 0 0 1-5-1.37l-.36-.21-3.72.98 1-3.63-.24-.37a9.82 9.82 0 0 1-1.5-5.24c0-5.42 4.41-9.83 9.84-9.83a9.77 9.77 0 0 1 6.95 2.88 9.77 9.77 0 0 1 2.88 6.96c0 5.42-4.41 9.83-9.84 9.83zm8.37-18.2A11.76 11.76 0 0 0 12.05.13C5.53.13.22 5.44.22 11.96c0 2.09.55 4.12 1.58 5.92L.12 24l6.27-1.64a11.8 11.8 0 0 0 5.65 1.44h.01c6.52 0 11.83-5.31 11.83-11.83 0-3.16-1.23-6.13-3.46-8.37z" />
    </svg>
  );
}

/* ── One conversation ─────────────────────────────────────────────────────── */
function Conversation({ id, summary, configured, onBack, onChanged }) {
  const [info, setInfo] = useState(null);
  const [msgs, setMsgs] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [panel, setPanel] = useState(false);
  const [modal, setModal] = useState(null);
  const scroller = useRef(null);
  const stick = useRef(true);
  const lastId = useRef(0);

  const loadInfo = useCallback(async () => {
    try { setInfo(unwrap(await api.get(`/admin/whatsapp/conversations/${id}`))); } catch (e) { toast.error(errMsg(e, 'Chat could not be loaded')); }
  }, [id]);

  const loadFirst = useCallback(async () => {
    try {
      const r = unwrap(await api.get(`/admin/whatsapp/conversations/${id}/messages`, { params: { take: 60 } }));
      setMsgs(r.items); setHasMore(r.hasMore);
      lastId.current = r.items.at(-1)?.id || 0;
      stick.current = true;
      if (r.items.some((m) => m.direction === 'in')) await api.post(`/admin/whatsapp/conversations/${id}/read`).catch(() => {});
      onChanged?.();
    } catch (e) { setMsgs([]); toast.error(errMsg(e, 'Messages could not be loaded')); }
  }, [id, onChanged]);

  useEffect(() => { loadInfo(); loadFirst(); }, [loadInfo, loadFirst]);

  // poll for new messages + status ticks
  const poll = useCallback(async () => {
    try {
      const r = unwrap(await api.get(`/admin/whatsapp/conversations/${id}/messages`, { params: { after: lastId.current, take: 100 } }));
      const st = new Map((r.statuses || []).map((s) => [s.id, s]));
      setMsgs((cur) => {
        if (!cur) return cur;
        const known = new Set(cur.map((m) => m.id));
        const next = cur.map((m) => (st.has(m.id) ? { ...m, ...st.get(m.id) } : m));
        const add = r.items.filter((m) => !known.has(m.id));
        return add.length ? [...next, ...add] : next;
      });
      if (r.items.length) {
        lastId.current = Math.max(lastId.current, ...r.items.map((m) => m.id));
        if (r.items.some((m) => m.direction === 'in')) {
          await api.post(`/admin/whatsapp/conversations/${id}/read`).catch(() => {});
          loadInfo(); onChanged?.();
        }
      }
    } catch { /* next tick */ }
  }, [id, loadInfo, onChanged]);
  useEffect(() => { const t = setInterval(poll, 4000); return () => clearInterval(t); }, [poll]);

  useEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [msgs]);
  const onScroll = () => {
    const el = scroller.current;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const loadOlder = async () => {
    if (!msgs?.length) return;
    setLoadingOlder(true);
    const el = scroller.current;
    const before = el.scrollHeight;
    try {
      const r = unwrap(await api.get(`/admin/whatsapp/conversations/${id}/messages`, { params: { before: msgs[0].id, take: 60 } }));
      stick.current = false;
      setMsgs((cur) => [...r.items, ...cur]);
      setHasMore(r.hasMore);
      requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - before; });
    } catch (e) { toast.error(errMsg(e, 'Could not load older messages')); } finally { setLoadingOlder(false); }
  };

  const sent = async () => { stick.current = true; setReplyTo(null); await poll(); onChanged?.(); };
  const byWamid = useMemo(() => new Map((msgs || []).filter((m) => m.waMessageId).map((m) => [m.waMessageId, m])), [msgs]);
  const name = info?.user?.name && info.user.name !== 'User' ? info.user.name : info?.profileName || summary?.name;
  const open = info?.windowOpen;
  const left = windowLeft(info?.windowEndsAt);

  const patch = async (body, okText) => {
    try { await api.patch(`/admin/whatsapp/conversations/${id}`, body); toast.success(okText); loadInfo(); onChanged?.(); }
    catch (e) { toast.error(errMsg(e, 'Could not update the chat')); }
  };

  return (
    <div className="flex h-full w-full">
      <div className="flex min-w-0 flex-1 flex-col">
        {/* header */}
        <header className="flex items-center gap-3 border-b border-[color:var(--border)] bg-[color:var(--surface-secondary)] px-3 py-2">
          <button type="button" className="md:hidden" onClick={onBack} aria-label="Back"><ArrowLeft className="size-5" /></button>
          <Avatar name={name} waId={info?.waId || summary?.waId} open={open} />
          <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setPanel((p) => !p)}>
            <div className="truncate text-[14px] font-bold text-[color:var(--text-primary)]">{name || fmtPhone(summary?.waId || '')}</div>
            <div className="truncate text-[12px] text-[color:var(--text-muted)]">
              {fmtPhone(info?.waId || summary?.waId || '')}
              {info && (open ? <span className="text-[#1fa855]"> · Reply window open · {left}</span> : <span> · Reply window closed</span>)}
              {info?.optedOut && <span className="text-[color:var(--danger)]"> · Opted out</span>}
            </div>
          </button>
          <Button variant="tertiary" size="sm" title={info?.isArchived ? 'Unarchive' : 'Archive'} onClick={() => patch({ archived: !info?.isArchived }, info?.isArchived ? 'Chat moved back to inbox' : 'Chat archived')}>
            {info?.isArchived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
          </Button>
          <Button variant={panel ? 'secondary' : 'tertiary'} size="sm" title="Customer details" onClick={() => setPanel((p) => !p)}><Info className="size-4" /></Button>
        </header>

        {/* messages */}
        <div ref={scroller} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto bg-[#efeae2] px-3 py-3 sm:px-8"
          style={{ backgroundImage: 'radial-gradient(rgba(0,0,0,0.035) 1px, transparent 1px)', backgroundSize: '18px 18px' }}>
          {hasMore && (
            <div className="mb-3 text-center">
              <Button variant="secondary" size="sm" loading={loadingOlder} onClick={loadOlder}>Load older messages</Button>
            </div>
          )}
          {msgs == null ? (
            <div className="flex h-full items-center justify-center"><Loader2 className="size-6 animate-spin text-[color:var(--text-muted)]" /></div>
          ) : msgs.length === 0 ? (
            <div className="mx-auto mt-10 max-w-sm rounded-[8px] bg-[#fff8c4] px-4 py-3 text-center text-[12.5px] text-[#54656f] shadow-sm">
              No messages yet. Start the conversation with an approved template — WhatsApp only allows free-form messages after the customer writes to you.
            </div>
          ) : msgs.map((m, i) => (
            <div key={m.id}>
              {(i === 0 || dayLabel(msgs[i - 1].createdAt) !== dayLabel(m.createdAt)) && (
                <div className="my-3 text-center"><span className="rounded-[6px] bg-white/90 px-2.5 py-1 text-[11.5px] font-bold text-[#54656f] shadow-sm">{dayLabel(m.createdAt)}</span></div>
              )}
              <Bubble m={m} quoted={m.replyToWaMessageId ? byWamid.get(m.replyToWaMessageId) : null} canAct={open && configured}
                onReply={() => setReplyTo(m)} conversationId={id} onReacted={poll} />
            </div>
          ))}
        </div>

        {/* composer */}
        <Composer id={id} open={open} configured={configured} replyTo={replyTo} clearReply={() => setReplyTo(null)} onSent={sent}
          onTemplate={() => setModal('template')} onInteractive={() => setModal('interactive')} onLocation={() => setModal('location')} />
      </div>

      {panel && info && <CustomerPanel info={info} onClose={() => setPanel(false)} patch={patch} />}

      {modal === 'template' && <TemplateModal id={id} name={name} onClose={() => setModal(null)} onSent={() => { setModal(null); sent(); }} />}
      {modal === 'interactive' && <InteractiveModal id={id} onClose={() => setModal(null)} onSent={() => { setModal(null); sent(); }} />}
      {modal === 'location' && <LocationModal id={id} onClose={() => setModal(null)} onSent={() => { setModal(null); sent(); }} />}
    </div>
  );
}

/* ── Message bubble ───────────────────────────────────────────────────────── */
function Ticks({ m }) {
  if (m.direction !== 'out') return null;
  if (m.status === 'failed') return <AlertCircle className="size-3.5 text-[color:var(--danger)]" />;
  if (m.status === 'skipped') return <Ban className="size-3.5 text-[#8696a0]" />;
  if (m.status === 'queued') return <Clock className="size-3 text-[#8696a0]" />;
  if (m.status === 'read') return <CheckCheck className="size-4 text-[#53bdeb]" />;
  if (m.status === 'delivered') return <CheckCheck className="size-4 text-[#8696a0]" />;
  return <Check className="size-4 text-[#8696a0]" />;
}

function Bubble({ m, quoted, canAct, onReply, conversationId, onReacted }) {
  const out = m.direction === 'out';
  const [pick, setPick] = useState(false);
  const react = async (emoji) => {
    setPick(false);
    try { await api.post(`/admin/whatsapp/conversations/${conversationId}/react`, { messageId: m.id, emoji }); onReacted(); }
    catch (e) { toast.error(errMsg(e, 'Reaction failed')); }
  };
  const isTemplate = m.type === 'template' || (m.event && m.type === 'document');
  return (
    <div className={cn('group mb-1.5 flex', out ? 'justify-end' : 'justify-start')}>
      <div className={cn('relative max-w-[85%] sm:max-w-[65%]', m.reaction && 'mb-3')}>
        <div className={cn('rounded-[8px] px-2.5 pb-1 pt-1.5 text-[13.5px] leading-[1.4] text-[#111b21] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]',
          out ? 'rounded-tr-none bg-[#d9fdd3]' : 'rounded-tl-none bg-white', m.status === 'failed' && 'ring-1 ring-[color:var(--danger)]')}>
          {(m.event || isTemplate) && (
            <div className="mb-1 flex items-center gap-1 text-[11px] font-bold text-[#667781]">
              {m.event ? <><Bell className="size-3" />Auto · {EVENT_LABELS[m.event] || m.event}</> : <><LayoutTemplate className="size-3" />Template · {m.templateName}</>}
            </div>
          )}
          {quoted && (
            <div className="mb-1 rounded-[6px] border-l-4 border-[#06cf9c] bg-black/5 px-2 py-1 text-[12px] text-[#667781]">
              <div className="font-bold text-[#06cf9c]">{quoted.direction === 'out' ? 'You' : 'Customer'}</div>
              <div className="line-clamp-2">{quoted.body || quoted.mediaFileName || quoted.type}</div>
            </div>
          )}
          <MediaBlock m={m} />
          {m.type === 'location' ? <LocationBody m={m} /> : m.body ? <div className="whitespace-pre-wrap break-words">{waFormat(m.body)}</div> : null}
          <div className="mt-0.5 flex items-center justify-end gap-1 text-[11px] text-[#667781]">
            {out && m.sentBy && m.sentBy !== 'system' && <span className="mr-1 truncate opacity-80">{m.sentBy}</span>}
            <span title={fmtDateTime(m.createdAt)}>{msgTime(m.createdAt)}</span>
            <Ticks m={m} />
          </div>
          {m.status === 'failed' && m.error && <div className="mt-1 text-[11.5px] text-[color:var(--danger)]">Not delivered: {m.error}</div>}
          {m.status === 'skipped' && m.error && <div className="mt-1 text-[11.5px] text-[#667781]">Not sent: {m.error}</div>}
        </div>
        {m.reaction && <span className={cn('absolute -bottom-3 rounded-full bg-white px-1 text-[13px] shadow', out ? 'right-2' : 'left-2')}>{m.reaction}</span>}
        {canAct && m.waMessageId && (
          <div className={cn('absolute top-1 hidden items-center gap-0.5 group-hover:flex', out ? '-left-14' : '-right-14')}>
            <button type="button" className="rounded-full bg-white/90 p-1 text-[#54656f] shadow" title="Reply" onClick={onReply}><Reply className="size-3.5" /></button>
            {!out && <button type="button" className="rounded-full bg-white/90 p-1 text-[#54656f] shadow" title="React" onClick={() => setPick((p) => !p)}><SmilePlus className="size-3.5" /></button>}
          </div>
        )}
        {pick && (
          <div className="absolute -top-9 left-0 z-10 flex gap-1 rounded-full bg-white px-2 py-1 shadow-lg">
            {REACTIONS.map((e) => <button key={e} type="button" className="text-[18px] transition-transform hover:scale-125" onClick={() => react(e)}>{e}</button>)}
            {m.reaction && <button type="button" className="px-1 text-[11px] text-[#667781]" onClick={() => react('')}>remove</button>}
          </div>
        )}
      </div>
    </div>
  );
}

function MediaBlock({ m }) {
  const has = m.hasMedia && ['image', 'sticker', 'video', 'audio', 'document'].includes(m.type);
  const { url, error } = useMediaUrl(m.id, has && ['image', 'sticker', 'video', 'audio'].includes(m.type));
  if (!has) return null;
  if (m.type === 'document') return <DocCard m={m} />;
  if (error) return <div className="mb-1 rounded bg-black/5 px-2 py-3 text-[12px] text-[#667781]">Media is no longer available</div>;
  if (!url) return <div className="mb-1 flex h-40 w-56 items-center justify-center rounded bg-black/5"><Loader2 className="size-5 animate-spin text-[#8696a0]" /></div>;
  if (m.type === 'image' || m.type === 'sticker')
    return <a href={url} target="_blank" rel="noopener noreferrer"><img loading="lazy" decoding="async" src={url} alt="" className={cn('mb-1 rounded-[6px] object-cover', m.type === 'sticker' ? 'size-32 bg-transparent' : 'max-h-72 w-full min-w-48')} /></a>;
  if (m.type === 'video') return <video src={url} controls className="mb-1 max-h-72 w-full rounded-[6px]" />;
  return <audio src={url} controls className="mb-1 w-64 max-w-full" />;
}

function DocCard({ m }) {
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    try {
      const r = await api.get(`/admin/whatsapp/media/${m.id}`, { responseType: 'blob' });
      const u = URL.createObjectURL(r.data);
      const a = document.createElement('a'); a.href = u; a.download = m.mediaFileName || `document-${m.id}`; a.click();
      setTimeout(() => URL.revokeObjectURL(u), 10000);
    } catch (e) { toast.error(errMsg(e, 'File could not be downloaded')); } finally { setBusy(false); }
  };
  return (
    <button type="button" onClick={open} className="mb-1 flex w-64 max-w-full items-center gap-2 rounded-[6px] bg-black/5 px-2.5 py-2 text-left hover:bg-black/10">
      <FileText className="size-8 shrink-0 text-[#e5484d]" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-bold">{m.mediaFileName || 'Document'}</span>
        <span className="block text-[11px] uppercase text-[#667781]">{(m.mediaMime || '').split('/').pop()}</span>
      </span>
      {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4 text-[#54656f]" />}
    </button>
  );
}

function LocationBody({ m }) {
  let p = null;
  try { p = m.payload ? JSON.parse(m.payload) : null; } catch { p = null; }
  const lat = p?.latitude, lng = p?.longitude;
  return (
    <a href={lat != null ? `https://www.google.com/maps?q=${lat},${lng}` : undefined} target="_blank" rel="noopener noreferrer" className="flex items-start gap-2 rounded-[6px] bg-black/5 p-2 hover:bg-black/10">
      <MapPin className="mt-0.5 size-5 shrink-0 text-[#e5484d]" />
      <span className="text-[13px]">{m.body}<span className="block text-[11px] text-[#027eb5]">Open in Google Maps</span></span>
    </a>
  );
}

/* ── Composer ─────────────────────────────────────────────────────────────── */
function Composer({ id, open, configured, replyTo, clearReply, onSent, onTemplate, onInteractive, onLocation }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState(null);
  const [caption, setCaption] = useState('');
  const fileRef = useRef(null);
  const ta = useRef(null);

  useEffect(() => { if (ta.current) { ta.current.style.height = 'auto'; ta.current.style.height = Math.min(140, ta.current.scrollHeight) + 'px'; } }, [text]);

  if (!configured) {
    return <div className="border-t border-[color:var(--border)] bg-[color:var(--surface-secondary)] px-4 py-3 text-center text-[12.5px] text-[color:var(--text-muted)]">WhatsApp is not connected yet — finish the steps in the <b>Setup</b> tab to send messages.</div>;
  }
  if (!open) {
    return (
      <div className="flex flex-wrap items-center justify-center gap-3 border-t border-[color:var(--border)] bg-[color:var(--surface-secondary)] px-4 py-3 text-[12.5px] text-[color:var(--text-muted)]">
        <span>The 24-hour reply window is closed. WhatsApp only allows an approved template until the customer writes again.</span>
        <Button size="sm" onClick={onTemplate}><LayoutTemplate className="size-4" />Send template</Button>
      </div>
    );
  }

  const sendText = async () => {
    const t = text.trim();
    if (!t || busy) return;
    if (t.length > 4096) { toast.error('A message can be at most 4096 characters.'); return; }
    setBusy(true);
    try {
      await api.post(`/admin/whatsapp/conversations/${id}/text`, { text: t, replyTo: replyTo?.waMessageId || null });
      setText(''); await onSent();
    } catch (e) { toast.error(errMsg(e, 'Message not sent')); } finally { setBusy(false); }
  };
  const pickFile = (f) => {
    if (!f) return;
    const max = f.type.startsWith('image/') ? 5 : f.type.startsWith('video/') || f.type.startsWith('audio/') ? 16 : 100;
    if (f.size > max * 1024 * 1024) { toast.error(`This file is too large — WhatsApp allows up to ${max} MB for this type.`); return; }
    setFile(f); setCaption('');
  };
  const sendFile = async () => {
    setBusy(true);
    try {
      const fd = new FormData(); fd.append('file', file); if (caption.trim()) fd.append('caption', caption.trim());
      await api.post(`/admin/whatsapp/conversations/${id}/media`, fd);
      setFile(null); await onSent(); toast.success('File sent');
    } catch (e) { toast.error(errMsg(e, 'File not sent')); } finally { setBusy(false); }
  };

  return (
    <div className="border-t border-[color:var(--border)] bg-[color:var(--surface-secondary)]">
      {replyTo && (
        <div className="mx-3 mt-2 flex items-start gap-2 rounded-[6px] border-l-4 border-[#06cf9c] bg-[color:var(--surface)] px-2 py-1.5 text-[12px]">
          <div className="min-w-0 flex-1"><div className="font-bold text-[#06cf9c]">Replying to {replyTo.direction === 'out' ? 'yourself' : 'customer'}</div><div className="truncate text-[color:var(--text-muted)]">{replyTo.body || replyTo.mediaFileName || replyTo.type}</div></div>
          <button type="button" onClick={clearReply} aria-label="Cancel reply"><X className="size-4" /></button>
        </div>
      )}
      {file && (
        <div className="mx-3 mt-2 flex items-center gap-2 rounded-[6px] bg-[color:var(--surface)] p-2 text-[12.5px]">
          {file.type.startsWith('image/') ? <ImageIcon className="size-5 text-[color:var(--primary)]" /> : file.type.startsWith('video/') ? <Video className="size-5" /> : file.type.startsWith('audio/') ? <Mic className="size-5" /> : <FileText className="size-5 text-[#e5484d]" />}
          <span className="max-w-[40%] truncate font-bold">{file.name}</span>
          {!file.type.startsWith('audio/') && <input className="input-field h-8 flex-1" placeholder="Add a caption (optional)" value={caption} maxLength={1024} onChange={(e) => setCaption(e.target.value)} />}
          <Button size="sm" loading={busy} onClick={sendFile}><Send className="size-3.5" />Send</Button>
          <button type="button" onClick={() => setFile(null)} aria-label="Remove file"><X className="size-4" /></button>
        </div>
      )}
      <div className="flex items-end gap-1.5 p-2">
        <input ref={fileRef} type="file" className="hidden" accept="image/jpeg,image/png,video/mp4,video/3gpp,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
          onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ''; }} />
        <Button variant="tertiary" size="md" title="Attach photo, video, audio or document" onClick={() => fileRef.current?.click()}><Paperclip className="size-[18px]" /></Button>
        <Button variant="tertiary" size="md" title="Buttons / list / link button" onClick={onInteractive}><MousePointerClick className="size-[18px]" /></Button>
        <Button variant="tertiary" size="md" title="Send location" onClick={onLocation}><MapPin className="size-[18px]" /></Button>
        <Button variant="tertiary" size="md" title="Send template" onClick={onTemplate}><LayoutTemplate className="size-[18px]" /></Button>
        <textarea ref={ta} rows={1} className="input-field min-h-9 flex-1 resize-none py-2 leading-[1.35]" placeholder="Type a message — Enter to send, Shift+Enter for a new line"
          value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); sendText(); } }} />
        <Button size="md" loading={busy && !file} disabled={!text.trim()} onClick={sendText} title="Send"><Send className="size-4" /></Button>
      </div>
    </div>
  );
}

/* ── Customer side panel ──────────────────────────────────────────────────── */
function CustomerPanel({ info, onClose, patch }) {
  const [note, setNote] = useState(info.note || '');
  const [name, setName] = useState(info.profileName || '');
  useEffect(() => { setNote(info.note || ''); setName(info.profileName || ''); }, [info.note, info.profileName]);
  return (
    <aside className="hidden w-[300px] shrink-0 flex-col overflow-y-auto border-l border-[color:var(--border)] bg-[color:var(--surface)] lg:flex">
      <div className="flex items-center justify-between border-b border-[color:var(--border)] px-3 py-2.5">
        <span className="text-[13px] font-bold">Customer details</span>
        <button type="button" onClick={onClose} aria-label="Close"><X className="size-4" /></button>
      </div>
      <div className="space-y-4 p-3 text-[13px]">
        <div className="flex flex-col items-center gap-1 text-center">
          <Avatar name={info.user?.name || info.profileName} waId={info.waId} size="lg" />
          <div className="font-bold">{info.user?.name && info.user.name !== 'User' ? info.user.name : info.profileName || 'Unknown'}</div>
          <div className="text-[color:var(--text-muted)]">{fmtPhone(info.waId)}</div>
          {info.user ? <Badge tone="success">Website customer #{info.user.id}</Badge> : <Badge>Not a website customer</Badge>}
        </div>
        {info.user && (
          <div className="space-y-1 rounded-[6px] bg-[color:var(--surface-secondary)] p-2.5">
            <Row k="Email" v={info.user.email?.endsWith('@wahspices.com') ? '— (OTP login)' : info.user.email} />
            <Row k="Phone" v={info.user.phone} />
            <Row k="Joined" v={new Date(info.user.createdAt).toLocaleDateString('en-IN')} />
          </div>
        )}
        <Field label="Chat name">
          <div className="flex gap-1.5">
            <input className="input-field h-8 flex-1" value={name} maxLength={150} onChange={(e) => setName(e.target.value)} />
            <Button size="sm" variant="secondary" disabled={!name.trim() || name === info.profileName} onClick={() => patch({ name }, 'Name saved')}>Save</Button>
          </div>
        </Field>
        <div>
          <div className="mb-1.5 flex items-center justify-between"><span className="text-[12px] font-bold text-[color:var(--text-secondary)]">Recent orders</span></div>
          {info.orders?.length ? info.orders.map((o) => (
            <Link key={o.id} to={`/admin/orders?search=${encodeURIComponent(o.orderNumber)}`} className="mb-1 flex items-center justify-between gap-2 rounded-[6px] border border-[color:var(--border)] px-2 py-1.5 hover:bg-[color:var(--surface-hover)]">
              <span><span className="block font-bold">{o.orderNumber}</span><span className="text-[11.5px] text-[color:var(--text-muted)]">{new Date(o.createdAt).toLocaleDateString('en-IN')} · ₹{Number(o.grandTotal).toLocaleString('en-IN')}</span></span>
              <Badge tone={/deliver/i.test(o.status) ? 'success' : /cancel/i.test(o.status) ? 'danger' : 'info'}>{o.status}</Badge>
            </Link>
          )) : <div className="text-[12px] text-[color:var(--text-muted)]">No orders from this number.</div>}
        </div>
        <Field label="Team note" hint="Only your team sees this.">
          <textarea className="input-field min-h-20 w-full py-2" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
          <Button size="sm" variant="secondary" className="mt-1.5" disabled={note === (info.note || '')} onClick={() => patch({ note }, 'Note saved')}>Save note</Button>
        </Field>
        <div className="rounded-[6px] border border-[color:var(--border)] p-2.5">
          <div className="mb-1 font-bold">Automatic updates</div>
          <p className="mb-2 text-[12px] text-[color:var(--text-muted)]">
            {info.optedOut ? `Off — the customer opted out${info.optedOutAt ? ' on ' + new Date(info.optedOutAt).toLocaleDateString('en-IN') : ''}. Only OTPs are sent.` : 'On — order, payment and delivery updates are sent. The customer can reply STOP to turn them off.'}
          </p>
          <Button size="sm" variant={info.optedOut ? 'secondary' : 'danger'} onClick={() => patch({ optedOut: !info.optedOut }, info.optedOut ? 'Updates turned back on' : 'Updates turned off for this customer')}>
            {info.optedOut ? 'Turn updates on' : 'Stop automatic updates'}
          </Button>
        </div>
      </div>
    </aside>
  );
}
const Row = ({ k, v }) => <div className="flex justify-between gap-2"><span className="text-[color:var(--text-muted)]">{k}</span><span className="truncate text-right font-bold">{v || '—'}</span></div>;

/* ── Modals ───────────────────────────────────────────────────────────────── */
function NewChatModal({ onClose, onCreated }) {
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    const d = phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '').replace(/^0/, '');
    if (!/^[6-9]\d{9}$/.test(d)) { setErr('Enter a valid 10-digit Indian mobile number.'); return; }
    setBusy(true);
    try { const r = unwrap(await api.post('/admin/whatsapp/conversations', { phone: d, name: name.trim() || null })); onCreated(r.id); }
    catch (e) { setErr(errMsg(e, 'Could not start the chat')); } finally { setBusy(false); }
  };
  return (
    <AdminModal onClose={onClose}>
      <DialogPanel title="New WhatsApp chat" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={submit}>Open chat</Button></>}>
        <div className="space-y-3">
          <Field label="Mobile number" required error={err}>
            <input className="input-field w-full" inputMode="numeric" placeholder="98765 43210" value={phone} autoFocus onChange={(e) => { setPhone(e.target.value); setErr(''); }} onKeyDown={(e) => e.key === 'Enter' && submit()} />
          </Field>
          <Field label="Name (optional)"><input className="input-field w-full" value={name} maxLength={150} onChange={(e) => setName(e.target.value)} /></Field>
          <p className="text-[12px] text-[color:var(--text-muted)]">The first message to a new number has to be an approved template.</p>
        </div>
      </DialogPanel>
    </AdminModal>
  );
}

function TemplateModal({ id, name, onClose, onSent }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [sel, setSel] = useState('');
  const [vals, setVals] = useState([]);
  const [btn, setBtn] = useState('');
  const [busy, setBusy] = useState(false);
  const [fieldErr, setFieldErr] = useState('');
  useEffect(() => {
    api.get('/admin/whatsapp/templates').then((r) => setList((unwrap(r).items || []).filter((t) => t.status === 'APPROVED' && t.category !== 'AUTHENTICATION')))
      .catch((e) => { setList([]); setError(errMsg(e, 'Templates could not be loaded')); });
  }, []);
  const t = list?.find((x) => `${x.name}|${x.language}` === sel);
  const body = t?.components?.find((c) => c.type === 'BODY')?.text || '';
  const header = t?.components?.find((c) => c.type === 'HEADER');
  const count = (body.match(/\{\{\d+\}\}/g) || []).length;
  const urlBtn = t?.components?.find((c) => c.type === 'BUTTONS')?.buttons?.find((b) => b.type === 'URL' && b.url?.includes('{{1}}'));
  useEffect(() => { setVals(Array.from({ length: count }, (_, i) => (i === 0 && name ? name.split(' ')[0] : ''))); setBtn(''); setFieldErr(''); }, [sel, count, name]);
  const preview = body.replace(/\{\{(\d+)\}\}/g, (m, n) => vals[n - 1] || m);
  const submit = async () => {
    if (!t) { setFieldErr('Choose a template.'); return; }
    if (vals.some((v) => !v.trim())) { setFieldErr('Fill every variable.'); return; }
    if (urlBtn && !btn.trim()) { setFieldErr('Fill the button link value.'); return; }
    if (header && header.format !== 'TEXT') { setFieldErr('Templates with a photo / document header can only be sent automatically.'); return; }
    setBusy(true);
    try { await api.post(`/admin/whatsapp/conversations/${id}/template`, { name: t.name, language: t.language, params: vals.map((v) => v.trim()), buttonParam: urlBtn ? btn.trim() : null }); toast.success('Template sent'); onSent(); }
    catch (e) { setFieldErr(errMsg(e, 'Template not sent')); } finally { setBusy(false); }
  };
  return (
    <AdminModal onClose={onClose}>
      <DialogPanel title="Send a template" width="max-w-xl" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!t} onClick={submit}><Send className="size-4" />Send</Button></>}>
        {list == null ? <Skeleton className="h-24 w-full" /> : error ? <div className="text-[13px] text-[color:var(--danger)]">{error}</div> : list.length === 0 ? (
          <div className="text-[13px] text-[color:var(--text-muted)]">No approved templates yet. Create one in the <b>Templates</b> tab and wait for Meta's approval.</div>
        ) : (
          <div className="space-y-3">
            <Field label="Template" required>
              <select className="input-field w-full" value={sel} onChange={(e) => setSel(e.target.value)}>
                <option value="">Choose…</option>
                {list.map((x) => <option key={`${x.name}|${x.language}`} value={`${x.name}|${x.language}`}>{x.name} · {x.language} · {x.category.toLowerCase()}</option>)}
              </select>
            </Field>
            {t && (
              <>
                {vals.map((v, i) => (
                  <Field key={i} label={`Variable {{${i + 1}}}`} required>
                    <input className="input-field w-full" value={v} maxLength={1000} onChange={(e) => setVals((a) => a.map((x, j) => (j === i ? e.target.value : x)))} />
                  </Field>
                ))}
                {urlBtn && <Field label={`Button “${urlBtn.text}” — value for {{1}}`} hint={urlBtn.url} required><input className="input-field w-full" value={btn} onChange={(e) => setBtn(e.target.value)} /></Field>}
                <div className="rounded-[8px] bg-[#efeae2] p-3">
                  <div className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-[8px] rounded-tr-none bg-[#d9fdd3] px-2.5 py-1.5 text-[13px] shadow-sm">{waFormat(preview)}</div>
                </div>
              </>
            )}
            {fieldErr && <div className="text-[12.5px] text-[color:var(--danger)]">{fieldErr}</div>}
          </div>
        )}
      </DialogPanel>
    </AdminModal>
  );
}

function InteractiveModal({ id, onClose, onSent }) {
  const [kind, setKind] = useState('buttons');
  const [body, setBody] = useState('');
  const [opts, setOpts] = useState(['', '', '']);
  const [url, setUrl] = useState('https://www.wahspices.in/products');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const max = kind === 'buttons' ? 3 : kind === 'list' ? 10 : 1;
  const lim = kind === 'list' ? 24 : 20;
  useEffect(() => { setOpts((o) => (kind === 'cta' ? [o[0] || 'Shop now'] : o.length < 2 ? [...o, '', ''].slice(0, 3) : o.slice(0, max))); setErr(''); }, [kind, max]);
  const submit = async () => {
    const o = opts.map((x) => x.trim()).filter(Boolean);
    if (!body.trim()) { setErr('Type the message text.'); return; }
    if (!o.length) { setErr(kind === 'cta' ? 'Give the button text.' : 'Add at least one option.'); return; }
    if (o.some((x) => x.length > lim)) { setErr(`Each option can be at most ${lim} characters.`); return; }
    if (kind === 'cta' && !/^https:\/\/\S+$/.test(url.trim())) { setErr('The link must start with https://'); return; }
    setBusy(true);
    try { await api.post(`/admin/whatsapp/conversations/${id}/interactive`, { kind, body: body.trim(), options: o, url: kind === 'cta' ? url.trim() : null }); toast.success('Sent'); onSent(); }
    catch (e) { setErr(errMsg(e, 'Not sent')); } finally { setBusy(false); }
  };
  return (
    <AdminModal onClose={onClose}>
      <DialogPanel title="Message with buttons" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={submit}><Send className="size-4" />Send</Button></>}>
        <div className="space-y-3">
          <Segmented options={[{ value: 'buttons', label: 'Reply buttons' }, { value: 'list', label: 'List menu' }, { value: 'cta', label: 'Link button' }]} value={kind} onChange={setKind} />
          <Field label="Message" required><textarea className="input-field min-h-20 w-full py-2" value={body} maxLength={1024} onChange={(e) => setBody(e.target.value)} placeholder="How was your order?" /></Field>
          {opts.map((o, i) => (
            <Field key={i} label={kind === 'cta' ? 'Button text' : `${kind === 'list' ? 'Option' : 'Button'} ${i + 1}`}>
              <div className="flex gap-1.5">
                <input className="input-field w-full" value={o} maxLength={lim} onChange={(e) => setOpts((a) => a.map((x, j) => (j === i ? e.target.value : x)))} />
                {kind !== 'cta' && opts.length > 1 && <Button variant="tertiary" size="md" onClick={() => setOpts((a) => a.filter((_, j) => j !== i))}><X className="size-4" /></Button>}
              </div>
            </Field>
          ))}
          {kind !== 'cta' && opts.length < max && <Button variant="secondary" size="sm" onClick={() => setOpts((a) => [...a, ''])}>+ Add {kind === 'list' ? 'option' : 'button'}</Button>}
          {kind === 'cta' && <Field label="Link (https://)" required><input className="input-field w-full" value={url} onChange={(e) => setUrl(e.target.value)} /></Field>}
          {err && <div className="text-[12.5px] text-[color:var(--danger)]">{err}</div>}
        </div>
      </DialogPanel>
    </AdminModal>
  );
}

function LocationModal({ id, onClose, onSent }) {
  const [f, setF] = useState(SHOP_LOCATION);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    const lat = Number(f.latitude), lng = Number(f.longitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) { setErr('Enter a valid latitude and longitude.'); return; }
    setBusy(true);
    try { await api.post(`/admin/whatsapp/conversations/${id}/location`, { latitude: lat, longitude: lng, name: f.name || null, address: f.address || null }); toast.success('Location sent'); onSent(); }
    catch (e) { setErr(errMsg(e, 'Location not sent')); } finally { setBusy(false); }
  };
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setErr(''); };
  return (
    <AdminModal onClose={onClose}>
      <DialogPanel title="Send location" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={submit}><MapPin className="size-4" />Send</Button></>}>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Latitude" required><input className="input-field w-full" value={f.latitude} onChange={set('latitude')} /></Field>
            <Field label="Longitude" required><input className="input-field w-full" value={f.longitude} onChange={set('longitude')} /></Field>
          </div>
          <Field label="Place name"><input className="input-field w-full" value={f.name} onChange={set('name')} /></Field>
          <Field label="Address"><input className="input-field w-full" value={f.address} onChange={set('address')} /></Field>
          <p className="text-[12px] text-[color:var(--text-muted)]">Tip: in Google Maps, long-press a spot to copy its latitude, longitude.</p>
          {err && <div className="text-[12.5px] text-[color:var(--danger)]">{err}</div>}
        </div>
      </DialogPanel>
    </AdminModal>
  );
}

