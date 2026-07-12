"use client";

/**
 * Minimal IndexedDB layer for the offline write queue. One store; every
 * record carries the owning userId so one user's queue can never be
 * replayed into another user's account.
 */

const DB_NAME = "budget-tracker";
const DB_VERSION = 1;
const STORE = "write-queue";

export interface QueuedWrite {
  queueId?: number;
  userId: string;
  kind: "create" | "update" | "delete" | "restore";
  /** Transaction id the op applies to (client-generated UUID for creates). */
  txId: string;
  /** JSON body for create/update; unused for delete/restore. */
  payload?: unknown;
  enqueuedAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, {
          keyPath: "queueId",
          autoIncrement: true,
        });
        store.createIndex("byUser", "userId");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function addToQueue(
  write: Omit<QueuedWrite, "queueId">,
): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  await requestToPromise(tx.objectStore(STORE).add(write));
  db.close();
}

/** All queued writes for ONE user, in insertion (replay) order. */
export async function listQueue(userId: string): Promise<QueuedWrite[]> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readonly");
  const all = await requestToPromise(
    tx.objectStore(STORE).index("byUser").getAll(userId),
  );
  db.close();
  return all.sort((a, b) => (a.queueId ?? 0) - (b.queueId ?? 0));
}

export async function removeFromQueue(queueId: number): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  await requestToPromise(tx.objectStore(STORE).delete(queueId));
  db.close();
}
