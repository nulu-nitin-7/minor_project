/** Layout of the entry pages: the form on the left, the MedLens stage on the right. */
import React from 'react';
import { Link } from 'react-router-dom';
import Logo from './Logo';
import ReportLens from './ReportLens';
import TextSizeControl from './TextSizeControl';
import ThemeToggle from './ThemeToggle';

const AuthShell: React.FC<{ headline: string; support: string; children: React.ReactNode }> = ({
  headline,
  support,
  children,
}) => (
  <div className="min-h-screen bg-surface lg:grid lg:grid-cols-[minmax(26rem,5fr)_7fr]">
    <main className="flex flex-col px-5 py-5 sm:px-10 lg:px-14 lg:py-8">
      <div className="mx-auto flex w-full max-w-[27rem] items-center justify-between gap-3">
        <Link to="/login" aria-label="Health Buddy sign in">
          <Logo />
        </Link>
        <div className="-mr-3 flex items-center">
          <TextSizeControl />
          <ThemeToggle />
        </div>
      </div>
      <div className="mx-auto my-auto w-full max-w-[27rem] py-10 lg:py-12">{children}</div>
      <p className="mx-auto w-full max-w-[27rem] text-xs text-muted">
        Health Buddy explains lab reports. It is not a diagnostic device and does not replace a doctor.
      </p>
    </main>

    <aside className="p-3 sm:p-5 lg:sticky lg:top-0 lg:h-screen lg:pl-0">
      <div className="stage flex h-full flex-col rounded-3xl p-3 sm:p-5">
        <div className="px-3 pt-4 sm:px-6 sm:pt-7">
          <h2 className="max-w-[16ch] text-3xl tracking-tight text-ink xl:text-4xl">{headline}</h2>
          <p className="mt-3 max-w-[46ch] text-sm text-ink-soft">{support}</p>
        </div>
        <ReportLens className="flex-1 lg:-mt-6" />
      </div>
    </aside>
  </div>
);

export default AuthShell;
