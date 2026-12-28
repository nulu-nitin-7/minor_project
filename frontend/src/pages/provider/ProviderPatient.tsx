import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import { consentApi } from '../../services/consentApi';
import type { PatientDetail } from '../../services/consentApi';
import api, { apiErrorMessage } from '../../services/apiClient';
import { isScan, recordsApi } from '../../services/recordsApi';
import type { RecordDetail, RecordSummary } from '../../services/recordsApi';
import { formatDate, formatDateTime } from '../../lib/format';
import AppShell from '../../components/AppShell';
import ReportList from '../../components/ReportList';
import { useToast } from '../../context/ToastContext';
import {
  Alert, Breadcrumb, Button, DefinitionList, NotProvided, PageHeader, PageLoader, Panel, PanelHeader, RangeBar, StatusChip,
} from '../../components/ui';

/**
 * The 30-second view: the newest analysed report, flagged values first.
 * Opening a report is recorded in the patient's access history, and the panel says so.
 */
const LatestAtAGlance: React.FC<{ records: RecordSummary[] }> = ({ records }) => {
  const latest = records.find((r) => r.status === 'DONE' && !isScan(r));
  const [detail, setDetail] = useState<RecordDetail | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!latest) return;
    let cancelled = false;
    recordsApi
      .get(latest.id)
      .then((data) => {
        if (!cancelled) setDetail(data.record);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [latest?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!latest || failed) return null;

  const params = detail?.parameters ?? [];
  const flagged = params
    .filter((p) => p.status === 'HIGH' || p.status === 'LOW')
    .sort((a, b) => Number(Boolean(b.ocrUncertain)) - Number(Boolean(a.ocrUncertain)));
  const inRange = params.filter((p) => p.status === 'NORMAL').length;
  const unverified = params.filter((p) => p.status === 'UNKNOWN').length;
  const shown = flagged.slice(0, 8);

  return (
    <Panel as="section" className="min-w-0">
      <PanelHeader
        title="Latest lab report"
        description={`${latest.fileName}, ${formatDate(latest.reportDate ?? latest.uploadedAt)}`}
        actions={
          <Link to={`/reports/${latest.id}`} className="link text-xs">
            Open the full report
          </Link>
        }
      />
      {!detail ? (
        <p className="px-5 pb-6 text-sm text-muted sm:px-7">Loading the newest report…</p>
      ) : (
        <div className="px-5 pb-6 sm:px-7">
          <p className="text-sm text-ink-soft">
            {flagged.length === 0 ? 'Nothing is outside its reference range' : `${flagged.length} outside the reference range`}
            , {inRange} inside{unverified > 0 && `, ${unverified} not compared`}.
          </p>
          {shown.length > 0 && (
            <ul className="mt-3 divide-y divide-line-soft">
              {shown.map((p) => (
                <li
                  key={p.key}
                  className="grid items-center gap-x-5 gap-y-2 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
                >
                  <div className="min-w-0">
                    <h3 className="text-base">{p.testName}</h3>
                    <p className="text-xs text-muted">Range {p.referenceRange}</p>
                  </div>
                  <RangeBar
                    value={p.value}
                    low={p.referenceLow}
                    high={p.referenceHigh}
                    status={p.status}
                    unit={p.unit}
                    compact
                  />
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 md:w-44 md:justify-end">
                    <span className="tabular whitespace-nowrap text-lg font-semibold text-ink">
                      {p.value} <span className="text-xs font-normal text-muted">{p.unit}</span>
                    </span>
                    <StatusChip status={p.status} />
                    {p.ocrUncertain && <span className="text-xs font-semibold text-low">Check the original</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted">
            {flagged.length > shown.length && `Showing ${shown.length} of ${flagged.length}. `}
            These values were read by software and are for information only. Showing this report is recorded in the
            patient&apos;s access history.
          </p>
        </div>
      )}
    </Panel>
  );
};

const ProviderPatient: React.FC = () => {
  const { patientId } = useParams<{ patientId: string }>();
  const [detail, setDetail] = useState<PatientDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    if (!patientId) return;
    try {
      setDetail(await consentApi.patientDetail(patientId));
      setError('');
    } catch (err) {
      const message = apiErrorMessage(err, 'You do not have access to this patient record.');
      setError(
        /forbidden|consent/i.test(message)
          ? 'Access to this patient has ended or was never granted. Ask the patient to share their records with you again.'
          : message,
      );
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    load();
  }, [load]);

  const exportSummary = async () => {
    if (!patientId) return;
    setExporting(true);
    try {
      const response = await api.get(`/records/patients/${patientId}/summary.pdf`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data as Blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `HealthBuddy-Summary-${detail?.patient.name ?? 'patient'}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Summary downloaded', 'The PDF is in your downloads folder.');
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (err) {
      const msg = apiErrorMessage(err, 'The summary could not be downloaded.');
      setError(msg);
      toast.error('Download failed', msg);
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <PageLoader label="Opening the patient record" />
      </AppShell>
    );
  }

  if (!detail) {
    return (
      <AppShell>
        <div className="mb-4">
          <Breadcrumb to="/provider">Back to your patients</Breadcrumb>
        </div>
        <Alert tone="error" title="You cannot open this record">
          {error || 'This patient has not given you access, or the time they set has run out.'}
        </Alert>
      </AppShell>
    );
  }

  const { patient, records, access } = detail;
  const flagged = records.filter((r) => r.status === 'DONE').reduce((sum, r) => sum + r.abnormalCount, 0);
  const age = patient.dateOfBirth
    ? Math.floor((Date.now() - new Date(patient.dateOfBirth).getTime()) / 31_557_600_000)
    : null;
  const list = (values: string[]) =>
    values.length > 0 ? values.join(', ') : <span className="font-normal text-muted">None recorded by the patient</span>;

  return (
    <AppShell>
      <PageHeader
        breadcrumb={<Breadcrumb to="/provider">Back to your patients</Breadcrumb>}
        title={patient.name}
        description={[
          age !== null && `${age} years`,
          patient.sex && patient.sex.replace(/_/g, ' '),
          patient.bloodType && `blood group ${patient.bloodType}`,
          `${records.length} report${records.length === 1 ? '' : 's'} shared`,
          `${flagged} flagged result${flagged === 1 ? '' : 's'}`,
        ]
          .filter(Boolean)
          .join(', ')}
        actions={
          <Button variant="secondary" onClick={exportSummary} loading={exporting}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Download summary
          </Button>
        }
      />

      {error && <Alert tone="error" className="mb-5">{error}</Alert>}

      <div className="grid gap-5 xl:grid-cols-12 xl:items-start">
        <aside className="min-w-0 space-y-5 xl:order-last xl:col-span-4">
          <section className="rounded-2xl bg-low-soft p-6 sm:p-7">
            <h2 className="text-sm text-low">Allergies</h2>
            <p className="mt-0.5 text-lg font-semibold text-ink">{list(patient.allergies)}</p>
          </section>

          <Panel as="section" className="p-6 sm:p-7">
            <h2 className="text-lg">About {patient.name.split(' ')[0]}</h2>
            <DefinitionList
              columns={1}
              className="mt-4"
              items={[
                { label: 'Long-term conditions', value: list(patient.chronicConditions) },
                {
                  label: 'Emergency contact',
                  value: patient.emergencyName ? (
                    <>
                      {patient.emergencyName}
                      {patient.emergencyPhone && <span className="tabular block">{patient.emergencyPhone}</span>}
                    </>
                  ) : (
                    <NotProvided />
                  ),
                },
                {
                  label: 'Date of birth',
                  value: patient.dateOfBirth ? formatDate(patient.dateOfBirth) : <NotProvided />,
                },
                { label: 'ABHA number', value: patient.abhaId || <NotProvided /> },
              ]}
            />
          </Panel>

          <section className="rounded-2xl bg-sky p-6 text-sm text-sky-ink sm:p-7">
            <h2 className="text-lg text-sky-ink">Your access</h2>
            <p className="mt-1">
              {access.expiresAt ? `Until ${formatDateTime(access.expiresAt)}. ` : ''}The patient can end it at any time.
            </p>
            <p className="mt-2">
              You can read ({access.scope.map((scope) => scope.toLowerCase()).join(', ')}), but not change or delete
              anything. Every view and download is recorded in the patient’s access history.
            </p>
          </section>
        </aside>

        <div className="min-w-0 space-y-5 xl:col-span-8">
          <LatestAtAGlance records={records} />
          <Panel as="section" className="min-w-0 overflow-hidden">
            <PanelHeader
              title="All shared reports"
              description="Values were read by software and can be wrong. Check them against the original file before relying on them."
            />
            <ReportList
              records={records}
              emptyTitle="No reports yet"
              emptyDescription="The patient gave you access but has not added any reports."
            />
          </Panel>
        </div>
      </div>
    </AppShell>
  );
};

export default ProviderPatient;
