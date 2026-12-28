/** Shared building blocks. Colours, type and radii come from index.css. */
import React from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  AlertCircle, AlertTriangle, ArrowLeft, CalendarX2, Check, CheckCircle2, ChevronRight,
  Clock, FileX, Info, Loader2, MinusCircle, QrCode, ShieldCheck, ShieldX, X,
} from 'lucide-react';
import type { ParameterStatus, RecordStatus } from '../lib/format';
import { rangeScale, rangeScaleMulti } from '../lib/format';

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

export const Panel: React.FC<{
  className?: string;
  children: React.ReactNode;
  as?: 'div' | 'section' | 'article';
}> = ({ className = '', children, as: Tag = 'div' }) => <Tag className={`panel ${className}`}>{children}</Tag>;

export const PanelHeader: React.FC<{
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}> = ({ title, description, actions, badge }) => (
  <div className="panel-header">
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="text-lg text-ink break-words">{title}</h2>
        {badge}
      </div>
      {description && <p className="mt-0.5 max-w-[65ch] text-xs text-muted break-words">{description}</p>}
    </div>
    {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

/** Page title block. */
export const PageHeader: React.FC<{
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  breadcrumb?: React.ReactNode;
  badge?: React.ReactNode;
}> = ({ title, description, actions, breadcrumb, badge }) => (
  <header className="mb-7">
    {breadcrumb && <div className="mb-3">{breadcrumb}</div>}
    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl text-ink break-words sm:text-3xl">{title}</h1>
          {badge}
        </div>
        {description && <div className="mt-2 max-w-[62ch] text-sm text-muted">{description}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  </header>
);

export const Breadcrumb: React.FC<{ to: string; children: React.ReactNode }> = ({ to, children }) => (
  <Link to={to} className="inline-flex items-center gap-1.5 py-1 text-xs font-semibold text-primary-ink hover:underline">
    <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
    {children}
  </Link>
);

export const Divider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <hr className={`border-0 border-t border-line ${className}`} />
);

// ---------------------------------------------------------------------------
// Feedback
// ---------------------------------------------------------------------------

export const Spinner: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <Loader2 className={`${className} animate-spin`} aria-hidden="true" />
);

export const PageLoader: React.FC<{ label?: string }> = ({ label = 'Loading' }) => (
  <div className="animate-in flex min-h-[50vh] flex-col items-center justify-center gap-3" role="status">
    <Spinner className="h-7 w-7 text-primary" />
    <p className="text-sm text-muted">{label}…</p>
  </div>
);

export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => (
  <div className={`shimmer rounded-lg bg-line ${className}`} />
);

export const Alert: React.FC<{
  tone?: 'error' | 'warning' | 'info' | 'success';
  title?: string;
  children?: React.ReactNode;
  className?: string;
  onDismiss?: () => void;
}> = ({ tone = 'info', title, children, className = '', onDismiss }) => {
  const tones = {
    error: { box: 'bg-high-soft', accent: 'text-high', Icon: AlertTriangle },
    warning: { box: 'bg-low-soft', accent: 'text-low', Icon: AlertCircle },
    info: { box: 'bg-primary-soft', accent: 'text-primary-ink', Icon: Info },
    success: { box: 'bg-normal-soft', accent: 'text-normal', Icon: CheckCircle2 },
  }[tone];
  const Icon = tones.Icon;

  return (
    <div className={`flex items-start gap-3 rounded-xl p-4 ${tones.box} ${className}`} role="alert">
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${tones.accent}`} aria-hidden="true" />
      <div className="min-w-0 flex-1 text-sm">
        {title && <p className={`font-semibold ${tones.accent}`}>{title}</p>}
        {children && <div className={`text-ink-soft ${title ? 'mt-0.5' : ''}`}>{children}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className="pressable grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-ink-soft hover:bg-surface"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

export const EmptyState: React.FC<{
  icon?: React.ElementType;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  compact?: boolean;
}> = ({ icon: Icon = FileX, title, description, action, compact }) => (
  <div className={`animate-in px-6 text-center ${compact ? 'py-8' : 'py-14'}`}>
    <Icon className="mx-auto mb-4 h-9 w-9 text-primary-light" strokeWidth={1.6} aria-hidden="true" />
    <h3 className="text-base text-ink">{title}</h3>
    {description && <p className="mx-auto mt-1.5 max-w-[46ch] text-sm text-muted">{description}</p>}
    {action && <div className="mt-5 flex justify-center">{action}</div>}
  </div>
);

// ---------------------------------------------------------------------------
// Status Chips & Badges
// ---------------------------------------------------------------------------

export const StatusChip: React.FC<{ status: ParameterStatus; className?: string }> = ({
  status,
  className = '',
}) => {
  const map: Record<ParameterStatus, { label: string; classes: string; Icon: React.ElementType }> = {
    NORMAL: {
      label: 'In range',
      classes: 'bg-normal-soft text-normal',
      Icon: CheckCircle2,
    },
    HIGH: {
      label: 'High',
      classes: 'bg-high-soft text-high',
      Icon: AlertTriangle,
    },
    LOW: {
      label: 'Low',
      classes: 'bg-low-soft text-low',
      Icon: AlertCircle,
    },
    UNKNOWN: {
      label: 'Not compared',
      classes: 'bg-unknown-soft text-unknown',
      Icon: MinusCircle,
    },
  };
  const entry = map[status] ?? map.UNKNOWN;
  const Icon = entry.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${entry.classes} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {entry.label}
    </span>
  );
};

export const RecordStatusChip: React.FC<{ status: RecordStatus; className?: string }> = ({
  status,
  className = '',
}) => {
  const map: Record<string, { label: string; classes: string; Icon: React.ElementType; spin?: boolean }> = {
    PENDING: { label: 'Waiting to be read', classes: 'bg-unknown-soft text-unknown', Icon: Clock },
    PROCESSING: { label: 'Being read', classes: 'bg-primary-soft text-primary-ink', Icon: Loader2, spin: true },
    DONE: { label: 'Read', classes: 'bg-normal-soft text-normal', Icon: CheckCircle2 },
    FAILED: { label: 'Not read', classes: 'bg-high-soft text-high', Icon: AlertTriangle },
    DELETED: { label: 'Deleted', classes: 'bg-unknown-soft text-unknown', Icon: FileX },
  };
  const entry = map[status] ?? map.PENDING;
  const Icon = entry.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${entry.classes} ${className}`}
    >
      <Icon className={`h-3.5 w-3.5 shrink-0 ${entry.spin ? 'animate-spin' : ''}`} aria-hidden="true" />
      {entry.label}
    </span>
  );
};

