import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { recordsApi } from '../services/recordsApi';
import type { RecordSummary } from '../services/recordsApi';
import { apiErrorMessage } from '../services/apiClient';
import { RECORD_TYPE_LABELS, formatDate } from '../lib/format';
import AppShell from '../components/AppShell';
import ReportList from '../components/ReportList';
import {
  Alert, Badge, Button, Field, Input, Panel, PageHeader, SegmentedControl, Select,
} from '../components/ui';

const PAGE_SIZE = 10;

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'File name, A to Z' },
  { value: 'flagged', label: 'Most flagged first' },
];

const Reports: React.FC = () => {
  const [params, setParams] = useSearchParams();

  const [records, setRecords] = useState<RecordSummary[]>([]);
  const [availableTags, setAvailableTags] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const pollRef = useRef<number | null>(null);

  // URL state persistence
  const search = params.get('search') ?? '';
  const type = params.get('type') ?? '';
  const rawStatus = params.get('status') ?? '';
  const status = ['FLAGGED', 'NORMAL', 'PROCESSING', 'FAILED'].includes(rawStatus) ? rawStatus : '';
  const tag = params.get('tag') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const sort = (params.get('sort') ?? 'newest') as 'newest' | 'oldest' | 'name' | 'flagged';

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
    setPage(1);
  };

  const moreFilters = [type, tag, from, to].filter(Boolean).length;
  const activeFilters = moreFilters + (status ? 1 : 0);

  const clearFilters = () => {
    const next = new URLSearchParams();
    if (search) next.set('search', search);
    setParams(next, { replace: true });
    setPage(1);
  };

  const load = useCallback(async () => {
    try {
      const data = await recordsApi.list({
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
        type: type || undefined,
        status: status || undefined,
        tag: tag || undefined,
        from: from || undefined,
        to: to || undefined,
        sort,
      });
      setRecords(data.records);
      setTotalPages(data.totalPages);
      setTotal(data.total);
      setAvailableTags(data.availableTags ?? []);
      setError('');
    } catch (err) {
      setError(apiErrorMessage(err, 'We could not load your reports.'));
    } finally {
      setLoading(false);
    }
  }, [page, search, type, status, tag, from, to, sort]);

  useEffect(() => {
    const timer = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  useEffect(() => {
    const busy = records.some((r) => r.status === 'PENDING' || r.status === 'PROCESSING');
    if (!busy) {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      return;
    }
    if (pollRef.current) return;
    pollRef.current = window.setInterval(load, 2500);
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [records, load]);

  const chips: { value: string; label: string }[] = [
    { value: '', label: 'All' },
    { value: 'FLAGGED', label: 'Flagged' },
    { value: 'NORMAL', label: 'None flagged' },
    { value: 'PROCESSING', label: 'Being read' },
    { value: 'FAILED', label: 'Not read' },
  ];
  const chip = (active: boolean) =>
    `pressable shrink-0 cursor-pointer whitespace-nowrap rounded-full px-5 py-2 text-sm font-semibold ${
      active ? 'bg-primary text-on-primary' : 'bg-surface text-ink-soft hover:bg-primary-soft hover:text-ink'
    }`;
  const narrowed = Boolean(search) || activeFilters > 0;

  return (
    <AppShell>
      <PageHeader
        title="MedLens"
        description={
          loading
            ? 'Loading your reports…'
            : `Your reports and PDFs, read and explained. ${total} report${total === 1 ? '' : 's'}${
                narrowed ? ' match what you picked' : ' on file'
              }.`
        }
      />

      {error && <Alert tone="error" className="mb-5">{error}</Alert>}

      <div className="scroll-x -mx-4 mb-4 flex gap-2 px-4 sm:mx-0 sm:px-0" role="group" aria-label="Show">
        {chips.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={status === option.value}
            onClick={() => setParam('status', option.value)}
            className={chip(status === option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <Panel className="overflow-hidden">
        <div className="px-5 pb-4 pt-5 sm:px-7 sm:pt-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-0 flex-[1_1_18rem]">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setParam('search', e.target.value)}
                placeholder="Search by file, lab, test or tag"
                aria-label="Search reports"
                className="pl-12 pr-12"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setParam('search', '')}
                  aria-label="Clear search"
                  className="absolute inset-y-0 right-0 grid w-12 cursor-pointer place-items-center text-muted hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="w-full sm:w-52">
              <Select value={sort} onChange={(e) => setParam('sort', e.target.value)} aria-label="Sort reports">
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
            <Button
              variant={showFilters || moreFilters ? 'subtle' : 'ghost'}
              onClick={() => setShowFilters((open) => !open)}
              aria-expanded={showFilters}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              Filters{moreFilters > 0 && ` (${moreFilters})`}
            </Button>
            <div className="hidden sm:block">
              <SegmentedControl
                ariaLabel="Layout"
                value={viewMode}
                onChange={setViewMode}
                options={[
                  { value: 'list', label: 'List' },
                  { value: 'grid', label: 'Cards' },
                ]}
              />
            </div>
          </div>

          {showFilters && (
            <div className="animate-in mt-4 rounded-xl bg-sunken p-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Record type" htmlFor="filter-type">
                  <Select id="filter-type" value={type} onChange={(e) => setParam('type', e.target.value)}>
                    <option value="">All types</option>
                    {Object.entries(RECORD_TYPE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Added from" htmlFor="filter-from">
                  <Input id="filter-from" type="date" value={from} onChange={(e) => setParam('from', e.target.value)} />
                </Field>
                <Field label="Added until" htmlFor="filter-to">
                  <Input id="filter-to" type="date" value={to} onChange={(e) => setParam('to', e.target.value)} />
                </Field>
              </div>
              {availableTags.length > 0 && (
                <div className="mt-4">
                  <p className="mb-1.5 text-sm font-semibold text-ink">Tag</p>
                  <div className="flex flex-wrap gap-2">
                    {availableTags.map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={tag === value}
                        onClick={() => setParam('tag', tag === value ? '' : value)}
                        className={`pressable cursor-pointer rounded-full px-4 py-1 text-xs font-semibold ${
                          tag === value ? 'bg-primary text-on-primary' : 'bg-surface text-ink-soft hover:bg-primary-soft'
                        }`}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeFilters > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {status && <Badge tone="primary">{chips.find((o) => o.value === status)?.label ?? status}</Badge>}
              {type && <Badge tone="primary">{RECORD_TYPE_LABELS[type] ?? type}</Badge>}
              {tag && <Badge tone="primary">Tag: {tag}</Badge>}
              {from && <Badge tone="primary">From {formatDate(from)}</Badge>}
              {to && <Badge tone="primary">Until {formatDate(to)}</Badge>}
              <button type="button" onClick={clearFilters} className="link ml-1 cursor-pointer text-xs">
                Clear filters
              </button>
            </div>
          )}
        </div>

        <ReportList
          records={records}
          loading={loading}
          viewMode={viewMode}
          emptyTitle={narrowed ? 'No matching reports' : undefined}
          emptyDescription={narrowed ? 'Try another word, or clear the filters.' : undefined}
          emptyAction={
            narrowed ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setParams(new URLSearchParams(), { replace: true });
                  setPage(1);
                }}
              >
                Show all reports
              </Button>
            ) : (
              <Link to="/upload">
                <Button>Add your first report</Button>
              </Link>
            )
          }
        />

        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-sunken px-5 py-4 sm:px-7">
            <p className="tabular text-xs text-muted">
              {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, total)} of {total}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </Panel>
    </AppShell>
  );
};

export default Reports;
