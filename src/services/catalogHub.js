// Live catalog (prices, MRP, stock, pack sizes, min / max order qty) over SignalR — /hubs/catalog on the API host,
// anonymous. Every open shop page gets "products-updated" when an admin saves a product or stock runs out; the store
// (products + cart slices) merges it, so cards, product pages, cart and checkout change without a reload.
//
// A push can be missed (laptop asleep, Wi-Fi drop, tab frozen in the background, a save handled by another server
// process), so the shop also RE-SYNCS from GET /api/products/live-state: right after connecting / reconnecting,
// whenever the tab becomes visible or the network comes back, and every 30 s while visible. That endpoint answers
// 304 when nothing changed, so the safety net costs almost nothing.
import { HubConnectionBuilder, HttpTransportType, LogLevel } from '@microsoft/signalr';
import api, { API_ORIGIN } from '@/services/api';
import { productsLiveUpdated, refreshQuote } from '@/store/liveCatalog';

const SYNC_EVERY_MS = 30000;
const MIN_GAP_MS = 4000;

let conn = null;
let starting = null;
let dispatchRef = null;
let timer = null;

// what this tab last saw from live-state: productId → fingerprint of its shopper-visible fields
let known = null;
let etag = null;
let lastSync = 0;
let syncing = null;

const sig = (p) => JSON.stringify([p.price, p.mrp, p.inStock, p.minOrderQty ?? null, p.maxOrderQty ?? null,
  (p.variants || []).map((v) => [v.id, v.weight, v.price, v.mrp, v.inStock, v.isDefault])]);

/** Pull the current catalog state and apply whatever changed since this tab last looked. */
export function syncCatalog(force = false) {
  const dispatch = dispatchRef;
  if (!dispatch) return Promise.resolve();
  if (syncing) return syncing;
  if (!force && Date.now() - lastSync < MIN_GAP_MS) return Promise.resolve();
  lastSync = Date.now();
  syncing = api.get('/products/live-state', {
    headers: etag ? { 'If-None-Match': etag } : {},
    validateStatus: (s) => s === 200 || s === 304,
  })
    .then((res) => {
      if (res.status === 304) return;
      const items = res.data?.data?.items;
      if (!Array.isArray(items)) return;
      etag = res.headers?.etag || null;
      const next = new Map(items.map((p) => [p.id, sig(p)]));
      let changed;
      if (!known) {
        changed = items;   // first sync: correct anything the page loaded earlier (cached lists, an old cart)
      } else {
        changed = items.filter((p) => known.get(p.id) !== next.get(p.id));
        for (const id of known.keys()) if (!next.has(id)) changed.push({ id, removed: true });
      }
      known = next;
      if (changed.length) dispatch(productsLiveUpdated(changed));
    })
    .catch(() => { /* offline / API asleep — the next trigger tries again */ })
    .finally(() => { syncing = null; });
  return syncing;
}

const onVisible = () => { if (document.visibilityState === 'visible') syncCatalog(); };
const onOnline = () => syncCatalog(true);

export function startCatalogHub(dispatch) {
  dispatchRef = dispatch;
  if (conn || starting) return;
  conn = new HubConnectionBuilder()
    .withUrl(`${API_ORIGIN}/hubs/catalog`, {
      transport: HttpTransportType.WebSockets | HttpTransportType.LongPolling,
      withCredentials: false,   // public channel — no cookies, no token
    })
    // keep retrying (0s, 2s, 5s, 10s, then every 30s) — a shop tab can stay open for hours
    .withAutomaticReconnect({ nextRetryDelayInMilliseconds: (ctx) => [0, 2000, 5000, 10000][ctx.previousRetryCount] ?? 30000 })
    .configureLogging(LogLevel.None)
    .build();

  conn.on('products-updated', (list) => dispatch(productsLiveUpdated(list)));
  // anything missed while disconnected: fetch the current state and re-price the cart
  conn.onreconnected(() => { syncCatalog(true); dispatch(refreshQuote()); });

  const go = () => {
    if (!conn) return;   // stopped meanwhile
    starting = conn.start()
      .then(() => syncCatalog(true))
      .catch(() => { setTimeout(go, 15000); })   // API asleep / offline: try again later, quietly
      .finally(() => { starting = null; });
  };
  go();

  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('focus', onVisible);
  window.addEventListener('online', onOnline);
  clearInterval(timer);
  timer = setInterval(() => { if (document.visibilityState === 'visible') syncCatalog(); }, SYNC_EVERY_MS);
  syncCatalog(true);   // even if the live connection can't be made (blocked WebSockets / proxy), prices stay fresh
}

export function stopCatalogHub() {
  const c = conn;
  conn = null;
  c?.stop().catch(() => {});
  clearInterval(timer);
  timer = null;
  document.removeEventListener('visibilitychange', onVisible);
  window.removeEventListener('focus', onVisible);
  window.removeEventListener('online', onOnline);
}
