/** Reusable list of reports, as rows or cards, with empty and loading states. */
import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, FileText, Image as ImageIcon, ScanSearch } from 'lucide-react';
import { isScan } from '../services/recordsApi';
import type { RecordSummary } from '../services/recordsApi';
import { formatBytes, formatDate, relativeTime, RECORD_TYPE_LABELS } from '../lib/format';
import { Badge, EmptyState, FindingsBadge, RecordStatusChip, ScanBadge, Skeleton } from './ui';

const typeName = (record: RecordSummary) => RECORD_TYPE_LABELS[record.type] ?? record.type;
const when = (record: RecordSummary) =>
  record.reportDate ? formatDate(record.reportDate) : `added ${relativeTime(record.uploadedAt)}`;
const valuesRead = (n: number) => `${n} value${n === 1 ? '' : 's'} read`;

/** What came of the file: the finding once it is read, its progress until then. */
const Outcome: React.FC<{ record: RecordSummary }> = ({ record }) => {
  if (record.status !== 'DONE') return <RecordStatusChip status={record.status} />;
  if (isScan(record)) return <ScanBadge flagged={record.abnormalCount > 0} />;
  if (record.parameterCount === 0) return <Badge>No values read</Badge>;
  return <FindingsBadge abnormalCount={record.abnormalCount} />;
};

export const ReportRow: React.FC<{ record: RecordSummary; to?: string }> = ({ record, to }) => {
  const Icon = record.mimeType?.includes('pdf') ? FileText : ImageIcon;
  const counted = record.status === 'DONE' && !isScan(record) && record.parameterCount > 0;

  return (
    <Link
      to={to ?? `/reports/${record.id}`}
      className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-sunken sm:px-7"
    >
      <Icon className="hidden h-6 w-6 shrink-0 text-primary-light sm:block" strokeWidth={1.7} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink underline-offset-4 group-hover:underline">
          {record.fileName}
        </p>
        <p className="text-xs text-muted">
          {[typeName(record), when(record), record.labName, counted ? valuesRead(record.parameterCount) : null]
            .filter(Boolean)
            .join(', ')}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 sm:hidden">
          <Outcome record={record} />
        </div>
        {record.tags.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {record.tags.slice(0, 3).map((tag) => (
              <Badge key={tag}>{tag}</Badge>
            ))}
            {record.tags.length > 3 && <span className="text-xs text-muted">+{record.tags.length - 3} more</span>}
          </div>
        )}
      </div>
      <div className="hidden shrink-0 sm:block">
        <Outcome record={record} />
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-faint" aria-hidden="true" />
    </Link>
  );
};

export const ReportCard: React.FC<{ record: RecordSummary; to?: string }> = ({ record, to }) => (
  <Link
    to={to ?? `/reports/${record.id}`}
    className="group flex flex-col rounded-xl bg-sunken p-5 transition-colors hover:bg-primary-soft"
  >
    <p className="text-xs text-muted">
      {typeName(record)}, {when(record)}
    </p>
    <h3 className="mt-1 line-clamp-2 break-words text-base text-ink underline-offset-4 group-hover:underline">
      {record.fileName}
    </h3>
    {record.labName && <p className="mt-0.5 truncate text-xs text-muted">{record.labName}</p>}
    {record.tags.length > 0 && <p className="mt-2 truncate text-xs text-ink-soft">{record.tags.join(', ')}</p>}
    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-5">
      <Outcome record={record} />
      <span className="tabular text-xs text-muted">
        {record.status === 'DONE' && !isScan(record) && record.parameterCount > 0
          ? valuesRead(record.parameterCount)
          : formatBytes(record.fileSize)}
      </span>
    </div>
  </Link>
);

const GRID = 'grid gap-3 px-5 pb-5 pt-2 sm:grid-cols-2 sm:px-7 sm:pb-7 xl:grid-cols-3';

const ReportList: React.FC<{
  records: RecordSummary[];
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  linkPrefix?: string;
  viewMode?: 'list' | 'grid';
}> = ({ records, loading, emptyTitle, emptyDescription, emptyAction, linkPrefix, viewMode = 'list' }) => {
  if (loading) {
    return viewMode === 'grid' ? (
      <div className={GRID}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-40 w-full" />
        ))}
      </div>
    ) : (
      <div>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-2 px-5 py-4 sm:px-7">
            <Skeleton className="h-5 w-56" />
            <Skeleton className="h-4 w-40" />
          </div>
        ))}
      </div>
    );
  }

  if (records.length === 0) {
    return (
      <EmptyState
        icon={ScanSearch}
        title={emptyTitle ?? 'No reports in MedLens yet'}
        description={
          emptyDescription ??
          'Add a lab report. MedLens reads the values and marks anything outside its reference range.'
        }
        action={emptyAction}
      />
    );
  }

  const href = (record: RecordSummary) => (linkPrefix ? `${linkPrefix}/${record.id}` : undefined);

  return viewMode === 'grid' ? (
    <div className={GRID}>
      {records.map((record) => (
        <ReportCard key={record.id} record={record} to={href(record)} />
      ))}
    </div>
  ) : (
    <div className="divide-y divide-line-soft pb-3">
      {records.map((record) => (
        <ReportRow key={record.id} record={record} to={href(record)} />
      ))}
    </div>
  );
};

export default ReportList;