export type SemanticTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

export const TONE_CLASSES: Record<SemanticTone, string> = {
  neutral: 'bg-sunken text-ink-soft',
  primary: 'bg-primary-soft text-primary-ink',
  success: 'bg-normal-soft text-normal',
  warning: 'bg-low-soft text-low',
  danger: 'bg-high-soft text-high',
};

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: SemanticTone;
  className?: string;
}> = ({ children, tone = 'neutral', className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
  >
    {children}
  </span>
);

type StatusEntry = { label: string; tone: SemanticTone; icon: React.ElementType };

const CONSENT_STATUS: Record<string, StatusEntry> = {
  ACTIVE:   { label: 'Active',                 tone: 'success', icon: ShieldCheck },
  APPROVED: { label: 'Active',                 tone: 'success', icon: ShieldCheck },
  PENDING:  { label: 'Awaiting your decision', tone: 'warning', icon: Clock },
  DECLINED: { label: 'Declined',               tone: 'neutral', icon: ShieldX },
  REVOKED:  { label: 'Ended',                  tone: 'danger',  icon: ShieldX },
  EXPIRED:  { label: 'Expired',                tone: 'neutral', icon: CalendarX2 },
};

const SHARE_STATUS: Record<string, StatusEntry> = {
  ACTIVE:  { label: 'Active',    tone: 'success', icon: QrCode },
  USED:    { label: 'Used',      tone: 'primary', icon: Check },
  REVOKED: { label: 'Cancelled', tone: 'neutral', icon: X },
  EXPIRED: { label: 'Expired',   tone: 'neutral', icon: CalendarX2 },
};

const STATUS_SETS = { consent: CONSENT_STATUS, share: SHARE_STATUS };

export const StatusBadge: React.FC<{
  kind: keyof typeof STATUS_SETS;
  status: string;
  className?: string;
}> = ({ kind, status, className }) => {
  const entry =
    STATUS_SETS[kind][status] ??
    ({
      label: status.charAt(0) + status.slice(1).toLowerCase(),
      tone: 'neutral',
      icon: MinusCircle,
    } as StatusEntry);
  const Icon = entry.icon;
  return (
    <Badge tone={entry.tone} className={className}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {entry.label}
    </Badge>
  );
};

export const FindingsBadge: React.FC<{ abnormalCount: number; className?: string }> = ({
  abnormalCount,
  className = '',
}) =>
  abnormalCount > 0 ? (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold bg-high-soft text-high ${className}`}
    >
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {abnormalCount} flagged
    </span>
  ) : (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold bg-normal-soft text-normal ${className}`}
    >
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      None flagged
    </span>
  );

