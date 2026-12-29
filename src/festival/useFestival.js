import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useSiteContent } from '@/content/useSiteContent';
import { resolveFestival } from '@/festival/festivals';
import api, { hasSession } from '@/services/api';

const PREVIEW_KEY = 'wah-festival-preview';
const ss = {
  get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } },
  del: (k) => { try { sessionStorage.removeItem(k); } catch { /* ignore */ } },
};

// ── Admin check for previews ────────────────────────────────────────────────
// ?festival=<key> is an admin-only preview. Visitors only ever see what the admin saved (or nothing).
// The localStorage "signed in" marker alone is NOT trusted (anyone can set it): the server must confirm
// the admin session via /admin/auth/me (refresh cookie → access token → me). One check per page load.
let adminCheck = null;          // Promise<boolean> | null
let adminVerified = false;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn(adminVerified));

function verifyAdmin() {
  if (!hasSession('admin')) return Promise.resolve(false);
  if (!adminCheck) {
    adminCheck = api.get('/admin/auth/me')
      .then((res) => !!res.data?.data)
      .catch(() => false)
      .then((ok) => { adminVerified = ok; if (!ok) adminCheck = null; notify(); return ok; });
  }
  return adminCheck;
}

if (typeof window !== 'undefined') {
  window.addEventListener('wah:session-ended', (e) => {
    if (e.detail?.kind !== 'admin') return;
    adminCheck = null; adminVerified = false; ss.del(PREVIEW_KEY); notify();
  });
}

/** True only after the server confirmed an admin session in this tab. */
function useVerifiedAdmin(wanted) {
  const [ok, setOk] = useState(adminVerified);
  useEffect(() => {
    listeners.add(setOk);
    if (wanted && !adminVerified) verifyAdmin();
    return () => { listeners.delete(setOk); };
  }, [wanted]);
  return ok;
}

/** The preview the URL / tab asks for (?festival=key, kept for the tab; ?festival=off ends it). Not yet authorised. */
function requestedPreview(search) {
  const q = new URLSearchParams(search).get('festival');
  if (q !== null) {
    const v = q.trim().toLowerCase();
    if (v === '' || v === 'off' || v === 'none' || v === 'clear') { ss.del(PREVIEW_KEY); return null; }
    if (/^[a-z-]{2,30}$/.test(v)) { ss.set(PREVIEW_KEY, v); return v; }
    return null;
  }
  const saved = ss.get(PREVIEW_KEY);
  return /^[a-z-]{2,30}$/.test(saved || '') ? saved : null;
}

/** The festival theme to show now (or null): the saved admin setting, or — for a verified admin only — a preview. */
export default function useFestival() {
  const { search } = useLocation();
  const { block } = useSiteContent();
  const cfgKey = JSON.stringify(block('festival') || {});   // block() returns a fresh object each render
  const asked = requestedPreview(search);
  const isAdmin = useVerifiedAdmin(!!asked);
  const preview = asked && isAdmin ? asked : null;
  return useMemo(() => resolveFestival(JSON.parse(cfgKey), preview), [cfgKey, preview]);
}
