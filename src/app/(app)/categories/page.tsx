"use client";

import { useState } from "react";
import { Archive, ArchiveRestore, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/category-icon";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/money";
import { useHaptics } from "@/lib/haptics";
import { useCurrency } from "@/features/settings/hooks";
import type { Category } from "@/features/categories/api";
import {
  useArchiveCategory,
  useCategories,
  useUpdateCategory,
} from "@/features/categories/hooks";
import { CategoryForm } from "@/features/categories/components/category-form";

export default function CategoriesPage() {
  const currency = useCurrency();
  const haptic = useHaptics();
  const [tab, setTab] = useState<"expense" | "income">("expense");
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [archiving, setArchiving] = useState<Category | null>(null);

  const { data: categories, isPending } = useCategories({
    type: tab,
    includeArchived: true,
  });
  const archive = useArchiveCategory();
  const update = useUpdateCategory();

  const active = (categories ?? []).filter((c) => !c.archivedAt);
  const archived = (categories ?? []).filter((c) => c.archivedAt);

  function confirmArchive() {
    if (!archiving) return;
    archive.mutate(archiving.id);
    haptic("warning");
    setArchiving(null);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold">Categories</h1>
        {editing === null && (
          <Button size="sm" className="h-10" onClick={() => setEditing("new")}>
            <Plus className="size-4" /> New
          </Button>
        )}
      </div>

      <div className="bg-muted grid grid-cols-2 rounded-xl p-1">
        {(["expense", "income"] as const).map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              "h-10 rounded-lg text-xs font-semibold capitalize",
              tab === t ? "bg-background shadow-sm" : "text-muted-foreground",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {editing !== null && (
        <CategoryForm
          category={editing === "new" ? undefined : editing}
          defaultType={tab}
          onDone={() => setEditing(null)}
        />
      )}

      {isPending ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-muted h-16 animate-pulse rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-1.5">
            {active.map((c) => (
              <li
                key={c.id}
                className="bg-card flex min-h-16 items-center gap-3 rounded-xl border px-3 py-2"
              >
                <span
                  className="flex size-10 shrink-0 items-center justify-center rounded-full"
                  style={{ backgroundColor: `${c.color}20` }}
                >
                  <CategoryIcon
                    icon={c.icon}
                    className="size-5"
                    style={{ color: c.color }}
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{c.name}</p>
                  <p className="text-muted-foreground text-xs">
                    {c.usageCount} use{c.usageCount === 1 ? "" : "s"} ·{" "}
                    {formatMoney(c.periodTotalMinor, currency)} this month
                  </p>
                </div>
                <button
                  aria-label={`Edit ${c.name}`}
                  onClick={() => setEditing(c)}
                  className="text-muted-foreground flex size-11 items-center justify-center"
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  aria-label={`Archive ${c.name}`}
                  onClick={() => setArchiving(c)}
                  className="text-muted-foreground flex size-11 items-center justify-center"
                >
                  <Archive className="size-4" />
                </button>
              </li>
            ))}
          </ul>

          {archived.length > 0 && (
            <section className="flex flex-col gap-1.5">
              <h2 className="text-muted-foreground px-1 text-xs font-semibold uppercase">
                Archived
              </h2>
              {archived.map((c) => (
                <li
                  key={c.id}
                  className="bg-card/50 flex min-h-14 list-none items-center gap-3 rounded-xl border border-dashed px-3 py-2 opacity-70"
                >
                  <CategoryIcon
                    icon={c.icon}
                    className="size-5 shrink-0"
                    style={{ color: c.color }}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {c.name}
                  </span>
                  <button
                    aria-label={`Restore ${c.name}`}
                    onClick={() => {
                      update.mutate({ id: c.id, input: { archived: false } });
                      haptic("success");
                    }}
                    className="text-muted-foreground flex size-11 items-center justify-center"
                  >
                    <ArchiveRestore className="size-4" />
                  </button>
                </li>
              ))}
            </section>
          )}
        </>
      )}

      <ConfirmDialog
        open={archiving !== null}
        title={`Archive "${archiving?.name}"?`}
        description="It disappears from entry but stays in your history and analytics."
        confirmLabel="Archive"
        onConfirm={confirmArchive}
        onCancel={() => setArchiving(null)}
      />
    </div>
  );
}
