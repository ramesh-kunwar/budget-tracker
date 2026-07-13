"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowDownUp, Search, SlidersHorizontal, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useCategories } from "@/features/categories/hooks";
import type { TransactionFilters } from "../api";

/** Filter state lives in the URL — shareable and back-button-safe (§6.2). */
export function filtersFromSearchParams(
  params: URLSearchParams,
): TransactionFilters {
  const filters: TransactionFilters = {};
  const from = params.get("from");
  const to = params.get("to");
  const type = params.get("type");
  const categoryIds = params.get("categoryIds");
  const paymentMethod = params.get("paymentMethod");
  const minAmount = params.get("minAmount");
  const maxAmount = params.get("maxAmount");
  const q = params.get("q");
  const sort = params.get("sort");
  const dir = params.get("dir");
  if (from) filters.from = from;
  if (to) filters.to = to;
  if (type === "income" || type === "expense") filters.type = type;
  if (categoryIds) filters.categoryIds = categoryIds.split(",");
  if (paymentMethod === "cash" || paymentMethod === "bank")
    filters.paymentMethod = paymentMethod;
  if (minAmount) filters.minAmount = Number(minAmount) * 100;
  if (maxAmount) filters.maxAmount = Number(maxAmount) * 100;
  if (q) filters.q = q;
  if (sort === "date" || sort === "amount") filters.sort = sort;
  if (dir === "asc" || dir === "desc") filters.dir = dir;
  return filters;
}

export function FiltersBar({ filters }: { filters: TransactionFilters }) {
  const router = useRouter();
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState(filters.q ?? "");
  const { data: allCategories } = useCategories();

  function apply(next: TransactionFilters) {
    // URL keeps amounts in major units (user-facing); the API layer
    // converts back to minor units when parsing.
    const params = new URLSearchParams();
    if (next.from) params.set("from", next.from);
    if (next.to) params.set("to", next.to);
    if (next.type) params.set("type", next.type);
    if (next.categoryIds?.length)
      params.set("categoryIds", next.categoryIds.join(","));
    if (next.paymentMethod) params.set("paymentMethod", next.paymentMethod);
    if (next.minAmount !== undefined)
      params.set("minAmount", String(next.minAmount / 100));
    if (next.maxAmount !== undefined)
      params.set("maxAmount", String(next.maxAmount / 100));
    if (next.q) params.set("q", next.q);
    if (next.sort) params.set("sort", next.sort);
    if (next.dir) params.set("dir", next.dir);
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`);
  }

  const hasAdvanced = Boolean(
    filters.from ||
    filters.to ||
    filters.categoryIds?.length ||
    filters.minAmount !== undefined ||
    filters.maxAmount !== undefined,
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            type="search"
            placeholder="Search notes"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter")
                apply({ ...filters, q: search.trim() || undefined });
            }}
            onBlur={() => apply({ ...filters, q: search.trim() || undefined })}
            className="h-11 pl-9"
          />
        </div>
        <button
          aria-label="Toggle sort"
          onClick={() =>
            apply({
              ...filters,
              sort: filters.sort === "amount" ? "date" : "amount",
              dir:
                filters.sort === (filters.sort === "amount" ? "date" : "amount")
                  ? filters.dir
                  : "desc",
            })
          }
          className="bg-card text-foreground flex size-11 shrink-0 items-center justify-center rounded-xl border text-xs font-semibold shadow-sm active:scale-95"
        >
          <ArrowDownUp className="size-4" />
        </button>
        <button
          aria-label="More filters"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl border shadow-sm active:scale-95",
            expanded || hasAdvanced
              ? "bg-primary text-primary-foreground border-transparent"
              : "bg-card text-foreground",
          )}
        >
          <SlidersHorizontal className="size-4" />
        </button>
      </div>

      {/* Quick chips: type, payment, sort direction */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {(
          [
            { label: "All", value: undefined },
            { label: "Expense", value: "expense" },
            { label: "Income", value: "income" },
          ] as const
        ).map((option) => (
          <button
            key={option.label}
            onClick={() => apply({ ...filters, type: option.value })}
            className={cn(
              "h-9 shrink-0 rounded-full border px-4 text-xs font-semibold transition-colors active:scale-95",
              filters.type === option.value
                ? "bg-primary text-primary-foreground border-transparent"
                : "bg-card",
            )}
          >
            {option.label}
          </button>
        ))}
        {(["cash", "bank"] as const).map((m) => (
          <button
            key={m}
            onClick={() =>
              apply({
                ...filters,
                paymentMethod: filters.paymentMethod === m ? undefined : m,
              })
            }
            className={cn(
              "h-9 shrink-0 rounded-full border px-4 text-xs font-semibold capitalize transition-colors active:scale-95",
              filters.paymentMethod === m
                ? "bg-primary text-primary-foreground border-transparent"
                : "bg-card",
            )}
          >
            {m}
          </button>
        ))}
        <button
          onClick={() =>
            apply({ ...filters, dir: filters.dir === "asc" ? "desc" : "asc" })
          }
          className="bg-card h-9 shrink-0 rounded-full border px-4 text-xs font-semibold active:scale-95"
        >
          {(filters.sort ?? "date") === "date" ? "Date" : "Amount"}{" "}
          {(filters.dir ?? "desc") === "desc" ? "↓" : "↑"}
        </button>
        {(filters.q ||
          hasAdvanced ||
          filters.type ||
          filters.paymentMethod) && (
          <button
            onClick={() => {
              setSearch("");
              apply({});
            }}
            className="text-muted-foreground flex h-9 shrink-0 items-center gap-1 rounded-full border border-dashed px-4 text-xs font-semibold active:scale-95"
          >
            <X className="size-3" /> Clear
          </button>
        )}
      </div>

      {expanded && (
        <div className="bg-muted/50 flex flex-col gap-3 rounded-xl p-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs font-medium">
              From
              <Input
                type="date"
                value={filters.from ?? ""}
                onChange={(e) =>
                  apply({ ...filters, from: e.target.value || undefined })
                }
                className="h-11"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              To
              <Input
                type="date"
                value={filters.to ?? ""}
                onChange={(e) =>
                  apply({ ...filters, to: e.target.value || undefined })
                }
                className="h-11"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs font-medium">
              Min amount
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                value={
                  filters.minAmount !== undefined ? filters.minAmount / 100 : ""
                }
                onChange={(e) =>
                  apply({
                    ...filters,
                    minAmount: e.target.value
                      ? Number(e.target.value) * 100
                      : undefined,
                  })
                }
                className="h-11"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              Max amount
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                value={
                  filters.maxAmount !== undefined ? filters.maxAmount / 100 : ""
                }
                onChange={(e) =>
                  apply({
                    ...filters,
                    maxAmount: e.target.value
                      ? Number(e.target.value) * 100
                      : undefined,
                  })
                }
                className="h-11"
              />
            </label>
          </div>
          {/* Category multi-select */}
          <div className="flex flex-wrap gap-1.5">
            {(allCategories ?? []).map((c) => {
              const selected = filters.categoryIds?.includes(c.id) ?? false;
              return (
                <button
                  key={c.id}
                  aria-pressed={selected}
                  onClick={() => {
                    const current = new Set(filters.categoryIds ?? []);
                    if (selected) current.delete(c.id);
                    else current.add(c.id);
                    apply({
                      ...filters,
                      categoryIds: current.size ? [...current] : undefined,
                    });
                  }}
                  className={cn(
                    "h-9 rounded-full border px-3 text-xs font-medium",
                    selected && "border-transparent text-white",
                  )}
                  style={selected ? { backgroundColor: c.color } : undefined}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
