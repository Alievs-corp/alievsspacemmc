/** Small helpers shared by the finance sheet components. */

/** Parses what a user typed ("12,5", "1 200") into a number; anything else is 0. */
export const num = (s: string) => {
  const n = parseFloat(String(s).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Stable id for rows created in the browser. */
export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export type DealStatus = 'none' | 'partial' | 'done';
/** 'open' is everything still waiting for money: not paid and partly paid. */
export type DealFilter = 'open' | DealStatus | 'all';

/** Totals and status of one debt or expected payment; `left` is never negative. */
export function dealState(r: { amount: string; settlements: Array<{ amount: string }> }) {
  const total = num(r.amount);
  const done = sum(r.settlements.map((x) => num(x.amount)));
  const left = Math.max(total - done, 0);
  const status: DealStatus = done <= 0 ? 'none' : total > 0 && left <= 0.005 ? 'done' : 'partial';
  return { total, done, left, status };
}

export const matchesFilter = (status: DealStatus, filter: DealFilter) =>
  filter === 'all' || (filter === 'open' ? status !== 'done' : status === filter);
