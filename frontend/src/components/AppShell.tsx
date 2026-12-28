/**
 * The frame around every signed-in page. A sidebar on large screens; a slim top
 * bar and a bottom tab bar on phones and tablets.
 */
import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BellRing, Brain, GitCompareArrows, HeartPulse, House, LogOut, Menu, MessageSquareText, Plus, QrCode, ScanSearch,
  ScrollText, Share2, TrendingUp, UserCog, Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import TextSizeControl from './TextSizeControl';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import { systemApi } from '../services/recordsApi';
import { Avatar, Modal } from './ui';

interface NavItem {
  to: string;
  label: string;
  /** For the narrow tabs on a phone. */
  short?: string;
  icon: React.ElementType;
}

const PATIENT_NAV: NavItem[][] = [
  [
    { to: '/dashboard', label: 'Home', icon: House },
    { to: '/reports', label: 'MedLens', icon: ScanSearch },
    { to: '/checks', label: 'Health checks', short: 'Checks', icon: HeartPulse },
    { to: '/scans', label: 'Scan check', icon: Brain },
    { to: '/trends', label: 'Trends', icon: TrendingUp },
    { to: '/compare', label: 'Compare', icon: GitCompareArrows },
  ],
  [
    { to: '/assistant', label: 'Assistant', icon: MessageSquareText },
    { to: '/reminders', label: 'Reminders', icon: BellRing },
  ],
  [
    { to: '/sharing', label: 'Sharing', icon: Share2 },
    { to: '/activity', label: 'Access history', icon: ScrollText },
    { to: '/profile', label: 'Profile', icon: UserCog },
  ],
];
/** The patient pages that get their own tab on a phone. */
const PATIENT_TABS = ['/dashboard', '/reports', '/checks'];

const DOCTOR_NAV: NavItem[][] = [
  [
    { to: '/provider', label: 'Patients', icon: Users },
    { to: '/provider/requests', label: 'Requests', icon: ScrollText },
  ],
  [{ to: '/profile', label: 'Profile', icon: UserCog }],
];

/** Says something only when a service is not working, and stays quiet otherwise. */
const SystemStatus: React.FC = () => {
  const [state, setState] = useState<'checking' | 'ok' | 'degraded' | 'down'>('checking');

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const data = await systemApi.health();
        if (active) setState(data.status === 'ok' ? 'ok' : 'degraded');
      } catch {
        if (active) setState('down');
      }
    };
    check();
    const timer = setInterval(check, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const text = {
    checking: '',
    ok: '',
    degraded: 'MedLens is not reading new files right now. Everything else works.',
    down: 'Health Buddy cannot reach its server. Check that it is running.',
  }[state];

  return (
    <div role="status">
      {text && <p className="mb-6 rounded-xl bg-low-soft px-5 py-3 text-sm font-semibold text-low">{text}</p>}
    </div>
  );
};

const SideLink: React.FC<NavItem & { onClick?: () => void }> = ({ to, label, icon: Icon, onClick }) => (
  <NavLink
    to={to}
    end={to === '/provider' || to === '/dashboard'}
    onClick={onClick}
    className={({ isActive }) =>
      `pressable flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold ${
        isActive ? 'bg-primary-soft text-primary-ink' : 'text-ink-soft hover:bg-sunken hover:text-ink'
      }`
    }
  >
    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
    {label}
  </NavLink>
);

