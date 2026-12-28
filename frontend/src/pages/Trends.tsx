import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, Minus, TrendingUp } from 'lucide-react';
import { recordsApi } from '../services/recordsApi';
import type { TrendSeries } from '../services/recordsApi';
import { apiErrorMessage } from '../services/apiClient';
import { formatDate, STATUS_STYLES } from '../lib/format';
import type { ParameterStatus } from '../lib/format';
import AppShell from '../components/AppShell';
import {
  Alert, Button, EmptyState, Input, PageHeader, PageLoader, Panel, StatusChip,
} from '../components/ui';

const DOT: Record<ParameterStatus, string> = {
  NORMAL: 'fill-normal',
  HIGH: 'fill-high',
  LOW: 'fill-low',
  UNKNOWN: 'fill-unknown',
};
const WORD: Record<ParameterStatus, string> = {
  NORMAL: 'in range',
  HIGH: 'high',
  LOW: 'low',
  UNKNOWN: 'not compared',
};

/**
 * One test over time. Drawn at the real width of its box, so labels keep their
 * size on a phone. The table under it holds the same numbers.
 */
const TrendChart: React.FC<{ series: TrendSeries }> = ({ series }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(260, entry!.contentRect.width)));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const height = 300;
  const pad = { top: 34, right: 30, bottom: 40, left: 48 };
  const { points, referenceLow: low, referenceHigh: high } = series;

  const bounds = [...points.map((p) => p.value), ...[low, high].filter((n): n is number => n !== null)];
  const rawMin = Math.min(...bounds);
  const rawMax = Math.max(...bounds);
  const room = (rawMax - rawMin || Math.abs(rawMax) || 1) * 0.22;
  const min = Math.max(0, rawMin - room);
  const max = rawMax + room;

  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const x = (i: number) => pad.left + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const y = (value: number) => pad.top + plotH - ((value - min) / (max - min || 1)) * plotH;

  const bandTop = high !== null ? y(high) : pad.top;
  const bandBottom = low !== null ? y(low) : pad.top + plotH;
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(p.value)}`).join(' ');

  // Skip dates that would run into each other; the last one always stays.
  const every = Math.max(1, Math.ceil(100 / (plotW / Math.max(1, points.length - 1))));
  const showLabel = (i: number) => (points.length - 1 - i) % every === 0;

  return (
    <div ref={boxRef} className="w-full">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block max-w-full"
        role="img"
        aria-label={`${series.testName}: ${points
          .map((p) => `${formatDate(p.date)} ${p.value} ${series.unit}, ${WORD[p.status]}`)
          .join('; ')}`}
      >
        <rect
          x={pad.left}
          y={bandTop}
          width={plotW + pad.right - 6}
          height={Math.max(4, bandBottom - bandTop)}
          rx={10}
          className="fill-normal-soft"
        />
        {[high, low].map((edge) =>
          edge === null ? null : (
            <text key={edge} x={pad.left - 10} y={y(edge) + 5} textAnchor="end" className="tabular fill-muted text-xs">
              {edge}
            </text>
          )
        )}
        <path d={path} fill="none" className="stroke-primary" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        {points.map((point, i) => (
          <g key={`${point.recordId}-${i}`}>
            <circle cx={x(i)} cy={y(point.value)} r={8} className={`stroke-surface ${DOT[point.status]}`} strokeWidth={3} />
            {showLabel(i) && (
              <>
                <text x={x(i)} y={y(point.value) - 17} textAnchor="middle" className="tabular fill-ink text-sm font-semibold">
                  {point.value}
                </text>
                <text
                  x={i === points.length - 1 && points.length > 1 ? width - 4 : i === 0 && points.length > 1 ? pad.left - 18 : x(i)}
                  y={height - 10}
                  textAnchor={points.length === 1 ? 'middle' : i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}
                  className="fill-muted text-xs"
                >
                  {formatDate(point.date)}
                </text>
              </>
            )}
            <title>{`${formatDate(point.date)}: ${point.value} ${series.unit}, ${WORD[point.status]}`}</title>
          </g>
        ))}
      </svg>
      <p className="mt-2 text-xs text-muted">
        The green band is the reference range ({series.referenceRange}). Each point is one report, evenly spaced in date
        order.
      </p>
    </div>
  );
};

const ChangeText: React.FC<{ series: TrendSeries }> = ({ series }) => {
  const { delta, direction } = series.observation;
  const Icon = direction === 'INCREASED' ? ArrowUpRight : direction === 'DECREASED' ? ArrowDownRight : Minus;
  return (
    <p className="inline-flex items-center gap-1.5 text-sm text-ink-soft">
      <Icon className="h-5 w-5 text-muted" aria-hidden="true" />
      {delta === 0
        ? 'Same as the report before'
        : `${delta > 0 ? 'Up' : 'Down'} ${Math.abs(delta).toFixed(Math.abs(delta) < 1 ? 2 : 1)} ${series.unit} from the report before`}
    </p>
  );
};

const Trends: React.FC = () => {
  const [trends, setTrends] = useState<TrendSeries[]>([]);
  const [message, setMessage] = useState<string | undefined>();
  const [reportsAnalysed, setReportsAnalysed] = useState(0);
  const [singleReading, setSingleReading] = useState(0);
  const [selected, setSelected] = useState<string>('');
  const [searchFilter, setSearchFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const trendData = await recordsApi.trends();
      setTrends(trendData.trends);
      setMessage(trendData.message);
      setReportsAnalysed(trendData.reportsAnalysed);
      setSingleReading(trendData.parametersWithOneReading ?? 0);
      if (trendData.trends.length > 0) setSelected(trendData.trends[0]!.key);
      setError('');
    } catch (err) {
      setError(apiErrorMessage(err, 'We could not load your trends.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const active = useMemo(() => trends.find((t) => t.key === selected), [trends, selected]);

  const filteredTrends = useMemo(() => {
    if (!searchFilter.trim()) return trends;
    const q = searchFilter.toLowerCase();
    return trends.filter(
      (t) => t.testName.toLowerCase().includes(q) || t.panel.toLowerCase().includes(q)
    );
  }, [trends, searchFilter]);

  if (loading) {
    return (
      <AppShell>
        <PageLoader label="Loading your trends" />
      </AppShell>
    );
  }

  const last = active?.points[active.points.length - 1];

  return (
    <AppShell>
      <PageHeader
        title="Trends"
        description={`How each test has moved across your ${reportsAnalysed} report${reportsAnalysed === 1 ? '' : 's'}.`}
      />

      {error && <Alert tone="error" className="mb-5">{error}</Alert>}

      {trends.length === 0 ? (
        <Panel>
          <EmptyState
            icon={TrendingUp}
            title="A trend needs two reports"
            description={
              <>
                {message || 'Add another report with the same test, and MedLens draws how it moved.'}
                {singleReading > 0 &&
                  ` ${singleReading} test${singleReading === 1 ? ' has' : 's have'} one reading so far.`}
              </>
            }
            action={
              <Link to="/upload">
                <Button>Add a report</Button>
              </Link>
            }
          />
        </Panel>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start">
          <Panel as="section" className="overflow-hidden">
            <div className="px-4 pb-3 pt-4">
              <Input
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Find a test"
                aria-label="Find a test"
              />
            </div>
            <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto px-2 pb-3 lg:max-h-[36rem]">
              {filteredTrends.map((series) => {
                const latest = series.points[series.points.length - 1]!;
                const isActive = series.key === selected;
                return (
                  <li key={series.key}>
                    <button
                      type="button"
                      onClick={() => setSelected(series.key)}
                      aria-current={isActive}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        isActive ? 'bg-primary-soft' : 'hover:bg-sunken'
                      }`}
                    >
                      <span
                        className={`h-3 w-3 shrink-0 rounded-full ${STATUS_STYLES[latest.status].dot}`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">{series.testName}</span>
                        <span className="block text-xs text-muted">
                          {series.points.length} readings, {WORD[latest.status]}
                        </span>
                      </span>
                      <span className="tabular shrink-0 text-right text-sm font-semibold text-ink">
                        {latest.value}
                        <span className="block text-xs font-normal text-muted">{series.unit}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
              {filteredTrends.length === 0 && <li className="px-3 py-4 text-sm text-muted">No test by that name.</li>}
            </ul>
          </Panel>

          {active && last && (
            <Panel as="section" className="min-w-0 overflow-hidden">
              <div className="px-5 pt-6 sm:px-8 sm:pt-8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h2 className="text-xl">{active.testName}</h2>
                  <StatusChip status={last.status} />
                </div>
                <div className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
                  <p className="tabular text-3xl font-semibold text-ink">
                    {last.value} <span className="text-base font-normal text-muted">{active.unit}</span>
                  </p>
                  <ChangeText series={active} />
                </div>
                <div className="mt-5">
                  <TrendChart series={active} />
                </div>
                <p
                  className={`mt-6 rounded-xl p-4 text-sm text-ink-soft sm:px-5 ${
                    active.observation.newlyAbnormal
                      ? 'bg-high-soft'
                      : active.observation.returnedToRange
                        ? 'bg-normal-soft'
                        : 'bg-sunken'
                  }`}
                >
                  {active.observation.note}
                </p>
              </div>

              <h3 className="px-5 pt-7 text-base sm:px-8">Every reading</h3>
              <ul className="divide-y divide-line-soft pb-4 pt-1">
                {[...active.points].reverse().map((point, index) => (
                  <li key={`${point.recordId}-${index}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 sm:px-8">
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="text-sm text-ink">{formatDate(point.date)}</p>
                      <Link to={`/reports/${point.recordId}`} className="block truncate text-xs text-primary-ink hover:underline">
                        {point.fileName}
                      </Link>
                    </div>
                    <p className="tabular whitespace-nowrap text-base font-semibold text-ink">
                      {point.value} <span className="text-xs font-normal text-muted">{active.unit}</span>
                    </p>
                    <StatusChip status={point.status} />
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      )}
    </AppShell>
  );
};

export default Trends;
