/** Every prediction model in one place, and the results someone has kept. */
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, ClipboardList } from 'lucide-react';
import AppShell from '../components/AppShell';
import { Alert, Badge, EmptyState, PageHeader, Panel, PanelHeader, Skeleton } from '../components/ui';
import { apiErrorMessage } from '../services/apiClient';
import { checksApi } from '../services/checksApi';
import type { CheckList, SavedCheck } from '../services/checksApi';
import { SCAN_TYPES, systemApi } from '../services/recordsApi';
import type { ScanModelStatus } from '../services/recordsApi';
import { CHECK_ICONS, SCAN_MODELS, wholeScore } from '../lib/checks';
import { formatDate, RECORD_TYPE_LABELS } from '../lib/format';

interface Tile {
  id: string;
  to: string;
  title: string;
  summary: string;
  /** Why it cannot be used right now. */
  unavailable: string | null;
}

const ModelTile: React.FC<{ tile: Tile }> = ({ tile }) => {
  const Icon = CHECK_ICONS[tile.id] ?? ClipboardList;
  const inside = (
    <>
      <Icon className="h-7 w-7 text-primary" strokeWidth={1.7} aria-hidden="true" />
      <h3 className="mt-3 text-base underline-offset-4 group-hover:underline">{tile.title}</h3>
      <p className="mt-1 text-sm text-ink-soft">{tile.summary}</p>
      {tile.unavailable ? (
        <p className="mt-auto pt-4 text-xs text-muted">Not available: {tile.unavailable}</p>
      ) : (
        <ArrowRight className="mt-auto h-9 w-5 self-end pt-4 text-primary" aria-hidden="true" />
      )}
    </>
  );
  const look = 'flex h-full flex-col rounded-xl bg-sunken p-5';
  return tile.unavailable ? (
    <div className={`${look} opacity-70`}>{inside}</div>
  ) : (
    <Link to={tile.to} className={`group ${look} transition-colors hover:bg-primary-soft`}>
      {inside}
    </Link>
  );
};

const Group: React.FC<{ title: string; description: string; tiles: Tile[] | null; columns: string }> = ({
  title,
  description,
  tiles,
  columns,
}) => (
  <Panel as="section">
    <PanelHeader title={title} description={description} />
    <ul className={`grid gap-3 px-5 pb-5 pt-1 sm:grid-cols-2 sm:px-7 sm:pb-7 ${columns}`}>
      {tiles
        ? tiles.map((tile) => (
            <li key={tile.id}>
              <ModelTile tile={tile} />
            </li>
          ))
        : [0, 1, 2].map((i) => (
            <li key={i}>
              <Skeleton className="h-48 w-full" />
            </li>
          ))}
    </ul>
  </Panel>
);

const ResultRow: React.FC<{ result: SavedCheck }> = ({ result }) => (
  <Link
    to={`/checks/results/${result.id}`}
    className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-sunken sm:px-7"
  >
    <div className="min-w-0 flex-1">
      <p className="text-sm font-semibold text-ink underline-offset-4 group-hover:underline">{result.title}</p>
      <p className="text-xs text-muted">{formatDate(result.createdAt)}</p>
      {result.above && <Badge tone="danger" className="mt-2 sm:hidden">Talk to a doctor</Badge>}
    </div>
    {result.above && <Badge tone="danger" className="hidden sm:inline-flex">Talk to a doctor</Badge>}
    <p className="tabular shrink-0 text-right text-lg font-semibold text-ink sm:w-20">
      {wholeScore(result.score, result.above)} <span className="text-xs font-normal text-muted">of 100</span>
    </p>
    <ChevronRight className="h-5 w-5 shrink-0 text-faint" aria-hidden="true" />
  </Link>
);

const HealthChecks: React.FC = () => {
  const [data, setData] = useState<CheckList | null>(null);
  const [scans, setScans] = useState<Record<string, ScanModelStatus>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    checksApi
      .list()
      .then((list) => active && setData(list))
      .catch((err) => active && setError(apiErrorMessage(err, 'The health checks could not be loaded.')));
    systemApi
      .scanModels()
      .then((models) => active && setScans(models))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const group = (id: string): Tile[] | null =>
    data &&
    data.checks
      .filter((check) => check.group === id)
      .map((check) => ({
        id: check.id,
        to: `/checks/${check.id}`,
        title: check.title,
        summary: check.summary,
        unavailable: check.available ? null : check.reason,
      }));

  const scanTiles: Tile[] = SCAN_TYPES.map((kind) => ({
    id: kind,
    to: `/scans?kind=${kind}`,
    title: RECORD_TYPE_LABELS[kind]!,
    summary: SCAN_MODELS[kind]!.summary,
    unavailable: scans[kind]?.available === false ? scans[kind].reason : null,
  }));

  return (
    <AppShell>
      <PageHeader
        title="Health checks"
        description="Trained models that look for signs of common diseases. Each one gives a score and shows what moved it. None of them is a diagnosis."
      />
      {error && <Alert tone="error" className="mb-5">{error}</Alert>}

      <div className="space-y-5">
        {!error && (
          <>
            <Group
              title="Body"
              description="From your answers and lab values. What MedLens has already read is filled in for you."
              tiles={group('body')}
              columns="lg:grid-cols-3"
            />
            <Group
              title="Mind and nerves"
              description="Short questionnaires, and one check that uses measurements of a voice."
              tiles={group('mind')}
              columns="xl:grid-cols-4"
            />
          </>
        )}
        <Group
          title="From a scan picture"
          description="Upload a picture. The model scores it and marks the areas that made the difference."
          tiles={scanTiles}
          columns="xl:grid-cols-4"
        />

        <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
          <Panel as="section" className="overflow-hidden lg:col-span-7">
            <PanelHeader title="Your results" />
            {data && data.results.length > 0 ? (
              <div className="divide-y divide-line-soft pb-3">
                {data.results.map((result) => (
                  <ResultRow key={result.id} result={result} />
                ))}
              </div>
            ) : data || error ? (
              <EmptyState
                compact
                icon={ClipboardList}
                title="No results yet"
                description="When you finish a check, you can keep its result here."
              />
            ) : (
              <div className="space-y-2 px-5 pb-6 sm:px-7">
                <Skeleton className="h-5 w-56" />
                <Skeleton className="h-4 w-40" />
              </div>
            )}
          </Panel>

          <section className="rounded-3xl bg-sky p-6 text-sky-ink sm:p-8 lg:col-span-5">
            <h2 className="text-lg text-sky-ink">How a check works</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm marker:font-semibold">
              <li>You answer what you know and skip the rest. Or try a sample person first.</li>
              <li>A model compares the answers with people from a medical study.</li>
              <li>You get a score from 1 to 99, and see how much each answer moved it.</li>
            </ol>
            <h3 className="mt-6 text-base text-sky-ink">Only you can see your results</h3>
            <p className="mt-1 text-sm">
              Doctors you share reports with cannot open them, and you can delete them at any time.
            </p>
          </section>
        </div>
      </div>
    </AppShell>
  );
};

export default HealthChecks;
