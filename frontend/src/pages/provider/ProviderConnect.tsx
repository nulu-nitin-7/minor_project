import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { consentApi } from '../../services/consentApi';
import { shareApi } from '../../services/shareApi';
import { apiErrorMessage } from '../../services/apiClient';
import AppShell from '../../components/AppShell';
import { useToast } from '../../context/ToastContext';
import {
  Alert, Button, Field, Input, PageHeader, Panel, Textarea,
} from '../../components/ui';

/**
 * Two ways to connect a patient, both patient-initiated:
 *   1. Redeem an in-person QR / share token the patient generated — immediate access.
 *   2. Request access using the patient's share code — access granted once patient approves.
 */
const ProviderConnect: React.FC = () => {
  const navigate = useNavigate();
  const params = useParams<{ token?: string }>();
  const toast = useToast();

  const [token, setToken] = useState(params.token ?? '');
  const [shareCode, setShareCode] = useState('');
  const [purpose, setPurpose] = useState('');
  const [redeemBusy, setRedeemBusy] = useState(false);
  const [requestBusy, setRequestBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const redeem = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setRedeemBusy(true);
    try {
      const response = await shareApi.redeem(token.trim());
      const msg = response?.message ?? 'You now have access.';
      setNotice(msg);
      toast.success('You have access', msg);
      const patientId = response?.data?.patient?.id;
      if (patientId) {
        setTimeout(() => navigate(`/provider/patients/${patientId}`), 600);
      }
    } catch (err) {
      const msg = apiErrorMessage(err, 'That code did not work or has expired.');
      setError(msg);
      toast.error('That code did not work', msg);
    } finally {
      setRedeemBusy(false);
    }
  };

  const request = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setRequestBusy(true);
    try {
      const response = await consentApi.request({
        shareCode: shareCode.trim(),
        purpose: purpose.trim() || undefined,
      });
      const msg = response?.message ?? 'Request sent.';
      setNotice(msg);
      toast.success('Request sent', 'The patient sees it the next time they open Health Buddy.');
      setShareCode('');
      setPurpose('');
    } catch (err) {
      const msg = apiErrorMessage(err, 'That request could not be sent.');
      setError(msg);
      toast.error('Could not send the request', msg);
    } finally {
      setRequestBusy(false);
    }
  };

  return (
    <AppShell>
      <PageHeader
        title="Connect a patient"
        description="You can only see reports that a patient chooses to share with you."
      />

      {error && <Alert tone="error" className="mb-5" onDismiss={() => setError('')}>{error}</Alert>}
      {notice && <Alert tone="success" className="mb-5" onDismiss={() => setNotice('')}>{notice}</Alert>}

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel as="section" className="p-6 sm:p-8">
          <h2 className="text-xl">The patient is with you</h2>
          <p className="mt-1 text-sm text-muted">
            Ask them to open Sharing, then Share in person. Scan their QR code, or enter the code under it. You get
            access straight away.
          </p>
          <form onSubmit={redeem} className="mt-6 space-y-5">
            <Field label="Code from the patient’s screen" htmlFor="share-token">
              <Input
                id="share-token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                autoComplete="off"
                required
              />
            </Field>
            <Button type="submit" loading={redeemBusy} disabled={!token.trim()}>
              Open their reports
            </Button>
          </form>
        </Panel>

        <Panel as="section" className="p-6 sm:p-8">
          <h2 className="text-xl">The patient is somewhere else</h2>
          <p className="mt-1 text-sm text-muted">
            Ask for their share code. They see your request in Health Buddy and choose whether to approve it, and for how
            long.
          </p>
          <form onSubmit={request} className="mt-6 space-y-5">
            <Field label="Share code" htmlFor="patient-code">
              <Input
                id="patient-code"
                value={shareCode}
                onChange={(e) => setShareCode(e.target.value.toUpperCase())}
                placeholder="HB-ABC-DEF-GHJ"
                autoComplete="off"
                required
                className="tabular"
              />
            </Field>
            <Field label="Reason" htmlFor="purpose" hint="Optional. The patient sees this when they decide.">
              <Textarea
                id="purpose"
                rows={3}
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="e.g. To review your lipid results before our visit"
                maxLength={200}
              />
            </Field>
            <Button type="submit" loading={requestBusy} disabled={!shareCode.trim()}>
              Ask for access
            </Button>
          </form>
        </Panel>
      </div>
    </AppShell>
  );
};

export default ProviderConnect;
