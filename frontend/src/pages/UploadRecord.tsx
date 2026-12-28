import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppShell from '../components/AppShell';
import UploadPanel from '../components/UploadPanel';
import { Panel, PanelHeader, PageHeader } from '../components/ui';

const STEPS = [
  {
    title: 'It is stored privately',
    body: 'Only you, or a clinician you approve, can open the file.',
  },
  {
    title: 'The text is read',
    body: 'Digital PDFs are read directly. Photos and scans go through text recognition (Tesseract OCR), and values that may be misread are marked.',
  },
  {
    title: 'Values are found and compared',
    body: 'Fixed rules, not a language model, find the tests listed on this page and compare them with adult reference ranges. The source is shown for each test.',
  },
  {
    title: 'A plain summary is written',
    body: 'Fixed rules write it, and a language model may reword it if one is set up. The report page says which. It is information, not a diagnosis.',
  },
];

const TEST_GROUPS: { name: string; tests: string[] }[] = [
  { name: 'Blood count', tests: ['Hemoglobin', 'Red blood cells', 'White blood cells', 'Platelets'] },
  { name: 'Sugar', tests: ['Fasting glucose', 'HbA1c'] },
  { name: 'Kidney and thyroid', tests: ['Serum creatinine', 'TSH'] },
  { name: 'Lipids', tests: ['Total cholesterol', 'LDL', 'HDL', 'Triglycerides'] },
  { name: 'Liver', tests: ['ALT (SGPT)', 'AST (SGOT)'] },
];
const TEST_COUNT = TEST_GROUPS.reduce((n, g) => n + g.tests.length, 0);

const UploadRecord: React.FC = () => {
  const navigate = useNavigate();

  return (
    <AppShell>
      <PageHeader
        title="Add to MedLens"
        description={`MedLens reads ${TEST_COUNT} common blood tests from a PDF or photo. Anything else is stored, but not read.`}
      />

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 space-y-5 lg:col-span-7">
          <Panel>
            <PanelHeader title="Choose your file" />
            <UploadPanel onUploaded={() => navigate('/reports')} />
          </Panel>

          <Panel as="section" className="p-5 sm:p-7">
            <h2 className="text-lg">The {TEST_COUNT} tests MedLens reads</h2>
            <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {TEST_GROUPS.map((group) => (
                <div key={group.name}>
                  <dt className="text-sm font-semibold text-ink">{group.name}</dt>
                  <dd className="text-sm text-ink-soft">{group.tests.join(', ')}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 text-xs text-muted">
              Anything else printed on the report stays in the file but is not read or flagged.
            </p>
          </Panel>
        </div>

        <div className="min-w-0 space-y-5 lg:col-span-5">
          <section className="rounded-2xl bg-sky p-6 text-sky-ink sm:p-8">
            <h2 className="text-lg text-sky-ink">What happens to your file</h2>
            <ol className="mt-5 space-y-5">
              {STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <span className="tabular w-5 shrink-0 text-xl font-semibold leading-snug" aria-hidden="true">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-base text-sky-ink">{step.title}</h3>
                    <p className="text-sm">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <Panel as="section" className="p-5 sm:p-7">
            <h2 className="text-lg">Ultrasound and MRI images</h2>
            <p className="mt-2 text-sm text-ink-soft">
              A prediction model scores these instead of reading them. Add them in{' '}
              <Link to="/scans" className="link">
                Scan check
              </Link>
              .
            </p>
          </Panel>

          <p className="px-1 text-xs text-muted">
            Results are for you to go over with a doctor. They are not a diagnosis or medical advice.
          </p>
        </div>
      </div>
    </AppShell>
  );
};

export default UploadRecord;
