// In-process pub/sub for realtime updates. Server Actions publish here;
// the /api/events SSE route subscribes and forwards to connected browsers,
// which react by calling router.refresh() (re-running server components).
//
// IMPORTANT: the listener Set lives on globalThis, NOT module scope.
// Turbopack instantiates this module separately for the server-action
// runtime and the route-handler runtime, so a module-level Set would give
// actions and the SSE route two disjoint listener lists (emits would go
// nowhere). A globalThis registry is shared by every instance.

export type RealtimeEventName =
  | "task" // create/update/delete + status/deadline changes
  | "comment"
  | "board"
  | "users" // role/department changes → nav/permissions may change
  | "announcements"
  | "departments"
  | "project";

type Listener = (event: { name: RealtimeEventName }) => void;

const globalForEvents = globalThis as unknown as {
  __campEventListeners?: Set<Listener>;
};

const listeners: Set<Listener> = (globalForEvents.__campEventListeners ??= new Set());

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emit(name: RealtimeEventName): void {
  for (const listener of [...listeners]) {
    try {
      listener({ name });
    } catch {
      // a broken SSE writer must never take down the action that emitted
      listeners.delete(listener);
    }
  }
}
