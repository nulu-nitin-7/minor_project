import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { SendHorizontal } from 'lucide-react';
import { assistantApi } from '../services/assistantApi';
import type { AssistantAnswer } from '../services/assistantApi';
import { apiErrorMessage } from '../services/apiClient';
import AppShell from '../components/AppShell';
import { Alert, Button, Input, MedicalDisclaimer, PageHeader, Panel, Spinner } from '../components/ui';

interface Turn {
  id: number;
  question: string;
  answer?: AssistantAnswer;
  error?: string;
  pending?: boolean;
}

/** Where the answer came from: which reports, and what wrote it. */
const sourceLine = (answer: AssistantAnswer) => {
  const used = new Set(answer.citations.map((c) => c.recordId)).size;
  const total = answer.groundedIn.analysedRecords;
  const drawn =
    used === 0 ? 'No report values were used' : `Drawn from ${used} of your ${total} report${total === 1 ? '' : 's'}`;
  return `${drawn}. ${answer.source === 'openai' ? 'Worded by a language model.' : 'Written by fixed rules.'}`;
};

const AnswerCard: React.FC<{ turn: Turn }> = ({ turn }) => {
  const answer = turn.answer;
  const safety = answer?.kind === 'SAFETY';
  const sources = (answer?.citations ?? []).filter(
    (c, index, all) => all.findIndex((x) => x.recordId === c.recordId) === index
  );

  return (
    <div className="animate-in">
      <p className="ml-auto w-fit max-w-[85%] rounded-2xl bg-primary px-5 py-3 text-sm text-on-primary">
        {turn.question}
      </p>
      <div className="mt-3 max-w-[68ch]" aria-live="polite">
        {turn.pending ? (
          <p className="inline-flex items-center gap-3 rounded-2xl bg-sunken px-5 py-3 text-sm text-muted">
            <Spinner className="h-5 w-5 text-primary" />
            Looking through your reports…
          </p>
        ) : turn.error ? (
          <Alert tone="error">{turn.error}</Alert>
        ) : answer ? (
          <div className={`rounded-2xl p-5 ${safety ? 'bg-high-soft' : answer.refused ? 'bg-low-soft' : 'bg-sunken'}`}>
            {answer.refused && (
              <h3 className={`mb-1.5 text-base ${safety ? 'text-high' : 'text-low'}`}>
                {safety ? 'If this is urgent, get help now' : 'This is outside what the assistant can answer'}
              </h3>
            )}
            <div className="space-y-2 text-sm text-ink">
              {answer.answer
                .split('\n')
                .filter(Boolean)
                .map((line, index) =>
                  line.startsWith('- ') ? (
                    <p key={index} className="flex gap-3 pl-1">
                      <span className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span>{line.slice(2)}</span>
                    </p>
                  ) : (
                    <p key={index}>{line}</p>
                  )
                )}
            </div>
            {sources.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs" aria-label="Reports used">
                {sources.map((citation) => (
                  <li key={citation.recordId} className="min-w-0">
                    <Link to={`/reports/${citation.recordId}`} className="link break-words">
                      {citation.fileName}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted">{sourceLine(answer)}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
};

const Assistant: React.FC = () => {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [disclaimer, setDisclaimer] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    assistantApi.suggestions().then(setSuggestions).catch(() => setSuggestions([]));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [turns]);

  const ask = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    const id = Date.now();
    setTurns((current) => [...current, { id, question: trimmed, pending: true }]);
    setQuestion('');
    setBusy(true);
    try {
      const answer = await assistantApi.ask(trimmed);
      setDisclaimer(answer.disclaimer);
      setTurns((current) =>
        current.map((turn) => (turn.id === id ? { ...turn, answer, pending: false } : turn))
      );
    } catch (err) {
      const message = apiErrorMessage(err, 'The assistant could not answer that.');
      setTurns((current) =>
        current.map((turn) => (turn.id === id ? { ...turn, error: message, pending: false } : turn))
      );
    } finally {
      setBusy(false);
    }
  };

  const suggestionButton = (suggestion: string) => (
    <button
      key={suggestion}
      type="button"
      onClick={() => ask(suggestion)}
      className="pressable cursor-pointer rounded-full bg-primary-soft px-4 py-2 text-left text-xs font-semibold text-primary-ink hover:bg-primary-line"
    >
      {suggestion}
    </button>
  );

  return (
    <AppShell>
      <PageHeader
        title="Assistant"
        description="Ask about your own results. Answers come from your reports and link back to them."
      />

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        <Panel className="flex min-h-[36rem] min-w-0 flex-col lg:col-span-8">
          <div className="flex-1 space-y-7 px-5 py-6 sm:px-7">
            {turns.length === 0 ? (
              <div className="flex h-full min-h-80 flex-col justify-center">
                <h2 className="max-w-[18ch] text-2xl">What would you like to know about your results?</h2>
                <p className="mt-2 max-w-[52ch] text-sm text-muted">
                  Ask which values are out of range, what a test measures, or how a value has changed.
                </p>
                {suggestions.length > 0 && (
                  <div className="mt-6 flex flex-wrap gap-2">{suggestions.map(suggestionButton)}</div>
                )}
              </div>
            ) : (
              turns.map((turn) => <AnswerCard key={turn.id} turn={turn} />)
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              ask(question);
            }}
            className="sticky bottom-20 rounded-b-2xl bg-surface px-5 pb-5 pt-3 sm:px-7 sm:pb-7 lg:bottom-0"
          >
            {turns.length > 0 && suggestions.length > 0 && (
              <div className="scroll-x mb-3 flex gap-2 whitespace-nowrap md:flex-wrap md:whitespace-normal">
                {suggestions.slice(0, 3).map(suggestionButton)}
              </div>
            )}
            <div className="flex gap-2">
              <Input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g. Is my cholesterol high?"
                aria-label="Ask a question about your results"
                maxLength={500}
                className="h-13"
              />
              <Button type="submit" loading={busy} disabled={!question.trim()} className="h-13">
                <SendHorizontal className="h-5 w-5" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Ask</span>
              </Button>
            </div>
          </form>
        </Panel>

        <aside className="space-y-5 lg:col-span-4">
          <section className="rounded-2xl bg-sky p-6 text-sm text-sky-ink sm:p-7">
            <h2 className="text-lg text-sky-ink">It can</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>explain your values next to their reference ranges</li>
              <li>say what a test measures, in plain words</li>
              <li>show how a value moved across your reports</li>
            </ul>
            <h2 className="mt-6 text-lg text-sky-ink">It cannot</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>diagnose you or suggest medicines</li>
              <li>change a treatment</li>
              <li>answer about a value that is not in your reports</li>
            </ul>
          </section>
          <MedicalDisclaimer text={disclaimer || undefined} />
        </aside>
      </div>
    </AppShell>
  );
};

export default Assistant;