/** List badge for a scored scan. Never green: a low score is not an all-clear. */
export const ScanBadge: React.FC<{ flagged: boolean }> = ({ flagged }) =>
  flagged ? (
    <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold bg-high-soft text-high">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      Show to a doctor
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-sunken px-3 py-1 text-xs font-semibold text-ink-soft">
      Scan scored
    </span>
  );

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
};

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold pressable ' +
  'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none whitespace-nowrap cursor-pointer';

const BUTTON_VARIANTS = {
  primary: 'bg-primary text-on-primary hover:bg-primary-dark',
  secondary: 'bg-surface text-primary-ink ring-[1.5px] ring-inset ring-line-strong hover:bg-primary-soft hover:ring-primary',
  subtle: 'bg-primary-soft text-primary-ink hover:bg-primary-line',
  ghost: 'text-ink-soft hover:bg-primary-soft hover:text-ink',
  danger: 'bg-high-soft text-high hover:bg-high-line',
};

const BUTTON_SIZES = {
  sm: 'px-4 py-1.5 text-xs',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-7 py-3 text-base',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading,
  children,
  className = '',
  disabled,
  ...props
}) => (
  <button
    className={`${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
    disabled={disabled || loading}
    {...props}
  >
    {loading && <Spinner className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />}
    {children}
  </button>
);

export const LinkButton: React.FC<
  React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    variant?: keyof typeof BUTTON_VARIANTS;
    size?: 'sm' | 'md' | 'lg';
  }
> = ({ variant = 'secondary', size = 'md', className = '', children, ...props }) => (
  <a
    className={`${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
    {...props}
  >
    {children}
  </a>
);

const ICON_BUTTON_SIZES = { sm: 'h-9 w-9', md: 'h-10 w-10', lg: 'h-12 w-12' };

export const IconButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    label: string;
    variant?: keyof typeof BUTTON_VARIANTS;
    size?: 'sm' | 'md' | 'lg';
  }
> = ({ label, variant = 'ghost', size = 'md', className = '', children, ...props }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={`${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${ICON_BUTTON_SIZES[size]} p-0 ${className}`}
    {...props}
  >
    {children}
  </button>
);

// ---------------------------------------------------------------------------
// Forms
// ---------------------------------------------------------------------------

export const Field: React.FC<{
  label: string;
  htmlFor?: string;
  hint?: React.ReactNode;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({ label, htmlFor, hint, error, required, children, className = '' }) => (
  <div className={className}>
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-ink">
      {label}
      {required && <span className="text-high ml-1">*</span>}
    </label>
    {children}
    {error ? (
      <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-high">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        {error}
      </p>
    ) : hint ? (
      <p className="mt-1.5 text-xs text-muted">{hint}</p>
    ) : null}
  </div>
);

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({
  className = '',
  ...props
}) => <input className={`field-input ${className}`} {...props} />;

export const Textarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({
  className = '',
  ...props
}) => <textarea className={`field-input min-h-24 resize-y ${className}`} {...props} />;

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({
  className = '',
  children,
  ...props
}) => (
  <select className={`field-input ${className}`} {...props}>
    {children}
  </select>
);

export const Checkbox: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  hint?: React.ReactNode;
  disabled?: boolean;
}> = ({ checked, onChange, label, hint, disabled }) => (
  <label className={`flex gap-3 items-start select-none ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
    <span className="relative mt-0.5 flex h-6 w-6 shrink-0">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer h-6 w-6 cursor-pointer appearance-none rounded-md border-[1.5px] border-line-strong bg-sunken
                   transition-colors checked:border-primary checked:bg-primary disabled:cursor-not-allowed"
      />
      <Check
        className="pointer-events-none absolute inset-0 h-6 w-6 p-1 text-on-primary opacity-0 peer-checked:opacity-100 transition-opacity"
        aria-hidden="true"
      />
    </span>
    <span className="min-w-0">
      <span className="block text-sm font-semibold text-ink">{label}</span>
      {hint && <span className="block text-xs text-muted mt-0.5">{hint}</span>}
    </span>
  </label>
);

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  size = 'md',
  className = '',
  ariaLabel,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; icon?: React.ElementType }[];
  size?: 'sm' | 'md';
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex max-w-full items-center gap-1 rounded-full bg-sunken p-1 ${className}`}
    >
      {options.map((option) => {
        const active = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={`pressable inline-flex cursor-pointer items-center gap-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
              size === 'sm' ? 'px-3.5 py-1' : 'px-4 py-1.5'
            } ${active ? 'bg-primary text-on-primary' : 'text-ink-soft hover:text-ink'}`}
          >
            {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Tabs<T extends string>({
  value,
  onChange,
  tabs,
  className = '',
}: {
  value: T;
  onChange: (value: T) => void;
  tabs: { value: T; label: string; count?: number; icon?: React.ElementType }[];
  className?: string;
}) {
  return (
    <div className={`scroll-x flex gap-2 ${className}`} role="tablist">
      {tabs.map((tab) => {
        const active = tab.value === value;
        const Icon = tab.icon;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={`pressable inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-semibold ${
              active ? 'bg-primary text-on-primary' : 'bg-surface text-ink-soft hover:bg-primary-soft hover:text-ink'
            }`}
          >
            {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
            {tab.label}
            {typeof tab.count === 'number' && tab.count > 0 && <span className="tabular font-normal">{tab.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Data display
// ---------------------------------------------------------------------------

/** One figure with its label. Meant to sit in a row on a shared panel, not in a card of its own. */
export const StatTile: React.FC<{
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: 'default' | 'alert' | 'good';
  loading?: boolean;
}> = ({ label, value, hint, tone = 'default', loading }) => (
  <div className="min-w-0">
    {loading ? (
      <Skeleton className="h-9 w-16" />
    ) : (
      <p
        className={`tabular text-2xl font-semibold ${
          tone === 'alert' ? 'text-high' : tone === 'good' ? 'text-normal' : 'text-ink'
        }`}
      >
        {value}
      </p>
    )}
    <p className="text-sm font-semibold text-ink">{label}</p>
    {hint && <p className="text-xs text-muted">{hint}</p>}
  </div>
);

export const DefinitionList: React.FC<{
  items: { label: string; value: React.ReactNode }[];
  columns?: 1 | 2 | 3 | 4;
  className?: string;
}> = ({ items, columns = 3, className = '' }) => {
  const cols = {
    1: 'sm:grid-cols-1',
    2: 'sm:grid-cols-2',
    3: 'sm:grid-cols-3',
    4: 'sm:grid-cols-2 lg:grid-cols-4',
  }[columns];
  return (
    <dl className={`grid grid-cols-1 ${cols} gap-x-6 gap-y-4 ${className}`}>
      {items.map((item, index) => (
        <div key={index} className="min-w-0">
          <dt className="eyebrow">{item.label}</dt>
          <dd className="mt-0.5 text-sm font-semibold text-ink break-words">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
};

export const NotProvided: React.FC = () => (
  <span className="font-normal text-muted">Not provided</span>
);

export const ListRow: React.FC<{
  to?: string;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}> = ({ onClick, children, className = '' }) => (
  <div
    onClick={onClick}
    className={`flex items-center gap-4 px-5 py-4 transition-colors sm:px-7 ${
      onClick ? 'cursor-pointer hover:bg-sunken' : ''
    } ${className}`}
  >
    {children}
    {onClick && <ChevronRight className="h-4 w-4 shrink-0 text-faint" aria-hidden="true" />}
  </div>
);

export const Avatar: React.FC<{ name: string; className?: string }> = ({ name, className = '' }) => {
  const initials = (name || '?')
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <span
      className={`grid place-items-center shrink-0 rounded-full bg-primary-soft font-semibold text-primary-ink ${
        className || 'h-10 w-10 text-xs'
      }`}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
};

// ---------------------------------------------------------------------------
// Modal
// ---------------------------------------------------------------------------

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
}> = ({ open, onClose, title, description, children, footer, size = 'md' }) => {
  const dialogRef = React.useRef<HTMLDivElement>(null);
  // Stay mounted while the exit animation plays (spatial consistency: leave the way it came).
  const [rendered, setRendered] = React.useState(open);
  if (open && !rendered) setRendered(true);
  const closing = !open;

  React.useEffect(() => {
    if (open) return;
    const timer = window.setTimeout(() => setRendered(false), 220);
    return () => window.clearTimeout(timer);
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement as HTMLElement | null;
    const focusables = () =>
      Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'
        ) ?? []
      ).filter((el) => el.offsetParent !== null);

    window.setTimeout(() => (focusables()[0] ?? dialogRef.current)?.focus(), 0);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialogRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
      trigger?.focus?.();
    };
  }, [open, onClose]);

  if (!open && !rendered) return null;

  // Rendered on <body> so no parent can clip it or become the box "fixed" is measured from.
  const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' }[size];

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 ${
        closing ? 'pointer-events-none' : ''
      }`}
    >
      <div
        className={`absolute inset-0 bg-[#062524]/55 ${closing ? 'scrim-out' : 'scrim-in'}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`relative w-full ${widths} overlay rounded-t-3xl sm:rounded-3xl
                    ${closing ? 'sheet-out' : 'sheet-in'} max-h-[90vh] flex flex-col focus:outline-none overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-6 pb-3 pt-6 sm:px-8">
          <div className="min-w-0">
            <h2 className="text-xl text-ink">{title}</h2>
            {description && <p className="mt-1 text-sm text-muted">{description}</p>}
          </div>
          <IconButton label="Close dialog" size="sm" onClick={onClose} className="shrink-0 -mr-1">
            <X className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="overflow-y-auto px-6 pb-6 pt-2 sm:px-8">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 bg-sunken px-6 py-4 sm:px-8">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

// ---------------------------------------------------------------------------
// Clinical Specials
// ---------------------------------------------------------------------------

export const MedicalDisclaimer: React.FC<{ text?: string; className?: string }> = ({
  text,
  className = '',
}) => (
  <div className={`rounded-xl bg-low-soft p-4 text-xs sm:px-5 ${className}`} role="note">
    <p className="font-semibold text-low">Not a medical diagnosis</p>
    <p className="mt-0.5 max-w-[75ch] text-ink-soft">
      {text ||
        'This explanation was written by software to help you understand your results. It can be wrong and does not replace a doctor. Talk to a doctor before you act on it.'}
    </p>
  </div>
);

const MARKER_FILL: Record<ParameterStatus, string> = {
  NORMAL: 'bg-normal',
  HIGH: 'bg-high',
  LOW: 'bg-low',
  UNKNOWN: 'bg-unknown',
};

const trimNumber = (n: number) => String(Number(n.toFixed(2)));

/**
 * A to-scale reference-range bar built only from the extracted numbers.
 * The shaded band is the reference interval, the dot is the measured value,
 * and the interval's own numbers are printed under it.
 */
export const RangeBar: React.FC<{
  value: number;
  low: number | null;
  high: number | null;
  status: ParameterStatus;
  unit?: string;
  compact?: boolean;
  className?: string;
}> = ({ value, low, high, status, unit = '', compact = false, className = '' }) => {
  const scale = rangeScale(value, low, high);
  if (!scale) {
    return <span className={`text-xs text-muted ${className}`}>No reference range to compare against</span>;
  }
  const interval =
    low !== null && high !== null
      ? `${trimNumber(low)} to ${trimNumber(high)}`
      : low !== null
      ? `at least ${trimNumber(low)}`
      : `at most ${trimNumber(high as number)}`;
  const verdict = status === 'HIGH' ? 'above' : status === 'LOW' ? 'below' : status === 'NORMAL' ? 'inside' : 'not compared with';
  const label = `${value} ${unit}, ${verdict} the reference range of ${interval} ${unit}${
    scale.off ? '. Beyond the end of this scale' : ''
  }`.trim();

  return (
    <div className={className} role="img" aria-label={label} title={label}>
      <div className="relative h-5">
        <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-line" />
        <div
          className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-normal/40"
          style={{ left: `${scale.lowPos * 100}%`, width: `${(scale.highPos - scale.lowPos) * 100}%` }}
        />
        <div
          className={`absolute top-1/2 h-4.5 w-4.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-3 border-surface ring-1 ring-ink/40 ${MARKER_FILL[status]}`}
          style={{ left: `${Math.max(3, Math.min(97, scale.pos * 100))}%` }}
        />
      </div>
      {!compact && (
        <div className="relative h-4 text-xs tabular text-muted" aria-hidden="true">
          {low !== null && (
            <span className="absolute -translate-x-1/2" style={{ left: `${scale.lowPos * 100}%` }}>
              {trimNumber(low)}
            </span>
          )}
          {high !== null && (
            <span className="absolute -translate-x-1/2" style={{ left: `${scale.highPos * 100}%` }}>
              {trimNumber(high)}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

/** Stacked bar that accounts for every extracted value: inside range, outside range, not compared. */
export const StatusBar: React.FC<{
  inRange: number;
  outside: number;
  total: number;
  compact?: boolean;
  className?: string;
}> = ({ inRange, outside, total, compact = false, className = '' }) => {
  if (total <= 0) return null;
  const other = Math.max(0, total - inRange - outside);
  const pct = (n: number) => `${(n / total) * 100}%`;
  const label = `${inRange} of ${total} values inside their reference range, ${outside} outside${
    other > 0 ? `, ${other} not compared` : ''
  }`;
  return (
    <div className={className} role="img" aria-label={label} title={label}>
      <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-sunken">
        {inRange > 0 && <div className="bg-normal" style={{ width: pct(inRange) }} />}
        {outside > 0 && <div className="bg-high" style={{ width: pct(outside) }} />}
        {other > 0 && <div className="bg-unknown/40" style={{ width: pct(other) }} />}
      </div>
      {!compact && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft" aria-hidden="true">
          <li className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-normal" /> {inRange} inside range
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-high" /> {outside} outside range
          </li>
          {other > 0 && (
            <li className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-unknown/40" /> {other} not compared
            </li>
          )}
        </ul>
      )}
    </div>
  );
};

const SEGMENT_FILL = {
  good: 'bg-normal',
  bad: 'bg-high',
  warn: 'bg-low',
  info: 'bg-primary',
  neutral: 'bg-unknown/40',
} as const;

export interface Segment {
  label: string;
  count: number;
  tone: keyof typeof SEGMENT_FILL;
}

/** Generic stacked bar with a counted legend. Zero-count segments are left out. */
export const SegmentBar: React.FC<{ segments: Segment[]; compact?: boolean; className?: string }> = ({
  segments,
  compact = false,
  className = '',
}) => {
  const shown = segments.filter((seg) => seg.count > 0);
  const total = shown.reduce((sum, seg) => sum + seg.count, 0);
  if (total <= 0) return null;
  const label = shown.map((seg) => `${seg.count} ${seg.label}`).join(', ');
  return (
    <div className={className} role="img" aria-label={label} title={label}>
      <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-sunken">
        {shown.map((seg) => (
          <div key={seg.label} className={SEGMENT_FILL[seg.tone]} style={{ width: `${(seg.count / total) * 100}%` }} />
        ))}
      </div>
      {!compact && (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft" aria-hidden="true">
          {shown.map((seg) => (
            <li key={seg.label} className="inline-flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${SEGMENT_FILL[seg.tone]}`} /> {seg.count} {seg.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/**
 * Two readings of one test on one shared reference-range scale.
 * Hollow ring = earlier report, filled dot = later report; the line joins them.
 */
export const RangeShift: React.FC<{
  before: { value: number; status: ParameterStatus } | null;
  after: { value: number; status: ParameterStatus } | null;
  low: number | null;
  high: number | null;
  unit?: string;
  className?: string;
}> = ({ before, after, low, high, unit = '', className = '' }) => {
  const points = [before, after].filter((p): p is { value: number; status: ParameterStatus } => p !== null);
  const scale = rangeScaleMulti(
    points.map((p) => p.value),
    low,
    high
  );
  if (!scale || points.length === 0) {
    return <span className={`text-xs text-muted ${className}`}>No reference range to compare against</span>;
  }
  const pos = (i: number) => `${Math.max(3, Math.min(97, scale.positions[i]! * 100))}%`;
  const afterIdx = before ? 1 : 0;
  const where = (s: ParameterStatus) => (s === 'HIGH' ? 'above' : s === 'LOW' ? 'below' : s === 'NORMAL' ? 'inside' : 'not compared with');
  const label = [
    before ? `Earlier ${before.value} ${unit}, ${where(before.status)} the range` : '',
    after ? `later ${after.value} ${unit}, ${where(after.status)} the range` : '',
  ]
    .filter(Boolean)
    .join('; ');
  const lineLeft = before && after ? Math.min(scale.positions[0]!, scale.positions[1]!) * 100 : 0;
  const lineWidth = before && after ? Math.abs(scale.positions[1]! - scale.positions[0]!) * 100 : 0;
  return (
    <div className={`relative h-5 ${className}`} role="img" aria-label={label} title={label}>
      <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-line" />
      <div
        className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-normal/40"
        style={{ left: `${scale.lowPos * 100}%`, width: `${(scale.highPos - scale.lowPos) * 100}%` }}
      />
      {lineWidth > 0 && (
        <div className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-ink/40" style={{ left: `${lineLeft}%`, width: `${lineWidth}%` }} />
      )}
      {before && (
        <div
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink/60 bg-surface"
          style={{ left: pos(0) }}
        />
      )}
      {after && (
        <div
          className={`absolute top-1/2 h-4.5 w-4.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-3 border-surface ring-1 ring-ink/40 ${MARKER_FILL[after.status]}`}
          style={{ left: pos(afterIdx) }}
        />
      )}
    </div>
  );
};
