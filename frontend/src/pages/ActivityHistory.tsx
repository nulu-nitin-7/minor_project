import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { recordsApi } from '../services/recordsApi';
import type { ActivityEntry } from '../services/recordsApi';
import { apiErrorMessage } from '../services/apiClient';
import AppShell from '../components/AppShell';
import { ActivityRow } from '../components/ActivityLog';
import {
  Alert, EmptyState, Panel, PanelHeader, PageHeader, SegmentedControl, Skeleton,
} from '../components/ui';

type Scope = 'all' | 'mine';

const LIMIT = 100;
const MIN_CHART_DAYS = 14;
const MAX_CHART_DAYS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dayTitle = (d: Date) => {
  const diff = Math.round((startOfDay(new Date()).getTime() - startOfDay(d).getTime()) / DAY_MS);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};

interface Row {
  entry: ActivityEntry;
  count: number;
  firstAt: string;
}

/** Entries arrive newest first. Identical neighbours (same actor, action and file) fold into one row. */
function foldRepeats(entries: ActivityEntry[]): Row[] {
  const rows: Row[] = [];
  for (const entry of entries) {
    const last = rows[rows.length - 1];
    if (
      last &&
      last.entry.action === entry.action &&
      last.entry.recordId === entry.recordId &&
      last.entry.byMe === entry.byMe &&
      last.entry.actor.name === entry.actor.name &&
      dayKey(new Date(last.entry.timestamp)) === dayKey(new Date(entry.timestamp))
    ) {
      last.count += 1;
      last.firstAt = entry.timestamp;
    } else {
      rows.push({ entry, count: 1, firstAt: entry.timestamp });
    }
  }
  return rows;
}

