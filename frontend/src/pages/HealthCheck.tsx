/** One health check: its questions, sample people to try it with, and the result. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { FileUp } from 'lucide-react';
import AppShell from '../components/AppShell';
import CheckResult from '../components/CheckResult';
import ModelFacts from '../components/ModelFacts';
import {
  Alert, Breadcrumb, Button, Checkbox, Field, Input, PageHeader, PageLoader, Panel,
} from '../components/ui';
import { apiErrorMessage } from '../services/apiClient';
import { checksApi } from '../services/checksApi';
import type { Answers, CheckList, CheckQuestion, CheckResult as Result, HealthCheck as Check } from '../services/checksApi';
import { readAnswers } from '../lib/checks';
import { formatDate } from '../lib/format';

/** Answers as they stand in the form. An empty text is a skipped question. */
type Entries = Record<string, string>;

const toEntries = (answers: Answers): Entries =>
  Object.fromEntries(Object.entries(answers).flatMap(([key, value]) => (value === null ? [] : [[key, String(value)]])));

const problemWith = (question: CheckQuestion, entry = ''): string => {
  if (entry.trim() === '' || question.options.length > 0) return '';
  const value = Number(entry);
  return Number.isNaN(value) || value < question.low! || value > question.high!
    ? `Enter a number from ${question.low} to ${question.high}, or leave it empty.`
    : '';
};

