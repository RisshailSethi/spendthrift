import type { CategoryKey } from "./types";

export const CATEGORIES: { key: CategoryKey; label: string }[] = [
  { key: "groceries", label: "Groceries" },
  { key: "dining", label: "Dining & delivery" },
  { key: "gas", label: "Gas & EV charging" },
  { key: "transit", label: "Transit & rideshare" },
  { key: "travel", label: "Travel" },
  { key: "streaming", label: "Streaming & digital" },
  { key: "bills", label: "Recurring bills" },
  { key: "drugstore", label: "Drugstores" },
  { key: "entertainment", label: "Entertainment" },
  { key: "foreign", label: "Foreign currency" },
];

export function categoryLabel(key: string): string {
  return CATEGORIES.find((c) => c.key === key)?.label ?? key;
}
