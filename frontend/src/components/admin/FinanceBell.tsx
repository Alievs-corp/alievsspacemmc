import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, Bell, HandCoins, TrendingUp, type LucideIcon } from 'lucide-react';
import { api, type Finance } from '@/lib/api';
import { FINANCE_CHANGED, financeReminders, type ReminderKind } from '@/lib/financeReminders';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';
import { btn } from './ui';

const POLL_MS = 5 * 60_000;

const KINDS: Record<ReminderKind, { icon: LucideIcon; to: string }> = {
  salary: { icon: Banknote, to: '/panel/audit' },
  debt: { icon: HandCoins, to: '/panel/audit?tab=debts' },
  income: { icon: TrendingUp, to: '/panel/audit?tab=income' },
};

/** Header bell: debts, salaries and expected payments due today or tomorrow (super admin only). */
export function FinanceBell() {
  const { t } = useI18n();
  const [data, setData] = useState<{ finance: Finance; at: Date } | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    api.admin.getFinance().then(
      (finance) => { setData({ finance, at: new Date() }); setFailed(false); },
      () => setFailed(true),
    );
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      clearInterval(timer);
      if (document.hidden) return;
      load();
      timer = setInterval(load, POLL_MS);
    };
    start();
    document.addEventListener('visibilitychange', start);
    window.addEventListener(FINANCE_CHANGED, load);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', start);
      window.removeEventListener(FINANCE_CHANGED, load);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const items = useMemo(() => (data ? financeReminders(data.finance, data.at) : []), [data]);
  const R = 'panel.finance.reminders.';
  const title = t(R + 'title');
  const hasToday = items.some((i) => i.when === 'today');

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="dialog"
        aria-label={items.length ? `${title} (${items.length})` : title} title={title}
        className="relative rounded-md p-2 text-text-muted transition-colors hover:bg-surface-3 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
        <Bell className="h-5 w-5" />
        {items.length > 0 && (
          <span className={cn('absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] font-semibold leading-none',
            hasToday ? 'bg-danger text-[#fff]' : 'bg-warning text-black')}>
            {items.length > 99 ? '99+' : items.length}
          </span>
        )}
      </button>
      {open && (
        <div role="dialog" aria-label={title}
          className="fixed inset-x-4 top-16 z-50 flex max-h-[70dvh] flex-col rounded-xl border border-border bg-surface shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <p className="border-b border-border px-3 py-2.5 font-display font-semibold text-text">{title}</p>
          <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
            {failed && (
              <div className="flex items-center justify-between gap-2 p-3 text-sm text-danger">
                {t('panel.finance.loadFailed')}
                <button type="button" onClick={load} className={btn.ghost}>{t('admin.retry', 'Retry')}</button>
              </div>
            )}
            {!failed && !data && <p className="p-6 text-center text-sm text-text-muted">{t('admin.loading', 'Loading…')}</p>}
            {!failed && data && items.length === 0 && <p className="p-6 text-center text-sm text-text-muted">{t(R + 'empty')}</p>}
            {(['today', 'tomorrow'] as const).map((when) => {
              const list = items.filter((i) => i.when === when);
              if (list.length === 0) return null;
              return (
                <section key={when}>
                  <h3 className={cn('px-2 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider', when === 'today' ? 'text-danger' : 'text-warning')}>{t(R + when)}</h3>
                  <ul>
                    {list.map((i) => {
                      const { icon: Icon, to } = KINDS[i.kind];
                      return (
                        <li key={i.key}>
                          <Link to={to} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface-3">
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface-3 text-primary"><Icon className="h-4 w-4" /></span>
                            <span className="min-w-0 flex-1 text-sm">
                              <span className="block truncate font-medium text-text">{i.name || '—'}</span>
                              <span className="block text-xs text-text-muted">{t(R + i.kind)}</span>
                            </span>
                            <span className="shrink-0 font-mono text-sm font-semibold text-text">
                              {i.left.toLocaleString(undefined, { maximumFractionDigits: 2 })} {data?.finance.currency}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
