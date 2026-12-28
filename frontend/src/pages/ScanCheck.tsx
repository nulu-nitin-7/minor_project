/** The prediction models: pick a kind of scan, add a picture, get a score and a heatmap. */
import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ScanLine } from 'lucide-react';
import AppShell from '../components/AppShell';
import { ReportRow } from '../components/ReportList';
import UploadPanel from '../components/UploadPanel';
import { Alert, EmptyState, PageHeader, Panel, PanelHeader, Skeleton } from '../components/ui';
import { apiErrorMessage } from '../services/apiClient';
import { recordsApi, SCAN_TYPES, systemApi } from '../services/recordsApi';
import type { RecordSummary, ScanModelStatus } from '../services/recordsApi';
import { percent, SCAN_MODELS } from '../lib/checks';
import { RECORD_TYPE_LABELS } from '../lib/format';


const ScanCheck: React.FC = () => {
  const navigate = useNavigate();
  // The kind is in the address, so other pages can link straight to a model.
  const [params, setParams] = useSearchParams();
  const kind = SCAN_TYPES.find((type) => type === params.get('kind')) ?? SCAN_TYPES[0]!;
  const [scans, setScans] = useState<RecordSummary[] | null>(null);
  const [models, setModels] = useState<Record<string, ScanModelStatus>>({});
  const [error, setError] = useState('');
  const model = SCAN_MODELS[kind]!;
  const test = models[kind]?.test;

  useEffect(() => {
    systemApi.scanModels().then(setModels).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    try {
      const pages = await Promise.all(SCAN_TYPES.map((type) => recordsApi.list({ type, limit: 10 })));
      setScans(pages.flatMap((p) => p.records).sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)));
      setError('');
    } catch (err) {
      setError(apiErrorMessage(err, 'We could not load your earlier scans.'));
      setScans((current) => current ?? []);
    }
  }, []);

  const scoring = scans?.some((s) => s.status === 'PENDING' || s.status === 'PROCESSING') ?? false;
  useEffect(() => {
    const first = setTimeout(load, 0);
    const again = scoring ? setInterval(load, 2500) : undefined;
    return () => {
      clearTimeout(first);
      clearInterval(again);
    };
  }, [load, scoring]);

  return (
    <AppShell>
      <PageHeader
        title="Scan check"
        description="A prediction model looks at an X-ray, ultrasound or MRI picture, scores it and shows which areas made the difference."
      />

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        <Panel className="min-w-0 lg:col-span-7">
          <PanelHeader title="Which scan do you have?" />
          <fieldset className="px-5 pb-4 pt-1 sm:px-7">
            <legend className="sr-only">Kind of scan</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {SCAN_TYPES.map((value) => (
                <label
                  key={value}
                  className="pressable cursor-pointer rounded-xl bg-sunken p-4 ring-[1.5px] ring-inset ring-line-strong has-checked:bg-primary-soft has-checked:ring-2 has-checked:ring-primary has-focus-visible:outline-3 has-focus-visible:outline-primary"
                >
                  <input
                    type="radio"
                    name="scan-kind"
                    value={value}
                    checked={kind === value}
                    onChange={() => setParams({ kind: value }, { replace: true })}
                    className="sr-only"
                  />
                  <span className="block text-sm font-semibold text-ink">{RECORD_TYPE_LABELS[value]}</span>
                  <span className="mt-1 block text-xs text-ink-soft">Model: {SCAN_MODELS[value]!.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <UploadPanel
            scanType={kind}
            onUploaded={(uploaded) => {
              if (uploaded.length === 1) navigate(`/scans/${uploaded[0]!.id}`);
              else load();
            }}
          />
        </Panel>

        <section className="rounded-2xl bg-sky p-6 text-sky-ink sm:p-8 lg:col-span-5">
          <h2 className="text-lg text-sky-ink">What you get</h2>
          <div aria-live="polite">
            {test && (
              <p className="mt-4 text-sm">
                <span className="tabular block text-3xl font-semibold">{percent(test.accuracy)}</span>
                right in the final test: {test.correct} of {test.people} pictures it had never seen.
              </p>
            )}
            <h3 className="mt-4 text-base text-sky-ink">{model.answer}</h3>
            <p className="mt-1 text-sm">{model.detail}</p>
          </div>
          <h3 className="mt-5 text-base text-sky-ink">A heatmap</h3>
          <p className="mt-1 text-sm">Your scan with the areas that made the difference marked in colour.</p>
          <h3 className="mt-5 text-base text-sky-ink">What to do next</h3>
          <p className="mt-1 text-sm">
            The result is a pattern match, not a diagnosis. Go by the radiology report and your doctor.
          </p>
        </section>
      </div>

      <Panel className="mt-5 overflow-hidden">
        <PanelHeader title="Your earlier scans" />
        {error && <Alert tone="error" className="mx-5 mb-5 sm:mx-7">{error}</Alert>}
        {scans === null ? (
          <div className="space-y-2 px-5 pb-6 sm:px-7">
            <Skeleton className="h-5 w-56" />
            <Skeleton className="h-4 w-40" />
          </div>
        ) : scans.length === 0 ? (
          <EmptyState
            compact
            icon={ScanLine}
            title="No scans yet"
            description="Each scan you add stays here with its score and heatmap."
          />
        ) : (
          <div className="divide-y divide-line-soft pb-3">
            {scans.map((scan) => (
              <ReportRow key={scan.id} record={scan} to={`/scans/${scan.id}`} />
            ))}
          </div>
        )}
      </Panel>
    </AppShell>
  );
};

export default ScanCheck;
