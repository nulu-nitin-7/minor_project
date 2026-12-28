import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Inbox, QrCode, RefreshCw, ShieldCheck, ShieldX } from 'lucide-react';
import { consentApi } from '../services/consentApi';
import type { Consent, DoctorSummary } from '../services/consentApi';
import { shareApi } from '../services/shareApi';
import type { ShareSession } from '../services/shareApi';
import { usersApi } from '../services/usersApi';
import type { UserProfile } from '../services/usersApi';
import { apiErrorMessage } from '../services/apiClient';
import { formatDateTime, relativeTime } from '../lib/format';
import AppShell from '../components/AppShell';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  Panel,
  PanelHeader,
  PageHeader,
  PageLoader,
  Select,
  StatusBadge,
  Tabs,
} from '../components/ui';

type TabKey = 'access' | 'requests' | 'qr' | 'history';

const DURATIONS = [
  { value: 24, label: '24 hours' },
  { value: 72, label: '3 days' },
  { value: 168, label: '7 days' },
  { value: 720, label: '30 days' },
];

/** Copyable code with confirmation. The value stays selectable if the clipboard is blocked. */
const CopyField: React.FC<{ value: string; label: string; large?: boolean }> = ({ value, label, large }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be blocked; value remains selectable
    }
  };
  return (
    <div className="min-w-0">
      <p className="text-xs">{label}</p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <code className={`tabular min-w-0 break-all font-sans font-semibold ${large ? 'text-2xl tracking-wide' : 'text-sm'}`}>
          {value}
        </code>
        <button
          type="button"
          onClick={copy}
          className="pressable inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs font-semibold text-primary-ink hover:underline"
        >
          {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
};

const ConsentRow: React.FC<{
  consent: Consent;
  onDecide: (id: string, action: 'approve' | 'reject' | 'revoke', duration?: number) => void;
  busyId: string | null;
}> = ({ consent, onDecide, busyId }) => {
  const doctor = consent.doctor;
  const busy = busyId === consent.id;
  const [duration, setDuration] = useState(72);
  const about = [doctor?.specialization, doctor?.clinicName, doctor?.city].filter(Boolean).join(', ');

  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 px-5 py-5 sm:px-7">
      <div className="min-w-0 flex-1 basis-72">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="text-base">{doctor?.name ?? 'Clinician'}</h3>
          <StatusBadge kind="consent" status={consent.active ? 'ACTIVE' : consent.status} />
        </div>
        <p className="text-sm text-muted">
          {about || 'Clinician'}
          {doctor?.registrationNumber && `, licence ${doctor.registrationNumber}`}
        </p>
        {consent.purpose && <p className="mt-2 max-w-[60ch] text-sm text-ink-soft">Reason given: {consent.purpose}</p>}
        <p className="mt-2 text-xs text-muted">
          {consent.active && (
            <span className="block text-sm font-semibold text-ink">Can read until {formatDateTime(consent.expiresAt)}</span>
          )}
          {consent.requestedBy === 'PATIENT' ? 'You gave access' : 'Asked for access'} {relativeTime(consent.createdAt)}
          {consent.origin === 'QR' && ' with a QR code'}.
          {consent.lastAccessedAt &&
            ` Last opened ${relativeTime(consent.lastAccessedAt)}, ${consent.accessCount} time${consent.accessCount === 1 ? '' : 's'} in total.`}
          {consent.revokedAt && ` You ended it ${relativeTime(consent.revokedAt)}.`}
        </p>
      </div>

      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        {consent.status === 'PENDING' && (
          <>
            <div className="w-full sm:w-36">
              <Select value={duration} onChange={(e) => setDuration(Number(e.target.value))} aria-label="Allow for">
                {DURATIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
            <Button onClick={() => onDecide(consent.id, 'approve', duration)} loading={busy}>
              Approve
            </Button>
            <Button variant="secondary" onClick={() => onDecide(consent.id, 'reject')} disabled={busy}>
              Decline
            </Button>
          </>
        )}
        {consent.active && (
          <Button variant="danger" onClick={() => onDecide(consent.id, 'revoke')} loading={busy}>
            End access
          </Button>
        )}
      </div>
    </li>
  );
};

const Sharing: React.FC = () => {
  const [tab, setTab] = useState<TabKey>('access');
  const [consents, setConsents] = useState<Consent[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [sessions, setSessions] = useState<ShareSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Grant flow
  const [granting, setGranting] = useState(false);
  const [directory, setDirectory] = useState<DoctorSummary[]>([]);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<DoctorSummary | null>(null);
  const [grantDuration, setGrantDuration] = useState(72);
  const [grantBusy, setGrantBusy] = useState(false);

  // QR flow
  const [qr, setQr] = useState<{ session: ShareSession; qrDataUrl: string } | null>(null);
  const [qrBusy, setQrBusy] = useState(false);
  const [qrMinutes, setQrMinutes] = useState(15);
  const [qrDuration, setQrDuration] = useState(72);

  const load = useCallback(async () => {
    try {
      const [consentData, me, sessionData] = await Promise.all([
        consentApi.list(),
        usersApi.getProfile(),
        shareApi.list().catch(() => [] as ShareSession[]),
      ]);
      setConsents(consentData.consents);
      setProfile(me);
      setSessions(sessionData);
      setError('');
    } catch (err) {
      setError(apiErrorMessage(err, 'We could not load your sharing settings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!granting) return;
    const timer = setTimeout(() => {
      consentApi.directory(query || undefined).then(setDirectory).catch(() => setDirectory([]));
    }, query ? 250 : 0);
    return () => clearTimeout(timer);
  }, [granting, query]);

  const decide = async (id: string, action: 'approve' | 'reject' | 'revoke', duration?: number) => {
    setBusyId(id);
    setError('');
    try {
      const response =
        action === 'approve'
          ? await consentApi.approve(id, duration)
          : action === 'reject'
            ? await consentApi.reject(id)
            : await consentApi.revoke(id);
      setNotice(response?.message ?? 'Saved.');
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, 'That request could not be updated.'));
    } finally {
      setBusyId(null);
    }
  };

  const grant = async () => {
    if (!chosen) return;
    setGrantBusy(true);
    setError('');
    try {
      const response = await consentApi.grant({ doctorId: chosen.id, durationHours: grantDuration });
      setNotice(response?.message ?? 'Access given.');
      setGranting(false);
      setChosen(null);
      setQuery('');
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, 'We could not give access.'));
    } finally {
      setGrantBusy(false);
    }
  };

  const createQr = async () => {
    setQrBusy(true);
    setError('');
    try {
      setQr(await shareApi.create({ expiresInMinutes: qrMinutes, grantDurationHrs: qrDuration }));
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, 'The share code could not be created.'));
    } finally {
      setQrBusy(false);
    }
  };

  const revokeSession = async (id: string) => {
    try {
      await shareApi.revoke(id);
      setQr(null);
      setNotice('That code is cancelled and no longer works.');
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, 'That code could not be cancelled.'));
    }
  };

  const rotateCode = async () => {
    try {
      const next = await usersApi.rotateShareCode();
      setProfile((current) => (current ? { ...current, shareCode: next } : current));
      setNotice('You have a new share code. The old one no longer works.');
    } catch (err) {
      setError(apiErrorMessage(err, 'A new share code could not be issued.'));
    }
  };

  if (loading) {
    return (
      <AppShell>
        <PageLoader label="Loading who has access" />
      </AppShell>
    );
  }

  const active = consents.filter((c) => c.active);
  const pending = consents.filter((c) => c.status === 'PENDING');
  const past = consents.filter((c) => !c.active && c.status !== 'PENDING');
  const rows = (list: Consent[]) => (
    <ul className="divide-y divide-line-soft pb-2">
      {list.map((consent) => (
        <ConsentRow key={consent.id} consent={consent} onDecide={decide} busyId={busyId} />
      ))}
    </ul>
  );

  return (
    <AppShell>
      <PageHeader
        title="Sharing"
        description="You decide which doctors can read your reports, and for how long. You can stop it at any time."
        actions={<Button onClick={() => setGranting(true)}>Give a doctor access</Button>}
      />

      {error && <Alert tone="error" className="mb-4" onDismiss={() => setError('')}>{error}</Alert>}
      {notice && <Alert tone="success" className="mb-4" onDismiss={() => setNotice('')}>{notice}</Alert>}

      <Tabs<TabKey>
        value={tab}
        onChange={setTab}
        className="mb-5"
        tabs={[
          { value: 'access', label: 'Has access', count: active.length },
          { value: 'requests', label: 'Requests', count: pending.length },
          { value: 'qr', label: 'Share in person' },
          { value: 'history', label: 'Ended', count: past.length },
        ]}
      />

      {tab === 'access' && (
        <Panel className="overflow-hidden">
          {active.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No doctor can see your reports"
              description="Only you can. You can give a doctor access for a set time, and end it whenever you like."
              action={<Button onClick={() => setGranting(true)}>Give a doctor access</Button>}
            />
          ) : (
            <>
              <PanelHeader
                title="Can read your reports now"
                description="They can read reports, but not change or delete them."
              />
              {rows(active)}
            </>
          )}
        </Panel>
      )}

      {tab === 'requests' && (
        <div className="space-y-5">
          <Panel className="overflow-hidden">
            {pending.length === 0 ? (
              <EmptyState
                compact
                icon={Inbox}
                title="No requests"
                description="When a doctor enters your share code, their request appears here for you to approve or decline."
              />
            ) : (
              <>
                <PanelHeader
                  title="Doctors asking for access"
                  description="They cannot see anything until you approve."
                />
                {rows(pending)}
              </>
            )}
          </Panel>

          {profile?.shareCode && (
            <section className="rounded-2xl bg-sky p-6 text-sky-ink sm:p-8">
              <CopyField large value={profile.shareCode} label="Your share code" />
              <p className="mt-2 max-w-[60ch] text-sm">
                Give this code to a doctor or a clinic so they can ask for access. It does not show them your email
                address or any report.
              </p>
              <Button variant="secondary" size="sm" onClick={rotateCode} className="mt-4">
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Get a new code
              </Button>
            </section>
          )}
        </div>
      )}

      {tab === 'qr' && (
        <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
          <Panel className="lg:col-span-7">
            <PanelHeader
              title="Let a doctor scan a code"
              description="For when you are with the doctor. The code works once and holds no medical data."
            />
            <div className="px-5 pb-6 sm:px-7 sm:pb-7">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Code works for" htmlFor="qr-minutes">
                  <Select id="qr-minutes" value={qrMinutes} onChange={(e) => setQrMinutes(Number(e.target.value))}>
                    <option value={5}>5 minutes</option>
                    <option value={15}>15 minutes</option>
                    <option value={60}>1 hour</option>
                  </Select>
                </Field>
                <Field label="Doctor can read for" htmlFor="qr-duration">
                  <Select id="qr-duration" value={qrDuration} onChange={(e) => setQrDuration(Number(e.target.value))}>
                    {DURATIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Button onClick={createQr} loading={qrBusy} className="mt-5">
                <QrCode className="h-5 w-5" aria-hidden="true" />
                {qr ? 'Make another code' : 'Make a QR code'}
              </Button>

              {qr && (
                <div className="animate-in mt-6 flex flex-col gap-6 rounded-2xl bg-sunken p-5 sm:flex-row sm:items-center sm:p-6">
                  <img
                    src={qr.qrDataUrl}
                    alt="QR code for the doctor to scan"
                    className="h-52 w-52 shrink-0 rounded-xl bg-white p-3"
                  />
                  <div className="min-w-0 space-y-3">
                    <div>
                      <h3 className="text-lg">Ask the doctor to scan this</h3>
                      <p className="text-sm text-muted">
                        Works until {formatDateTime(qr.session.expiresAt)}, then gives {qr.session.grantDurationHrs} hours
                        of access.
                      </p>
                    </div>
                    <CopyField value={qr.session.token} label="Or type this code" />
                    <Button variant="danger" size="sm" onClick={() => revokeSession(qr.session.id)}>
                      Cancel this code
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </Panel>

          <Panel className="overflow-hidden lg:col-span-5">
            <PanelHeader title="Recent codes" />
            {sessions.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-muted sm:px-7">You have not made any yet.</p>
            ) : (
              <ul className="divide-y divide-line-soft pb-3">
                {sessions.map((session) => (
                  <li key={session.id} className="flex items-center gap-3 px-5 py-3 sm:px-7">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-ink">Made {relativeTime(session.createdAt)}</p>
                      {session.claimedBy && (
                        <p className="text-xs text-muted">
                          Used by {session.claimedBy.name} {relativeTime(session.claimedAt!)}
                        </p>
                      )}
                    </div>
                    <StatusBadge kind="share" status={session.status} />
                    {session.status === 'ACTIVE' && (
                      <Button size="sm" variant="ghost" onClick={() => revokeSession(session.id)}>
                        Cancel
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}

      {tab === 'history' && (
        <Panel className="overflow-hidden">
          {past.length === 0 ? (
            <EmptyState
              compact
              icon={ShieldX}
              title="Nothing here yet"
              description="Access that has expired, or that you declined or ended, is listed here."
            />
          ) : (
            <>
              <PanelHeader title="Expired, declined or ended" />
              {rows(past)}
            </>
          )}
        </Panel>
      )}

      <Modal
        open={granting}
        onClose={() => setGranting(false)}
        title="Give a doctor access"
        description="They can read your reports until the time runs out or you end it."
        footer={
          <>
            <Button variant="ghost" onClick={() => setGranting(false)}>
              Cancel
            </Button>
            <Button onClick={grant} loading={grantBusy} disabled={!chosen}>
              Give access
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <Field label="Find a doctor" htmlFor="doctor-search">
            <Input
              id="doctor-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, clinic or city"
            />
          </Field>

          <div className="max-h-60 space-y-2 overflow-y-auto p-0.5">
            {directory.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No doctor matches that.</p>
            ) : (
              directory.map((doctor) => {
                const selected = chosen?.id === doctor.id;
                const alreadyActive = doctor.existingStatus === 'ACTIVE';
                return (
                  <button
                    key={doctor.id}
                    type="button"
                    disabled={alreadyActive}
                    aria-pressed={selected}
                    onClick={() => setChosen(doctor)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl p-4 text-left transition-colors ${
                      selected
                        ? 'cursor-pointer bg-primary-soft ring-2 ring-inset ring-primary'
                        : alreadyActive
                          ? 'cursor-not-allowed bg-sunken'
                          : 'cursor-pointer bg-sunken hover:bg-primary-soft'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-ink">{doctor.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {[doctor.specialization, doctor.clinicName, doctor.city].filter(Boolean).join(', ') || 'Doctor'}
                      </span>
                    </span>
                    {alreadyActive && <Badge tone="success">Has access</Badge>}
                  </button>
                );
              })
            )}
          </div>

          <Field label="For how long" htmlFor="grant-duration">
            <Select id="grant-duration" value={grantDuration} onChange={(e) => setGrantDuration(Number(e.target.value))}>
              {DURATIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Modal>
    </AppShell>
  );
};

export default Sharing;
