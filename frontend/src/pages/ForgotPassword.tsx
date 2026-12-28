import React from 'react';
import { Breadcrumb } from '../components/ui';
import AuthShell from '../components/AuthShell';

/**
 * Password reset is not implemented in this build.
 *
 * Saying so plainly is deliberate: a screen that pretends to send a reset email
 * and silently does nothing is worse than one that tells the truth.
 */
const ForgotPassword: React.FC = () => (
  <AuthShell
    headline="Know what your lab report says."
    support="Move the lens over the report. MedLens reads each value, checks it against its reference range and explains it in plain words."
  >
    <h1 className="text-3xl">Password reset is not available yet</h1>
    <p className="mt-4 text-base text-ink-soft">
      Resetting a password needs an email service, and this installation does not have one. We would rather tell you
      than show a form that does nothing.
    </p>
    <p className="mt-3 text-base text-ink-soft">
      If you cannot sign in, ask the person who runs this installation to set a new password for you.
    </p>
    <div className="mt-8">
      <Breadcrumb to="/login">Back to sign in</Breadcrumb>
    </div>
  </AuthShell>
);

export default ForgotPassword;
