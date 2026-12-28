/** Drag-and-drop upload (one or several files) with client-side validation and progress. */
import React, { useCallback, useRef, useState } from 'react';
import { FileText, FileUp, Image as ImageIcon, X } from 'lucide-react';
import { recordsApi, SCAN_TYPES } from '../services/recordsApi';
import type { RecordSummary } from '../services/recordsApi';
import { apiErrorMessage } from '../services/apiClient';
import { SCAN_MODELS } from '../lib/checks';
import { formatBytes, RECORD_TYPE_LABELS } from '../lib/format';
import { Alert, Button, Field, Input, Select } from './ui';

const PICTURES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/tiff'];
const DOCUMENTS = ['application/pdf', ...PICTURES];
const MAX_MB = 25;
const MAX_FILES = 10;

type QueueItem = { id: number; file: File; state: 'ready' | 'uploading' | 'done' | 'failed'; message?: string };
let nextQueueId = 1;

const problemWith = (candidate: File, accepted: string[]): string => {
  if (!accepted.includes(candidate.type)) {
    return accepted === PICTURES
      ? 'A scan must be a picture. Upload a JPEG, PNG, WebP or TIFF.'
      : 'That file type is not supported. Upload a PDF, JPEG, PNG, WebP or TIFF.';
  }
  if (candidate.size > MAX_MB * 1024 * 1024) {
    return `That file is ${formatBytes(candidate.size)}. The maximum is ${MAX_MB} MB.`;
  }
  if (candidate.size === 0) return 'That file appears to be empty.';
  return '';
};

