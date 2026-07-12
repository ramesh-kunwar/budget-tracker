"use client";

import { addToQueue, listQueue, removeFromQueue } from "./db";

export type ReplayResult = "done" | "offline" | "auth-required";

type Listener = () => void;
const listeners = new Set<Listener>();

/** UI subscribes to know when the pending set changes. */
export function onQueueChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  listeners.forEach((l) => l());
}

export async function enqueueWrite(
  userId: string,
  kind: "create" | "update" | "delete" | "restore",
  txId: string,
  payload?: unknown,
): Promise<void> {
  await addToQueue({ userId, kind, txId, payload, enqueuedAt: Date.now() });
  notify();
}

export async function pendingTxIds(userId: string): Promise<Set<string>> {
  const queue = await listQueue(userId);
  return new Set(queue.map((w) => w.txId));
}

function requestFor(write: { kind: string; txId: string; payload?: unknown }): {
  url: string;
  init: RequestInit;
} {
  switch (write.kind) {
    case "create":
      return {
        url: "/api/transactions",
        init: { method: "POST", body: JSON.stringify(write.payload) },
      };
    case "update":
      return {
        url: `/api/transactions/${write.txId}`,
        init: { method: "PATCH", body: JSON.stringify(write.payload) },
      };
    case "delete":
      return {
        url: `/api/transactions/${write.txId}`,
        init: { method: "DELETE" },
      };
    default:
      return {
        url: `/api/transactions/${write.txId}/restore`,
        init: { method: "POST" },
      };
  }
}

let replaying = false;

/**
 * Replays this user's queued writes in order.
 * - Network failure → stop, keep everything, try again on the next signal.
 * - 401 → stop, KEEP the queue (session expired offline — the writes
 *   replay after re-login; losing them is the worst possible bug here).
 * - Other 4xx/5xx → drop that op (server rejected it; a repeat would
 *   reject forever) and continue. Creates are idempotent server-side, so
 *   a replayed duplicate is a clean no-op, not a double entry.
 */
export async function replayQueue(userId: string): Promise<ReplayResult> {
  if (replaying) return "done";
  replaying = true;
  try {
    const queue = await listQueue(userId);
    for (const write of queue) {
      const { url, init } = requestFor(write);
      let response: Response;
      try {
        response = await fetch(url, {
          ...init,
          headers: init.body ? { "Content-Type": "application/json" } : {},
        });
      } catch {
        return "offline";
      }
      if (response.status === 401) return "auth-required";
      await removeFromQueue(write.queueId!);
      notify();
    }
    return "done";
  } finally {
    replaying = false;
  }
}
