import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi, apiErrorMessage } from '../services/authApi';
import { useAuth } from '../context/AuthContext';
import { Alert, Button, Field, Input } from '../components/ui';
import AuthShell from '../components/AuthShell';
import PasswordInput from '../components/PasswordInput';

type Role = 'PATIENT' | 'DOCTOR';

const ROLES: { value: Role; title: string; description: string }[] = [
  { value: 'PATIENT', title: 'Patient', description: 'Add reports and choose who sees them.' },
  { value: 'DOCTOR', title: 'Clinician', description: 'Read what patients share with you.' },
];

const Register: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [role, setRole] = useState<Role>('PATIENT');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    specialization: '',
    clinicName: '',
    registrationNumber: '',
    city: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const passwordProblem =
    form.password && (form.password.length < 8 || !/[a-zA-Z]/.test(form.password) || !/[0-9]/.test(form.password))
      ? 'Use at least 8 characters, including a letter and a number.'
      : undefined;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (passwordProblem) return;
    setError('');
    setBusy(true);
    try {
      const data = await authApi.register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role,
        ...(role === 'DOCTOR'
          ? {
              specialization: form.specialization.trim() || undefined,
              clinicName: form.clinicName.trim() || undefined,
              registrationNumber: form.registrationNumber.trim() || undefined,
              city: form.city.trim() || undefined,
            }
          : {}),
      });
      login(data.accessToken, data.user);
      navigate(role === 'DOCTOR' ? '/provider' : '/dashboard', { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err, 'We could not create your account.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      headline="Keep every report. Share only what you choose."
      support="Your reports stay private until you give a doctor access, and you can end that access at any time."
    >
      <h1 className="text-3xl">Create your account</h1>

      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        {error && <Alert tone="error">{error}</Alert>}

        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-ink">I am a</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {ROLES.map((option) => (
              <label
                key={option.value}
                className="pressable cursor-pointer rounded-xl bg-sunken p-4 ring-[1.5px] ring-inset ring-line-strong has-checked:bg-primary-soft has-checked:ring-2 has-checked:ring-primary has-focus-visible:outline-3 has-focus-visible:outline-primary"
              >
                <input
                  type="radio"
                  name="role"
                  value={option.value}
                  checked={role === option.value}
                  onChange={() => setRole(option.value)}
                  className="sr-only"
                />
                <span className="block text-sm font-semibold text-ink">{option.title}</span>
                <span className="block text-xs text-ink-soft">{option.description}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Field label="Full name" htmlFor="name">
          <Input id="name" value={form.name} onChange={set('name')} autoComplete="name" required className="h-13" />
        </Field>

        <Field label="Email address" htmlFor="email">
          <Input
            id="email"
            type="email"
            value={form.email}
            onChange={set('email')}
            autoComplete="email"
            required
            className="h-13"
          />
        </Field>

        <Field
          label="Password"
          htmlFor="password"
          error={passwordProblem}
          hint="At least 8 characters with a letter and a number."
        >
          <PasswordInput
            id="password"
            value={form.password}
            onChange={set('password')}
            autoComplete="new-password"
            required
            aria-invalid={passwordProblem ? true : undefined}
            className="h-13"
          />
        </Field>

        {role === 'DOCTOR' && (
          <fieldset className="animate-in pt-2">
            <legend className="text-lg font-semibold text-ink">Clinical details</legend>
            <p className="text-xs text-muted">Optional. Patients see these when you ask for access.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Specialisation" htmlFor="specialization">
                <Input
                  id="specialization"
                  value={form.specialization}
                  onChange={set('specialization')}
                  placeholder="e.g. Cardiology"
                />
              </Field>
              <Field label="City" htmlFor="city">
                <Input id="city" value={form.city} onChange={set('city')} placeholder="e.g. Mumbai" />
              </Field>
              <Field label="Clinic or hospital" htmlFor="clinicName">
                <Input id="clinicName" value={form.clinicName} onChange={set('clinicName')} />
              </Field>
              <Field label="Licence number" htmlFor="registrationNumber">
                <Input
                  id="registrationNumber"
                  value={form.registrationNumber}
                  onChange={set('registrationNumber')}
                  placeholder="e.g. MCI-104477"
                />
              </Field>
            </div>
          </fieldset>
        )}

        <Button type="submit" size="lg" loading={busy} className="w-full">
          {busy ? 'Creating account…' : `Create ${role === 'DOCTOR' ? 'clinician' : 'patient'} account`}
        </Button>
      </form>

      <p className="mt-7 text-sm text-ink-soft">
        Already have an account?{' '}
        <Link to="/login" className="link">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
};

export default Register;
