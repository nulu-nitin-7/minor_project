import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Search, Users } from 'lucide-react';
import { consentApi } from '../../services/consentApi';
import type { AuthorisedPatient, Consent } from '../../services/consentApi';
import { apiErrorMessage } from '../../services/apiClient';
import { formatDateTime, relativeTime } from '../../lib/format';
import AppShell from '../../components/AppShell';
import {
  Alert, Avatar, Button, EmptyState, FindingsBadge, Input, PageHeader, PageLoader, Panel, SegmentedControl,
} from '../../components/ui';

const ProviderPatients: React.FC = () => {
  const [patients, setPatients] = useState<AuthorisedPatient[]>([]);
  const [consents, setConsents] = useState<Consent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyAbnormal, setOnlyAbnormal] = useState(false);

  const load = useCallback(async () => {
    try {
      const [patientData, consentData] = await Promise.all([
        consentApi.patients(),
        consentApi.list(),
      ]);
      setPatients(patientData);
      setConsents(consentData.consents);
      setError('');
    } catch (err) {
      setError(apiErrorMessage(err, 'We could not load your patients.'));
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
        <PageLoader label="Loading your patients" />
      </AppShell>
    );
  }

  const pending = consents.filter((c) => c.status === 'PENDING');
  const flaggedTotal = patients.reduce((sum, p) => sum + p.abnormalTotal, 0);
  const recordsTotal = patients.reduce((sum, p) => sum + p.recordCount, 0);

  const filteredPatients = patients.filter((entry) => {
    const matchesSearch =
      entry.patient.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (entry.patient.bloodType && entry.patient.bloodType.toLowerCase().includes(searchQuery.toLowerCase())) ||
      entry.patient.allergies.some((a) => a.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesAbnormal = onlyAbnormal ? entry.abnormalTotal > 0 : true;
    return matchesSearch && matchesAbnormal;
  });

  return (
    <AppShell>
      <PageHeader
        title="Your patients"
        description="People who are sharing their reports with you. You can read them until the time each patient set, and every visit is logged."
        actions={
          <Link to="/provider/requests">
            <Button variant="secondary">
              Requests{pending.length > 0 && ` (${pending.length} waiting)`}
            </Button>
          </Link>
        }
      />

      {error && <Alert tone="error" className="mb-5">{error}</Alert>}

      {patients.length > 0 && (
        <>
          <section className="mb-5 grid grid-cols-3 gap-4 rounded-3xl bg-deep p-6 text-on-deep sm:p-8" aria-label="At a glance">
            {[
              { value: patients.length, label: patients.length === 1 ? 'patient' : 'patients' },
              { value: recordsTotal, label: recordsTotal === 1 ? 'report shared' : 'reports shared' },
              { value: flaggedTotal, label: flaggedTotal === 1 ? 'flagged result' : 'flagged results' },
            ].map((item) => (
              <p key={item.label} className="min-w-0 text-xs text-on-deep-soft sm:text-sm">
                <span className="tabular block text-3xl font-semibold text-on-deep sm:text-4xl">{item.value}</span>
                {item.label}
              </p>
            ))}
          </section>

          <div className="mb-5 flex flex-wrap items-center gap-3">
            <div className="relative min-w-0 flex-[1_1_18rem] sm:max-w-md">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Name, blood group or allergy"
                aria-label="Search patients"
                className="pl-12"
              />
            </div>
            <SegmentedControl
              ariaLabel="Which patients to show"
              value={onlyAbnormal ? 'flagged' : 'all'}
              onChange={(value) => setOnlyAbnormal(value === 'flagged')}
              options={[
                { value: 'all', label: 'Everyone' },
                { value: 'flagged', label: 'With flagged results' },
              ]}
            />
          </div>
        </>
      )}

      <Panel className="overflow-hidden">
        {filteredPatients.length === 0 ? (
          <EmptyState
            icon={Users}
            title={patients.length === 0 ? 'No patients yet' : 'No patient matches that'}
            description={
              patients.length === 0
                ? 'Ask a patient for a QR code or their share code. You cannot see anyone’s reports until they agree.'
                : 'Try another word, or show everyone.'
            }
            action={
              patients.length === 0 ? (
                <Link to="/provider/connect">
                  <Button>Connect a patient</Button>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <ul className="divide-y divide-line-soft">
            {filteredPatients.map((entry) => (
              <li key={entry.consentId}>
                <Link
                  to={`/provider/patients/${entry.patient.id}`}
                  className="group flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-5 transition-colors hover:bg-sunken sm:px-7"
                >
                  <Avatar name={entry.patient.name} className="h-13 w-13 text-base" />
                  <div className="min-w-0 flex-1 basis-52">
                    <h2 className="text-base underline-offset-4 group-hover:underline">{entry.patient.name}</h2>
                    <p className="text-sm text-muted">
                      {[
                        entry.patient.bloodType && `Blood group ${entry.patient.bloodType}`,
                        `${entry.recordCount} report${entry.recordCount === 1 ? '' : 's'}`,
                        entry.lastUploadAt && `latest ${relativeTime(entry.lastUploadAt)}`,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                    {entry.patient.allergies.length > 0 && (
                      <p className="mt-0.5 text-sm font-semibold text-low">
                        Allergic to {entry.patient.allergies.join(', ')}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-start gap-1.5 sm:items-end">
                    <FindingsBadge abnormalCount={entry.abnormalTotal} />
                    <p className="text-xs text-muted">Access until {formatDateTime(entry.expiresAt)}</p>
                  </div>
                  <ChevronRight className="hidden h-5 w-5 shrink-0 text-faint sm:block" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </AppShell>
  );
};

export default ProviderPatients;