const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const isDoctor = user?.role === 'DOCTOR';
  const groups = isDoctor ? DOCTOR_NAV : PATIENT_NAV;
  const home = isDoctor ? '/provider' : '/dashboard';
  const main = isDoctor
    ? { to: '/provider/connect', label: 'Connect a patient', short: 'Connect', icon: QrCode }
    : { to: '/upload', label: 'Add a report', short: 'Add', icon: Plus };
  const MainIcon = main.icon;

  // On small screens: two tabs, the main action, one more tab, and the rest behind "More".
  const flat = groups.flat();
  const tabs = isDoctor ? flat.slice(0, 2) : flat.filter((item) => PATIENT_TABS.includes(item.to));
  const rest = flat.filter((item) => !tabs.includes(item));
  const inRest = rest.some((item) => pathname.startsWith(item.to));

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const closeMenu = React.useCallback(() => setMenuOpen(false), []);

  const tab = ({ to, label, short, icon: Icon }: NavItem) => (
    <NavLink
      key={to}
      to={to}
      end={to === '/provider' || to === '/dashboard'}
      className={({ isActive }) =>
        `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
          isActive ? 'text-primary-ink' : 'text-muted'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className={`grid h-7 w-14 place-items-center rounded-full ${isActive ? 'bg-primary-soft' : ''}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          {short ?? label}
        </>
      )}
    </NavLink>
  );

  return (
    <div className="min-h-screen text-ink lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-primary focus:px-5 focus:py-2.5 focus:font-semibold focus:text-on-primary"
      >
        Skip to content
      </a>

      {/* Large screens */}
      <div className="sticky top-0 hidden h-screen flex-col overflow-y-auto bg-surface px-4 py-6 print:hidden lg:flex">
        <Link to={home} className="px-3">
          <Logo />
        </Link>
        <Link
          to={main.to}
          className="pressable mt-7 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-on-primary hover:bg-primary-dark"
        >
          <MainIcon className="h-5 w-5" aria-hidden="true" />
          {main.label}
        </Link>
        <nav aria-label="Main" className="mt-6 space-y-5">
          {groups.map((items) => (
            <div key={items[0]!.to} className="space-y-1">
              {items.map((item) => (
                <SideLink key={item.to} {...item} />
              ))}
            </div>
          ))}
        </nav>

        <div className="mt-auto pt-6">
          <div className="flex items-center gap-3 px-2">
            <Avatar name={user?.name || '?'} />
            <div className="min-w-0 leading-snug">
              <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
              <p className="text-xs text-muted">{isDoctor ? 'Clinician, view only' : 'Patient'}</p>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <button
              type="button"
              onClick={handleLogout}
              className="pressable inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-2.5 text-sm font-semibold text-ink-soft hover:bg-sunken hover:text-ink"
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
              Sign out
            </button>
            <div className="flex">
              <TextSizeControl />
              <ThemeToggle />
            </div>
          </div>
        </div>
      </div>

      <div className="flex min-h-screen min-w-0 flex-col">
        {/* Small screens */}
        <header className="sticky top-0 z-30 flex items-center justify-between bg-canvas px-4 py-2 sm:px-6 lg:hidden">
          <Link to={home} aria-label="Health Buddy home">
            <Logo />
          </Link>
          <div className="flex">
            <TextSizeControl />
            <ThemeToggle />
          </div>
        </header>

        <main id="content" tabIndex={-1} className="flex-1 px-4 pb-10 pt-4 outline-none sm:px-6 lg:px-10 lg:pt-10">
          <div className="mx-auto w-full min-w-0 max-w-[76rem]">
            <SystemStatus />
            {children}
          </div>
        </main>
        <footer className="px-4 pb-28 sm:px-6 lg:px-10 lg:pb-8">
          <p className="mx-auto max-w-[76rem] text-xs text-muted">
            Health Buddy explains lab reports. It is not a diagnostic device and does not replace a doctor.
          </p>
        </footer>
      </div>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center border-t border-line bg-surface px-1 pb-[env(safe-area-inset-bottom)] print:hidden lg:hidden"
      >
        {tabs.slice(0, 2).map(tab)}
        <Link
          to={main.to}
          className="flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold text-primary-ink"
        >
          <span className="-my-1 grid h-9 w-14 place-items-center rounded-full bg-primary text-on-primary">
            <MainIcon className="h-5 w-5" aria-hidden="true" />
          </span>
          {main.short}
        </Link>
        {tabs.slice(2).map(tab)}
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-haspopup="dialog"
          className={`flex min-h-14 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
            inRest ? 'text-primary-ink' : 'text-muted'
          }`}
        >
          <span className={`grid h-7 w-14 place-items-center rounded-full ${inRest ? 'bg-primary-soft' : ''}`}>
            <Menu className="h-5 w-5" aria-hidden="true" />
          </span>
          More
        </button>
      </nav>

      <Modal open={menuOpen} onClose={closeMenu} title={user?.name || 'More'} description={isDoctor ? 'Clinician' : 'Patient'}>
        <div className="space-y-1">
          {rest.map((item) => (
            <SideLink key={item.to} {...item} onClick={closeMenu} />
          ))}
          <button
            type="button"
            onClick={handleLogout}
            className="pressable flex w-full cursor-pointer items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold text-ink-soft hover:bg-sunken"
          >
            <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </Modal>
    </div>
  );
};

export default AppShell;
