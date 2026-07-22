function apiError(err: unknown, fallback: string) {
  return (
    (err as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback
  );
}

export { apiError };

const inputClass =
  'w-full rounded-lg border border-[var(--color-line)] bg-transparent px-3 py-2.5 text-sm outline-none ring-teal-600/30 focus:ring-2 dark:border-[var(--color-dark-line)]';
const btnPrimary =
  'rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400';
const btnGhost =
  'rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm font-medium transition hover:border-teal-600 dark:border-[var(--color-dark-line)] dark:hover:border-teal-400';
const panelClass =
  'rounded-2xl border border-[var(--color-line)] bg-[var(--color-panel)] p-5 dark:border-[var(--color-dark-line)] dark:bg-[var(--color-dark-panel)]';

export { inputClass, btnPrimary, btnGhost, panelClass };
