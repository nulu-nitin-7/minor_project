/** Result of a scan scored by the image model. Shown instead of the lab-value panels. */
import React, { useEffect, useState } from 'react';
import { recordsApi } from '../services/recordsApi';
import type { RecordDetail, ScanResult as Scan } from '../services/recordsApi';
import { Badge, MedicalDisclaimer, Panel, PanelHeader } from './ui';

/** The score on its own 0-1 scale, with the cut-off drawn where it really is. */
const ScoreScale: React.FC<{ scan: Scan; threshold: number }> = ({ scan, threshold }) => {
  const at = (n: number) => `${Math.max(0, Math.min(1, n)) * 100}%`;
  return (
    <div
      role="img"
      aria-label={`Model score ${scan.score.toFixed(2)} on a scale from 0 to 1. The cut-off is ${threshold.toFixed(2)}.`}
    >
      <div className="relative h-2.5 rounded-full bg-sunken">
        <span className="absolute -inset-y-1 w-0.5 bg-ink-soft" style={{ left: at(threshold) }} />
        <span
          className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface ${
            scan.flagged ? 'bg-high' : 'bg-unknown'
          }`}
          style={{ left: at(scan.score) }}
        />
      </div>
      <div className="relative mt-2 h-4 text-xs text-muted tabular" aria-hidden="true">
        <span className="absolute left-0">0</span>
        <span className="absolute -translate-x-1/2" style={{ left: at(threshold) }}>
          cut-off {threshold.toFixed(2)}
        </span>
        <span className="absolute right-0">1</span>
      </div>
    </div>
  );
};

/** One bar per class, for a model that picks the closest of several. */
const ClassScores: React.FC<{ scan: Scan }> = ({ scan }) => {
  const best = Math.max(...scan.classes.map((c) => c.score));
  return (
    <dl className="space-y-3">
      {scan.classes.map((c) => {
        const top = c.score === best;
        return (
          <div key={c.label} className="grid grid-cols-[6.5rem_1fr_3rem] items-center gap-3">
            <dt className={`text-sm ${top ? 'font-semibold text-ink' : 'text-ink-soft'}`}>{c.label}</dt>
            <dd className="h-2.5 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
              <div
                className={`h-full rounded-full ${top ? (scan.flagged ? 'bg-high' : 'bg-primary') : 'bg-unknown/50'}`}
                style={{ width: `${c.score * 100}%` }}
              />
            </dd>
            <dd className={`tabular text-right text-sm ${top ? 'font-semibold text-ink' : 'text-ink-soft'}`}>
              {c.score.toFixed(2)}
            </dd>
          </div>
        );
      })}
    </dl>
  );
};

/** Loads an image that needs the sign-in header, and releases it afterwards. */
const PrivateImage: React.FC<{ load: () => Promise<string>; alt: string; caption: string }> = ({
  load,
  alt,
  caption,
}) => {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let created: string | null = null;
    load()
      .then((next) => {
        created = next;
        if (active) setUrl(next);
        else URL.revokeObjectURL(next);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [load]);

  return (
    <figure className="min-w-0">
      <div className="grid min-h-48 place-items-center overflow-hidden rounded-xl bg-black">
        {failed ? (
          <p className="p-4 text-center text-xs text-white/80">
            This image cannot be shown here. Use Original file to download it.
          </p>
        ) : url ? (
          <img src={url} alt={alt} className="max-h-96 w-full object-contain" onError={() => setFailed(true)} />
        ) : (
          <p className="text-xs text-white/80">Loading image…</p>
        )}
      </div>
      <figcaption className="mt-2 text-xs text-muted">{caption}</figcaption>
    </figure>
  );
};

const ScanResult: React.FC<{ record: RecordDetail; scan: Scan; disclaimer: string }> = ({
  record,
  scan,
  disclaimer,
}) => {
  // Keyed on processedAt as well, so a re-analysis fetches the new heatmap.
  const { id, processedAt } = record;
  const loadOriginal = React.useCallback(() => recordsApi.fileBlobUrl(id), [id]);
  const loadHeatmap = React.useCallback(
    () => recordsApi.heatmapBlobUrl(id),
    [id, processedAt] // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <div className="space-y-6">
      <Panel className="overflow-hidden">
        <PanelHeader
          title="What the prediction model reported"
          description={`${scan.model} ${scan.modelVersion}, ${scan.title}. This is a pattern match, not a diagnosis.`}
        />
        <div className="space-y-6 px-5 pb-6 pt-2 sm:px-7 sm:pb-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs text-muted">{scan.threshold === null ? 'Closest match' : 'Model score'}</p>
              <p className="tabular text-3xl font-semibold text-ink">
                {scan.threshold === null
                  ? scan.classes.reduce((a, b) => (b.score > a.score ? b : a)).label
                  : scan.score.toFixed(2)}
              </p>
            </div>
            <Badge tone={scan.flagged ? 'danger' : 'neutral'}>
              {scan.threshold !== null ? scan.outcome : scan.flagged ? 'Show to a doctor' : 'Not an all-clear'}
            </Badge>
          </div>
          {scan.threshold === null ? <ClassScores scan={scan} /> : <ScoreScale scan={scan} threshold={scan.threshold} />}
          <div className="max-w-[70ch] space-y-2 text-sm text-ink-soft">
            <p>{scan.meaning}</p>
            <p className="font-semibold text-ink">{scan.action}</p>
            <p className="text-xs text-muted">These scores are not a percentage chance of having a disease.</p>
          </div>
          <MedicalDisclaimer text={disclaimer} />
        </div>
      </Panel>

      <Panel className="overflow-hidden">
        <PanelHeader title="Where the model looked" />
        <div className="grid gap-5 px-5 pb-6 pt-2 sm:px-7 sm:pb-7 md:grid-cols-2">
          <PrivateImage load={loadOriginal} alt={`Uploaded ${scan.title} image`} caption="The scan you uploaded." />
          {record.hasHeatmap ? (
            <PrivateImage
              load={loadHeatmap}
              alt="The same scan with a heatmap of the areas that influenced the score"
              caption={scan.heatmapNote}
            />
          ) : (
            <p className="self-center text-sm text-muted">No heatmap could be produced for this scan.</p>
          )}
        </div>
      </Panel>
    </div>
  );
};

export default ScanResult;
