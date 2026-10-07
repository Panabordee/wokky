import { auth } from "@/auth";
import { subscribe, type RealtimeEventName } from "@/lib/events";

// Server-Sent Events stream: every signed-in tab holds one connection and
// receives a named event whenever a Server Action mutates something
// relevant. The client (src/components/realtime-refresh.tsx) then calls
// router.refresh(), so all server components on screen re-render with
// fresh data — no polling, no websocket infra.

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session || session.user.deleted) {
    return new Response("Unauthorized", { status: 401 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const send = (data: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(data));
        } catch {
          closed = true;
        }
      };

      // Immediate hello so the browser's EventSource fires onopen and any
      // "connecting" indicator can clear.
      send(": connected\n\n");

      // Comment/heartbeat: proxies (nginx) buffer or time out idle
      // connections — a ping every 25s keeps the stream alive end to end.
      const heartbeat = setInterval(() => send(": ping\n\n"), 25_000);

      const unsubscribe = subscribe(({ name }: { name: RealtimeEventName }) => {
        send(`event: refresh\ndata: ${name}\n\n`);
      });

      // Clean up when the client disconnects.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (controller as any).signal?.addEventListener?.("abort", () => {
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      // nginx and friends: don't buffer the stream
      "X-Accel-Buffering": "no",
    },
  });
}