const UploadPanel: React.FC<{
  onUploaded: (uploaded: RecordSummary[]) => void;
  compact?: boolean;
  /** Fixes the record type to one kind of scan. Only pictures are accepted then, and no details are asked for. */
  scanType?: string;
}> = ({ onUploaded, compact, scanType }) => {
  const accepted = scanType ? PICTURES : DOCUMENTS;
  const inputRef = useRef<HTMLInputElement>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [chosenType, setChosenType] = useState('BLOOD_TEST');
  const type = scanType ?? chosenType;
  const [tags, setTags] = useState('');
  const [labName, setLabName] = useState('');
  const [reportDate, setReportDate] = useState('');
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const choose = useCallback((candidates: FileList | File[] | null | undefined) => {
    const incoming = Array.from(candidates ?? []);
    if (incoming.length === 0) return;
    const problems: string[] = [];
    setQueue((current) => {
      const room = MAX_FILES - current.length;
      const added: QueueItem[] = [];
      for (const candidate of incoming) {
        const problem = problemWith(candidate, accepted);
        if (problem) {
          problems.push(`${candidate.name}: ${problem}`);
        } else if (added.length >= room) {
          problems.push(`${candidate.name}: at most ${MAX_FILES} files can be queued at once.`);
        } else {
          added.push({ id: nextQueueId++, file: candidate, state: 'ready' });
        }
      }
      return [...current, ...added];
    });
    setError(problems.join(' '));
    if (inputRef.current) inputRef.current.value = '';
  }, [accepted]);

  const scan = SCAN_TYPES.includes(type);
  const scanName = scan ? (RECORD_TYPE_LABELS[type] ?? '').replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()) : '';

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const pending = queue.filter((item) => item.state === 'ready' || item.state === 'failed');
    if (pending.length === 0) return;
    if (scan && pending.some((item) => item.file.type === 'application/pdf')) {
      setError('A scan must be an image. Remove the PDF, or choose a different record type.');
      return;
    }
    setBusy(true);
    setError('');
    const uploaded: RecordSummary[] = [];
    for (const item of pending) {
      setProgress(0);
      setQueue((q) => q.map((x) => (x.id === item.id ? { ...x, state: 'uploading', message: undefined } : x)));
      try {
        const { record } = await recordsApi.upload(item.file, type, tags, setProgress, {
          labName: labName.trim() || undefined,
          reportDate: reportDate || undefined,
        });
        uploaded.push(record);
        setQueue((q) => q.map((x) => (x.id === item.id ? { ...x, state: 'done' } : x)));
      } catch (err) {
        const message = apiErrorMessage(err, 'The upload failed. Please try again.');
        setQueue((q) => q.map((x) => (x.id === item.id ? { ...x, state: 'failed', message } : x)));
      }
    }
    setProgress(0);
    setBusy(false);
    if (uploaded.length > 0) {
      setQueue((q) => q.filter((x) => x.state !== 'done'));
      onUploaded(uploaded);
    }
  };

  const remove = (id: number) => setQueue((q) => q.filter((x) => x.id !== id));
  const waiting = queue.filter((item) => item.state === 'ready' || item.state === 'failed').length;

  return (
    <form onSubmit={submit} className="space-y-6 px-5 pb-6 pt-2 sm:px-7 sm:pb-7">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          choose(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        role="button"
        tabIndex={0}
        aria-label={scanType ? 'Choose a scan picture to upload' : 'Choose reports to upload'}
        className={`relative cursor-pointer rounded-2xl border-2 border-dashed px-5 text-center transition-colors ${
          compact ? 'py-7' : 'py-12'
        } ${
          dragging ? 'border-primary bg-primary-soft' : 'border-line-strong bg-sunken hover:border-primary hover:bg-primary-soft'
        }`}
      >
        <input
          id="record-upload-input"
          ref={inputRef}
          type="file"
          className="sr-only"
          accept={accepted.join(',')}
          multiple
          onChange={(e) => choose(e.target.files)}
        />
        <FileUp className="mx-auto h-9 w-9 text-primary" strokeWidth={1.6} aria-hidden="true" />
        <p className={`mt-3 font-semibold text-ink ${compact ? 'text-base' : 'text-lg'}`}>
          Drop a file here, or <span className="link">choose one</span>
        </p>
        <p className="mx-auto mt-1 max-w-[44ch] text-xs text-muted">
          {scanType ? 'A picture, not a PDF, up to' : 'PDF, photo or scan, up to'} {MAX_MB} MB each and{' '}
          {MAX_FILES} at a time.
        </p>
      </div>

      {queue.length > 0 && (
        <ul className="space-y-2" aria-label="Files waiting to upload">
          {queue.map((item) => {
            const Icon = item.file.type === 'application/pdf' ? FileText : ImageIcon;
            return (
              <li key={item.id} className="flex items-center gap-3 rounded-xl bg-sunken py-2.5 pl-4 pr-2">
                <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{item.file.name}</p>
                  <p
                    role={item.state === 'failed' ? 'alert' : undefined}
                    aria-live={item.state === 'uploading' ? 'polite' : undefined}
                    className={`text-xs ${item.state === 'failed' ? 'font-semibold text-high' : 'text-muted'}`}
                  >
                    {item.state === 'uploading'
                      ? 'Uploading…'
                      : item.state === 'failed'
                        ? item.message ?? 'Upload failed'
                        : item.state === 'done'
                          ? 'Uploaded'
                          : formatBytes(item.file.size)}
                  </p>
                </div>
                {item.state !== 'uploading' && item.state !== 'done' && (
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    className="pressable grid h-10 w-10 cursor-pointer place-items-center rounded-full text-muted hover:bg-surface hover:text-ink"
                    aria-label={`Remove ${item.file.name}`}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!scanType && (
        <div className={`grid gap-5 ${compact ? '' : 'sm:grid-cols-2'}`}>
          <Field label="Record type" htmlFor="record-type">
            <Select id="record-type" value={type} onChange={(e) => setChosenType(e.target.value)}>
              {Object.entries(RECORD_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          {!compact && (
            <>
              <Field label="Date on the report" htmlFor="record-date" hint="Leave empty if you are not sure.">
                <Input
                  id="record-date"
                  type="date"
                  value={reportDate}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setReportDate(e.target.value)}
                />
              </Field>
              <Field label="Laboratory or hospital" htmlFor="record-lab" hint="Optional">
                <Input id="record-lab" value={labName} onChange={(e) => setLabName(e.target.value)} />
              </Field>
              <Field label="Tags" htmlFor="record-tags" hint="Optional. Separate them with commas.">
                <Input
                  id="record-tags"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="e.g. fasting, yearly check-up"
                />
              </Field>
            </>
          )}
        </div>
      )}

      {scan && (
        <Alert tone="info" title={`Upload only ${scanName} images`}>
          {SCAN_MODELS[type]?.only ?? 'The model was made for these, so any other picture gives a meaningless result.'}
        </Alert>
      )}

      {busy && progress > 0 && (
        <div>
          <div className="flex justify-between text-xs font-semibold text-ink-soft">
            <span>{progress < 100 ? 'Uploading…' : 'Saving…'}</span>
            <span className="tabular">{progress}%</span>
          </div>
          <div
            className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-primary-soft"
            role="progressbar"
            aria-label="Upload progress"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {error && <Alert tone="error">{error}</Alert>}

      <Button type="submit" size={compact ? 'md' : 'lg'} disabled={waiting === 0} loading={busy} className="w-full">
        {busy
          ? 'Uploading…'
          : waiting > 1
            ? `Upload and read ${waiting} files`
            : scan
              ? 'Upload and score scan'
              : 'Upload and read report'}
      </Button>
    </form>
  );
};

export default UploadPanel;
