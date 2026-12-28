/** A result someone kept, with the answers behind it. */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Pencil, Trash2 } from 'lucide-react';
import AppShell from '../components/AppShell';
import CheckResult from '../components/CheckResult';
import ModelFacts from '../components/ModelFacts';
import { Alert, Breadcrumb, Button, Modal, PageHeader, PageLoader } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { apiErrorMessage } from '../services/apiClient';
import { checksApi } from '../services/checksApi';
import type { Answers, CheckResult as Result, HealthCheck, SavedCheck } from '../services/checksApi';
import { formatDateTime } from '../lib/format';

const HealthCheckResult: React.FC = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [data, setData] = useState<{ result: Result; answers: Answers; saved: SavedCheck } | null>(null);
  const [check, setCheck] = useState<HealthCheck>();
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    checksApi
      .result(id)
      .then((saved) => {
        if (!active) return;
        setData(saved);
        // The facts about the model are an extra. Without them the result is still complete.
        checksApi
          .list()
          .then(({ checks }) => active && setCheck(checks.find((c) => c.id === saved.saved.kind && c.available)))
          .catch(() => {});
      })
      .catch((err) => active && setError(apiErrorMessage(err, 'This result could not be opened.')));
    return () => {
      active = false;
    };
  }, [id]);

  const remove = async () => {
    setBusy(true);
    try {
      await checksApi.remove(id);
      toast.success('Result deleted');
      navigate('/checks');
    } catch (err) {
      setError(apiErrorMessage(err, 'The result could not be deleted.'));
      setConfirming(false);
      setBusy(false);
    }
  };

  return (
    <AppShell>
      {!data && !error ? (
        <PageLoader label="Opening the result" />
      ) : (
        <>
          <PageHeader
            breadcrumb={<Breadcrumb to="/checks">All health checks</Breadcrumb>}
            title={data?.result.title ?? 'Health check'}
            description={data && `Done on ${formatDateTime(data.saved.createdAt)}. Only you can see this result.`}
            actions={
              data && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/checks/${data.saved.kind}`, { state: { answers: data.answers } })}
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    Change my answers
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Delete
                  </Button>
                </>
              )
            }
          />
          {error && <Alert tone="error" className="mb-5">{error}</Alert>}
          {data && <CheckResult result={data.result} />}
          {check && <ModelFacts check={check} className="mt-5" />}
        </>
      )}

      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Delete this result?"
        description="The result and the answers behind it are removed for good."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
            <Button variant="danger" loading={busy} onClick={remove}>
              Delete
            </Button>
          </>
        }
      >
        {null}
      </Modal>
    </AppShell>
  );
};

export default HealthCheckResult;
