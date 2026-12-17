import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, Moon, Sun } from 'lucide-react';
import {
  deriveDisplayNameFromEmail,
  validateLoginForm,
} from '../engine/authValidation';
import { CampusPilotBrandMark } from './CampusPilotBrandMark';
import {
  LoginCharactersStage,
  type LoginFocusField,
} from './LoginCharactersStage';
import { SOFT_TAB_SPRING } from './liquidGlassMotion';

export { deriveDisplayNameFromEmail, validateLoginForm };

import type { UserAccountRole, WorkspaceTrack } from '../types/campuspilot';

export interface LoginCredentialsPayload {
  mode: 'signin' | 'join';
  email: string;
  password?: string;
  name?: string;
  role: UserAccountRole;
  workspaceTrack: WorkspaceTrack;
  provider?: 'password' | 'Google' | 'Apple' | 'Microsoft';
}

const ROLE_DEMO_PERSONAS: Record<
  WorkspaceTrack,
  { name: string; email: string; roleNote: string }
> = {
  software: {
    name: 'Aarav Kulkarni',
    email: 'aarav.kulkarni@campuspilot.ai',
    roleNote: 'Aarav Kulkarni · Code reviews, test rollouts & tickets',
  },
  business: {
    name: 'Karan Malhotra',
    email: 'karan.malhotra@campuspilot.ai',
    roleNote: 'Karan Malhotra · Sales, Legal, HR, Marketing, Finance & deadlines',
  },
  executive: {
    name: 'Emily Carter',
    email: 'emily.carter@campuspilot.ai',
    roleNote: 'Emily Carter · Both Software and Business teams together',
  },
};

const KNOWN_DEMO_EMAILS = new Set([
  'aarav@campuspilot.ai',
  'aarav.kulkarni@campuspilot.ai',
  'karan@campuspilot.ai',
  'karan.malhotra@campuspilot.ai',
  'emily@campuspilot.ai',
  'emily.carter@campuspilot.ai',
]);

interface LoginPageProps {
  defaultEmail?: string;
  onAuthenticate: (payload: LoginCredentialsPayload) => void | Promise<void>;
  onDismiss?: () => void;
  authError?: string | null;
  isAuthenticating?: boolean;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
}

