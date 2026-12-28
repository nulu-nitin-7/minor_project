import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Inbox } from 'lucide-react';
import { consentApi } from '../../services/consentApi';
import type { Consent } from '../../services/consentApi';
import { apiErrorMessage } from '../../services/apiClient';
import { formatDateTime, relativeTime } from '../../lib/format';
import AppShell from '../../components/AppShell';
import {
  Alert, Badge, Button, EmptyState, Panel, PanelHeader, PageHeader, PageLoader,
} from '../../components/ui';

const STATUS_TONE: Record<string, 'success' | 'warning' | 'danger' | 'neutral'> = {
  APPROVED: 'success',
  PENDING: 'warning',
  REJECTED: 'danger',
  REVOKED: 'danger',
  EXPIRED: 'neutral',
};

const STATUS_LABEL: Record<string, string> = {
  APPROVED: 'Approved',
  PENDING: 'Waiting for the patient',
  REJECTED: 'Declined',
  REVOKED: 'Ended by the patient',
  EXPIRED: 'Expired',
};

const Row: React.FC<{ consent: Consent }> = ({ consent }) => (
  <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-5 py-5 sm:px-7">
    <div className="min-w-0 flex-1 basis-64">
      <h3 className="text-base">{consent.patient?.name ?? 'Patient'}</h3>
      {consent.purpose && <p className="max-w-[60ch] text-sm text-ink-soft">Your reason: {consent.purpose}</p>}
      <p className="mt-0.5 text-sm text-muted">
        {consent.requestedBy === 'PATIENT' ? 'They gave you access' : 'You asked'} {relativeTime(consent.createdAt)}
        {consent.origin === 'QR' && ' with a QR code'}
        {consent.active && `. You can read until ${formatDateTime(consent.expiresAt)}`}.
      </p>
    </div>
    <Badge tone={consent.active ? 'success' : STATUS_TONE[consent.status] ?? 'neutral'}>
      {consent.active ? 'Active' : STATUS_LABEL[consent.status] ?? consent.status}
    </Badge>
  </li>
);

const ProviderRequests: React.FC = () => {
  const [consents, setConsents] = useState<Consent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await consentApi.list();
      setConsents(data.consents);
      setError('');
    } catch (err) {
      setError(apiErrorMessage(err, 'We could not load your access requests.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <AppShell>
        <PageLoader label="Loading your requests" />
      </AppShell>
    );
  }

  const pending = consents.filter((c) => c.status === 'PENDING');
  const decided = consents.filter((c) => c.status !== 'PENDING');

  return (
    <AppShell>
      <PageHeader
        title="Requests"
        description="Patients you asked for access, and what they decided."
        actions={
          <Link to="/provider/connect">
            <Button variant="secondary">Ask another patient</Button>
          </Link>
        }
      />

      {error && <Alert tone="error" className="mb-5">{error}</Alert>}

      <div className="space-y-5">
        <Panel as="section" className="overflow-hidden">
          {pending.length === 0 ? (
            <EmptyState
              compact
              icon={Inbox}
              title="Nothing is waiting"
              description="When you ask a patient for access, the request stays here until they decide."
            />
          ) : (
            <>
              <PanelHeader title="Waiting for the patient" description="You can open their reports once they approve." />
              <ul className="divide-y divide-line-soft pb-2">
                {pending.map((consent) => (
                  <Row key={consent.id} consent={consent} />
                ))}
              </ul>
            </>
          )}
        </Panel>

        {decided.length > 0 && (
          <Panel as="section" className="overflow-hidden">
            <PanelHeader title="Decided" />
            <ul className="divide-y divide-line-soft pb-2">
              {decided.map((consent) => (
                <Row key={consent.id} consent={consent} />
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </AppShell>
  );
};

export default ProviderRequests;
