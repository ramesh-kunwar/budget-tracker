"use client";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { PeriodParams } from "../api";

/** This Week · This Month · Custom Range (§6.4). */
export function PeriodSelector({
  value,
  onChange,
}: {
  value: PeriodParams;
  onChange: (params: PeriodParams) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="bg-muted grid grid-cols-3 gap-1 rounded-2xl p-1">
        {(
          [
            { key: "week", label: "This Week" },
            { key: "month", label: "This Month" },
            { key: "custom", label: "Custom" },
          ] as const
        ).map((option) => (
          <button
            key={option.key}
            aria-pressed={value.period === option.key}
            onClick={() => onChange({ ...value, period: option.key })}
            className={cn(
              "h-10 rounded-xl text-xs font-semibold transition-all",
              value.period === option.key
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      {value.period === "custom" && (
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="date"
            aria-label="From"
            value={value.from ?? ""}
            onChange={(e) => onChange({ ...value, from: e.target.value })}
            className="h-11"
          />
          <Input
            type="date"
            aria-label="To"
            value={value.to ?? ""}
            onChange={(e) => onChange({ ...value, to: e.target.value })}
            className="h-11"
          />
        </div>
      )}
    </div>
  );
}
