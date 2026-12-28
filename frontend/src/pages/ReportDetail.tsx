import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ExternalLink, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import { recordsApi, SCAN_TYPES } from '../services/recordsApi';
import type { ExtractedParameter, RecordDetail as Detail } from '../services/recordsApi';
import { apiErrorMessage } from '../services/apiClient';
import {
  formatBytes,
  formatDate,
  formatDateTime,
  RECORD_TYPE_LABELS,
} from '../lib/format';
import AppShell from '../components/AppShell';
import ScanResult from '../components/ScanResult';
import {
  Alert,
  Badge,
  Breadcrumb,
  Button,
  DefinitionList,
  Field,
  Input,
  MedicalDisclaimer,
  Modal,
  NotProvided,
  Panel,
  PanelHeader,
  PageHeader,
  PageLoader,
  RangeBar,
  StatusBar,
  RecordStatusChip,
  Select,
  Spinner,
  StatusChip,
  Textarea,
} from '../components/ui';

/** True when two range strings contain the same numbers, ignoring units and formatting. */
const sameNumbers = (a: string, b: string) => {
  const nums = (v: string) => (v.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number).join('|');
  return nums(a) === nums(b);
};

const OcrNote: React.FC = () => (
  <span className="mt-1 flex items-start gap-1.5 text-xs font-semibold text-low">
    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
    This may have been misread. Check it against your original.
  </span>
);

/** Where the reference range comes from, and the lab's own range when it differs. */
const RangeSource: React.FC<{ parameter: ExtractedParameter }> = ({ parameter }) => (
  <>
    {parameter.referenceBasis && <span className="block text-xs text-muted">{parameter.referenceBasis}</span>}
    {parameter.referenceSource && (
      <span className="block text-xs text-muted">Source: {parameter.referenceSource}</span>
    )}
    {parameter.reportedRange && !sameNumbers(parameter.reportedRange, parameter.referenceRange) && (
      <span className="block text-xs text-muted">Your lab printed: {parameter.reportedRange}</span>
    )}
  </>
);

const Measured: React.FC<{ parameter: ExtractedParameter }> = ({ parameter }) => (
  <span className="tabular whitespace-nowrap text-lg font-semibold text-ink">
    {parameter.value} <span className="text-xs font-normal text-muted">{parameter.unit}</span>
  </span>
);

