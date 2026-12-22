import Store from "electron-store";

import type { SearchUsage } from "../types/interfaces";

// Free searches per day without a paid plan, shared by the Gemini 2.5 Flash
// models. With a paid plan more are free, but then Google bills each further
// one instead of refusing it. So the searches are counted here as well.
const DAILY_SEARCH_LIMIT = 500;

const store = new Store<{ day: string; count: number }>({
  name: "search-usage",
  defaults: { day: "", count: 0 },
});

// Google starts a new day at midnight in California
function getToday(): string {
  return new Date().toLocaleDateString("sv-SE", {
    timeZone: "America/Los_Angeles",
  });
}

function getCount(): number {
  return store.get("day") === getToday() ? store.get("count") : 0;
}

export function countSearch() {
  store.set({ day: getToday(), count: getCount() + 1 });
}

/**
 * The searches of today, for the settings
 */
export function getSearchUsage(): SearchUsage {
  return { used: getCount(), limit: DAILY_SEARCH_LIMIT };
}

export function isSearchLimitReached(): boolean {
  return getCount() >= DAILY_SEARCH_LIMIT;
}
