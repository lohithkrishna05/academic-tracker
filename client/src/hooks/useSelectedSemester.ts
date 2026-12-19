import { useCallback, useEffect, useState } from 'react';
import type { Semester } from '../types/models';
import { createSemester, listSemesters } from '../services/semesterService';

const STORAGE_KEY = 'selectedSemesterId';

function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStored(id: string | null) {
  try {
    if (id) localStorage.setItem(STORAGE_KEY, id);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be unavailable (private mode); the selection then lasts for this visit
  }
}

/**
 * The semester the user is working in, remembered across reloads. A remembered id that no
 * longer exists (deleted or archived semester) falls back to the newest one instead of
 * leaving the page pointing at nothing.
 */
export function useSelectedSemester() {
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(readStored);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const reload = useCallback(async () => {
    try {
      const res = await listSemesters(false);
      const list = res.data.semesters ?? [];
      setSemesters(list);
      setSelectedId((current) => {
        const next = current && list.some((s) => s._id === current) ? current : (list[0]?._id ?? null);
        writeStored(next);
        return next;
      });
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const select = useCallback((id: string) => {
    setSelectedId(id);
    writeStored(id);
  }, []);

  const create = useCallback(
    async (name: string) => {
      const res = await createSemester({ name });
      const semester = res.data.semester;
      setSemesters((prev) => [semester, ...prev.filter((s) => s._id !== semester._id)]);
      select(semester._id);
      return semester;
    },
    [select]
  );

  const selected = semesters.find((s) => s._id === selectedId) ?? null;
  return { semesters, selected, selectedId: selected?._id ?? null, select, create, reload, loading, error };
}
