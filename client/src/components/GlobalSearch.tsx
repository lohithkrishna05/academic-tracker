import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineMagnifyingGlass } from 'react-icons/hi2';
import { searchAll } from '../services/metaService';
import type { SearchResults } from '../types/models';

export default function GlobalSearch() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<SearchResults | null>(null);

  useEffect(() => {
    if (q.trim().length < 2) {
      setResults(null);
      return;
    }
    const t = window.setTimeout(async () => {
      try {
        const res = await searchAll(q.trim());
        setResults(res.data);
        setOpen(true);
      } catch {
        setResults(null);
      }
    }, 250);
    return () => window.clearTimeout(t);
  }, [q]);

  const hasHits =
    results &&
    (results.courses.length ||
      results.assignments.length ||
      results.topics.length ||
      results.notes.length ||
      results.companies.length);

  return (
    <div className="relative hidden min-w-[180px] flex-1 max-w-md md:block">
      <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => results && setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        placeholder="Search courses, topics…"
        className="w-full rounded-lg border border-[var(--color-line)] bg-transparent py-2 pl-9 pr-3 text-sm outline-none ring-teal-600/30 focus:ring-2 dark:border-[var(--color-dark-line)]"
      />
      {open && hasHits ? (
        <div className="absolute z-40 mt-2 max-h-80 w-full overflow-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-panel)] p-3 text-sm shadow-lg dark:border-[var(--color-dark-line)] dark:bg-[var(--color-dark-panel)]">
          {results!.courses.map((c) => (
            <Link key={c._id} to={`/courses/${c._id}`} className="block rounded px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">
              Course · {c.code} {c.name}
            </Link>
          ))}
          {results!.assignments.map((a) => (
            <div key={a._id} className="rounded px-2 py-1.5 text-slate-600 dark:text-slate-300">
              Assignment · {a.title}
            </div>
          ))}
          {results!.topics.map((t) => (
            <Link
              key={t.topicId}
              to="/core-subjects"
              className="block rounded px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Topic · {t.subjectName}: {t.title}
            </Link>
          ))}
          {results!.companies.map((c) => (
            <Link
              key={c._id}
              to="/placement"
              className="block rounded px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Company · {c.company} — {c.role}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
