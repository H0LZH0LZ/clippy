import Store from "electron-store";

import type { SearchUsage } from "../types/interfaces";

// Which searches with Google are free depends on the model (December 2026):
// - Gemini 2.5 Flash: 500 answers a day, also without a paid plan. Google no
//   longer offers these models to new accounts.
// - Gemini 3 and newer: 5,000 searches a month, only with a paid plan.
// With a paid plan Google bills further searches instead of refusing them, so
// they are counted here as well.
const DAY_LIMIT = 500;
const MONTH_LIMIT = 5000;
// One answer can take several searches, so stop a little earlier
const MONTH_RESERVE = 50;

const DAY_MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];
const MONTH_MODEL = "gemini-3.5-flash-lite";

// Answers if the selected Gemini model is not available to the account
export const REPLACEMENT_GEMINI_MODEL = MONTH_MODEL;

type SearchState = {
  day: string;
  count: number;
  month: string;
  monthCount: number;
  // Models Google does not offer to this account
  unavailable: string[];
  // Google refused a search that needs a paid plan
  needsBilling: boolean;
};

const DEFAULTS: SearchState = {
  day: "",
  count: 0,
  month: "",
  monthCount: 0,
  unavailable: [],
  needsBilling: false,
};

const store = new Store<SearchState>({
  name: "search-usage",
  defaults: DEFAULTS,
});

// Google starts a new day at midnight in California
function getToday(): string {
  return new Date().toLocaleDateString("sv-SE", {
    timeZone: "America/Los_Angeles",
  });
}

function getMonth(): string {
  return getToday().slice(0, 7);
}

function getDayCount(): number {
  return store.get("day") === getToday() ? store.get("count") : 0;
}

function getMonthCount(): number {
  return store.get("month") === getMonth() ? store.get("monthCount") : 0;
}

function isDayModel(model: string): boolean {
  return DAY_MODELS.includes(model);
}

/**
 * Count the searches of one answer
 */
export function countSearch(model: string, queries: number) {
  if (isDayModel(model)) {
    // Billed per answer, no matter how many searches it took
    store.set({ day: getToday(), count: getDayCount() + 1 });
  } else {
    store.set({
      month: getMonth(),
      monthCount: getMonthCount() + Math.max(1, queries),
      needsBilling: false,
    });
  }
}

export function isModelAvailable(model: string): boolean {
  return !store.get("unavailable").includes(model);
}

export function markModelUnavailable(model: string) {
  if (isModelAvailable(model)) {
    store.set({ unavailable: [...store.get("unavailable"), model] });
  }
}

export function markNeedsBilling(model: string) {
  if (!isDayModel(model)) {
    store.set({ needsBilling: true });
  }
}

/**
 * Another key can belong to another account with other models
 */
export function resetModelAvailability() {
  store.set({ unavailable: [], needsBilling: false });
}

/**
 * The models that can search right now for free, in the order to try them
 *
 * @param preferred The Gemini model selected in the settings
 */
export function getSearchModels(preferred: string): string[] {
  const models: string[] = [];

  if (getDayCount() < DAY_LIMIT) {
    models.push(...DAY_MODELS);
    models.sort((a, b) => Number(b === preferred) - Number(a === preferred));
  }

  if (getMonthCount() < MONTH_LIMIT - MONTH_RESERVE) {
    models.push(MONTH_MODEL);
  }

  return models.filter(isModelAvailable);
}

/**
 * Whether the model can search along with ordinary questions
 */
export function canSearchAnytime(model: string): boolean {
  return isDayModel(model) && getSearchModels(model).includes(model);
}

/**
 * The free searches so far, for the settings
 */
export function getSearchUsage(): SearchUsage {
  const hasDayModel = DAY_MODELS.some(isModelAvailable);

  return hasDayModel
    ? {
        used: getDayCount(),
        limit: DAY_LIMIT,
        period: "day",
        needsBilling: false,
      }
    : {
        used: getMonthCount(),
        limit: MONTH_LIMIT,
        period: "month",
        needsBilling: store.get("needsBilling"),
      };
}
