import { join, leave, type Client } from "../hub";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// A serverless function cannot stream forever. Each stream ends itself after
// STREAM_MS with a "bye" event, and the page opens a new one straight away.
export const maxDuration = 300;
const STREAM_MS = 240_000;

export function GET(req: Request) {
  const enc = new TextEncoder();
  let send: Client | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const stop = () => {
    if (timer) clearTimeout(timer);
    if (send) leave(send);
    send = null;
  };
  const body = new ReadableStream<Uint8Array>({
    start(ctrl) {
      const client: Client = (type, data) => {
        try {
          ctrl.enqueue(enc.encode(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          stop();
        }
      };
      send = client;
      join(client);
      timer = setTimeout(() => {
        client("bye", {});
        stop();
        try {
          ctrl.close();
        } catch {}
      }, STREAM_MS);
      req.signal.addEventListener("abort", stop);
    },
    cancel: stop,
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
