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
    <>
      {/* FAB: thumb-reachable, floats above the nav on every screen. */}
      <Link
        href="/add"
        aria-label="Add transaction"
        onClick={() => haptic("light")}
        className={cn(
          "bg-primary text-primary-foreground fixed right-4 z-50 flex size-14 items-center justify-center rounded-full shadow-lg transition-transform active:scale-90",
          "bottom-[calc(4.5rem+env(safe-area-inset-bottom))]",
          pathname === "/add" && "hidden",
        )}
      >
        <Plus className="size-7" />
      </Link>

      <nav
        aria-label="Main"
        className="bg-background/95 supports-[backdrop-filter]:bg-background/80 fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 pb-[env(safe-area-inset-bottom)]">
          {TABS.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => haptic("light")}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors active:opacity-70",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="size-5" />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