/** Actions per day, from two weeks up to two months back: yours and doctors' actions stacked. */
const DailyChart: React.FC<{ entries: ActivityEntry[] }> = ({ entries }) => {
  const today = startOfDay(new Date());
  const oldest = entries.length ? Math.min(...entries.map((e) => new Date(e.timestamp).getTime())) : today.getTime();
  const spanDays = Math.round((today.getTime() - startOfDay(new Date(oldest)).getTime()) / DAY_MS) + 1;
  const CHART_DAYS = Math.min(MAX_CHART_DAYS, Math.max(MIN_CHART_DAYS, spanDays));
  const days = Array.from({ length: CHART_DAYS }, (_, i) => new Date(today.getTime() - (CHART_DAYS - 1 - i) * DAY_MS));
  const tally = new Map<string, { me: number; others: number }>(days.map((d) => [dayKey(d), { me: 0, others: 0 }]));
  for (const e of entries) {
    const t = tally.get(dayKey(new Date(e.timestamp)));
    if (t) {
      if (e.byMe) t.me += 1;
      else t.others += 1;
    }
  }
  const series = days.map((d) => ({ d, ...tally.get(dayKey(d))! }));
  const max = Math.max(1, ...series.map((s) => s.me + s.others));
  const total = series.reduce((n, s) => n + s.me + s.others, 0);
  const label =
    total === 0
      ? `No access events in the last ${CHART_DAYS} days`
      : `Access events per day over the last ${CHART_DAYS} days: ` +
        series
          .filter((s) => s.me + s.others > 0)
          .map((s) => `${s.d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, ${s.me} by you and ${s.others} by clinicians`)
          .join('; ');
  return (
    <div>
      <div className="flex h-28 items-end gap-1" role="img" aria-label={label}>
        {series.map(({ d, me, others }) => (
          <div
            key={d.getTime()}
            className="flex h-full flex-1 flex-col justify-end gap-0.5"
            title={`${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}: ${me} by you, ${others} by doctors`}
          >
            {others > 0 && <div className="w-full rounded-sm bg-primary" style={{ height: `${(others / max) * 100}%`, minHeight: 3 }} />}
            {me > 0 && <div className="w-full rounded-sm bg-sky-ink/35" style={{ height: `${(me / max) * 100}%`, minHeight: 3 }} />}
            {me + others === 0 && <div className="h-0.5 w-full rounded-full bg-sky-ink/20" />}
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between tabular text-xs" aria-hidden="true">
        <span>{series[0]!.d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
        <span>Today</span>
      </div>
      <ul className="mt-1 flex gap-5 text-xs" aria-hidden="true">
        <li className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-sky-ink/35" /> You</li>
        <li className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-primary" /> Doctors</li>
      </ul>
    </div>
  );
};

const ActivityHistory: React.FC = () => {
  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [scope, setScope] = useState<Scope>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setEntries(await recordsApi.activity(LIMIT, scope));
      setError('');
    } catch (err) {
      setError(apiErrorMessage(err, 'We could not load your access history.'));
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    load();
  }, [load]);

  const byOthers = entries.filter((e) => !e.byMe).length;
  const byMe = entries.filter((e) => e.byMe).length;
  const lastClinician = entries.find((e) => !e.byMe);

  const groups = useMemo(() => {
    const out: { key: string; date: Date; rows: Row[]; events: number }[] = [];
    for (const row of foldRepeats(entries)) {
      const date = new Date(row.entry.timestamp);
      const key = dayKey(date);
      let g = out[out.length - 1];
      if (!g || g.key !== key) {
        g = { key, date, rows: [], events: 0 };
        out.push(g);
      }
      g.rows.push(row);
      g.events += row.count;
    }
    return out;
  }, [entries]);

  return (
    <AppShell>
      <PageHeader
        title="Access history"
        description="Every time your records are opened, changed or shared, it is listed here, whether by you or by a doctor."
      />

      {error && <Alert tone="error" className="mb-5">{error}</Alert>}

      {scope === 'all' && !loading && entries.length > 0 && (
        <section className="mb-5 grid gap-8 rounded-3xl bg-sky p-6 text-sky-ink sm:p-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:items-end">
          <div>
            <h2 className="text-2xl text-sky-ink">
              {byOthers === 0
                ? 'No doctor has opened your records'
                : `Doctors acted on your records ${byOthers} time${byOthers === 1 ? '' : 's'}`}
            </h2>
            <p className="mt-2 text-sm">
              {lastClinician &&
                `The latest was ${lastClinician.actor.name}, ${new Date(lastClinician.timestamp).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}. `}
              You did {byMe} of the latest {entries.length} actions.
            </p>
          </div>
          <DailyChart entries={entries} />
        </section>
      )}

      <Panel className="overflow-hidden">
        <PanelHeader
          title={scope === 'all' ? 'Everyone' : 'Only you'}
          description={`The latest ${LIMIT} actions at most, newest first. Repeats are combined.`}
          actions={
            <SegmentedControl<Scope>
              value={scope}
              onChange={setScope}
              ariaLabel="Whose actions to show"
              options={[
                { value: 'all', label: 'Everyone' },
                { value: 'mine', label: 'Only me' },
              ]}
            />
          }
        />
        {loading ? (
          <div className="space-y-4 px-5 pb-6 sm:px-7">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <EmptyState
            icon={ScrollText}
            title="Nothing has happened yet"
            description="When you or a doctor opens one of your reports, it shows up here."
          />
        ) : (
          groups.map((g) => (
            <section key={g.key} aria-label={dayTitle(g.date)} className="pb-2">
              <h3 className="flex items-baseline justify-between bg-sunken px-5 py-2 text-sm sm:px-7">
                {dayTitle(g.date)}
                <span className="tabular text-xs font-normal text-muted">
                  {g.events} action{g.events === 1 ? '' : 's'}
                </span>
              </h3>
              <ul>
                {g.rows.map((row) => (
                  <ActivityRow
                    key={row.entry.id}
                    entry={row.entry}
                    showTime
                    repeat={{ count: row.count, firstAt: row.firstAt }}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </Panel>
    </AppShell>
  );
};

export default ActivityHistory;
