"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth/auth-client";
import { enqueueWrite } from "@/lib/offline/queue";
import {
  deleteTransactionApi,
  isNetworkError,
  patchTransaction,
  postTransaction,
  restoreTransactionApi,
  type CreateTransactionInput,
  type Transaction,
  type UpdateTransactionInput,
} from "../api";
import type { TransactionListData } from "./use-transactions";

const LIST_KEY = ["transactions", "list"] as const;

function insertIntoLists(
  data: TransactionListData | undefined,
  item: Transaction,
): TransactionListData | undefined {
  if (!data?.pages.length) return data;
  const [first, ...rest] = data.pages;
  return {
    ...data,
    pages: [{ ...first, items: [item, ...first.items] }, ...rest],
  };
}

function mapLists(
  data: TransactionListData | undefined,
  map: (item: Transaction) => Transaction | null,
): TransactionListData | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items
        .map(map)
        .filter((item): item is Transaction => item !== null),
    })),
  };
}

function useInvalidateAfterWrite() {
  const queryClient = useQueryClient();
  return () => {
    // refetchType: "all" forces a refetch even for queries a just-mounted
    // page's own fetch may have raced (e.g. navigating to "/" right after
    // POSTing can fire the dashboard's GET before the write commits) —
    // "active"-only refetching isn't reliably enough to correct that.
    queryClient.invalidateQueries({
      queryKey: ["transactions"],
      refetchType: "all",
    });
    queryClient.invalidateQueries({
      queryKey: ["analytics"],
      refetchType: "all",
    });
    queryClient.invalidateQueries({
      queryKey: ["categories"],
      refetchType: "all",
    });
  };
}

/**
 * Optimistic create with offline fallback: the transaction appears in the
 * list instantly; if the network is down the write is queued (per-user,
 * IndexedDB) and the optimistic row simply stays, marked pending.
 */
export function useCreateTransaction() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const invalidate = useInvalidateAfterWrite();

  return useMutation({
    mutationFn: async (vars: {
      input: CreateTransactionInput;
      optimistic: Transaction;
    }) => {
      try {
        return await postTransaction(vars.input);
      } catch (error) {
        if (isNetworkError(error) && session?.user.id) {
          await enqueueWrite(
            session.user.id,
            "create",
            vars.input.id,
            vars.input,
          );
          return vars.optimistic;
        }
        throw error;
      }
    },
    onMutate: async ({ optimistic }) => {
      await queryClient.cancelQueries({ queryKey: LIST_KEY });
      queryClient.setQueriesData<TransactionListData>(
        { queryKey: LIST_KEY },
        (data) => insertIntoLists(data, optimistic),
      );
    },
    onError: (_err, { optimistic }) => {
      queryClient.setQueriesData<TransactionListData>(
        { queryKey: LIST_KEY },
        (data) => mapLists(data, (t) => (t.id === optimistic.id ? null : t)),
      );
    },
    onSettled: invalidate,
  });
}

export function useUpdateTransaction() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const invalidate = useInvalidateAfterWrite();

  return useMutation({
    mutationFn: async (vars: {
      id: string;
      input: UpdateTransactionInput;
      optimistic: Transaction;
    }) => {
      try {
        return await patchTransaction(vars.id, vars.input);
      } catch (error) {
        if (isNetworkError(error) && session?.user.id) {
          await enqueueWrite(session.user.id, "update", vars.id, vars.input);
          return vars.optimistic;
        }
        throw error;
      }
    },
    onMutate: async ({ id, optimistic }) => {
      await queryClient.cancelQueries({ queryKey: ["transactions"] });
      queryClient.setQueriesData<TransactionListData>(
        { queryKey: LIST_KEY },
        (data) => mapLists(data, (t) => (t.id === id ? optimistic : t)),
      );
      queryClient.setQueryData(["transactions", "detail", id], optimistic);
    },
    onSettled: invalidate,
  });
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const invalidate = useInvalidateAfterWrite();

  return useMutation({
    mutationFn: async (id: string) => {
      try {
        await deleteTransactionApi(id);
      } catch (error) {
        if (isNetworkError(error) && session?.user.id) {
          await enqueueWrite(session.user.id, "delete", id);
          return;
        }
        throw error;
      }
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: LIST_KEY });
      queryClient.setQueriesData<TransactionListData>(
        { queryKey: LIST_KEY },
        (data) => mapLists(data, (t) => (t.id === id ? null : t)),
      );
    },
    onSettled: invalidate,
  });
}

/** Undo for the delete toast. */
export function useRestoreTransaction() {
  const { data: session } = useSession();
  const invalidate = useInvalidateAfterWrite();

  return useMutation({
    mutationFn: async (id: string) => {
      try {
        await restoreTransactionApi(id);
      } catch (error) {
        if (isNetworkError(error) && session?.user.id) {
          await enqueueWrite(session.user.id, "restore", id);
          return;
        }
        throw error;
      }
    },
    onSettled: invalidate,
  });
}
