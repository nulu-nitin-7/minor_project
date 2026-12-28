/** The result of a health check: the score, which answers moved it, and what to do next. */
import React, { useState } from 'react';
import { Phone } from 'lucide-react';
import type { CheckResult as Result } from '../services/checksApi';
import { wholeScore } from '../lib/checks';
import { Alert, Button, MedicalDisclaimer, Panel, PanelHeader } from './ui';

const SHOWN_FIRST = 8;

const signed = (points: number) =>
  `${points > 0 ? '+' : points < 0 ? '−' : ''}${Math.abs(points).toFixed(1)}`;

/** The score from 0 to 100 with the cut-off where it really is. */
const ScoreScale: React.FC<{ result: Result }> = ({ result: { score, cutoff, above } }) => (
  <div className="mt-6" aria-hidden="true">
    <div className="relative h-2.5 rounded-full bg-deep-soft">
      <span className="absolute -inset-y-1 w-0.5 bg-on-deep-soft" style={{ left: `${cutoff}%` }} />
      <span
        className={`absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-3 border-deep ${
          above ? 'bg-[#ffb4a6]' : 'bg-on-deep'
        }`}
        style={{ left: `${Math.max(2, Math.min(98, score))}%` }}
      />
    </div>
    <div className="relative mt-2 h-5 text-xs text-on-deep-soft tabular">
      <span className="absolute left-0">0</span>
      <span className="absolute -translate-x-1/2" style={{ left: `${cutoff}%` }}>
        cut-off {cutoff}
      </span>
      <span className="absolute right-0">100</span>
    </div>
  </div>
);

/** One bar per answer, from the average person outwards: to the right it raised the score, to the left it lowered it. */
const Reasons: React.FC<{ result: Result }> = ({ result }) => {
  const [all, setAll] = useState(false);
  const { reasons } = result;
  const largest = Math.max(1, ...reasons.map((r) => Math.abs(r.points)));
  const shown = all ? reasons : reasons.slice(0, SHOWN_FIRST);
  return (
    <Panel as="section" className="min-w-0">
      <PanelHeader
        title="What moved this score"
        description={`The average person in the study scores ${Math.round(result.average)}. From there, each answer raised or lowered the score by this many points.`}
      />
      <div className="px-5 pb-6 sm:px-7 sm:pb-7">
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-soft" aria-hidden="true">
          <li className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-lowered" /> Lowered it
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-raised" /> Raised it
          </li>
        </ul>
        <ul className="mt-2 divide-y divide-line-soft">
          {shown.map(({ key, name, answer, points }) => (
            <li
              key={key}
              className="grid grid-cols-[minmax(0,1fr)_3.5rem] items-center gap-x-4 gap-y-2 py-2.5 sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_3.5rem]"
            >
              <p className="min-w-0 text-sm font-semibold text-ink">
                {name}
                <span className="block break-words text-xs font-normal text-muted">{answer}</span>
              </p>
              <div
                className="relative col-span-2 row-start-2 h-2.5 sm:col-span-1 sm:col-start-2 sm:row-start-1"
                aria-hidden="true"
              >
                <span className="absolute -inset-y-2 left-1/2 w-px bg-line-strong" />
                <span
                  className={`absolute inset-y-0 ${
                    points > 0 ? 'left-1/2 rounded-r-sm bg-raised' : 'right-1/2 rounded-l-sm bg-lowered'
                  }`}
                  style={{ width: `${(Math.abs(points) / largest) * 50}%` }}
                />
              </div>
              <p className="tabular text-right text-sm font-semibold text-ink">{signed(points)}</p>
            </li>
          ))}
        </ul>
        {reasons.length > SHOWN_FIRST && (
          <Button variant="secondary" size="sm" className="mt-3" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? 'Show the main ones' : `Show all ${reasons.length} answers`}
          </Button>
        )}
        <div className="mt-4 max-w-[70ch] space-y-2 text-xs text-muted empty:hidden">
          {result.note && <p>{result.note}</p>}
          {result.skipped.length > 0 && <p>A skipped question can move the score too, because the model assumes the usual answer for it.</p>}
          {result.outside.length > 0 && (
            <p>Outside what the model has seen, so the score is less certain: {result.outside.join(', ')}.</p>
          )}
        </div>
      </div>
    </Panel>
  );
};

const NextSteps: React.FC<{ result: Result }> = ({ result }) => (
  <section className="rounded-3xl bg-sky p-6 text-sky-ink sm:p-8">
    <h2 className="text-lg text-sky-ink">What to do next</h2>
    <p className="mt-2 text-sm">{result.next}</p>
    {result.support !== 'none' && (
      <>
        <h3 className="mt-6 text-base text-sky-ink">Someone to talk to</h3>
        <p className="mt-1 text-sm">Tele-MANAS is a free mental health helpline in India, open day and night.</p>
        <a
          href="tel:14416"
          className="pressable mt-4 inline-flex items-center gap-2 rounded-full bg-sky-ink px-6 py-3 text-sm font-semibold text-sky"
        >
          <Phone className="h-4 w-4" aria-hidden="true" />
          Call 14416
        </a>
      </>
    )}
  </section>
);

/** `known` is what the study found out about a sample person. */
const CheckResult: React.FC<{ result: Result; known?: { text: string; agrees: boolean } }> = ({ result, known }) => (
  <div>
    {result.support === 'urgent' && (
      <Alert tone="warning" title="This is worth talking about today" className="mb-5">
        Nobody has to carry the feeling that life is meaningless alone. Talk to someone you trust, to a doctor, or to
        the free helpline Tele-MANAS on{' '}
        <a href="tel:14416" className="link">
          14416
        </a>
        , open day and night. If you might hurt yourself, get help at once.
      </Alert>
    )}
    <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
      <div className="min-w-0 space-y-5 lg:col-span-5">
        <section className="rounded-3xl bg-deep p-6 text-on-deep sm:p-9">
          <h2 className="text-sm font-normal text-on-deep-soft">{result.title}, pattern score</h2>
          <p className="mt-2">
            <span className="tabular text-4xl font-semibold">
              {wholeScore(result.score, result.above, result.cutoff)}
            </span>{' '}
            <span className="text-sm text-on-deep-soft">out of 100</span>
          </p>
          <ScoreScale result={result} />
          <p className="mt-5 text-lg font-semibold">{result.headline}</p>
          {known && (
            <p className="mt-4 rounded-xl bg-deep-soft p-4 text-sm">
              In the study, this person {known.text}.{' '}
              <span className="font-semibold">The model {known.agrees ? 'agrees' : 'got this one wrong'}.</span>
            </p>
          )}
          <p className="mt-4 text-xs text-on-deep-soft">
            The score shows how closely the answers match people with the condition. It is not the chance of being ill.
          </p>
        </section>
        <NextSteps result={result} />
      </div>
      <div className="min-w-0 space-y-5 lg:col-span-7">
        <Reasons result={result} />
        <MedicalDisclaimer text="A computer model worked this out from the answers. It can be wrong and does not replace a doctor. Talk to a doctor before you act on it." />
      </div>
    </div>
  </div>
);

export default CheckResult;
