import { describe, expect, it } from 'vitest';
import { dealState, matchesFilter, type DealFilter } from './financeUtils';

const deal = (amount: string, ...paid: string[]) => ({ amount, settlements: paid.map((a) => ({ amount: a })) });

describe('dealState', () => {
  it('tells unpaid, partly paid and fully paid apart', () => {
    expect(dealState(deal('500'))).toEqual({ total: 500, done: 0, left: 500, status: 'none' });
    expect(dealState(deal('500', '200'))).toEqual({ total: 500, done: 200, left: 300, status: 'partial' });
    expect(dealState(deal('500', '200', '300'))).toEqual({ total: 500, done: 500, left: 0, status: 'done' });
    expect(dealState(deal('500', '600'))).toMatchObject({ left: 0, status: 'done' });
  });

  it('keeps a new empty row unpaid', () => {
    expect(dealState(deal('')).status).toBe('none');
  });
});

describe('matchesFilter', () => {
  it('hides only fully paid entries by default', () => {
    const shown = (f: DealFilter) => (['none', 'partial', 'done'] as const).filter((s) => matchesFilter(s, f));
    expect(shown('open')).toEqual(['none', 'partial']);
    expect(shown('all')).toEqual(['none', 'partial', 'done']);
    expect(shown('done')).toEqual(['done']);
    expect(shown('partial')).toEqual(['partial']);
  });
});
