"use client";

import { useSyncExternalStore } from "react";
import { getState, subscribe, type AppData } from "./store";

/** The current data, or null during the static pre-render / first hydration pass. */
export function useAppData(): AppData | null {
  return useSyncExternalStore(subscribe, getState, () => null);
}
