import type { Finance } from './api';

export type ReminderKind = 'salary' | 'debt' | 'income';

export interface FinanceReminder {
  key: string;
  kind: ReminderKind;
  name: string;
  /** What is still unpaid, not the full amount. */
  left: number;
  /** YYYY-MM-DD */
  date: string;
  when: 'today' | 'tomorrow';
}

/** Fired after the finance sheet is saved, so the bell recounts at once. */
export const FINANCE_CHANGED = 'finance:changed';

const pad = (n: number) => String(n).padStart(2, '0');
/** Local calendar date: toISOString() would give yesterday after midnight in Baku. */
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const total = (xs: Array<{ amount: number }> | null | undefined) => (xs || []).reduce((a, x) => a + x.amount, 0);

/**
 * What has to be paid (or received) today and tomorrow. Anything settled in
 * full is left out, so a reminder goes away once the payment is recorded.
 */
export function financeReminders(f: Finance, now = new Date()): FinanceReminder[] {
  const out: FinanceReminder[] = [];
  const days = [
    { when: 'today' as const, d: new Date(now.getFullYear(), now.getMonth(), now.getDate()) },
    { when: 'tomorrow' as const, d: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) },
  ];

  for (const { when, d } of days) {
    const date = iso(d);
    const month = date.slice(0, 7);
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();

    const add = (kind: ReminderKind, id: string, name: string, left: number) => {
      if (left > 0.005) out.push({ key: `${kind}:${id}:${date}`, kind, name, left, date, when });
    };

    (f.debts || []).forEach((r, i) => {
      // Old rows saved as already paid carry no settlements.
      if (r.date === date && !(r.kind === 'payment' && !r.settlements?.length)) add('debt', String(i), r.name, r.amount - total(r.settlements));
    });
    for (const s of f.salaries || []) {
      // Payday 31 falls on the last day of a shorter month.
      if (!s.payDay || Math.min(s.payDay, lastDay) !== d.getDate()) continue;
      const paid = total((f.payments || []).filter((p) => p.salaryId === s.id && p.month === month));
      add('salary', s.id, s.name, s.card + s.cash + s.bonus - paid);
    }
    (f.income || []).forEach((r, i) => {
      if (r.date === date && !(r.kind === 'income' && !r.settlements?.length)) add('income', String(i), r.name, r.amount - total(r.settlements));
    });
  }
  return out;
}
