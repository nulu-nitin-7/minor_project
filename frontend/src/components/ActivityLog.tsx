/**
 * The patient's access history.
 *
 * Because the audit trail records both who acted and whose data it concerned,
 * this shows clinician access to the patient's records too — not only what the
 * patient did themselves. That is what makes the audit meaningful.
 */
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Download, Eye, FileUp, HeartPulse, MessageSquareText, PencilLine, QrCode, RefreshCw, ScrollText,
  Share2, ShieldCheck, ShieldX, Trash2, UserCog,
} from 'lucide-react';
import { recordsApi } from '../services/recordsApi';
import type { ActivityEntry } from '../services/recordsApi';
import { relativeTime } from '../lib/format';
import { Badge, Panel, PanelHeader, Skeleton } from './ui';

export const ACTION_META: Record<string, { label: string; icon: React.ElementType }> = {
  UPLOAD_RECORD: { label: 'uploaded', icon: FileUp },
  VIEW_RECORD_DETAILS: { label: 'opened', icon: Eye },
  DOWNLOAD_RECORD_FILE: { label: 'downloaded', icon: Download },
  VIEW_SCAN_HEATMAP: { label: 'viewed the heatmap of', icon: Eye },
  UPDATE_RECORD: { label: 'edited the details of', icon: PencilLine },
  DELETE_RECORD: { label: 'deleted', icon: Trash2 },
  REPROCESS_RECORD: { label: 'read again', icon: RefreshCw },
  VIEW_PATIENT_SUMMARY: { label: 'opened the patient summary', icon: Eye },
  EXPORT_HEALTH_SUMMARY: { label: 'downloaded a health summary', icon: Download },
  CONSENT_REQUESTED: { label: 'requested access to this record', icon: ShieldCheck },
  CONSENT_APPROVED: { label: 'approved a clinician’s access', icon: ShieldCheck },
  CONSENT_REJECTED: { label: 'declined a clinician’s request', icon: ShieldX },
  CONSENT_REVOKED: { label: 'ended a clinician’s access', icon: ShieldX },
  CONSENT_GRANTED: { label: 'gave a clinician access', icon: Share2 },
  SHARE_SESSION_CREATED: { label: 'created a share code', icon: QrCode },
  SHARE_SESSION_REVOKED: { label: 'cancelled a share code', icon: QrCode },
  SHARE_SESSION_REDEEMED: { label: 'used a share code to connect', icon: QrCode },
  UPDATE_PROFILE: { label: 'updated the profile', icon: UserCog },
  EMERGENCY_CARD_GENERATED: { label: 'generated an emergency card', icon: QrCode },
  ASSISTANT_QUERY: { label: 'asked the health assistant', icon: MessageSquareText },
  HEALTH_CHECK_SAVED: { label: 'kept the result of a health check', icon: HeartPulse },
  HEALTH_CHECK_DELETED: { label: 'deleted the result of a health check', icon: Trash2 },
};

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export const ActivityRow: React.FC<{
  entry: ActivityEntry;
  /** Show the clock time instead of "x min ago" (used under a day heading). */
  showTime?: boolean;
  /** Identical consecutive events folded into this row: how many, and when the first happened. */
  repeat?: { count: number; firstAt: string };
}> = ({ entry, showTime = false, repeat }) => {
  const meta = ACTION_META[entry.action] ?? {
    label: entry.action.toLowerCase().replace(/_/g, ' '),
    icon: ScrollText,
  };
  const Icon = meta.icon;
  return (
    <li className={`flex gap-3.5 px-5 py-3 sm:px-7 ${entry.byMe ? '' : 'bg-primary-soft/50'}`}>
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${entry.byMe ? 'text-faint' : 'text-primary'}`} strokeWidth={1.8} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-ink">
          <span className="font-semibold">{entry.byMe ? 'You' : entry.actor.name}</span>{' '}
          <span className="text-ink-soft">{meta.label}</span>{' '}
          {entry.fileName ? (
            entry.recordId && !entry.recordDeleted ? (
              <Link to={`/reports/${entry.recordId}`} className="font-semibold text-primary-ink hover:underline">
                {entry.fileName}
              </Link>
            ) : (
              <span className="text-muted">{entry.fileName}</span>
            )
          ) : null}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted tabular" title={new Date(entry.timestamp).toLocaleString()}>
            {showTime
              ? repeat && repeat.count > 1
                ? `${repeat.count} times, ${clock(repeat.firstAt) === clock(entry.timestamp) ? clock(entry.timestamp) : `${clock(repeat.firstAt)} to ${clock(entry.timestamp)}`}`
                : clock(entry.timestamp)
              : relativeTime(entry.timestamp)}
          </span>
          {!entry.byMe && (
            <Badge tone="primary">{entry.actor.role === 'DOCTOR' ? 'Clinician' : entry.actor.role}</Badge>
          )}
        </div>
      </div>
    </li>
  );
};

const ActivityLog: React.FC<{ refreshKey?: number; limit?: number; columns?: 1 | 2 }> = ({
  refreshKey = 0,
  limit = 8,
  columns = 1,
}) => {
  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    recordsApi
      .activity(limit)
      .then((data) => active && setEntries(data))
      .catch(() => active && setEntries([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [refreshKey, limit]);

  return (
    <Panel>
      <PanelHeader
        title="Access history"
        description="Who opened, changed or shared your reports."
        actions={
          <Link to="/activity" className="link text-xs">
            See all
          </Link>
        }
      />
      {loading ? (
        <div className="space-y-3 px-5 pb-6 sm:px-7">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <p className="px-5 pb-6 text-sm text-muted sm:px-7">Nothing has happened yet.</p>
      ) : columns === 2 ? (
        <ul className="grid pb-4 md:grid-cols-2">
          {entries.map((entry) => (
            <ActivityRow key={entry.id} entry={entry} />
          ))}
        </ul>
      ) : (
        <ul className="pb-4">
          {entries.map((entry) => (
            <ActivityRow key={entry.id} entry={entry} />
          ))}
        </ul>
      )}
    </Panel>
  );
};

export default ActivityLog;
