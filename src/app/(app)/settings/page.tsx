"use client";

import { Suspense } from "react";
import { useRouter } from "next/navigation";
import { Download, LogOut } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useHaptics } from "@/lib/haptics";
import { signOut } from "@/features/auth/auth-client";
import { useSettings, useUpdateSettings } from "@/features/settings/hooks";
import { GoogleSyncCard } from "@/features/google-sync/components/google-sync-card";
import { currencySymbol } from "@/lib/money";

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-border/60 flex min-h-14 items-center justify-between gap-4 border-b py-3 last:border-b-0">
      <span className="text-sm font-semibold">{label}</span>
      {children}
    </div>
  );
}

function Segmented<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: Array<{ label: string; value: T }>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="bg-muted flex gap-0.5 rounded-xl p-1">
      {options.map((option) => (
        <button
          key={String(option.value)}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-9 rounded-lg px-3 text-xs font-semibold transition-all",
            value === option.value
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const haptic = useHaptics();
  const { data: settings } = useSettings();
  const update = useUpdateSettings();

  const timezones =
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("timeZone")
      : ["Asia/Kathmandu", "UTC"];

  async function logout() {
    await signOut();
    // Cached financial data must not survive logout (§6.7). The offline
    // write queue stays — it is namespaced per user and replays only
    // for its owner after their next login.
    queryClient.clear();
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    router.replace("/login");
  }

  if (!settings) {
    return <div className="bg-muted h-96 animate-pulse rounded-2xl" />;
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-0.5 px-1">
        <span className="text-muted-foreground text-[13px] font-medium">
          Preferences
        </span>
        <h1 className="text-xl font-bold tracking-tight">Settings</h1>
      </header>

      <section className="bg-card shadow-card rounded-2xl px-4">
        <Row label="Week starts on">
          <Segmented
            value={settings.weekStartsOn}
            options={[
              { label: "Monday", value: 1 as const },
              { label: "Sunday", value: 0 as const },
            ]}
            onChange={(weekStartsOn) => {
              update.mutate({ weekStartsOn });
              haptic("light");
            }}
          />
        </Row>

        <Row label="Month starts on day">
          <select
            value={settings.monthStartDay}
            onChange={(e) => {
              update.mutate({ monthStartDay: Number(e.target.value) });
              haptic("light");
            }}
            className="bg-muted h-11 rounded-xl px-3 text-sm font-semibold"
            aria-label="Month start day"
          >
            {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                {d === 1 ? "1 (calendar month)" : d}
              </option>
            ))}
          </select>
        </Row>

        <Row label="Currency">
          <Segmented
            value={settings.currency}
            options={[
              { label: `${currencySymbol("NPR")} NPR`, value: "NPR" as const },
              { label: `${currencySymbol("USD")} USD`, value: "USD" as const },
            ]}
            onChange={(currency) => {
              update.mutate({ currency });
              haptic("light");
            }}
          />
        </Row>

        <Row label="Timezone">
          <select
            value={settings.timezone}
            onChange={(e) => {
              update.mutate({ timezone: e.target.value });
              haptic("light");
            }}
            className="bg-muted h-11 max-w-44 rounded-xl px-3 text-sm font-semibold"
            aria-label="Timezone"
          >
            {timezones.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </Row>
      </section>

      {/* useSearchParams (for the OAuth `?google=` flag) needs a Suspense
          boundary in this Next version. */}
      <Suspense fallback={null}>
        <GoogleSyncCard />
      </Suspense>

      <div className="flex flex-col gap-2">
        <a href="/api/transactions/export" download>
          <Button variant="outline" size="lg" className="h-12 w-full">
            <Download className="size-4" /> Export all transactions (CSV)
          </Button>
        </a>

        <Button
          variant="ghost"
          size="lg"
          className="text-destructive h-12"
          onClick={logout}
        >
          <LogOut className="size-4" /> Log out
        </Button>
      </div>
    </div>
  );
}
