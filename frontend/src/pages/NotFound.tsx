import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogoMark } from '../components/Logo';

const NotFound: React.FC = () => {
  const { user } = useAuth();
  const home = !user ? '/login' : user.role === 'DOCTOR' ? '/provider' : '/dashboard';

  return (
    <main className="flex min-h-screen items-center justify-center px-5">
      <div className="w-full max-w-lg">
        <LogoMark className="h-16 w-16" />
        <h1 className="mt-6 text-3xl">We could not find that page</h1>
        <p className="mt-3 text-base text-muted">
          The link may be out of date, or the report may have been removed.
        </p>
        <Link
          to={home}
          className="pressable mt-8 inline-flex rounded-full bg-primary px-7 py-3 text-base font-semibold text-on-primary hover:bg-primary-dark"
        >
          {user ? 'Go to your home page' : 'Go to sign in'}
        </Link>
      </div>
    </main>
  );
};

export default NotFound;
