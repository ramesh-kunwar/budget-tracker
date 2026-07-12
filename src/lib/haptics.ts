"use client";

import { useCallback } from "react";

type HapticKind = "success" | "warning" | "light";

const PATTERNS: Record<HapticKind, number | number[]> = {
  light: 10,
  success: 20,
  warning: [30, 40, 30],
};

/** Vibration API with a graceful no-op fallback (iOS Safari, desktop). */
export function useHaptics() {
  return useCallback((kind: HapticKind = "light") => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(PATTERNS[kind]);
    }
  }, []);
}
