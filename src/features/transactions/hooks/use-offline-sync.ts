"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth/auth-client";
import { onQueueChange, pendingTxIds, replayQueue } from "@/lib/offline/queue";

/** Live set of transaction ids awaiting sync (for pending badges). */
export function usePendingTxIds(): Set<string> {
  const { data: session } = useSession();
  const [ids, setIds] = useState<Set<string>>(new Set());
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const refresh = () =>
      pendingTxIds(userId).then((set) => {
        if (!cancelled) setIds(set);
      });
    refresh();
    const unsubscribe = onQueueChange(refresh);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [userId]);

  return ids;
}

/**
 * Replays the queue on app start and on reconnect. A 401 mid-replay means
 * the session expired while offline: the queue is HELD (never discarded)
 * and the user is sent to login; replay re-runs after re-auth.
 */
export function useOfflineSync() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const router = useRouter();
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;

    const sync = async () => {
      const result = await replayQueue(userId);
      if (result === "done") {
        queryClient.invalidateQueries({ queryKey: ["transactions"] });
        queryClient.invalidateQueries({ queryKey: ["analytics"] });
      } else if (result === "auth-required") {
        router.push("/login");
      }
    };

    sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [userId, queryClient, router]);
}
