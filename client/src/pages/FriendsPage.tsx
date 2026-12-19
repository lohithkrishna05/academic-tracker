import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { HiOutlineMagnifyingGlass, HiOutlineUserPlus } from 'react-icons/hi2';
import {
  acceptFriendRequest,
  deleteFriendRequest,
  listConnections,
  removeFriend,
  searchUsers,
  sendFriendRequest,
  type ConnectionsData,
  type FriendProfile,
  type Relation,
} from '../services/friendService';
import { yearLabel } from '../constants/academics';
import { apiError, btnGhost, btnPrimary, inputClass, panelClass } from '../utils/ui';

type SearchResult = FriendProfile & { relation: Relation; connectionId?: string };

const EMPTY: ConnectionsData = { friends: [], incoming: [], outgoing: [] };

function Avatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 text-sm font-semibold text-teal-800 dark:bg-teal-900/60 dark:text-teal-200">
      {initials || '?'}
    </div>
  );
}

function ProfileLine({ user }: { user: FriendProfile }) {
  const details = [user.rollNumber, user.branch, yearLabel(user.year)].filter(Boolean).join(' · ');
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={user.name} />
      <div className="min-w-0">
        <p className="truncate font-medium">{user.name}</p>
        <p className="truncate text-xs text-slate-500">{details || 'No academic details yet'}</p>
      </div>
    </div>
  );
}

export default function FriendsPage() {
  const [data, setData] = useState<ConnectionsData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const searchSeq = useRef(0);

  const load = useCallback(async () => {
    try {
      const res = await listConnections();
      setData(res.data ?? EMPTY);
    } catch (err) {
      toast.error(apiError(err, 'Failed to load friends'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const runSearch = useCallback(async (q: string) => {
    const seq = ++searchSeq.current;
    if (q.trim().length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    try {
      const res = await searchUsers(q.trim());
      // Ignore answers to older keystrokes that arrive late
      if (seq === searchSeq.current) setResults(res.data.users);
    } catch (err) {
      if (seq === searchSeq.current) toast.error(apiError(err, 'Search failed'));
    } finally {
      if (seq === searchSeq.current) setSearching(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void runSearch(query), 300);
    return () => clearTimeout(timer);
  }, [query, runSearch]);

  const act = async (key: string, action: () => Promise<{ message?: string }>, fallback: string) => {
    setBusy(key);
    try {
      const res = await action();
      if (res.message) toast.success(res.message);
      await Promise.all([load(), runSearch(query)]);
    } catch (err) {
      toast.error(apiError(err, fallback));
      await load();
    } finally {
      setBusy(null);
    }
  };

  const resultAction = (u: SearchResult) => {
    switch (u.relation) {
      case 'friends':
        return <span className="text-sm text-teal-700 dark:text-teal-300">Friends</span>;
      case 'outgoing':
        return (
          <button
            type="button"
            className={btnGhost}
            disabled={busy === u.id}
            onClick={() => u.connectionId && act(u.id, () => deleteFriendRequest(u.connectionId!), 'Could not cancel')}
          >
            Cancel request
          </button>
        );
      case 'incoming':
        return (
          <button
            type="button"
            className={btnPrimary}
            disabled={busy === u.id}
            onClick={() => u.connectionId && act(u.id, () => acceptFriendRequest(u.connectionId!), 'Could not accept')}
          >
            Accept
          </button>
        );
      default:
        return (
          <button
            type="button"
            className={btnPrimary}
            disabled={busy === u.id}
            onClick={() => act(u.id, () => sendFriendRequest(u.id), 'Could not send request')}
          >
            <HiOutlineUserPlus className="mr-1 inline h-4 w-4" />
            Add
          </button>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Friends</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          Connect with classmates. Friends see your name, year, branch and roll number only.
        </p>
      </div>

      <section className={panelClass}>
        <h2 className="font-semibold">Find people</h2>
        <div className="relative mt-3">
          <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className={`${inputClass} pl-9`}
            placeholder="Search by name, roll number or exact email"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {searching ? <p className="mt-3 text-sm text-slate-500">Searching…</p> : null}
        {!searching && query.trim().length >= 2 && !results.length ? (
          <p className="mt-3 text-sm text-slate-500">No one found. Only verified accounts appear here.</p>
        ) : null}
        <ul className="mt-3 space-y-2">
          {results.map((u) => (
            <li
              key={u.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-line)] p-3 dark:border-[var(--color-dark-line)]"
            >
              <ProfileLine user={u} />
              {resultAction(u)}
            </li>
          ))}
        </ul>
      </section>

      {data.incoming.length ? (
        <section className={panelClass}>
          <h2 className="font-semibold">Requests for you ({data.incoming.length})</h2>
          <ul className="mt-3 space-y-2">
            {data.incoming.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3">
                <ProfileLine user={r.user} />
                <div className="flex gap-2">
                  <button
                    type="button"
                    className={btnPrimary}
                    disabled={busy === r.id}
                    onClick={() => act(r.id, () => acceptFriendRequest(r.id), 'Could not accept')}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className={btnGhost}
                    disabled={busy === r.id}
                    onClick={() => act(r.id, () => deleteFriendRequest(r.id), 'Could not decline')}
                  >
                    Decline
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={panelClass}>
        <h2 className="font-semibold">Your friends ({data.friends.length})</h2>
        {loading ? (
          <p className="mt-3 text-sm text-slate-500">Loading…</p>
        ) : !data.friends.length ? (
          <p className="mt-3 text-sm text-slate-500">No friends yet. Search above to add classmates.</p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {data.friends.map((f) => (
              <li
                key={f.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-line)] p-3 dark:border-[var(--color-dark-line)]"
              >
                <ProfileLine user={f} />
                <button
                  type="button"
                  className="text-sm text-red-600 disabled:opacity-50"
                  disabled={busy === f.id}
                  onClick={() => {
                    if (!confirm(`Remove ${f.name} from your friends?`)) return;
                    void act(f.id, () => removeFriend(f.id), 'Could not remove friend');
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {data.outgoing.length ? (
        <section className={panelClass}>
          <h2 className="font-semibold">Sent requests ({data.outgoing.length})</h2>
          <ul className="mt-3 space-y-2">
            {data.outgoing.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3">
                <ProfileLine user={r.user} />
                <button
                  type="button"
                  className={btnGhost}
                  disabled={busy === r.id}
                  onClick={() => act(r.id, () => deleteFriendRequest(r.id), 'Could not cancel')}
                >
                  Cancel
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
