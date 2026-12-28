import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Copy, Download, RefreshCw } from 'lucide-react';
import { recordsApi } from '../services/recordsApi';
import type { HealthStats, IndicatorsResponse, RecordSummary } from '../services/recordsApi';
import { remindersApi } from '../services/remindersApi';
import type { Reminder } from '../services/remindersApi';
import { usersApi } from '../services/usersApi';
import type { UserProfile } from '../services/usersApi';
import { apiErrorMessage } from '../services/apiClient';
import { MODEL_LINKS } from '../lib/checks';
import { formatDate, relativeTime } from '../lib/format';
import { useToast } from '../context/ToastContext';
import AppShell from '../components/AppShell';
import UploadPanel from '../components/UploadPanel';
import ReportList from '../components/ReportList';
import ActivityLog from '../components/ActivityLog';
import {
  Alert, Badge, Button, IconButton, PageHeader, Panel, PanelHeader, RangeBar, Skeleton, Spinner, StatusChip,
} from '../components/ui';
import still from '../assets/medlens-report.webp';

type LatestReport = NonNullable<HealthStats['latestReport']>;

const PILL_ON_DEEP =
  'pressable inline-flex items-center gap-2 rounded-full bg-on-deep px-6 py-3 text-sm font-semibold text-deep hover:bg-white';

/** The newest report in one line, with one bead for every test that was read. */
const LatestCard: React.FC<{ latest: LatestReport }> = ({ latest }) => {
  const other = Math.max(0, latest.parameterCount - latest.normalCount - latest.abnormalCount);
  const compared = latest.normalCount + latest.abnormalCount;
  const beads = [
    ...Array<'out'>(latest.abnormalCount).fill('out'),
    ...Array<'in'>(latest.normalCount).fill('in'),
    ...Array<'none'>(other).fill('none'),
  ];
  const fill = { out: 'bg-[#ffb4a6]', in: 'bg-[#8fd6c8]', none: 'ring-2 ring-inset ring-on-deep-soft' };
  return (
    <section className="flex h-full flex-col rounded-3xl bg-deep p-6 text-on-deep sm:p-9" aria-label="Latest report">
      <p className="text-sm text-on-deep-soft">
        Latest report, {formatDate(latest.reportDate ?? latest.uploadedAt)}
      </p>
      <p className="mt-3 max-w-[18ch] text-3xl font-semibold tracking-tight xl:text-4xl">
        {compared === 0
          ? 'No value could be compared'
          : `${latest.normalCount} of ${compared} values are in range`}
      </p>
      <div
        className="mt-6 flex flex-wrap gap-2"
        role="img"
        aria-label={`${latest.abnormalCount} outside range, ${latest.normalCount} in range${other ? `, ${other} not compared` : ''}`}
      >
        {beads.map((kind, i) => (
          <span key={i} className={`h-5 w-5 rounded-full ${fill[kind]}`} />
        ))}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-on-deep-soft" aria-hidden="true">
        {(
          [
            ['out', latest.abnormalCount, 'outside range'],
            ['in', latest.normalCount, 'in range'],
            ['none', other, 'not compared'],
          ] as const
        )
          .filter(([, count]) => count > 0)
          .map(([kind, count, label]) => (
            <li key={kind} className="inline-flex items-center gap-2">
              <span className={`h-3 w-3 rounded-full ${fill[kind]}`} /> {count} {label}
            </li>
          ))}
      </ul>
      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 pt-8">
        <Link to={`/reports/${latest.id}`} className={PILL_ON_DEEP}>
          Open the report <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <p className="min-w-0 break-words text-xs text-on-deep-soft">{latest.fileName}</p>
      </div>
    </section>
  );
};

