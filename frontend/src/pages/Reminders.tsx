import React, { useCallback, useEffect, useState } from 'react';
import { BellRing, Check, Trash2 } from 'lucide-react';
import { remindersApi } from '../services/remindersApi';
import type { Reminder } from '../services/remindersApi';
import { apiErrorMessage } from '../services/apiClient';
import { formatDate } from '../lib/format';
import AppShell from '../components/AppShell';
import { useToast } from '../context/ToastContext';
import {
  Alert, Button, EmptyState, Field, IconButton, Input, PageHeader, Panel, PanelHeader, Skeleton, Textarea,
} from '../components/ui';

const DAY = 24 * 60 * 60 * 1000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/** Whole calendar days from today to the due date: negative means overdue. */
const daysUntil = (iso: string) => Math.round((startOfDay(new Date(iso)) - startOfDay(new Date())) / DAY);

/** How close a reminder is, in words. Colour only backs up the words. */
const DueText: React.FC<{ dueAt: string }> = ({ dueAt }) => {
  const days = daysUntil(dueAt);
  const words =
    days < 0
      ? `${-days} ${-days === 1 ? 'day' : 'days'} overdue`
      : days === 0
        ? 'Due today'
        : days === 1
          ? 'Due tomorrow'
          : `Due in ${days} days`;
  return (
    <p className="text-sm">
      <span className={`font-semibold ${days < 0 ? 'text-high' : days <= 7 ? 'text-low' : 'text-ink-soft'}`}>{words}</span>
      <span className="text-muted">, {formatDate(dueAt)}</span>
    </p>
  );
};

const Reminders: React.FC = () => {
  const toast = useToast();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueAt, setDueAt] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await remindersApi.list();
      setReminders(data.reminders);
      setError('');
    } catch (err) {
      setError(apiErrorMessage(err, 'We could not load your reminders.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !dueAt) return;
    setBusy(true);
    setError('');
    try {
      await remindersApi.create({
        title: title.trim(),
        notes: notes.trim() || undefined,
        dueAt: new Date(dueAt).toISOString(),
      });
      setTitle('');
      setNotes('');
      setDueAt('');
      toast.success('Reminder added');
      await load();
    } catch (err) {
      const msg = apiErrorMessage(err, 'The reminder could not be saved.');
      setError(msg);
      toast.error('Could not save', msg);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (reminder: Reminder) => {
    try {
      await remindersApi.setCompleted(reminder.id, !reminder.completed);
      if (!reminder.completed) {
        toast.success('Marked done', reminder.title);
      } else {
        toast.info('Reopened', reminder.title);
      }
      await load();
    } catch (err) {
      const msg = apiErrorMessage(err, 'The reminder could not be updated.');
      setError(msg);
      toast.error('Could not update', msg);
    }
  };

  const remove = async (reminder: Reminder) => {
    try {
      await remindersApi.remove(reminder.id);
      toast.info('Reminder deleted', reminder.title);
      await load();
    } catch (err) {
      const msg = apiErrorMessage(err, 'The reminder could not be removed.');
      setError(msg);
      toast.error('Could not delete', msg);
    }
  };

  const open = reminders
    .filter((r) => !r.completed)
    .sort((x, y) => new Date(x.dueAt).getTime() - new Date(y.dueAt).getTime());
  const done = reminders.filter((r) => r.completed);

  return (
    <AppShell>
      <PageHeader
        title="Reminders"
        description="Notes to yourself about tests and visits. They stay in your account: no texts, emails or alerts are sent."
      />

      {error && <Alert tone="error" className="mb-5">{error}</Alert>}

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 space-y-5 lg:col-span-7 xl:col-span-8">
          <Panel className="overflow-hidden">
            {loading ? (
              <div className="space-y-4 p-6">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : open.length === 0 ? (
              <EmptyState
                icon={BellRing}
                title="No reminders"
                description="Add one for a test your doctor asked you to repeat, or for your next visit."
              />
            ) : (
              <ul className="divide-y divide-line-soft">
                {open.map((reminder) => (
                  <li key={reminder.id} className="flex items-start gap-4 px-5 py-5 sm:px-7">
                    <button
                      type="button"
                      onClick={() => toggle(reminder)}
                      className="pressable grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border-2 border-line-strong text-transparent hover:border-primary hover:bg-primary-soft hover:text-primary"
                      aria-label={`Mark done: ${reminder.title}`}
                      title="Mark done"
                    >
                      <Check className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <h2 className="break-words text-base">{reminder.title}</h2>
                      <DueText dueAt={reminder.dueAt} />
                      {reminder.notes && <p className="mt-1 max-w-[60ch] text-sm text-ink-soft">{reminder.notes}</p>}
                    </div>
                    <IconButton label={`Delete reminder: ${reminder.title}`} onClick={() => remove(reminder)}>
                      <Trash2 className="h-5 w-5" aria-hidden="true" />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {done.length > 0 && (
            <Panel className="overflow-hidden">
              <PanelHeader title="Done" />
              <ul className="pb-4">
                {done.map((reminder) => (
                  <li key={reminder.id} className="flex items-center gap-4 px-5 py-2 sm:px-7">
                    <Check className="h-5 w-5 shrink-0 text-normal" aria-hidden="true" />
                    <p className="min-w-0 flex-1 text-sm text-ink-soft">
                      {reminder.title}
                      <span className="block text-xs text-muted">Was due {formatDate(reminder.dueAt)}</span>
                    </p>
                    <Button size="sm" variant="ghost" onClick={() => toggle(reminder)}>
                      Reopen
                    </Button>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <Panel as="section" className="lg:col-span-5 xl:col-span-4">
          <PanelHeader title="Add a reminder" />
          <form onSubmit={add} className="space-y-5 px-5 pb-6 sm:px-7 sm:pb-7">
            <Field label="What to remember" htmlFor="reminder-title">
              <Input
                id="reminder-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Repeat the lipid test"
                required
                maxLength={120}
              />
            </Field>
            <Field label="Date" htmlFor="reminder-date">
              <Input id="reminder-date" type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} required />
            </Field>
            <Field label="Notes" htmlFor="reminder-notes" hint="Optional">
              <Textarea
                id="reminder-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={500}
              />
            </Field>
            <Button type="submit" loading={busy} disabled={!title.trim() || !dueAt} className="w-full">
              Add reminder
            </Button>
          </form>
        </Panel>
      </div>
    </AppShell>
  );
};

export default Reminders;
