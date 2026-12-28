import React, { useState } from 'react';
import { Input } from './ui';

/** A password field with a Show / Hide button inside it. */
const PasswordInput: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({ className = '', ...props }) => {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={shown ? 'text' : 'password'} className={`pr-18 ${className}`} />
      <button
        type="button"
        onClick={() => setShown((prev) => !prev)}
        className="absolute inset-y-0 right-0 cursor-pointer px-4 text-xs font-semibold text-primary-ink"
        aria-label={shown ? 'Hide password' : 'Show password'}
      >
        {shown ? 'Hide' : 'Show'}
      </button>
    </div>
  );
};

export default PasswordInput;
