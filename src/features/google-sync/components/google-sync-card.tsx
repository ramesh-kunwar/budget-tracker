"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Sheet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHaptics } from "@/lib/haptics";
import {
  useDisconnectGoogleSync,
  useGoogleSyncStatus,
  useResyncGoogleSheet,
} from "../hooks";

/** Human message for the `?google=` flag the OAuth callback redirects with. */
const CALLBACK_MESSAGE: Record<string, string> = {
  connected: "Google Sheet connected — your transactions are backing up.",
  denied: "Connection cancelled.",
  invalid: "Connection failed a security check. Please try again.",
  error: "Something went wrong connecting to Google. Please try again.",
};

function formatSyncedAt(iso: string | null): string {
  if (!iso) return "not yet";
  return new Date(iso).toLocaleString();
}

export function GoogleSyncCard() {
  const haptic = useHaptics();
  const searchParams = useSearchParams();
  const { data: status, isLoading } = useGoogleSyncStatus();
  const resync = useResyncGoogleSheet();
  const disconnect = useDisconnectGoogleSync();
  // The OAuth callback result is derived straight from the URL flag; the
  // effect below only handles auto-dismissing it after a few seconds.
  const callbackResult = searchParams.get("google") ?? "";
  const [dismissed, setDismissed] = useState(false);
  const flash = !dismissed ? (CALLBACK_MESSAGE[callbackResult] ?? null) : null;

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setDismissed(true), 5000);
    return () => clearTimeout(timer);
  }, [flash]);

  // Feature not configured for this deployment — hide the card entirely.
  if (!isLoading && status && !status.configured) return null;

  return (
    <section className="bg-card shadow-card flex flex-col gap-3 rounded-2xl p-4">
      <div className="flex items-center gap-2">
        <Sheet className="size-4 text-emerald-600" />
        <h2 className="text-sm font-semibold">Google Sheets backup</h2>
      </div>

      {flash && (
        <p className="bg-muted text-muted-foreground rounded-xl px-3 py-2 text-xs">
          {flash}
        </p>
      )}

      {isLoading || !status ? (
        <div className="bg-muted h-10 animate-pulse rounded-xl" />
      ) : !status.connected ? (
        <>
          <p className="text-muted-foreground text-xs leading-relaxed">
            Keep a live backup of every transaction in a Google Sheet in your
            own Drive. It stays in sync as you add, edit, or delete.
          </p>
          <a href="/api/integrations/google/connect">
            <Button
              size="lg"
              className="h-11 w-full"
              onClick={() => haptic("light")}
            >
              Connect Google account
            </Button>
          </a>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium">
                {status.email}
              </span>
              <span className="text-muted-foreground text-xs">
                Last synced: {formatSyncedAt(status.lastSyncedAt)}
              </span>
            </div>
            {status.status === "active" ? (
              <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-600">
                <CheckCircle2 className="size-3.5" /> Active
              </span>
            ) : status.status === "revoked" ? (
              <span className="text-destructive flex shrink-0 items-center gap-1 text-xs font-medium">
                <AlertTriangle className="size-3.5" /> Reconnect
              </span>
            ) : (
              <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-amber-600">
                <AlertTriangle className="size-3.5" /> Error
              </span>
            )}
          </div>

          {status.status === "revoked" && (
            <p className="text-muted-foreground text-xs leading-relaxed">
              Access was revoked in your Google account. Reconnect to resume
              backups.
            </p>
          )}

          <div className="flex flex-col gap-2">
            {status.spreadsheetUrl && (
              <a
                href={status.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="outline" size="lg" className="h-11 w-full">
                  <ExternalLink className="size-4" /> Open sheet
                </Button>
              </a>
            )}

            {status.status === "revoked" ? (
              <a href="/api/integrations/google/connect">
                <Button size="lg" className="h-11 w-full">
                  Reconnect
                </Button>
              </a>
            ) : (
              <Button
                variant="outline"
                size="lg"
                className="h-11"
                disabled={resync.isPending}
                onClick={() => {
                  haptic("light");
                  resync.mutate();
                }}
              >
                <RefreshCw
                  className={`size-4 ${resync.isPending ? "animate-spin" : ""}`}
                />
                {resync.isPending ? "Syncing…" : "Resync now"}
              </Button>
            )}

            <Button
              variant="ghost"
              size="lg"
              className="text-destructive h-11"
              disabled={disconnect.isPending}
              onClick={() => {
                haptic("light");
                disconnect.mutate();
              }}
            >
              Disconnect
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