/** First visit: the one thing to do, and the two that can wait. */
const GettingStarted: React.FC<{ profile: UserProfile | null }> = ({ profile }) => {
  const basicsDone = Boolean(profile?.dateOfBirth && profile?.bloodType);
  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <section className="grid overflow-hidden rounded-3xl bg-deep text-on-deep sm:grid-cols-2 lg:col-span-8">
        <div className="p-6 sm:p-9 sm:pr-0">
          <h2 className="text-3xl tracking-tight text-on-deep">Add your first lab report</h2>
          <p className="mt-3 max-w-[38ch] text-sm text-on-deep-soft">
            A PDF or a clear photo of a blood test is enough. MedLens reads the numbers and marks anything outside the
            reference range.
          </p>
          <Link to="/upload" className={`${PILL_ON_DEEP} mt-7`}>
            Add a report <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <img src={still} alt="" className="h-64 w-full self-end object-contain object-bottom sm:h-80 sm:pr-6" />
      </section>
      <section className="rounded-3xl bg-surface p-6 sm:p-7 lg:col-span-4">
        <h2 className="text-lg">When you have a minute</h2>
        <div className="mt-4 space-y-5 text-sm">
          <div>
            <Link to="/profile" className="link">
              {basicsDone ? 'Check your profile' : 'Complete your profile'}
            </Link>
            <p className="mt-0.5 text-xs text-muted">Your sex is used in the anaemia check. Blood group and allergies can go on an emergency card.</p>
          </div>
          <div>
            <Link to="/sharing" className="link">
              Choose who can see your reports
            </Link>
            <p className="mt-0.5 text-xs text-muted">Nobody can until you allow it, and you can stop it any time.</p>
          </div>
        </div>
      </section>
    </div>
  );
};

/** Every prediction model, one tap away. */
const ChecksPanel: React.FC = () => (
  <Panel as="section" className="mt-5">
    <PanelHeader
      title="Check for signs of a disease"
      description="Trained models compare your answers or a scan with people from medical studies, and show what made the difference."
      actions={
        <Link to="/checks" className="link text-xs">
          All health checks
        </Link>
      }
    />
    <ul className="flex flex-wrap gap-2 px-5 pb-6 pt-1 sm:px-7">
      {MODEL_LINKS.map(({ to, label }) => (
        <li key={to}>
          <Link
            to={to}
            className="pressable inline-flex items-center rounded-full bg-primary-soft px-4 py-2 text-sm font-semibold text-primary-ink hover:bg-primary-line"
          >
            {label}
          </Link>
        </li>
      ))}
    </ul>
  </Panel>
);

