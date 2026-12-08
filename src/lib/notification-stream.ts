const activeConnections = new Map<string, Set<ReadableStreamDefaultController<Uint8Array>>>();
const encoder = new TextEncoder();

export function registerNotificationConnection(
  userId: string,
  controller: ReadableStreamDefaultController<Uint8Array>
): () => void {
  let set = activeConnections.get(userId);
  if (!set) {
    set = new Set();
    activeConnections.set(userId, set);
  }
  set.add(controller);

  return () => {
    const existing = activeConnections.get(userId);
    if (!existing) return;
    existing.delete(controller);
    if (existing.size === 0) {
      activeConnections.delete(userId);
    }
  };
}

export function sendNotificationToUser(
  userId: string,
  data: unknown,
  event = 'notification'
): boolean {
  const set = activeConnections.get(userId);
  if (!set || set.size === 0) return false;

  const payload = encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  let sent = 0;
  for (const controller of Array.from(set)) {
    try {
      controller.enqueue(payload);
      sent += 1;
    } catch {
      set.delete(controller);
    }
  }
  if (set.size === 0) {
    activeConnections.delete(userId);
  }
  return sent > 0;
}

export function broadcastNotification(userId: string, event: string, data: unknown): void {
  sendNotificationToUser(userId, data, event);
}