/** Every value, grouped by panel, flagged ones first. A table on wide screens, stacked rows on phones. */
const Results: React.FC<{ parameters: ExtractedParameter[] }> = ({ parameters }) => {
  const panels = parameters.reduce<Record<string, ExtractedParameter[]>>((acc, parameter) => {
    (acc[parameter.panel] ||= []).push(parameter);
    return acc;
  }, {});
  const weight = (p: ExtractedParameter) =>
    p.status === 'HIGH' || p.status === 'LOW' ? 0 : p.status === 'UNKNOWN' ? 2 : 1;
  const groups = Object.entries(panels).map(
    ([panel, rows]) => [panel, [...rows].sort((a, b) => weight(a) - weight(b))] as const
  );
  const certainty = (p: ExtractedParameter) => `${Math.round(p.confidence * 100)}%`;
  const HEAD = 'px-4 pb-2 pt-3 text-left text-xs font-normal text-muted';

  return (
    <>
      <div className="md:hidden">
        {groups.map(([panel, rows]) => (
          <section key={panel}>
            <h3 className="bg-sunken px-5 py-2 text-sm">{panel}</h3>
            <ul className="divide-y divide-line-soft">
              {rows.map((parameter) => (
                <li key={parameter.key} className="px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <h4 className="text-base">{parameter.testName}</h4>
                    <StatusChip status={parameter.status} />
                  </div>
                  {parameter.patientLabel && <p className="text-xs text-muted">{parameter.patientLabel}</p>}
                  <p className="mt-1">
                    <Measured parameter={parameter} />
                  </p>
                  {parameter.ocrUncertain && <OcrNote />}
                  <RangeBar
                    className="my-2"
                    value={parameter.value}
                    low={parameter.referenceLow}
                    high={parameter.referenceHigh}
                    status={parameter.status}
                    unit={parameter.unit}
                  />
                  <p className="text-xs text-ink-soft">
                    Range {parameter.referenceRange}
                    <RangeSource parameter={parameter} />
                    <span className="block text-muted">Reading certainty {certainty(parameter)}</span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[46rem] border-collapse text-sm">
          <caption className="sr-only">Values read from this report, with reference ranges and status</caption>
          <thead>
            <tr>
              <th scope="col" className={`${HEAD} pl-7`}>Test</th>
              <th scope="col" className={HEAD}>Your value</th>
              <th scope="col" className={`${HEAD} w-48`}>Against the range</th>
              <th scope="col" className={HEAD}>Reference range</th>
              <th scope="col" className={HEAD}>Status</th>
              <th
                scope="col"
                className={`${HEAD} pr-7 text-right`}
                title="How sure MedLens is that it read this value, unit and range correctly. It says nothing about your health."
              >
                Reading certainty
              </th>
            </tr>
          </thead>
          {groups.map(([panel, rows]) => (
            <tbody key={panel} className="divide-y divide-line-soft">
              <tr>
                <th scope="colgroup" colSpan={6} className="bg-sunken px-7 py-2 text-left text-sm font-semibold text-ink">
                  {panel}
                </th>
              </tr>
              {rows.map((parameter) => (
                <tr key={parameter.key} className="align-top">
                  <th scope="row" className="py-4 pl-7 pr-4 text-left font-semibold text-ink">
                    {parameter.testName}
                    {parameter.patientLabel && (
                      <span className="block text-xs font-normal text-muted">{parameter.patientLabel}</span>
                    )}
                    {parameter.ocrUncertain && <OcrNote />}
                  </th>
                  <td className="px-4 py-3.5">
                    <Measured parameter={parameter} />
                  </td>
                  <td className="px-4 py-4">
                    <RangeBar
                      value={parameter.value}
                      low={parameter.referenceLow}
                      high={parameter.referenceHigh}
                      status={parameter.status}
                      unit={parameter.unit}
                    />
                  </td>
                  <td className="max-w-[17rem] px-4 py-4">
                    <span className="tabular text-ink-soft">{parameter.referenceRange}</span>
                    <RangeSource parameter={parameter} />
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusChip status={parameter.status} />
                  </td>
                  <td className="tabular py-4 pl-4 pr-7 text-right text-muted">{certainty(parameter)}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </>
  );
};

/** The summary text uses "- " for list items and a trailing ":" for headings. */
const SummaryText: React.FC<{ text: string }> = ({ text }) => (
  <div className="max-w-[68ch] space-y-3 text-base text-ink-soft">
    {text
      .split('\n')
      .filter(Boolean)
      .map((line, index) =>
        line.startsWith('- ') ? (
          <p key={index} className="flex gap-3">
            <span className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
            <span>{line.slice(2)}</span>
          </p>
        ) : line.endsWith(':') ? (
          <h3 key={index} className="pt-2 text-base">
            {line.replace(/:$/, '')}
          </h3>
        ) : (
          <p key={index}>{line}</p>
        )
      )}
  </div>
);

const ReportDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  // The same page opens from MedLens and from Scan check; go back to the one it came from.
  const from = useLocation().pathname.startsWith('/scans/')
    ? { to: '/scans', label: 'Back to Scan check' }
    : { to: '/reports', label: 'Back to MedLens' };

  const [detail, setDetail] = useState<Detail | null>(null);
  const [disclaimer, setDisclaimer] = useState('');
  const [readOnly, setReadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const pollRef = useRef<number | null>(null);

  const [form, setForm] = useState({ type: 'OTHER', labName: '', notes: '', reportDate: '', tags: '' });

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const data = await recordsApi.get(id);
      setDetail(data.record);
      setDisclaimer(data.disclaimer);
      setReadOnly(Boolean((data as any).viewer?.readOnly));
      setForm({
        type: data.record.type,
        labName: data.record.labName ?? '',
        notes: data.record.notes ?? '',
        reportDate: data.record.reportDate ? data.record.reportDate.slice(0, 10) : '',
        tags: (data.record.tags ?? []).join(', '),
      });
      setError('');
    } catch (err) {
      setError(apiErrorMessage(err, 'We could not load this report.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const processing = detail?.status === 'PENDING' || detail?.status === 'PROCESSING';
    if (!processing) {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      return;
    }
    if (pollRef.current) return;
    pollRef.current = window.setInterval(load, 2000);
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [detail?.status, load]);

  useEffect(
    () => () => {
      if (fileUrl) URL.revokeObjectURL(fileUrl);
    },
    [fileUrl]
  );

  const openOriginal = async () => {
    if (!id) return;
    try {
      const url = fileUrl ?? (await recordsApi.fileBlobUrl(id));
      setFileUrl(url);
      window.open(url, '_blank', 'noopener');
    } catch (err) {
      setError(apiErrorMessage(err, 'The original document could not be opened.'));
    }
  };

  const retry = async () => {
    if (!id) return;
    setBusy(true);
    try {
      await recordsApi.reprocess(id);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not start reading the file again.'));
    } finally {
      setBusy(false);
    }
  };

  const saveDetails = async () => {
    if (!id) return;
    setBusy(true);
    try {
      await recordsApi.update(id, {
        type: form.type,
        labName: form.labName.trim() || null,
        notes: form.notes.trim() || null,
        reportDate: form.reportDate || null,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
      });
      setEditing(false);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not save those details.'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!id) return;
    setBusy(true);
    try {
      await recordsApi.remove(id);
      navigate(from.to);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not delete this report.'));
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <PageLoader label="Opening the report" />
      </AppShell>
    );
  }

  if (!detail) {
    return (
      <AppShell>
        <div className="mb-4">
          <Breadcrumb to={from.to}>{from.label}</Breadcrumb>
        </div>
        <Alert tone="error" title="This report cannot be opened">
          {error || 'This report could not be found.'}
        </Alert>
      </AppShell>
    );
  }

  const processing = detail.status === 'PENDING' || detail.status === 'PROCESSING';
  const scanFile = SCAN_TYPES.includes(detail.type);
  const thing = scanFile ? 'scan' : 'report';
  const again = scanFile ? 'Score again' : 'Read again';
  const summaryBody = (detail.aiSummary || '').replace(disclaimer, '').trim();
  const abnormal = detail.parameters.filter((p) => p.status === 'HIGH' || p.status === 'LOW');
  const normal = detail.parameters.filter((p) => p.status === 'NORMAL');
  const unknown = detail.parameters.filter((p) => p.status === 'UNKNOWN');
  const byModel = detail.summarySource === 'openai';

  return (
    <AppShell>
      <PageHeader
        breadcrumb={
          readOnly ? (
            <button
              type="button"
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/provider'))}
              className="inline-flex cursor-pointer items-center gap-1.5 py-1 text-xs font-semibold text-primary-ink hover:underline"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to patient record
            </button>
          ) : (
            <Breadcrumb to={from.to}>{from.label}</Breadcrumb>
          )
        }
        title={detail.fileName}
        badge={detail.status !== 'DONE' ? <RecordStatusChip status={detail.status} /> : undefined}
        description={[
          RECORD_TYPE_LABELS[detail.type] ?? detail.type,
          detail.reportDate ? `dated ${formatDate(detail.reportDate)}` : `added ${formatDate(detail.uploadedAt)}`,
          detail.labName,
        ]
          .filter(Boolean)
          .join(', ')}
        actions={
          <>
            <Button variant="secondary" onClick={openOriginal} size="sm">
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Original file
            </Button>
            {!readOnly && (
              <>
                <Button variant="ghost" onClick={() => setEditing(true)} size="sm">
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Edit details
                </Button>
                {(detail.status === 'FAILED' || detail.status === 'DONE') && (
                  <Button variant="ghost" onClick={retry} loading={busy} size="sm">
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    {again}
                  </Button>
                )}
                <Button variant="ghost" onClick={() => setConfirmDelete(true)} disabled={busy} size="sm">
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </Button>
              </>
            )}
          </>
        }
      />

      {readOnly && (
        <Alert tone="info" className="mb-5">
          The patient gave you access to this report. You can read it but not change it, and the patient can see that
          you opened it.
        </Alert>
      )}

      {error && <Alert tone="error" className="mb-5">{error}</Alert>}

      {processing && (
        <Panel className="px-6 py-14 text-center">
          <Spinner className="mx-auto h-9 w-9 text-primary" />
          <h2 className="mt-4 text-xl">{scanFile ? 'The model is scoring this scan' : 'MedLens is reading this file'}</h2>
          <p className="mx-auto mt-1 max-w-[52ch] text-sm text-muted">
            {scanFile
              ? 'This page updates by itself. The first scan after a restart can take up to a minute.'
              : 'It finds the values and compares them with reference ranges. This page updates by itself.'}
          </p>
        </Panel>
      )}

      {detail.status === 'FAILED' && (
        <Alert tone="error" title={scanFile ? 'This scan could not be scored' : 'MedLens could not read this file'}>
          {detail.processingError || 'No data could be read from this file.'} Your file is still stored
          {readOnly ? '.' : `, and you can try again with ${again}.`}
        </Alert>
      )}

      {detail.status === 'DONE' && detail.scan && (
        <ScanResult record={detail} scan={detail.scan} disclaimer={disclaimer} />
      )}

      {detail.status === 'DONE' && !detail.scan && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
            <Panel as="section" className="lg:col-span-8">
              <PanelHeader title="What this report says, in plain words" />
              <div className="px-5 pb-6 sm:px-7 sm:pb-7">
                {detail.fallbackReason && (
                  <Alert tone="warning" className="mb-4">
                    The language model was not available, so fixed rules wrote this summary. The values and their flags
                    are not affected.
                  </Alert>
                )}
                {summaryBody ? (
                  <SummaryText text={summaryBody} />
                ) : (
                  <p className="text-sm text-muted">There is no summary for this report.</p>
                )}
                <p className="mt-4 text-xs text-muted">
                  {byModel
                    ? 'Written by a language model from the values read in this file.'
                    : 'Written by fixed rules from the values read in this file.'}
                </p>
                <MedicalDisclaimer text={disclaimer} className="mt-5" />
              </div>
            </Panel>

            <section className="rounded-2xl bg-sky p-6 text-sky-ink sm:p-7 lg:sticky lg:top-6 lg:col-span-4">
              <h2 className="text-lg text-sky-ink">
                {detail.parameterCount === 0
                  ? 'No values were read'
                  : abnormal.length === 0
                    ? 'Nothing was flagged'
                    : `${abnormal.length} of ${detail.parameterCount} values ${abnormal.length === 1 ? 'is' : 'are'} outside the range`}
              </h2>
              <StatusBar compact className="mt-4" inRange={normal.length} outside={abnormal.length} total={detail.parameterCount} />
              <dl className="mt-4 space-y-2 text-sm">
                {[
                  { label: 'Outside the range', count: abnormal.length, dot: 'bg-high' },
                  { label: 'In range', count: normal.length, dot: 'bg-normal' },
                  { label: 'Not compared', count: unknown.length, dot: 'bg-unknown/50' },
                ].map((row) => (
                  <div key={row.label} className="flex items-center gap-2.5">
                    <span className={`h-3 w-3 rounded-full ${row.dot}`} aria-hidden="true" />
                    <dt className="flex-1">{row.label}</dt>
                    <dd className="tabular text-lg font-semibold">{row.count}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-xs">
                {unknown.length > 0
                  ? 'Not compared means there was no reliable range to compare with, or the value was unclear.'
                  : 'This compares numbers with reference ranges. It is not a diagnosis.'}
              </p>
            </section>
          </div>

          {abnormal.length > 0 && (
            <Panel as="section">
              <PanelHeader
                title="Outside the reference range"
                description="This is not a diagnosis. Your doctor can tell you what it means for you."
              />
              <ul className="grid gap-x-10 px-5 pb-5 sm:px-7 lg:grid-cols-2">
                {abnormal.map((parameter) => (
                  <li key={parameter.key} className="border-t border-line-soft py-4">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                      <div className="min-w-0">
                        <h3 className="text-base">{parameter.testName}</h3>
                        {parameter.patientLabel && <p className="text-xs text-muted">{parameter.patientLabel}</p>}
                      </div>
                      <div className="flex items-center gap-3">
                        <Measured parameter={parameter} />
                        <StatusChip status={parameter.status} />
                      </div>
                    </div>
                    <RangeBar
                      className="mt-2"
                      value={parameter.value}
                      low={parameter.referenceLow}
                      high={parameter.referenceHigh}
                      status={parameter.status}
                      unit={parameter.unit}
                    />
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel as="section" className="overflow-hidden">
            <PanelHeader
              title="All results in this report"
              description={
                detail.detectedSex
                  ? `The report says ${detail.detectedSex}, so ranges for an adult ${detail.detectedSex} are used where they differ. The source is under each range.`
                  : 'Reference ranges are for adults. The source is under each range.'
              }
            />
            {detail.parameters.length > 0 ? (
              <>
                {detail.extraction && detail.extraction.source !== 'pdf_text_layer' && (
                  <Alert tone="warning" title="Read from a photo or scan" className="mx-5 mb-4 sm:mx-7">
                    Numbers can be misread from a picture. Check flagged values against your original.
                  </Alert>
                )}
                <Results parameters={detail.parameters} />
                <details className="border-t border-line-soft px-5 py-5 text-sm text-ink-soft sm:px-7">
                  <summary className="cursor-pointer font-semibold text-primary-ink">How to read these results</summary>
                  <ul className="mt-3 max-w-[75ch] space-y-2">
                    <li>
                      The green band on each bar is the reference range, drawn to scale. The dot is your value.
                    </li>
                    <li>
                      High, Low and In range come only from comparing the number with that range. Not compared means
                      there was no documented range, or the number may have been misread.
                    </li>
                    <li>“Your lab printed” appears when your lab’s own range differs from the one used here.</li>
                    <li>
                      Reading certainty is how sure MedLens is that it read the value, unit and range correctly. It says
                      nothing about your health.
                    </li>
                  </ul>
                </details>
              </>
            ) : (
              <p className="px-5 pb-7 text-sm text-muted sm:px-7">
                None of the 14 tests MedLens recognises were found in this file. The file itself is still stored.
              </p>
            )}
          </Panel>
        </div>
      )}

      <Panel as="section" className="mt-5">
        <PanelHeader title="About this file" />
        <div className="px-5 pb-6 sm:px-7">
          <DefinitionList
            columns={3}
            items={[
              { label: 'Record type', value: RECORD_TYPE_LABELS[detail.type] ?? detail.type },
              { label: 'Report date', value: detail.reportDate ? formatDate(detail.reportDate) : <NotProvided /> },
              { label: 'Laboratory', value: detail.labName || <NotProvided /> },
              { label: 'Added', value: formatDateTime(detail.uploadedAt) },
              {
                label: 'Tags',
                value:
                  detail.tags.length > 0 ? (
                    <span className="flex flex-wrap gap-1.5 pt-0.5">
                      {detail.tags.map((tag) => (
                        <Badge key={tag}>{tag}</Badge>
                      ))}
                    </span>
                  ) : (
                    <NotProvided />
                  ),
              },
              { label: 'Notes', value: detail.notes || <NotProvided /> },
            ]}
          />
          <details className="mt-6">
            <summary className="cursor-pointer text-sm font-semibold text-primary-ink">
              {scanFile ? 'How this scan was scored' : 'How MedLens read this report'}
            </summary>
            <DefinitionList
              className="mt-4"
              columns={3}
              items={[
                { label: 'File size', value: formatBytes(detail.fileSize) },
                { label: 'File type', value: detail.mimeType || 'Unknown' },
                {
                  label: 'Stored on',
                  value: detail.storageDriver === 's3' ? 'Amazon S3' : 'The server’s local disk',
                },
                ...(detail.scan
                  ? [{ label: 'Scored by', value: `Prediction model (${detail.scan.model} ${detail.scan.modelVersion})` }]
                  : [
                      {
                        label: 'Text read from',
                        value: !detail.extraction ? (
                          <NotProvided />
                        ) : detail.extraction.source === 'pdf_text_layer' ? (
                          'PDF text layer'
                        ) : detail.extraction.source === 'tesseract_ocr' ? (
                          'Tesseract OCR'
                        ) : (
                          'PDF text layer and Tesseract OCR'
                        ),
                      },
                      {
                        label: 'Amount of text',
                        value: detail.extraction ? (
                          `${detail.extraction.characters.toLocaleString()} characters, ${detail.extraction.pages} page${detail.extraction.pages === 1 ? '' : 's'}`
                        ) : (
                          <NotProvided />
                        ),
                      },
                      { label: 'Tests found', value: `${detail.parameterCount} of the 14 MedLens recognises` },
                      {
                        label: 'Summary written by',
                        value: byModel ? 'A language model (OpenAI)' : 'Fixed rules, no language model',
                      },
                    ]),
                { label: scanFile ? 'Scored at' : 'Read at', value: detail.processedAt ? formatDateTime(detail.processedAt) : <NotProvided /> },
              ]}
            />
          </details>
        </div>
      </Panel>

      <Modal
        open={editing}
        onClose={() => setEditing(false)}
        title="Edit details"
        description="This changes the details you see here. It does not change the values that were read."
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button onClick={saveDetails} loading={busy}>
              Save changes
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <Field label="Record type" htmlFor="edit-type">
            <Select id="edit-type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {Object.entries(RECORD_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Date on the report" htmlFor="edit-date">
            <Input
              id="edit-date"
              type="date"
              value={form.reportDate}
              onChange={(e) => setForm({ ...form, reportDate: e.target.value })}
            />
          </Field>
          <Field label="Laboratory or hospital" htmlFor="edit-lab">
            <Input id="edit-lab" value={form.labName} onChange={(e) => setForm({ ...form, labName: e.target.value })} />
          </Field>
          <Field label="Tags" htmlFor="edit-tags" hint="Separate them with commas.">
            <Input
              id="edit-tags"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              placeholder="e.g. fasting, yearly check-up"
            />
          </Field>
          <Field label="Notes" htmlFor="edit-notes" hint="Clinicians you share this report with can read these.">
            <Textarea
              id="edit-notes"
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </Field>
        </div>
      </Modal>

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete this ${thing}?`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
              Keep it
            </Button>
            <Button variant="danger" onClick={remove} loading={busy}>
              Delete {thing}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-soft">
          <strong className="break-words font-semibold text-ink">{detail.fileName}</strong> will disappear from your
          account, and clinicians will no longer see it. You cannot bring it back from here.
        </p>
      </Modal>
    </AppShell>
  );
};

export default ReportDetail;
