import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, GitCompareArrows } from 'lucide-react';
import { isScan, recordsApi } from '../services/recordsApi';
import type { Comparison, ComparisonRow, RecordSummary } from '../services/recordsApi';
import { apiErrorMessage } from '../services/apiClient';
import { formatDate } from '../lib/format';
import AppShell from '../components/AppShell';
import {
  Alert, Badge, Button, EmptyState, Field, PageHeader, PageLoader, Panel, PanelHeader, RangeShift, SegmentBar, Select,
} from '../components/ui';

const isFlagged = (status?: string) => status === 'HIGH' || status === 'LOW';

/** One honest label per test, from the two statuses the server already computed. */
const outcomeOf = (row: ComparisonRow) => {
  if (!row.earlier || !row.later)
    return { key: 'single', label: row.later ? 'Only in later report' : 'Only in earlier report', tone: 'neutral' as const, weight: 4 };
  if (row.newlyAbnormal)
    return { key: 'newly', label: 'Newly outside range', tone: 'danger' as const, weight: 0 };
  if (isFlagged(row.later.status))
    return { key: 'still', label: 'Still outside range', tone: 'warning' as const, weight: 1 };
  if (row.returnedToRange)
    return { key: 'back', label: 'Back inside range', tone: 'success' as const, weight: 2 };
  if (row.later.status === 'NORMAL')
    return { key: 'inside', label: 'Inside range both times', tone: 'neutral' as const, weight: 3 };
  return { key: 'single', label: 'Not compared', tone: 'neutral' as const, weight: 4 };
};

