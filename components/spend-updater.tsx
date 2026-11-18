"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "./forms";
import type { ActionState } from "@/lib/types";

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

/** Inline control to add spend (or set the total) toward a welcome bonus. */
export function SpendUpdater({ cardId, current, action }: { cardId: number; current: number; action: Action }) {
  const [mode, setMode] = useState<"add" | "set">("add");
  return (
    <ActionForm action={action} resetOnSuccess className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="card_id" value={cardId} />
      <div className="flex rounded-lg bg-stone-100 p-0.5 text-xs font-medium">
        {(["add", "set"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-md px-2.5 py-1 ${mode === m ? "bg-white text-stone-900 shadow-sm" : "text-stone-500"}`}
          >
            {m === "add" ? "Add spend" : "Set total"}
          </button>
        ))}
      </div>
      <div className="relative">
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-stone-400">$</span>
        <input
          key={mode}
          name={mode === "add" ? "add_spend" : "spend_progress"}
          type="number"
          step="any"
          min={mode === "set" ? 0 : undefined}
          required
          placeholder={mode === "add" ? "250" : String(current)}
          aria-label={mode === "add" ? "Amount to add" : "Total spent so far"}
          className="input h-8 w-28 py-1 pl-6"
        />
      </div>
      <SubmitButton size="sm" variant="secondary" pendingText="…">
        Update
      </SubmitButton>
    </ActionForm>
  );
}
