import { describe, expect, it } from 'vitest';
import type { Finance } from './api';
import { financeReminders } from './financeReminders';

const base: Finance = { currency: 'AZN', salaries: [], payments: [], debts: [], income: [] };
const debt = (date: string, paid = 0, kind: 'debt' | 'payment' = 'debt') => ({
  name: 'Supplier', kind, amount: 500, date, description: '',
  settlements: paid ? [{ id: 'x', date, amount: paid, description: '' }] : [],
});
const salary = (payDay: number) => ({ id: 's1', name: 'Employee', card: 800, cash: 200, bonus: 0, payDay, description: '' });
const pay = (month: string, amount: number) => ({ id: 'p', salaryId: 's1', month, date: `${month}-01`, amount, description: '' });
const brief = (f: Partial<Finance>, now: Date) =>
  financeReminders({ ...base, ...f }, now).map((r) => [r.kind, r.when, r.date, r.left]);

describe('financeReminders', () => {
  const now = new Date(2026, 11, 23, 0, 30);

  it('reminds about debts the day before and on the day only', () => {
    const debts = ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', ''].map((d) => debt(d));
    expect(brief({ debts }, now)).toEqual([['debt', 'today', '2026-12-23', 500], ['debt', 'tomorrow', '2026-12-24', 500]]);
  });

  it('shows what is left and drops paid debts', () => {
    expect(brief({ debts: [debt('2026-12-23', 200), debt('2026-12-23', 500), debt('2026-12-23', 0, 'payment')] }, now))
      .toEqual([['debt', 'today', '2026-12-23', 300]]);
  });

  it('reminds about expected income, not received income', () => {
    const row = { name: 'Client', amount: 90, date: '2026-12-24', description: '', settlements: [] };
    expect(brief({ income: [{ ...row, kind: 'expected' }, { ...row, kind: 'income' }] }, now)).toEqual([['income', 'tomorrow', '2026-12-24', 90]]);
  });

  it('reminds about salaries by payday, minus what was paid for that month', () => {
    expect(brief({ salaries: [salary(24)], payments: [pay('2026-12', 400), pay('2026-11', 1000)] }, now)).toEqual([['salary', 'tomorrow', '2026-12-24', 600]]);
    expect(brief({ salaries: [salary(24)], payments: [pay('2026-12', 1000)] }, now)).toEqual([]);
    expect(brief({ salaries: [salary(0)] }, now)).toEqual([]);
  });

  it('handles short months and the turn of the year', () => {
    expect(brief({ salaries: [salary(31)] }, new Date(2027, 1, 27))).toEqual([['salary', 'tomorrow', '2027-02-28', 1000]]);
    expect(brief({ salaries: [salary(1)], payments: [pay('2026-12', 1000)] }, new Date(2026, 11, 31))).toEqual([['salary', 'tomorrow', '2027-01-01', 1000]]);
  });
});
