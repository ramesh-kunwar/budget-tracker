"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartPie, History, House, Plus, Settings, Tags } from "lucide-react";
import { cn } from "@/lib/utils";
import { useHaptics } from "@/lib/haptics";

const TABS = [
  { href: "/", label: "Home", icon: House },
  { href: "/transactions", label: "History", icon: History },
  { href: "/analytics", label: "Stats", icon: ChartPie },
  { href: "/categories", label: "Categories", icon: Tags },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  const haptic = useHaptics();

  return (
    <div className="fixed inset-x-0 bottom-0 z-40">
      <div className="mx-auto flex w-full max-w-md items-end gap-3 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {/* Floating pill nav — one thumb reaches every tab. */}
        <nav
          aria-label="Main"
          className="border-border/60 bg-card/80 shadow-float flex flex-1 items-stretch justify-between rounded-2xl border p-1.5 backdrop-blur-xl"
        >
          {TABS.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => haptic("light")}
                aria-current={active ? "page" : undefined}
                aria-label={label}
                className={cn(
                  "flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 text-[9.5px] font-semibold transition-colors active:scale-90",
                  active
                    ? "bg-primary-soft text-primary-soft-foreground"
                    : "text-muted-foreground",
                )}
              >
                <Icon
                  className="size-[1.15rem]"
                  strokeWidth={active ? 2.4 : 2}
                  absoluteStrokeWidth
                />
                <span className="max-w-full truncate">{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* FAB: indigo, glowing, thumb-reachable — the primary action. */}
        <Link
          href="/add"
          aria-label="Add transaction"
          onClick={() => haptic("light")}
          className={cn(
            "bg-primary text-primary-foreground shadow-primary flex size-14 shrink-0 items-center justify-center rounded-2xl transition-transform active:scale-90",
            pathname === "/add" && "hidden",
          )}
        >
          <Plus className="size-7" strokeWidth={2.5} />
        </Link>
      </div>
    </div>
  );
}
