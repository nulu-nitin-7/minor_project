/**
 * The Health Buddy mark: two circles side by side (the buddies). Where they
 * overlap they make a lens, which is MedLens.
 */
import React from 'react';

export const LogoMark: React.FC<{ className?: string }> = ({ className = 'h-9 w-9' }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <circle cx="18" cy="24" r="14" fill="#0e6660" />
    <circle cx="30" cy="24" r="14" fill="#8fd0c5" />
    <path d="M24 11.35a14 14 0 0 1 0 25.3 14 14 0 0 1 0-25.3Z" fill="#f4fbf9" />
  </svg>
);

const Logo: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span className={`inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight text-ink ${className}`}>
    <LogoMark />
    Health Buddy
  </span>
);

export default Logo;
