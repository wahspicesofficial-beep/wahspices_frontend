// Helpers shared by the Admin → WhatsApp tabs.
import { useEffect, useState } from 'react';
import api from '@/services/api';

export const errMsg = (err, fallback) => err?.response?.data?.error?.message || err?.response?.data?.message || fallback;
export const unwrap = (r) => r?.data?.data;

/** "+91 98765 43210" from "919876543210". */
export const fmtPhone = (waId = '') => (waId.length === 12 && waId.startsWith('91') ? `+91 ${waId.slice(2, 7)} ${waId.slice(7)}` : `+${waId}`);
export const initials = (name, waId) => {
  const n = (name || '').trim();
  if (!n) return (waId || '').slice(-2);
  const p = n.split(/\s+/);
  return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase();
};

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
export function listTime(iso) {
  if (!iso) return '';
  const d = new Date(iso), now = new Date();
  if (sameDay(d, now)) return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (sameDay(d, y)) return 'Yesterday';
  if (now - d < 6 * 864e5) return d.toLocaleDateString('en-IN', { weekday: 'short' });
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
export const msgTime = (iso) => (iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '');
export function dayLabel(iso) {
  const d = new Date(iso), now = new Date();
  if (sameDay(d, now)) return 'Today';
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (sameDay(d, y)) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

/** "18h 20m left" until the 24-hour customer-service window closes. */
export function windowLeft(endsAt) {
  if (!endsAt) return null;
  const ms = new Date(endsAt) - Date.now();
  if (ms <= 0) return null;
  const h = Math.floor(ms / 36e5), m = Math.floor((ms % 36e5) / 6e4);
  return h > 0 ? `${h}h ${m}m left` : `${m}m left`;
}

/** Simple WhatsApp markdown: *bold*, _italic_, ~strike~, ```mono``` → safe React nodes. */
export function waFormat(text = '') {
  const out = [];
  const re = /(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|```[^`]+```|https?:\/\/[^\s]+)/g;
  let last = 0, m, k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith('```')) out.push(<code key={k++} className="rounded bg-black/5 px-1 font-mono text-[12px]">{t.slice(3, -3)}</code>);
    else if (t.startsWith('*')) out.push(<strong key={k++}>{t.slice(1, -1)}</strong>);
    else if (t.startsWith('_')) out.push(<em key={k++}>{t.slice(1, -1)}</em>);
    else if (t.startsWith('~')) out.push(<s key={k++}>{t.slice(1, -1)}</s>);
    else out.push(<a key={k++} href={t} target="_blank" rel="noopener noreferrer" className="break-all text-[#027eb5] underline">{t}</a>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Authenticated media → object URL (cached per message id for the page lifetime). */
const mediaCache = new Map();
export function useMediaUrl(messageId, enabled = true) {
  const [url, setUrl] = useState(() => mediaCache.get(messageId) || null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!enabled || !messageId || mediaCache.has(messageId)) return undefined;
    let alive = true;
    api.get(`/admin/whatsapp/media/${messageId}`, { responseType: 'blob' })
      .then((r) => { const u = URL.createObjectURL(r.data); mediaCache.set(messageId, u); if (alive) setUrl(u); })
      .catch(() => { if (alive) setError(true); });
    return () => { alive = false; };
  }, [messageId, enabled]);
  return { url: url || mediaCache.get(messageId) || null, error };
}

export const EVENT_LABELS = {
  otp: 'OTP', welcome: 'Welcome', order_placed: 'Order placed', payment_received: 'Payment received', payment_failed: 'Payment failed',
  order_update: 'Order update', order_shipped: 'Shipped', order_out_for_delivery: 'Out for delivery', order_delivered: 'Delivered',
  order_cancelled: 'Cancelled', invoice: 'Invoice PDF', refund_issued: 'Refund', return_update: 'Return update',
};
export const STATUS_TONE = { read: 'success', delivered: 'info', sent: 'neutral', queued: 'warning', failed: 'danger', skipped: 'warning', received: 'success' };
