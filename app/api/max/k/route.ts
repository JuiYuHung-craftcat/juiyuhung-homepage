import { MARKETS, PERIODS, REST } from "../hub";

export const dynamic = "force-dynamic";

// Candle history for the market monitor's MAX panel.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const market = url.searchParams.get("market") ?? "";
  const period = Number(url.searchParams.get("period"));
  if (!MARKETS.includes(market) || !PERIODS.includes(period)) return reply(400, "bad market or period");
  try {
    const r = await fetch(`${REST}/k?market=${market}&period=${period}&limit=1000`, {
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!r.ok) return reply(502, `MAX answered ${r.status}`);
    return reply(200, await r.text(), "application/json");
  } catch (e) {
    return reply(502, `MAX not reachable: ${(e as Error).message}`);
  }
}

function reply(status: number, body: string, type = "text/plain; charset=utf-8") {
  return new Response(body, { status, headers: { "Content-Type": type, "Cache-Control": "no-store" } });
}