export function LoginPage({
  defaultEmail = '',
  onAuthenticate,
  authError = null,
  isAuthenticating = false,
  darkMode = false,
  onToggleDarkMode,
}: LoginPageProps) {
  const windowRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<'signin' | 'join'>('signin');
  const [workspaceTrack, setWorkspaceTrack] = useState<WorkspaceTrack>('software');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reactive character stage states
  const [focusField, setFocusField] = useState<LoginFocusField>('none');
  const [isSubmitHovered, setIsSubmitHovered] = useState(false);
  const [pointerOffset, setPointerOffset] = useState({ x: 0, y: 0 });

  const role: UserAccountRole =
    workspaceTrack === 'executive' ? 'manager' : 'employee';

  const activeError = errorMsg || authError;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = windowRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.35) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    setPointerOffset({
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateLoginForm({
      mode,
      email,
      password,
      fullName: mode === 'join' ? fullName : undefined,
    });
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }
    setErrorMsg(null);
    void onAuthenticate({
      mode,
      email: email.trim(),
      password,
      name: mode === 'join' && fullName.trim() ? fullName.trim() : undefined,
      role,
      workspaceTrack,
      provider: 'password',
    });
  };

  const handleSocialLogin = (provider: 'Google' | 'Apple' | 'Microsoft') => {
    setErrorMsg(null);
    const persona = ROLE_DEMO_PERSONAS[workspaceTrack];
    const trimmedEmail = email.trim();
    const useRolePersona =
      !trimmedEmail || KNOWN_DEMO_EMAILS.has(trimmedEmail.toLowerCase());
    const resolvedEmail = useRolePersona ? persona.email : trimmedEmail;
    const resolvedName =
      mode === 'join' && fullName.trim()
        ? fullName.trim()
        : useRolePersona
          ? persona.name
          : undefined;
    void onAuthenticate({
      mode,
      email: resolvedEmail,
      name: resolvedName,
      role,
      workspaceTrack,
      provider,
    });
  };

  const typingLength =
    focusField === 'email'
      ? email.length
      : focusField === 'name'
        ? fullName.length
        : focusField === 'password'
          ? password.length
          : 0;

  return (
    <div
      onPointerMove={handlePointerMove}
      className="relative min-h-screen w-screen overflow-hidden bg-[#140F06] dark:bg-[#07090F] text-[#111827] dark:text-slate-100 flex items-center justify-center p-4 sm:p-6 select-none transition-colors duration-300"
    >
      {/* Previous Animated Golden Forge Login Backdrop Adapted for Both Light & Dark Modes */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
        <video
          src="/assets/aistudio/login_background_forge_1becdccf.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          className="w-full h-full object-cover scale-[1.03] saturate-[1.12] brightness-[1.0] dark:brightness-[0.76] dark:contrast-[1.06] transition-[filter] duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-amber-50/18 via-white/8 to-orange-100/14 dark:from-[#060912]/42 dark:via-[#090D18]/28 dark:to-[#04060C]/50 transition-colors duration-300" />
        <div className="ambient-orb-a absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-amber-300/18 dark:bg-amber-400/12 blur-3xl" />
        <div className="ambient-orb-b absolute -bottom-28 -right-20 w-[460px] h-[460px] rounded-full bg-orange-200/18 dark:bg-indigo-500/12 blur-3xl" />
      </div>

      {/* Split Crystal-Clear Liquid Glass Window Container */}
      <motion.div
        ref={windowRef}
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[960px] liquid-glass-clear rounded-[32px] overflow-hidden"
      >
        {/* Clean Liquid Glass Header Bar (Synced Light/Dark Theme, No Traffic-Light Dots) */}
        <div className="relative z-20 flex items-center justify-between px-6 py-3.5 border-b border-white/45 dark:border-white/[0.14] bg-white/20 dark:bg-[#070B16]/44 transition-colors duration-300">
          <div className="flex items-center gap-2.5">
            <CampusPilotBrandMark size="sm" />
            <span className="font-display text-[15px] font-semibold tracking-tight text-[#111827] dark:text-slate-100">
              Ops Pilot
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11.5px] font-medium text-slate-700 dark:text-slate-300 hidden sm:inline">
              Dev Team Communication & AI Agent Workspace
            </span>
            {onToggleDarkMode && (
              <button
                type="button"
                onClick={onToggleDarkMode}
                aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                className="w-8 h-8 rounded-full liquid-glass-float-pill flex items-center justify-center text-slate-700 dark:text-slate-200 hover:scale-[1.06] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A]"
              >
                {darkMode ? (
                  <Sun className="w-4 h-4 text-amber-300" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-700" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Two-Column Split Window: Reactive Character Stage | Liquid Glass Auth Form */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.06fr_1fr]">
          {/* Left Pane: Circular 7-Bot Ring with Centered Campus Pilot Logo & Name */}
          <div className="relative flex items-center justify-center min-h-[420px] lg:min-h-[548px] px-3 py-4 bg-gradient-to-b from-white/24 via-white/12 to-amber-50/14 dark:from-[#060A14]/58 dark:via-[#090F1E]/48 dark:to-[#040710]/64 border-b lg:border-b-0 lg:border-r border-white/45 dark:border-white/[0.14] overflow-hidden transition-colors duration-300">
            <LoginCharactersStage
              focusField={focusField}
              showPassword={showPassword}
              hasError={Boolean(activeError)}
              isExcited={isSubmitHovered || isAuthenticating}
              typingLength={typingLength}
              pointerOffset={pointerOffset}
              headline="Ops Pilot"
              subtitle={
                activeError
                  ? 'Check the highlighted field to unlock your workspace.'
                  : showPassword
                    ? 'We will not peek — your bots are politely looking away.'
                    : isSubmitHovered || isAuthenticating
                      ? 'Ready to launch your DevOps & engineering workspace!'
                      : 'Incident Response & DevOps Pipeline intelligence for dev teams'
              }
            />
          </div>

          {/* Right Pane: Crystal-Clear Translucent Liquid Glass Auth Form */}
          <main
            aria-label="Sign in or join workspace"
            className="relative bg-white/42 dark:bg-[#090E1B]/52 backdrop-blur-md px-6 sm:px-10 py-7 sm:py-8 flex flex-col justify-center transition-colors duration-300"
          >
            {/* Sign In / Join Animated Pill Switcher */}
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="inline-flex self-center items-center p-1 rounded-full liquid-glass-float-pill mb-5"
            >
              {(
                [
                  { id: 'signin', label: 'Sign In' },
                  { id: 'join', label: 'Join' },
                ] as const
              ).map((tab) => {
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setMode(tab.id);
                      setErrorMsg(null);
                    }}
                    className={`relative px-5 py-1.5 text-[13.5px] font-semibold rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A] ${
                      active
                        ? 'text-[#111827] dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#111827] dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="login-mode-pill"
                        transition={SOFT_TAB_SPRING}
                        className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2536] shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Form Body */}
            <form
              onSubmit={handleSubmit}
              noValidate
              className="w-full max-w-[356px] mx-auto space-y-3.5"
            >
              {/* Software | Business | Manager Workspace Access Track */}
              <div>
                <span className="block text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Workspace Access
                </span>
                <div
                  role="radiogroup"
                  aria-label="Workspace access role"
                  className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-white/60 dark:bg-white/[0.06] border border-white/80 dark:border-white/[0.12] shadow-inner"
                >
                  {(
                    [
                      { id: 'software', label: 'Software' },
                      { id: 'business', label: 'Business' },
                      { id: 'executive', label: 'Manager' },
                    ] as const
                  ).map((opt) => {
                    const selected = workspaceTrack === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          setWorkspaceTrack(opt.id);
                          if (KNOWN_DEMO_EMAILS.has(email.trim().toLowerCase())) {
                            setEmail('');
                          }
                          setErrorMsg(null);
                        }}
                        className={`relative h-8 px-2 rounded-xl text-[12px] font-semibold whitespace-nowrap shrink-0 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A] ${
                          selected
                            ? 'text-[#111827] dark:text-slate-100'
                            : 'text-slate-600 dark:text-slate-300 hover:text-[#111827] dark:hover:text-white'
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId="login-role-pill"
                            transition={SOFT_TAB_SPRING}
                            className="absolute inset-0 rounded-xl bg-white dark:bg-[#1E2536] shadow-xs border border-slate-200/70 dark:border-white/[0.14]"
                          />
                        )}
                        <span className="relative z-10">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  {ROLE_DEMO_PERSONAS[workspaceTrack].roleNote}
                </p>
              </div>

              {mode === 'join' && (
                <div>
                  <label
                    htmlFor="login-fullname"
                    className="block text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Full name
                  </label>
                  <input
                    id="login-fullname"
                    type="text"
                    value={fullName}
                    onFocus={() => setFocusField('name')}
                    onBlur={() => setFocusField('none')}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder={ROLE_DEMO_PERSONAS[workspaceTrack].name}
                    autoComplete="name"
                    className="w-full h-11 rounded-xl liquid-glass-input px-3.5 text-[13.5px] text-[#111827] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-400 focus:border-[#FF6B1A]/70 focus:bg-white/90 dark:focus:bg-[#141A2A]/90 focus:outline-none transition-colors"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="login-email"
                  className="block text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onFocus={() => setFocusField('email')}
                  onBlur={() => setFocusField('none')}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder={ROLE_DEMO_PERSONAS[workspaceTrack].email}
                  autoComplete="email"
                  className="w-full h-11 rounded-xl liquid-glass-input px-3.5 text-[13.5px] text-[#111827] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-400 focus:border-[#FF6B1A]/70 focus:bg-white/90 dark:focus:bg-[#141A2A]/90 focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onFocus={() => setFocusField('password')}
                    onBlur={() => setFocusField('none')}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="At least 12 characters..."
                    autoComplete={
                      mode === 'signin' ? 'current-password' : 'new-password'
                    }
                    className="w-full h-11 rounded-xl liquid-glass-input pl-3.5 pr-10 text-[13.5px] text-[#111827] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-400 focus:border-[#FF6B1A]/70 focus:bg-white/90 dark:focus:bg-[#141A2A]/90 focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-[#111827] dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/[0.1] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A]"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {activeError && (
                <motion.p
                  role="alert"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-[12px] font-medium text-rose-700 dark:text-rose-200 bg-rose-50/90 dark:bg-rose-500/15 border border-rose-200/80 dark:border-rose-400/30 rounded-xl px-3 py-2 leading-snug"
                >
                  {activeError}
                </motion.p>
              )}

              <motion.button
                type="submit"
                disabled={isAuthenticating}
                onMouseEnter={() => setIsSubmitHovered(true)}
                onMouseLeave={() => setIsSubmitHovered(false)}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.985 }}
                className="w-full h-11 rounded-full bg-[#111318] hover:bg-[#1E232E] dark:bg-[#FF6B1A] dark:hover:bg-[#FF7B33] disabled:opacity-60 text-white text-[13.5px] font-semibold shadow-[0_10px_24px_-8px_rgba(15,23,42,0.45)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A]"
              >
                {isAuthenticating
                  ? 'Verifying workspace policy...'
                  : mode === 'signin'
                    ? 'Log in'
                    : 'Create Account'}
              </motion.button>

              {/* Divider */}
              <div className="relative flex items-center py-0.5">
                <div className="flex-1 h-px bg-slate-300/60 dark:bg-white/[0.14]" />
                <span className="px-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-300">
                  or continue with
                </span>
                <div className="flex-1 h-px bg-slate-300/60 dark:bg-white/[0.14]" />
              </div>

              {/* 3 Social Provider Liquid Glass Buttons (Google, Apple, Microsoft) */}
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSocialLogin('Google')}
                  aria-label="Continue with Google"
                  className="h-10 rounded-xl liquid-glass-pill hover:scale-[1.03] flex items-center justify-center gap-2 text-[12px] font-semibold text-[#111827] dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A]"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[16px] h-[16px] shrink-0"
                    aria-hidden="true"
                  >
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.55-5.17 3.55-8.65Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.88-3a7.2 7.2 0 0 1-10.72-3.78H1.34v3.09A12 12 0 0 0 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.35 14.32a7.24 7.24 0 0 1 0-4.64V6.59H1.34a12 12 0 0 0 0 10.82l4.01-3.09Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.34 6.59l4.01 3.09A7.17 7.17 0 0 1 12 4.75Z"
                    />
                  </svg>
                  <span>Google</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSocialLogin('Apple')}
                  aria-label="Continue with Apple"
                  className="h-10 rounded-xl liquid-glass-pill hover:scale-[1.03] flex items-center justify-center gap-2 text-[12px] font-semibold text-[#111827] dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A]"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[16px] h-[16px] fill-current shrink-0"
                    aria-hidden="true"
                  >
                    <path d="M16.36 12.82c-.02-2.25 1.84-3.34 1.92-3.39-1.05-1.53-2.68-1.74-3.25-1.76-1.37-.14-2.7.82-3.4.82-.71 0-1.78-.8-2.94-.78-1.5.02-2.9.88-3.67 2.22-1.58 2.74-.4 6.79 1.12 9.01.75 1.09 1.64 2.31 2.81 2.27 1.13-.04 1.56-.73 2.93-.73 1.37 0 1.76.73 2.95.7 1.22-.02 1.99-1.1 2.73-2.19.87-1.27 1.22-2.5 1.24-2.56-.03-.01-2.42-.93-2.44-3.54ZM14.13 6.23c.62-.76 1.04-1.8.93-2.85-.9.04-1.99.6-2.63 1.35-.57.66-1.07 1.73-.94 2.75 1 .08 2.02-.5 2.64-1.25Z" />
                  </svg>
                  <span>Apple</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSocialLogin('Microsoft')}
                  aria-label="Continue with Microsoft"
                  className="h-10 rounded-xl liquid-glass-pill hover:scale-[1.03] flex items-center justify-center gap-2 text-[12px] font-semibold text-[#111827] dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A]"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[15px] h-[15px] shrink-0"
                    aria-hidden="true"
                  >
                    <rect x="2" y="2" width="9.2" height="9.2" fill="#F25022" />
                    <rect x="12.8" y="2" width="9.2" height="9.2" fill="#7FBA00" />
                    <rect x="2" y="12.8" width="9.2" height="9.2" fill="#00A4EF" />
                    <rect x="12.8" y="12.8" width="9.2" height="9.2" fill="#FFB900" />
                  </svg>
                  <span>Microsoft</span>
                </button>
              </div>
            </form>
          </main>
        </div>
      </motion.div>
    </div>
  );
}
