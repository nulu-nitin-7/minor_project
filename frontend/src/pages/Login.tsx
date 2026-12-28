import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi, apiErrorMessage } from '../services/authApi';
import { useAuth } from '../context/AuthContext';
import { Alert, Button, Field, Input } from '../components/ui';
import AuthShell from '../components/AuthShell';
import PasswordInput from '../components/PasswordInput';

// Demo sign-in shortcuts exist for local development and the project demo only.
// They are compiled out of production builds unless VITE_ENABLE_DEMO_LOGIN=true.
const DEMO_LOGIN = import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true';

const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const fillDemoAccount = (who: 'patient' | 'doctor') => {
    if (!DEMO_LOGIN) return;
    setError('');
    setEmail(`${who}@healthbuddy.ai`);
    setPassword('Demo@12345');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await authApi.login(email.trim(), password);
      login(data.accessToken, data.user);
      navigate(data.user?.role === 'DOCTOR' ? '/provider' : '/dashboard', { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err, 'We could not sign you in.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      headline="Know what your lab report says."
      support="Move the lens over the report. MedLens reads each value, checks it against its reference range and explains it in plain words."
    >
      <h1 className="text-3xl">Sign in</h1>
      <p className="mt-2 text-base text-muted">Patients and clinicians both sign in here.</p>

      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        {error && <Alert tone="error">{error}</Alert>}

        <Field label="Email address" htmlFor="email">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-13"
          />
        </Field>

        <div>
          <Field label="Password" htmlFor="password">
            <PasswordInput
              id="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-13"
            />
          </Field>
          <Link to="/forgot-password" className="link mt-2.5 inline-block text-xs">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" size="lg" loading={busy} className="w-full">
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      <p className="mt-7 text-sm text-ink-soft">
        New to Health Buddy?{' '}
        <Link to="/register" className="link">
          Create an account
        </Link>
      </p>

      {DEMO_LOGIN && (
        <div className="mt-8 rounded-2xl bg-sunken p-5">
          <p className="text-sm font-semibold text-ink">Just looking around?</p>
          <p className="text-xs text-muted">Fill in a demo account, then press Sign in.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="subtle" size="sm" onClick={() => fillDemoAccount('patient')}>
              Patient demo
            </Button>
            <Button type="button" variant="subtle" size="sm" onClick={() => fillDemoAccount('doctor')}>
              Clinician demo
            </Button>
          </div>
        </div>
      )}
    </AuthShell>
  );
};

export default Login;