const Compare: React.FC = () => {
  const [records, setRecords] = useState<RecordSummary[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(true);

  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [result, setResult] = useState<Comparison | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const data = await recordsApi.list({ limit: 50 });
        setRecords(data.records);
      } catch (err) {
        setError(apiErrorMessage(err, 'We could not load your reports.'));
      } finally {
        setLoadingRecords(false);
      }
    };
    load();
  }, []);

  const analysed = records.filter((r) => r.status === 'DONE' && !isScan(r));

  useEffect(() => {
    if (analysed.length >= 2 && !a && !b) {
      setA(analysed[1]!.id);
      setB(analysed[0]!.id);
    }
  }, [analysed, a, b]);

  const run = async () => {
    if (!a || !b || a === b) return;
    setBusy(true);
    setError('');
    try {
      setResult(await recordsApi.compare(a, b));
    } catch (err) {
      setError(apiErrorMessage(err, 'Those reports could not be compared.'));
    } finally {
      setBusy(false);
    }
  };

  const rows = result ? [...result.rows].sort((x, y) => outcomeOf(x).weight - outcomeOf(y).weight) : [];
  const counts = {
    newly: rows.filter((r) => outcomeOf(r).key === 'newly').length,
    still: rows.filter((r) => outcomeOf(r).key === 'still').length,
    back: rows.filter((r) => outcomeOf(r).key === 'back').length,
    inside: rows.filter((r) => outcomeOf(r).key === 'inside').length,
    single: rows.filter((r) => outcomeOf(r).key === 'single').length,
  };

  if (loadingRecords) {
    return (
      <AppShell>
        <PageLoader label="Loading your reports" />
      </AppShell>
    );
  }

  const optionText = (record: RecordSummary) =>
    `${record.reportDate ? `${formatDate(record.reportDate)}, ` : ''}${record.fileName}`;

  return (
    <AppShell>
      <PageHeader title="Compare two reports" description="See how each test moved from one report to the other." />

      {error && <Alert tone="error" className="mb-5">{error}</Alert>}

      {analysed.length < 2 ? (
        <Panel>
          <EmptyState
            icon={GitCompareArrows}
            title="You need two lab reports"
            description="Add a second lab report. Once MedLens has read it, you can compare the two here."
            action={
              <Link to="/upload">
                <Button>Add a report</Button>
              </Link>
            }
          />
        </Panel>
      ) : (
        <div className="space-y-5">
          <Panel as="section" className="p-5 sm:p-7">
            <div className="grid items-end gap-4 md:grid-cols-[1fr_1fr_auto]">
              <Field label="Earlier report" htmlFor="compare-a">
                <Select id="compare-a" value={a} onChange={(e) => setA(e.target.value)}>
                  {analysed.map((record) => (
                    <option key={record.id} value={record.id}>
                      {optionText(record)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Later report" htmlFor="compare-b">
                <Select id="compare-b" value={b} onChange={(e) => setB(e.target.value)}>
                  {analysed.map((record) => (
                    <option key={record.id} value={record.id}>
                      {optionText(record)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Button onClick={run} loading={busy} disabled={!a || !b || a === b}>
                Compare
              </Button>
            </div>
            {a === b && <p className="mt-3 text-sm font-semibold text-low">Choose two different reports.</p>}
          </Panel>

          {result && (
            <>
              <section className="rounded-3xl bg-deep p-6 text-on-deep sm:p-9" aria-label="Both reports at a glance">
                <div className="grid gap-8 sm:grid-cols-2">
                  {[result.earlier, result.later].map((side, i) => (
                    <div key={side.id} className="min-w-0">
                      <p className="text-sm text-on-deep-soft">
                        {i === 0 ? 'Earlier' : 'Later'}, {formatDate(side.date)}
                      </p>
                      <p className="mt-1 text-2xl font-semibold tracking-tight">
                        {side.abnormalCount} of {side.parameterCount} outside range
                      </p>
                      <p className="mt-1 truncate text-xs text-on-deep-soft">{side.fileName}</p>
                    </div>
                  ))}
                </div>
              </section>

              <Panel as="section" className="overflow-hidden">
                <PanelHeader title={`How the ${rows.length} tests moved`} />
                <div className="px-5 pb-6 sm:px-7">
                  <SegmentBar
                    segments={[
                      { label: 'newly outside range', count: counts.newly, tone: 'bad' },
                      { label: 'still outside range', count: counts.still, tone: 'warn' },
                      { label: 'back inside range', count: counts.back, tone: 'good' },
                      { label: 'inside range both times', count: counts.inside, tone: 'info' },
                      { label: 'in only one report, or not compared', count: counts.single, tone: 'neutral' },
                    ]}
                  />
                </div>

                <p className="flex flex-wrap items-center gap-x-5 gap-y-1 bg-sunken px-5 py-2.5 text-xs text-ink-soft sm:px-7">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-3.5 w-3.5 rounded-full border-2 border-ink/60 bg-surface" aria-hidden="true" /> Earlier
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-3.5 w-3.5 rounded-full bg-ink-soft" aria-hidden="true" /> Later
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2.5 w-7 rounded-full bg-normal/40" aria-hidden="true" /> Reference range
                  </span>
                </p>

                <ul className="divide-y divide-line-soft">
                  {rows.map((row) => {
                    const outcome = outcomeOf(row);
                    return (
                      <li
                        key={row.key}
                        className="grid items-center gap-x-6 gap-y-2 px-5 py-4 sm:px-7 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.1fr)]"
                      >
                        <div className="min-w-0">
                          <h3 className="text-base">{row.testName}</h3>
                          <p className="text-xs text-muted">
                            {row.referenceRange ? `Range ${row.referenceRange}` : row.unit}
                          </p>
                        </div>
                        <RangeShift
                          before={row.earlier}
                          after={row.later}
                          low={row.referenceLow}
                          high={row.referenceHigh}
                          unit={row.unit}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                          <p className="tabular text-sm text-ink-soft">
                            {row.earlier ? row.earlier.value : 'none'}
                            <ArrowRight className="mx-1.5 inline h-4 w-4 text-muted" aria-label="to" />
                            <span className="text-lg font-semibold text-ink">{row.later ? row.later.value : 'none'}</span>
                            {row.delta !== null && (
                              <span className="block text-xs text-muted">
                                {row.delta === 0
                                  ? 'No change'
                                  : `${row.delta > 0 ? 'Up' : 'Down'} ${Math.abs(row.delta).toFixed(Math.abs(row.delta) < 1 ? 2 : 1)}${
                                      row.deltaPercent !== null ? ` (${Math.abs(row.deltaPercent).toFixed(0)}%)` : ''
                                    }`}
                              </span>
                            )}
                          </p>
                          <Badge tone={outcome.tone}>{outcome.label}</Badge>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <p className="px-5 pb-6 pt-4 text-xs text-muted sm:px-7">
                  Up or down is not good or bad by itself. A change between two reports is not a diagnosis; ask a doctor
                  what it means for you.
                </p>
              </Panel>
            </>
          )}
        </div>
      )}
    </AppShell>
  );
};

export default Compare;
