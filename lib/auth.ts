// There are no accounts: everything belongs to whoever is using this browser.
// These helpers keep the old call sites working with a local "user".
import { getState } from "./store";
import type { User } from "./types";

export function requireUser(): User {
  const { profile } = getState();
  return { id: 1, email: "", name: profile.name || "there", created_at: "" };
}

export const getCurrentUser = requireUser;
