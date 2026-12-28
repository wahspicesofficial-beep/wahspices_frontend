// Live catalog (prices, MRP, stock, pack sizes) over SignalR — /hubs/catalog on the API host, anonymous.
// Every open shop page gets "products-updated" when an admin saves a product or stock runs out; the store
// (products + cart slices) merges it, so cards, product pages, cart and checkout change without a reload.
import { HubConnectionBuilder, HttpTransportType, LogLevel } from '@microsoft/signalr';
import { API_ORIGIN } from '@/services/api';
import { productsLiveUpdated, refreshQuote } from '@/store/liveCatalog';

let conn = null;
let starting = null;

export function startCatalogHub(dispatch) {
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
  // anything missed while disconnected: re-price the cart from the server
  conn.onreconnected(() => dispatch(refreshQuote()));

  const go = () => {
    if (!conn) return;   // stopped meanwhile
    starting = conn.start()
      .catch(() => { setTimeout(go, 15000); })   // API asleep / offline: try again later, quietly
      .finally(() => { starting = null; });
  };
  go();
}

export function stopCatalogHub() {
  const c = conn;
  conn = null;
  c?.stop().catch(() => {});
}
