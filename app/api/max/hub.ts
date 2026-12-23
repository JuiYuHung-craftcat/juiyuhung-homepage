// Relay for MAX's public market data, used by the CRYPTO page's market monitor.
//
// MAX refuses REST and WebSocket calls that come from a web page on another
// site, so the server calls MAX's public API and hands the data to the page
// as server-sent events. Binance goes straight from the browser. Public
// market data only: no keys, no orders.
//
// One WebSocket to MAX is shared by every page connected to this server
// instance, and closed a little after the last page leaves.

export const MARKETS = ["btcusdt", "ethusdt"];
export const PERIODS = [1, 5, 15];
export const REST = "https://max-api.maicoin.com/api/v3";
const WS_URL = "wss://max-stream.maicoin.com/ws";
const DEPTH = 20;
const IDLE_MS = 30_000; // hang up on MAX this long after the last page closes
const TRADES_MS = 15 * 60_000; // trades kept for a page that opens or reloads

type Level = [number, number];
type Book = { market: string; id: number; t: number; bids: Level[]; asks: Level[] };
type Kline = { market: string; period: number; time: number; open: number; high: number; low: number; close: number; vol: number };
type Trade = [number, number, number, number];
type MarketState = {
  book: Book | null;
  ticker: Record<string, unknown> | null;
  klines: Record<number, Kline>;
  trades: Trade[] | null;
};
type RawBook = { a: Map<string, string>; b: Map<string, string>; li: number; v: number; t?: number; timer: ReturnType<typeof setTimeout> | null };
export type Client = (type: string, data: unknown) => void;

/* eslint-disable @typescript-eslint/no-explicit-any */
type MaxMsg = any;

const fresh = (): MarketState => ({ book: null, ticker: null, klines: {}, trades: null });
const freshState = () => Object.fromEntries(MARKETS.map((m) => [m, fresh()])) as Record<string, MarketState>;

const hub = {
  clients: new Set<Client>(),
  state: freshState(),
  books: {} as Record<string, RawBook>,
  ws: null as WebSocket | null,
  up: false,
  lastMsg: 0,
  retry: 0,
  retryTimer: null as ReturnType<typeof setTimeout> | null,
  idleTimer: null as ReturnType<typeof setTimeout> | null,
  pinger: null as ReturnType<typeof setInterval> | null,
};

function broadcast(type: string, data: unknown) {
  for (const send of hub.clients) send(type, data);
}

function setUp(v: boolean) {
  if (hub.up === v) return;
  hub.up = v;
  broadcast("status", { up: v });
}

function connect() {
  if (hub.ws || !hub.clients.size) return;
  if (hub.retryTimer) clearTimeout(hub.retryTimer);
  hub.books = {};
  const sock = new WebSocket(WS_URL);
  hub.ws = sock;
  hub.lastMsg = Date.now();
  sock.onopen = () => {
    const subscriptions = MARKETS.flatMap((market) => [
      { channel: "book", market, depth: DEPTH },
      { channel: "ticker", market },
      { channel: "trade", market },
      ...PERIODS.map((p) => ({ channel: "kline", market, resolution: `${p}m` })),
    ]);
    sock.send(JSON.stringify({ action: "sub", subscriptions, id: "eva" }));
  };
  sock.onmessage = (ev) => {
    if (sock !== hub.ws) return;
    hub.lastMsg = Date.now();
    let m: MaxMsg;
    try {
      m = JSON.parse(String(ev.data));
    } catch {
      return;
    }
    if (m.e === "error") {
      console.error("MAX error:", JSON.stringify(m));
      return;
    }
    onMax(m);
  };
  sock.onerror = () => {};
  sock.onclose = () => {
    if (sock === hub.ws) drop("closed by MAX");
  };
}

function drop(why: string) {
  const old = hub.ws;
  hub.ws = null;
  try {
    old?.close();
  } catch {}
  setUp(false);
  hub.state = freshState();
  if (!hub.clients.size) return;
  const wait = Math.min(15_000, 1000 * 2 ** hub.retry++);
  console.log(`MAX feed lost (${why}), retrying in ${wait / 1000}s`);
  if (hub.retryTimer) clearTimeout(hub.retryTimer);
  hub.retryTimer = setTimeout(connect, wait);
}