/** Latest values that published guidelines suggest keeping an eye on. */
const IndicatorsPanel: React.FC<{ data: IndicatorsResponse | null }> = ({ data }) => {
  if (!data || data.reportsConsidered === 0) return null;
  return (
    <Panel>
      <PanelHeader
        title="Worth watching"
        description="Your latest values next to published medical guidelines."
      />
      {data.indicators.length === 0 ? (
        <p className="px-5 text-sm text-ink-soft sm:px-7">
          None of your latest values fall in a band that these guidelines ask people to watch.
        </p>
      ) : (
        <ul className="divide-y divide-line-soft">
          {data.indicators.map((indicator) => (
            <li key={indicator.id} className="px-5 py-5 sm:px-7">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <h3 className="text-base">{indicator.title}</h3>
                <Badge tone={indicator.level === 'DISCUSS' ? 'danger' : 'warning'}>
                  {indicator.level === 'DISCUSS' ? 'Talk to a doctor' : 'Keep an eye on it'}
                </Badge>
              </div>
              <p className="mt-1.5 max-w-[70ch] text-sm text-ink-soft">{indicator.summary}</p>
              <ul className="mt-3 flex flex-wrap gap-2" aria-label="Values behind this">
                {indicator.basis.map((b) => (
                  <li key={`${b.testName}-${b.recordId}`}>
                    <Link
                      to={`/reports/${b.recordId}`}
                      className="pressable inline-flex items-baseline gap-2 rounded-full bg-sunken px-4 py-1.5 text-xs text-ink hover:bg-primary-soft"
                    >
                      {b.testName}
                      <span className="tabular font-semibold">
                        {b.value} {b.unit}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <details className="mt-3 text-xs text-muted">
                <summary className="cursor-pointer font-semibold text-primary-ink">Why this is here</summary>
                <ul className="mt-2 space-y-1 text-ink-soft">
                  {indicator.basis.map((b) => (
                    <li key={`why-${b.testName}-${b.recordId}`}>
                      <span className="font-semibold">{b.testName}</span> ({formatDate(b.date)}): {b.note}
                    </li>
                  ))}
                </ul>
                <p className="mt-2">Guideline: {indicator.source}</p>
              </details>
            </li>
          ))}
        </ul>
      )}
      <p className="max-w-[80ch] px-5 pb-6 pt-3 text-xs text-muted sm:px-7">
        {data.disclaimer} Not assessed: {data.notAssessed.join('; ')}.
      </p>
    </Panel>
  );
};

const Dashboard: React.FC = () => {
  const toast = useToast();
  const [records, setRecords] = useState<RecordSummary[]>([]);
  const [stats, setStats] = useState<HealthStats | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [indicators, setIndicators] = useState<IndicatorsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [activityKey, setActivityKey] = useState(0);
  const [copiedShareCode, setCopiedShareCode] = useState(false);
  const pollRef = useRef<number | null>(null);

  const load = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const [list, overview, me, reminderData, indicatorData] = await Promise.all([
        recordsApi.list({ limit: 5 }),
        recordsApi.stats(),
        usersApi.getProfile(),
        remindersApi.list().catch(() => ({ reminders: [], counts: { open: 0, overdue: 0 } })),
        recordsApi.indicators().catch(() => null),
      ]);
      setIndicators(indicatorData);
      setRecords(list.records);
      setStats(overview);
      setProfile(me);
      setReminders(reminderData.reminders.filter((r) => !r.completed).slice(0, 4));
      setError('');
    } catch (err) {
      setError(apiErrorMessage(err, 'We could not load your dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(true);
  }, [load]);

  // Polling while any record is PENDING or PROCESSING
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
    pollRef.current = window.setInterval(() => load(false), 2000);
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [records, load]);

  const exportSummary = async () => {
    setExporting(true);
    try {
      await recordsApi.downloadSummary();
      toast.success('Summary downloaded', 'The PDF is in your downloads folder.');
    } catch (err) {
      const msg = apiErrorMessage(err, 'The health summary could not be downloaded.');
      setError(msg);
      toast.error('Download failed', msg);
    } finally {
      setExporting(false);
    }
  };

  const copyShareCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedShareCode(true);
      toast.success('Share code copied', 'You can now give it to your doctor.');
      setTimeout(() => setCopiedShareCode(false), 2500);
    } catch {
      toast.error('Could not copy the code', 'Select it and copy it by hand.');
    }
  };

  const latest = stats?.latestReport;
  const flagged = latest?.flagged ?? [];
  const overdue = reminders.filter((r) => r.overdue);

  // What needs a decision or a look from the patient.
  const attention: { key: string; text: string; to: string; action: string }[] = [];

  if ((stats?.pendingConsents ?? 0) > 0) {
    attention.push({
      key: 'consents',
      text: `${stats!.pendingConsents === 1 ? 'A doctor is' : `${stats!.pendingConsents} doctors are`} waiting for you to allow or decline access to your reports`,
      to: '/sharing',
      action: 'Review request',
    });
  }
  if (overdue.length > 0) {
    attention.push({
      key: 'reminders',
      text: `${overdue.length} reminder${overdue.length === 1 ? ' is' : 's are'} overdue`,
      to: '/reminders',
      action: 'See reminders',
    });
  }
  if ((stats?.failedReports ?? 0) > 0) {
    attention.push({
      key: 'failed',
      text: `${stats!.failedReports} report${stats!.failedReports === 1 ? ' was' : 's were'} uploaded but could not be read`,
      to: '/reports?status=FAILED',
      action: 'Try again',
    });
  }

  const isNew = !loading && records.length === 0 && (stats?.totalReports ?? 0) === 0;

  // Greeting by hour
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = profile?.name ? profile.name.split(' ')[0] : 'there';

  return (
    <AppShell>
      <PageHeader
        title={`${greeting}, ${firstName}`}
        description={
          stats?.lastUploadAt
            ? `You last added a report ${relativeTime(stats.lastUploadAt)}. ${stats.totalReports} on file, ${stats.parametersTracked} different tests tracked.`
            : loading
              ? 'Loading your reports…'
              : 'Start by adding a lab report.'
        }
        actions={
          <>
            <Button
              variant="secondary"
              onClick={exportSummary}
              loading={exporting}
              disabled={(stats?.totalReports ?? 0) === 0}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download summary
            </Button>
            <IconButton label="Refresh" onClick={() => load(true)}>
              <RefreshCw className="h-5 w-5" aria-hidden="true" />
            </IconButton>
          </>
        }
      />

      {error && <Alert tone="error" className="mb-6">{error}</Alert>}

      {isNew && (
        <>
          <GettingStarted profile={profile} />
          <ChecksPanel />
        </>
      )}

      {loading && !stats && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Skeleton className="h-80 rounded-3xl lg:col-span-7" />
          <Skeleton className="h-80 rounded-3xl lg:col-span-5" />
        </div>
      )}

      {stats && !isNew && (
        <>
          {stats.processingReports > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-sky px-5 py-4 text-sm text-sky-ink" role="status">
              <Spinner className="h-5 w-5" />
              <p className="min-w-0 flex-1">
                <span className="font-semibold">
                  MedLens is reading {stats.processingReports} report{stats.processingReports === 1 ? '' : 's'}.
                </span>{' '}
                This page updates by itself.
              </p>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7">
              {latest ? (
                <LatestCard latest={latest} />
              ) : (
                <section className="flex h-full flex-col justify-center rounded-3xl bg-deep p-6 text-on-deep sm:p-9">
                  <h2 className="text-2xl text-on-deep">No lab values read yet</h2>
                  <p className="mt-2 max-w-[44ch] text-sm text-on-deep-soft">
                    Once MedLens has read a blood test, its result appears here.
                  </p>
                </section>
              )}
            </div>

            <section className="flex flex-col rounded-3xl bg-sky p-6 text-sky-ink sm:p-8 lg:col-span-5">
              <h2 className="text-xl text-sky-ink">
                {attention.length > 0 ? 'Waiting for you' : 'Nothing is waiting for you'}
              </h2>
              {attention.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {attention.map((item) => (
                    <li key={item.key}>
                      <Link
                        to={item.to}
                        className="group flex items-center justify-between gap-4 rounded-xl bg-surface p-4 text-sm text-ink"
                      >
                        <span>
                          {item.text}
                          <span className="mt-0.5 block font-semibold text-primary-ink underline-offset-4 group-hover:underline">
                            {item.action}
                          </span>
                        </span>
                        <ArrowRight className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm">No access requests, overdue reminders or unread files.</p>
              )}

              <div className="mt-auto pt-6">
                <p className="text-sm">
                  {stats.activeConsents === 0
                    ? 'No clinician can see your reports.'
                    : `${stats.activeConsents} clinician${stats.activeConsents === 1 ? '' : 's'} can see reports you shared.`}{' '}
                  <Link to="/sharing" className="font-semibold underline decoration-2 underline-offset-4">
                    Manage sharing
                  </Link>
                </p>
                {profile?.shareCode && (
                  <div className="mt-4">
                    <p className="text-xs">Your share code, to give to a doctor</p>
                    <div className="mt-1 flex items-center gap-1">
                      <code className="tabular font-sans text-xl font-semibold tracking-wide">{profile.shareCode}</code>
                      <IconButton
                        label="Copy share code"
                        onClick={() => copyShareCode(profile.shareCode!)}
                        className="text-sky-ink"
                      >
                        {copiedShareCode ? (
                          <Check className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <Copy className="h-5 w-5" aria-hidden="true" />
                        )}
                      </IconButton>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>

          <ChecksPanel />

          <div className="mt-5 grid gap-5 xl:grid-cols-12 xl:items-start">
            <div className="min-w-0 space-y-5 xl:col-span-8">
              {latest && flagged.length > 0 && (
                <Panel>
                  <PanelHeader
                    title="Outside the reference range"
                    description="From your latest report. Outside the range does not always mean something is wrong."
                  />
                  <ul className="divide-y divide-line-soft">
                    {flagged.slice(0, 6).map((item) => (
                      <li
                        key={item.key}
                        className="grid items-center gap-x-6 gap-y-2 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:px-7"
                      >
                        <div className="min-w-0">
                          <h3 className="break-words text-base">{item.testName}</h3>
                          <p className="text-xs text-muted">Range {item.referenceRange}</p>
                        </div>
                        <RangeBar
                          compact
                          className="order-last sm:order-none"
                          value={item.value}
                          low={item.referenceLow ?? null}
                          high={item.referenceHigh ?? null}
                          status={item.status}
                          unit={item.unit}
                        />
                        <div className="flex items-center gap-3 sm:w-44 sm:justify-end">
                          <p className="tabular whitespace-nowrap text-lg font-semibold text-ink">
                            {item.value} <span className="text-xs font-normal text-muted">{item.unit}</span>
                          </p>
                          <StatusChip status={item.status} />
                        </div>
                      </li>
                    ))}
                  </ul>
                  <p className="px-5 pb-6 pt-2 text-xs text-muted sm:px-7">
                    {flagged.length > 6 && `Showing 6 of ${flagged.length}. `}
                    <Link to={`/reports/${latest.id}`} className="link">
                      Read what these mean
                    </Link>
                  </p>
                </Panel>
              )}

              <IndicatorsPanel data={indicators} />

              <Panel className="overflow-hidden">
                <PanelHeader
                  title="Recent in MedLens"
                  actions={
                    <Link to="/reports" className="link text-xs">
                      See all {stats.totalReports}
                    </Link>
                  }
                />
                <ReportList
                  records={records}
                  loading={loading && records.length === 0}
                  emptyDescription="Add a report and MedLens will read it."
                />
              </Panel>
            </div>

            <div className="min-w-0 space-y-5 xl:col-span-4">
              <Panel>
                <PanelHeader title="Add to MedLens" />
                <UploadPanel
                  compact
                  onUploaded={() => {
                    load(false);
                    setActivityKey((key) => key + 1);
                    toast.success('Report added', 'MedLens is reading it now.');
                  }}
                />
              </Panel>

              <Panel>
                <PanelHeader
                  title="Reminders"
                  actions={
                    <Link to="/reminders" className="link text-xs">
                      See all
                    </Link>
                  }
                />
                {reminders.length === 0 ? (
                  <p className="px-5 pb-6 text-sm text-muted sm:px-7">No reminders set.</p>
                ) : (
                  <ul className="divide-y divide-line-soft pb-3">
                    {reminders.map((reminder) => (
                      <li key={reminder.id} className="px-5 py-3 sm:px-7">
                        <p className="text-sm font-semibold text-ink">{reminder.title}</p>
                        <p className={`text-xs ${reminder.overdue ? 'font-semibold text-high' : 'text-muted'}`}>
                          {reminder.overdue ? 'Overdue since ' : 'Due '}
                          {formatDate(reminder.dueAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          </div>
        </>
      )}

      <div className="mt-5">
        <ActivityLog refreshKey={activityKey + records.length} limit={8} columns={2} />
      </div>
    </AppShell>
  );
};

export default Dashboard;
