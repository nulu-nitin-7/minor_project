import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, QrCode, RefreshCw, X } from 'lucide-react';
import { usersApi } from '../services/usersApi';
import type { UserProfile } from '../services/usersApi';
import { apiErrorMessage } from '../services/apiClient';
import { formatDate } from '../lib/format';
import AppShell from '../components/AppShell';
import { useToast } from '../context/ToastContext';
import {
  Alert, Avatar, Badge, Button, Checkbox, Field, IconButton, Input, PageHeader, PageLoader, Panel, PanelHeader, Select,
} from '../components/ui';

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const SEXES = [
  { value: '', label: 'Not provided' },
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'other', label: 'Other' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

/** Free-text list editor used for allergies and long-term conditions. */
const TagEditor: React.FC<{
  id: string;
  label: string;
  hint: string;
  values: string[];
  onChange: (values: string[]) => void;
}> = ({ id, label, hint, values, onChange }) => {
  const [draft, setDraft] = useState('');

  const add = () => {
    const value = draft.trim();
    if (!value) return;
    if (!values.some((v) => v.toLowerCase() === value.toLowerCase())) {
      onChange([...values, value]);
    }
    setDraft('');
  };

  return (
    <Field label={label} htmlFor={id} hint={hint}>
      {values.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2">
          {values.map((value) => (
            <li
              key={value}
              className="inline-flex items-center gap-1 rounded-full bg-primary-soft py-1 pl-4 pr-1 text-sm font-semibold text-primary-ink"
            >
              {value}
              <button
                type="button"
                onClick={() => onChange(values.filter((v) => v !== value))}
                aria-label={`Remove ${value}`}
                className="pressable grid h-8 w-8 cursor-pointer place-items-center rounded-full hover:bg-surface"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <Input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          maxLength={80}
        />
        <Button type="button" variant="secondary" onClick={add} disabled={!draft.trim()}>
          Add
        </Button>
      </div>
    </Field>
  );
};

const CARD_FIELDS: Array<{ key: string; label: string }> = [
  { key: 'name', label: 'Full name' },
  { key: 'bloodType', label: 'Blood group' },
  { key: 'allergies', label: 'Allergies' },
  { key: 'conditions', label: 'Long-term conditions' },
  { key: 'emergencyContact', label: 'Emergency contact' },
];

/** Printable emergency QR code */
const EmergencyCardPanel: React.FC = () => {
  const [include, setInclude] = useState<string[]>(CARD_FIELDS.map((f) => f.key));
  const [card, setCard] = useState<{ text: string; qrDataUrl: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const toast = useToast();

  const toggle = (key: string) =>
    setInclude((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const generate = async () => {
    setBusy(true);
    setMessage('');
    try {
      const res = await usersApi.emergencyCard(include);
      setCard(res);
      toast.success('Emergency card ready', 'You can download it and print it.');
    } catch (err) {
      setCard(null);
      const msg = apiErrorMessage(err, 'The emergency card could not be created.');
      setMessage(msg);
      toast.error('Could not make the card', msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel as="section">
      <PanelHeader
        title="Emergency card"
        description="A QR code to print and carry. Anyone can scan it, without signing in or being online."
      />
      <div className="px-5 pb-6 sm:px-7 sm:pb-7">
        <fieldset>
          <legend className="mb-3 text-sm text-ink-soft">
            Anyone who finds the card can read what you put on it, so pick only what you want to show.
          </legend>
          <div className="space-y-3">
            {CARD_FIELDS.map((f) => (
              <Checkbox key={f.key} checked={include.includes(f.key)} onChange={() => toggle(f.key)} label={f.label} />
            ))}
          </div>
        </fieldset>
        <Button
          variant="secondary"
          onClick={generate}
          loading={busy}
          disabled={include.length === 0}
          className="mt-5 w-full"
        >
          <QrCode className="h-5 w-5" aria-hidden="true" />
          {card ? 'Make it again' : 'Make the card'}
        </Button>

        {message && <Alert tone="error" className="mt-4">{message}</Alert>}

        {card && (
          <div className="animate-in mt-5 rounded-xl bg-sunken p-5 text-center">
            <img
              src={card.qrDataUrl}
              alt="Emergency QR code"
              className="mx-auto h-44 w-44 rounded-xl bg-white object-contain p-2.5"
            />
            <a
              href={card.qrDataUrl}
              download="health-buddy-emergency-card.png"
              className="link mt-3 inline-block text-sm"
            >
              Download the image
            </a>
            <details className="mt-3 text-left text-xs">
              <summary className="cursor-pointer font-semibold text-primary-ink">What the code says</summary>
              <pre className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap font-sans text-ink-soft">{card.text}</pre>
            </details>
          </div>
        )}
      </div>
    </Panel>
  );
};

const Profile: React.FC = () => {
  const toast = useToast();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);

  const [form, setForm] = useState({
    name: '',
    bloodType: '',
    sex: '',
    dateOfBirth: '',
    abhaId: '',
    emergencyName: '',
    emergencyPhone: '',
    specialization: '',
    clinicName: '',
    registrationNumber: '',
    city: '',
  });
  const [allergies, setAllergies] = useState<string[]>([]);
  const [conditions, setConditions] = useState<string[]>([]);

  const hydrate = useCallback((data: UserProfile) => {
    setProfile(data);
    setForm({
      name: data.name ?? '',
      bloodType: data.bloodType ?? '',
      sex: data.sex ?? '',
      dateOfBirth: data.dateOfBirth ? data.dateOfBirth.slice(0, 10) : '',
      abhaId: data.abhaId ?? '',
      emergencyName: data.emergencyName ?? '',
      emergencyPhone: data.emergencyPhone ?? '',
      specialization: data.specialization ?? '',
      clinicName: data.clinicName ?? '',
      registrationNumber: data.registrationNumber ?? '',
      city: data.city ?? '',
    });
    setAllergies(data.allergies ?? []);
    setConditions(data.chronicConditions ?? []);
  }, []);

  useEffect(() => {
    usersApi
      .getProfile()
      .then(hydrate)
      .catch((err) => setError(apiErrorMessage(err, 'We could not load your profile.')))
      .finally(() => setLoading(false));
  }, [hydrate]);

  const isDoctor = profile?.role === 'DOCTOR';

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const payload = isDoctor
        ? {
            name: form.name.trim(),
            specialization: form.specialization.trim() || null,
            clinicName: form.clinicName.trim() || null,
            registrationNumber: form.registrationNumber.trim() || null,
            city: form.city.trim() || null,
          }
        : {
            name: form.name.trim(),
            bloodType: form.bloodType || null,
            sex: form.sex || null,
            dateOfBirth: form.dateOfBirth || null,
            abhaId: form.abhaId.trim() || null,
            emergencyName: form.emergencyName.trim() || null,
            emergencyPhone: form.emergencyPhone.trim() || null,
            allergies,
            chronicConditions: conditions,
          };
      const updated = await usersApi.updateProfile(payload as Partial<UserProfile>);
      hydrate(updated);
      setNotice('Your profile has been saved.');
      toast.success('Profile saved');
    } catch (err) {
      const msg = apiErrorMessage(err, 'Your profile could not be saved.');
      setError(msg);
      toast.error('Could not save', msg);
    } finally {
      setSaving(false);
    }
  };

  const rotate = async () => {
    try {
      const next = await usersApi.rotateShareCode();
      setProfile((current) => (current ? { ...current, shareCode: next } : current));
      setNotice('You have a new share code. The old one no longer works.');
      toast.info('You have a new share code');
    } catch (err) {
      const msg = apiErrorMessage(err, 'A new share code could not be issued.');
      setError(msg);
      toast.error('Could not get a new code', msg);
    }
  };

  const copyCode = async () => {
    if (!profile?.shareCode) return;
    try {
      await navigator.clipboard.writeText(profile.shareCode);
      setCopied(true);
      toast.success('Share code copied', profile.shareCode);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback
    }
  };

  if (loading) {
    return (
      <AppShell>
        <PageLoader label="Loading your profile" />
      </AppShell>
    );
  }

  // Calculate age if DOB is provided
  const calculateAge = (dob: string) => {
    if (!dob) return null;
    const diff = Date.now() - new Date(dob).getTime();
    const ageDate = new Date(diff);
    return Math.abs(ageDate.getUTCFullYear() - 1970);
  };

  const age = form.dateOfBirth ? calculateAge(form.dateOfBirth) : null;
  const missing = [
    { label: 'date of birth', done: !!form.dateOfBirth, why: 'shows your age' },
    { label: 'sex', done: !!form.sex, why: 'is used in the anaemia check on Home' },
    { label: 'blood group', done: !!form.bloodType, why: 'can go on your emergency card' },
    {
      label: 'emergency contact',
      done: !!form.emergencyName.trim() && !!form.emergencyPhone.trim(),
      why: 'can go on your emergency card',
    },
  ].filter((item) => !item.done);

  const SECTION = 'px-5 py-7 sm:px-8';

  return (
    <AppShell>
      <PageHeader
        title="Profile"
        description={
          isDoctor
            ? 'Your practice details. Patients see these when you ask for access.'
            : 'Details about you. A doctor sees your records only after you approve, for the time you set.'
        }
      />

      {error && <Alert tone="error" className="mb-4" onDismiss={() => setError('')}>{error}</Alert>}
      {notice && <Alert tone="success" className="mb-4" onDismiss={() => setNotice('')}>{notice}</Alert>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start">
        <form onSubmit={save} className="min-w-0">
          <Panel className="divide-y divide-line-soft">
            <div className="flex flex-wrap items-center gap-4 px-5 py-6 sm:px-8">
              <Avatar name={profile?.name || 'Health Buddy'} className="h-16 w-16 text-xl" />
              <div className="min-w-0 flex-1">
                <h2 className="text-xl">{profile?.name || 'Your account'}</h2>
                <p className="truncate text-sm text-muted">{profile?.email}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge>{isDoctor ? 'Clinician' : 'Patient'}</Badge>
                {age !== null && <Badge>{age} years</Badge>}
                {form.bloodType && <Badge>Blood group {form.bloodType}</Badge>}
              </div>
            </div>

            <section className={SECTION}>
              <h2 className="text-lg">About you</h2>
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                <Field label="Full name" htmlFor="name" required>
                  <Input
                    id="name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    maxLength={80}
                  />
                </Field>
                <Field label="Email address" htmlFor="email" hint="Stored encrypted. It cannot be changed here.">
                  <Input id="email" value={profile?.email ?? ''} disabled />
                </Field>
                {!isDoctor && (
                  <>
                    <Field label="Date of birth" htmlFor="dob">
                      <Input
                        id="dob"
                        type="date"
                        value={form.dateOfBirth}
                        max={new Date().toISOString().slice(0, 10)}
                        onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                      />
                    </Field>
                    <Field label="Sex" htmlFor="sex" hint="Used for the anaemia check on Home. Reports go by what is printed on them.">
                      <Select id="sex" value={form.sex} onChange={(e) => setForm({ ...form, sex: e.target.value })}>
                        {SEXES.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Blood group" htmlFor="blood">
                      <Select
                        id="blood"
                        value={form.bloodType}
                        onChange={(e) => setForm({ ...form, bloodType: e.target.value })}
                      >
                        <option value="">Not provided</option>
                        {BLOOD_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </>
                )}
              </div>
            </section>

            {isDoctor ? (
              <section className={SECTION}>
                <h2 className="text-lg">Your practice</h2>
                <p className="text-sm text-muted">Health Buddy does not check licence numbers with a medical council.</p>
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <Field label="Specialisation" htmlFor="specialization">
                    <Input
                      id="specialization"
                      value={form.specialization}
                      onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                      placeholder="e.g. Cardiology"
                    />
                  </Field>
                  <Field label="City" htmlFor="city">
                    <Input
                      id="city"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      placeholder="e.g. Mumbai"
                    />
                  </Field>
                  <Field label="Clinic or hospital" htmlFor="clinic">
                    <Input
                      id="clinic"
                      value={form.clinicName}
                      onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
                    />
                  </Field>
                  <Field label="Licence number" htmlFor="registration" hint="Patients can see this.">
                    <Input
                      id="registration"
                      value={form.registrationNumber}
                      onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                      placeholder="e.g. MCI-104477"
                    />
                  </Field>
                </div>
              </section>
            ) : (
              <>
                <section className={SECTION}>
                  <h2 className="text-lg">Your health</h2>
                  <p className="text-sm text-muted">Doctors you give access to can see these.</p>
                  <div className="mt-4 space-y-6">
                    <TagEditor
                      id="allergies"
                      label="Allergies"
                      hint="Medicines, foods or anything else, for example penicillin or peanuts."
                      values={allergies}
                      onChange={setAllergies}
                    />
                    <TagEditor
                      id="conditions"
                      label="Long-term conditions"
                      hint="For example type 2 diabetes or asthma."
                      values={conditions}
                      onChange={setConditions}
                    />
                  </div>
                </section>

                <section className={SECTION}>
                  <h2 className="text-lg">Emergency contact</h2>
                  <p className="text-sm text-muted">
                    Used only on your emergency card. Health Buddy does not call or message them.
                  </p>
                  <div className="mt-4 grid gap-5 sm:grid-cols-2">
                    <Field label="Their name" htmlFor="emergency-name">
                      <Input
                        id="emergency-name"
                        value={form.emergencyName}
                        onChange={(e) => setForm({ ...form, emergencyName: e.target.value })}
                        maxLength={80}
                      />
                    </Field>
                    <Field label="Their phone number" htmlFor="emergency-phone">
                      <Input
                        id="emergency-phone"
                        value={form.emergencyPhone}
                        onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })}
                        maxLength={20}
                      />
                    </Field>
                  </div>
                </section>

                <section className={SECTION}>
                  <h2 className="text-lg">National health ID</h2>
                  <div className="mt-4 max-w-md">
                    <Field
                      label="ABHA number or address"
                      htmlFor="abha"
                      hint="Saved as text only. Health Buddy does not connect to the ABDM network."
                    >
                      <Input id="abha" value={form.abhaId} onChange={(e) => setForm({ ...form, abhaId: e.target.value })} />
                    </Field>
                  </div>
                </section>
              </>
            )}

            <div className="flex justify-end px-5 py-5 sm:px-8">
              <Button type="submit" loading={saving} size="lg">
                Save changes
              </Button>
            </div>
          </Panel>
        </form>

        <div className="min-w-0 space-y-5">
          {!isDoctor && missing.length > 0 && (
            <section className="rounded-2xl bg-sky p-6 text-sky-ink sm:p-7">
              <h2 className="text-lg text-sky-ink">Still empty</h2>
              <ul className="mt-2 space-y-2 text-sm">
                {missing.map((item) => (
                  <li key={item.label}>
                    <span className="font-semibold">Your {item.label}</span> {item.why}.
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!isDoctor && profile?.shareCode && (
            <Panel as="section">
              <PanelHeader title="Your share code" description="Give it to a doctor so they can ask for access." />
              <div className="px-5 pb-6 sm:px-7 sm:pb-7">
                <div className="flex flex-wrap items-center gap-x-2">
                  <code className="tabular font-sans text-xl font-semibold tracking-wide text-ink">{profile.shareCode}</code>
                  <IconButton label="Copy share code" onClick={copyCode}>
                    {copied ? <Check className="h-5 w-5" aria-hidden="true" /> : <Copy className="h-5 w-5" aria-hidden="true" />}
                  </IconButton>
                </div>
                <p className="mt-1 text-xs text-muted">It does not show your email address or any report.</p>
                <Button variant="ghost" size="sm" onClick={rotate} className="-ml-4 mt-2">
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Get a new code
                </Button>
              </div>
            </Panel>
          )}

          {!isDoctor && <EmergencyCardPanel />}

          <section className="px-1 text-xs text-muted">
            <h2 className="text-sm">How your data is handled</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>Your email address and phone number are stored encrypted (AES-256-GCM).</li>
              {!isDoctor && <li>Doctors see your records only after you approve, and you can end it at any time.</li>}
              <li>Every time a patient’s records are opened, it is logged.</li>
              <li>
                This is an academic prototype. It is not certified for HIPAA or ABDM, and is meant for sample data only.
              </li>
            </ul>
            <p className="mt-3">
              {profile?.phone && `Phone ${profile.phone}. `}
              {profile?.createdAt && `Account made ${formatDate(profile.createdAt)}.`}
            </p>
          </section>
        </div>
      </div>
    </AppShell>
  );
};

export default Profile;