function onMax(m: MaxMsg) {
  const s = hub.state[m.M];
  if (!s) return;
  if (m.c === "book") {
    let b = hub.books[m.M];
    if (m.e === "snapshot") {
      b = hub.books[m.M] = { a: new Map(), b: new Map(), li: m.li, v: m.v, timer: null };
      hub.retry = 0;
      setUp(true);
    } else {
      // An update that does not follow the last one means we missed some.
      if (!b || m.v !== b.v || m.fi > b.li + 1) return drop("order book gap");
      if (m.li <= b.li) return;
      b.li = m.li;
    }
    for (const side of ["a", "b"] as const) {
      for (const [p, q] of m[side] as [string, string][]) {
        if (Number(q) === 0) b[side].delete(p);
        else b[side].set(p, q);
      }
    }
    b.t = m.T;
    // At most one full top-20 book every 100 ms, the same pace as Binance.
    b.timer ??= setTimeout(
      () => {
        b.timer = null;
        if (hub.books[m.M] !== b) return;
        const top = (map: Map<string, string>, dir: number): Level[] =>
          [...map]
            .map(([p, q]) => [Number(p), Number(q)] as Level)
            .sort((x, y) => dir * (x[0] - y[0]))
            .slice(0, DEPTH);
        const book = { market: m.M, id: b.li, t: b.t ?? 0, bids: top(b.b, -1), asks: top(b.a, 1) };
        hub.state[m.M].book = book;
        broadcast("book", book);
      },
      m.e === "snapshot" ? 0 : 100,
    );
  } else if (m.c === "ticker") {
    const k = m.tk;
    s.ticker = { market: m.M, open: +k.O, high: +k.H, low: +k.L, last: +k.C, vol: +k.v };
    broadcast("ticker", s.ticker);
  } else if (m.c === "trade") {
    // tr "up" = the taker bought, "down" = the taker sold.
    const add: Trade[] = m.t.map((x: MaxMsg) => [x.T, Number(x.p), Number(x.v), x.tr === "up" ? 1 : 0]);
    const full = m.e === "snapshot";
    const from = Date.now() - TRADES_MS;
    s.trades = (full ? add : [...(s.trades || []), ...add]).filter((x) => x[0] > from);
    broadcast("trades", { market: m.M, full, trades: full ? s.trades : add });
  } else if (m.c === "kline") {
    const k = m.k;
    const c: Kline = {
      market: m.M,
      period: parseInt(k.R, 10),
      time: k.ST / 1000,
      open: +k.O,
      high: +k.H,
      low: +k.L,
      close: +k.C,
      vol: +k.v,
    };
    s.klines[c.period] = c;
    broadcast("kline", c);
  }
}

// The ticker arrives every 5 s even when nothing trades, so silence means a dead link.
function startPinger() {
  if (hub.pinger) return;
  hub.pinger = setInterval(() => {
    if (!hub.clients.size) return;
    if (hub.ws && Date.now() - hub.lastMsg > 20_000) drop("silent for 20s");
    broadcast("ping", { up: hub.up });
  }, 5000);
}

// A new page: send it what we have, then keep it updated.
export function join(send: Client) {
  if (hub.idleTimer) clearTimeout(hub.idleTimer);
  hub.clients.add(send);
  startPinger();
  send("status", { up: hub.up });
  for (const [market, s] of Object.entries(hub.state)) {
    if (s.book) send("book", s.book);
    if (s.ticker) send("ticker", s.ticker);
    for (const k of Object.values(s.klines)) send("kline", k);
    if (s.trades) send("trades", { market, full: true, trades: s.trades });
  }
  connect();
}

export function leave(send: Client) {
  hub.clients.delete(send);
  if (hub.clients.size) return;
  hub.idleTimer = setTimeout(() => {
    if (!hub.clients.size && hub.ws) drop("idle");
    if (!hub.clients.size && hub.pinger) {
      clearInterval(hub.pinger);
      hub.pinger = null;
    }
  }, IDLE_MS);
}
