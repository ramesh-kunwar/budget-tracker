"use client";

import { useSyncExternalStore } from "react";
import { CloudOff } from "lucide-react";
import {
  useOfflineSync,
  usePendingTxIds,
} from "@/features/transactions/hooks/use-offline-sync";

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

/** Mounted once in the app layout: replays the queue, shows sync status. */
export function OfflineSync() {
  useOfflineSync();
  const online = useOnline();
  const pending = usePendingTxIds();

  if (online && pending.size === 0) return null;

  return (
    <div className="bg-foreground text-background shadow-soft fixed top-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold">
      <CloudOff className="size-3.5" />
      {online
        ? `Syncing ${pending.size} pending…`
        : pending.size > 0
          ? `Offline — ${pending.size} pending`
          : "Offline — showing cached data"}
    </div>
  );
}