const Question: React.FC<{
  question: CheckQuestion;
  entry: string;
  /** Where a filled-in answer came from. */
  origin?: string;
  problem: string;
  onChange: (entry: string) => void;
}> = ({ question, entry, origin, problem, onChange }) => {
  const id = `question-${question.key}`;
  const hint = origin ? <span className="font-semibold text-primary-ink">{origin}</span> : question.help;

  if (question.options.length === 0) {
    return (
      <Field label={question.ask} htmlFor={id} hint={hint} error={problem}>
        <div className="flex items-center gap-3">
          <Input
            id={id}
            type="number"
            inputMode="decimal"
            step={question.step}
            value={entry}
            aria-invalid={Boolean(problem)}
            onChange={(e) => onChange(e.target.value)}
            className="tabular max-w-40"
          />
          <span className="text-sm text-muted">{question.unit}</span>
        </div>
      </Field>
    );
  }

  // Two short answers fit next to the question. More of them go below it.
  const short = question.options.length === 2;
  const skip = (
    <button
      type="button"
      onClick={() => onChange('')}
      aria-label={`Skip: ${question.ask}`}
      className={`shrink-0 cursor-pointer px-2 text-xs font-semibold text-primary-ink hover:underline ${
        entry === '' ? 'invisible' : ''
      }`}
    >
      Skip
    </button>
  );
  return (
    <div
      role="radiogroup"
      aria-labelledby={id}
      className={`sm:col-span-2 ${short ? 'sm:flex sm:items-center sm:justify-between sm:gap-6' : ''}`}
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <p id={id} className="text-sm font-semibold text-ink">{question.ask}</p>
          {hint && <p className="text-xs text-muted">{hint}</p>}
        </div>
        {!short && skip}
      </div>
      <div className={`mt-2.5 flex shrink-0 flex-wrap items-center gap-2 ${short ? 'sm:mt-0' : ''}`}>
        {question.options.map((option) => (
          <label
            key={option.value}
            className="pressable inline-flex cursor-pointer items-center rounded-full bg-sunken px-4 py-2 text-sm font-semibold text-ink-soft ring-[1.5px] ring-inset ring-line-strong hover:bg-primary-soft has-checked:bg-primary has-checked:text-on-primary has-checked:ring-primary has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
          >
            <input
              type="radio"
              name={question.key}
              checked={entry === String(option.value)}
              onChange={() => onChange(String(option.value))}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
        {short && skip}
      </div>
    </div>
  );
};

/** The people in the study whose answers come with the model, and answers from a file. */
const SamplePeople: React.FC<{
  check: Check;
  chosen: number | null;
  busy: boolean;
  onChoose: (index: number) => void;
  onFile: (file: File) => void;
}> = ({ check, chosen, busy, onChoose, onFile }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  return (
    <section className="rounded-3xl bg-sky p-6 text-sky-ink sm:p-8">
      <h2 className="text-lg text-sky-ink">Try a sample person</h2>
      <p className="mt-1 text-sm">
        Real, anonymous people from the study, three of each kind, picked from those the model got right. Nothing is
        saved.
      </p>
      {[true, false].map((had) => (
        <div key={String(had)} className="mt-4">
          <h3 className="text-sm text-sky-ink">{capital(had ? check.truth.had : check.truth.hadNot)}</h3>
          <div className="mt-2 grid max-w-xs grid-cols-3 gap-2">
            {check.samples.map(
              (sample, i) =>
                sample.hasCondition === had && (
                  <button
                    key={i}
                    type="button"
                    disabled={busy}
                    aria-pressed={chosen === i}
                    onClick={() => onChoose(i)}
                    className={`pressable cursor-pointer rounded-full px-2 py-2 text-sm font-semibold disabled:cursor-wait ${
                      chosen === i ? 'bg-sky-ink text-sky' : 'bg-surface text-ink hover:bg-primary-soft'
                    }`}
                  >
                    Person {i + 1}
                  </button>
                )
            )}
          </div>
        </div>
      ))}
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        aria-label="Load answers from a file"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => fileRef.current?.click()}
        className="mt-5 inline-flex cursor-pointer items-center gap-2 text-sm font-semibold underline decoration-2 underline-offset-4"
      >
        <FileUp className="h-4 w-4" aria-hidden="true" />
        Load answers from a file
      </button>
    </section>
  );
};

const HealthCheckForm: React.FC<{ check: Check; known: CheckList['known'] }> = ({ check, known }) => {
  const navigate = useNavigate();
  const location = useLocation();
  // Set when someone comes back to change the answers behind an earlier result.
  const earlier = (location.state as { answers?: Answers } | null)?.answers;
  const questions = useMemo(() => check.sections.flatMap((s) => s.questions), [check]);

  /** What the profile and the reports already answer, and where each answer is from. */
  const own = useMemo(() => {
    const entries: Entries = {};
    const origins: Record<string, string> = {};
    for (const q of questions) {
      const fact = known[q.profile ?? ''] ?? known[q.lab ?? ''];
      if (!fact) continue;
      entries[q.key] = String(fact.value);
      origins[q.key] = fact.date ? `From ${fact.from}, ${formatDate(fact.date)}` : `From ${fact.from}`;
    }
    return { entries, origins };
  }, [questions, known]);

  const [entries, setEntries] = useState<Entries>(earlier ? toEntries(earlier) : own.entries);
  const [origins, setOrigins] = useState<Record<string, string>>(earlier ? {} : own.origins);
  /** Set while the form holds someone else's answers: a sample person's, or those in a file. */
  const [borrowed, setBorrowed] = useState<{ title: string; sample: number | null; changed: boolean } | null>(null);
  const [keep, setKeep] = useState(true);
  const [outcome, setOutcome] = useState<{ result: Result; sample: number | null; entries: Entries } | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const resultRef = useRef<HTMLDivElement>(null);

  // Move to the result once it is on the page. On a phone it is above the questions.
  useEffect(() => {
    if (!outcome) return;
    resultRef.current?.focus({ preventScroll: true });
    resultRef.current?.scrollIntoView({ block: 'start' });
  }, [outcome]);

  const run = async (values: Entries, save: boolean, sample: number | null) => {
    setBusy(true);
    setError('');
    const answers: Answers = Object.fromEntries(
      questions.map((q) => [q.key, (values[q.key] ?? '').trim() === '' ? null : Number(values[q.key])])
    );
    try {
      const { result, saved } = await checksApi.run(check.id, answers, save);
      if (saved) {
        // Going back from the result finds the form as it was.
        navigate(location.pathname, { replace: true, state: { answers } });
        navigate(`/checks/results/${saved.id}`);
        return;
      }
      setOutcome({ result, sample, entries: values });
    } catch (err) {
      setError(apiErrorMessage(err, 'The check could not be finished.'));
    } finally {
      setBusy(false);
    }
  };

  const borrow = (answers: Answers, title: string, sample: number | null) => {
    const next = toEntries(answers);
    setEntries(next);
    setOrigins({});
    setBorrowed({ title, sample, changed: false });
    setKeep(false);
    setChecked(false);
    run(next, false, sample);
  };

  const loadFile = async (file: File) => {
    try {
      borrow(readAnswers(await file.text(), check), `Answers from ${file.name}`, null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const backToOwn = () => {
    setEntries(own.entries);
    setOrigins(own.origins);
    setBorrowed(null);
    setKeep(true);
    setOutcome(null);
    setError('');
  };

  const change = (key: string, entry: string) => {
    setEntries((current) => ({ ...current, [key]: entry }));
    setOrigins((current) => Object.fromEntries(Object.entries(current).filter(([name]) => name !== key)));
    // With a changed answer this is no longer the person from the study.
    setBorrowed((current) => current && { ...current, sample: null, changed: true });
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setChecked(true);
    const wrong = questions.find((q) => problemWith(q, entries[q.key]));
    if (wrong) {
      document.getElementById(`question-${wrong.key}`)?.focus();
      return;
    }
    run(entries, keep, borrowed?.sample ?? null);
  };

  const answered = questions.filter((q) => (entries[q.key] ?? '').trim() !== '').length;
  const needed = Math.ceil(questions.length / 2);
  const sample = outcome?.sample != null ? check.samples[outcome.sample] : undefined;
  const filledIn = Object.keys(origins).length;
  const outdated = outcome && outcome.entries !== entries;

  return (
    <>
      {outcome && (
        <div ref={resultRef} tabIndex={-1} className="mb-5 scroll-mt-20 outline-none lg:scroll-mt-6">
          <CheckResult
            result={outcome.result}
            known={
              sample && {
                text: sample.hasCondition ? check.truth.had : check.truth.hadNot,
                agrees: sample.hasCondition === outcome.result.above,
              }
            }
          />
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:items-start">
        <div className="min-w-0 lg:col-span-4 lg:col-start-9 lg:row-start-1">
          <SamplePeople
            check={check}
            chosen={borrowed?.sample ?? null}
            busy={busy}
            onChoose={(i) => borrow(check.samples[i]!.answers, `Answers of sample person ${i + 1}`, i)}
            onFile={loadFile}
          />
        </div>

        <form
          onSubmit={submit}
          noValidate
          className="min-w-0 lg:col-span-8 lg:col-start-1 lg:row-span-2 lg:row-start-1"
        >
          <Panel>
            <div className="px-5 pt-5 sm:px-7 sm:pt-6">
              <h2 className="text-lg">
                {borrowed ? `${borrowed.title}${borrowed.changed ? ', changed' : ''}` : 'Your answers'}
              </h2>
              {borrowed ? (
                <p className="mt-0.5 text-sm text-ink-soft">
                  Change an answer to see how the score moves, or{' '}
                  <button type="button" onClick={backToOwn} className="link cursor-pointer">
                    go back to your own
                  </button>
                  .
                </p>
              ) : (
                filledIn > 0 && (
                  <p className="mt-0.5 text-sm text-ink-soft">
                    {filledIn} {filledIn === 1 ? 'answer is' : 'answers are'} filled in from what Health Buddy already
                    knows. Please check {filledIn === 1 ? 'it' : 'them'}.
                  </p>
                )
              )}
            </div>

            {check.sections.map((section) => (
              <section key={section.title} className="px-5 pt-7 sm:px-7">
                <h3 className="border-b border-line pb-2 text-base">{section.title}</h3>
                <div className="mt-5 grid gap-x-6 gap-y-6 sm:grid-cols-2">
                  {section.questions.map((question) => (
                    <Question
                      key={question.key}
                      question={question}
                      entry={entries[question.key] ?? ''}
                      origin={origins[question.key]}
                      problem={checked ? problemWith(question, entries[question.key]) : ''}
                      onChange={(entry) => change(question.key, entry)}
                    />
                  ))}
                </div>
              </section>
            ))}

            <div className="mt-8 space-y-5 rounded-b-2xl bg-sunken px-5 py-6 sm:px-7">
              <Checkbox
                checked={keep}
                onChange={setKeep}
                label="Keep the result in my list"
                hint="Only you can see it, and you can delete it at any time."
              />
              {error && <Alert tone="error">{error}</Alert>}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                <Button type="submit" size="lg" loading={busy} disabled={answered < needed}>
                  {outcome ? 'Update the result' : 'See the result'}
                </Button>
                <p className="text-sm text-muted" aria-live="polite">
                  {outdated
                    ? 'You changed an answer since the last result.'
                    : answered < needed
                      ? `${answered} of ${questions.length} answered. At least ${needed} are needed.`
                      : `${answered} of ${questions.length} answered.`}
                </p>
              </div>
            </div>
          </Panel>
        </form>

        <ModelFacts check={check} className="min-w-0 lg:col-span-4 lg:col-start-9 lg:row-start-2" />
      </div>
    </>
  );
};

const HealthCheck: React.FC = () => {
  const { kind } = useParams();
  const [data, setData] = useState<CheckList | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    checksApi
      .list()
      .then((list) => active && setData(list))
      .catch((err) => active && setError(apiErrorMessage(err, 'This check could not be loaded.')));
    return () => {
      active = false;
    };
  }, []);

  const check = data?.checks.find((c) => c.id === kind);
  const problem =
    error || (data && !check ? 'There is no such check.' : check && !check.available ? `This check is not available. ${check.reason}.` : '');

  return (
    <AppShell>
      {!data && !error ? (
        <PageLoader label="Opening the check" />
      ) : (
        <>
          <PageHeader
            breadcrumb={<Breadcrumb to="/checks">All health checks</Breadcrumb>}
            title={check?.title ?? 'Health check'}
            description={check?.intro}
          />
          {problem ? (
            <Alert tone="error">{problem}</Alert>
          ) : (
            <HealthCheckForm key={check!.id} check={check!} known={data!.known} />
          )}
        </>
      )}
    </AppShell>
  );
};

export default HealthCheck;
