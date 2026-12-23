import { MARKETS, REST } from "../hub";

export const dynamic = "force-dynamic";

// The 300-level book for the depth diagram. Kept 1.5 s, so extra tabs cost MAX nothing.
const cache: Record<string, { at: number; body: Promise<string> }> = {};

export async function GET(req: Request) {
  const market = new URL(req.url).searchParams.get("market") ?? "";
  if (!MARKETS.includes(market)) return reply(400, "bad market");
  let hit = cache[market];
  if (!hit || Date.now() - hit.at > 1500) {
    const body = fetch(`${REST}/depth?market=${market}&limit=300`, {
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    }).then((r) => {
      if (!r.ok) throw new Error(`MAX answered ${r.status}`);
      return r.text();
    });
    hit = cache[market] = { at: Date.now(), body };
  }
  try {
    return reply(200, await hit.body, "application/json");
  } catch (e) {
    if (cache[market] === hit) delete cache[market];
    return reply(502, (e as Error).message);
  }
}

function reply(status: number, body: string, type = "text/plain; charset=utf-8") {
  return new Response(body, { status, headers: { "Content-Type": type, "Cache-Control": "no-store" } });
}
