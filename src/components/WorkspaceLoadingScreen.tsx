import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { CampusPilotBrandMark } from './CampusPilotBrandMark';
import { APPLE_EASE } from './liquidGlassMotion';

import type { WorkspaceTrack } from '../types/campuspilot';

interface WorkspaceLoadingScreenProps {
  role: 'employee' | 'manager';
  workspaceTrack?: WorkspaceTrack;
  userName: string;
  onComplete: () => void;
}

const LOGIN_BACKDROP_VIDEO = '/assets/aistudio/login_background_forge_1becdccf.mp4';
const EMPLOYEE_LOADING_VIDEO = '/assets/aistudio/workspace_loading_81440d37.mp4';
const MANAGER_LOADING_VIDEO = '/assets/aistudio/manager_loading_79fb4de7.mp4';
const LOADING_DURATION_MS = 2900;

export function WorkspaceLoadingScreen({
  role,
  workspaceTrack,
  userName,
  onComplete,
}: WorkspaceLoadingScreenProps) {
  const completedRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const resolvedTrack: WorkspaceTrack =
    workspaceTrack ?? (role === 'manager' ? 'executive' : 'software');

  const finish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  };

  useEffect(() => {
    const videoEl = videoRef.current;
    if (videoEl) {
      videoEl.currentTime = 0;
      void videoEl.play().catch(() => {
        // Fallback timer below ensures smooth entry even if autoplay is throttled
      });
    }

    const timer = window.setTimeout(finish, LOADING_DURATION_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, resolvedTrack]);

  const videoSrc =
    role === 'manager' ? MANAGER_LOADING_VIDEO : EMPLOYEE_LOADING_VIDEO;
  const workspaceLabel =
    resolvedTrack === 'executive'
      ? 'Manager Workspace'
      : resolvedTrack === 'business'
        ? 'Business Team Workspace'
        : 'Software Employee Workspace';
  const subtitle =
    resolvedTrack === 'executive'
      ? 'Syncing cross-team velocity, schedules & executive insights...'
      : resolvedTrack === 'business'
        ? 'Syncing Sales, Legal, HR, Marketing, Finance & SLA playbooks...'
        : 'Syncing incident memory, CI pipelines & runbooks...';

  return (
    <motion.div
      key={`workspace-loading-${role}`}
      role="status"
      aria-live="polite"
      aria-label={`Loading Ops Pilot ${workspaceLabel}`}
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }}
      transition={{ duration: 0.42, ease: APPLE_EASE }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black text-white overflow-hidden select-none p-4 sm:p-8"
    >
      {/* Adapted Login Golden Animated Video Backdrop (Full-Screen Continuity) */}
      <video
        src={LOGIN_BACKDROP_VIDEO}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-90 brightness-[0.78] contrast-[1.08] saturate-[1.08] scale-[1.03]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0C0A05]/45 via-[#0A0804]/38 to-[#070603]/72"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(12,10,5,0.12)_0%,rgba(8,6,3,0.62)_100%)]"
      />

      {/* Maximized Centered Liquid Glass Loading Card Matching Login Aesthetics */}
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: APPLE_EASE }}
        className="relative z-10 w-full max-w-[640px] flex items-center justify-center"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-7 rounded-[40px] bg-amber-400/14 blur-3xl"
        />

        <div className="relative w-full rounded-[28px] bg-[#120F07]/45 backdrop-blur-xl backdrop-saturate-150 border border-amber-100/[0.28] shadow-[inset_0_1px_0_rgba(255,244,214,0.34),0_32px_96px_rgba(0,0,0,0.88),0_0_80px_rgba(245,158,11,0.18)] px-6 sm:px-12 py-7 sm:py-9 flex flex-col items-center text-center overflow-hidden">
          {/* Subtle warm specular liquid-glass edge sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -left-16 w-72 h-72 rounded-full bg-amber-200/16 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-14 w-60 h-60 rounded-full bg-amber-300/18 blur-3xl"
          />

          {/* Top Brand Pill Matching Login Page */}
          <div className="relative z-10 inline-flex items-center gap-2.5 px-4 py-1.5 rounded-[14px] bg-black/48 backdrop-blur-md border border-amber-100/[0.28] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_6px_18px_rgba(0,0,0,0.35)] mb-5">
            <CampusPilotBrandMark size="sm" />
            <span className="font-display text-[15px] font-semibold tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
              Ops Pilot
            </span>
          </div>

          {/* Maximized Role Character Animation Stage */}
          <div className="relative z-10 w-64 h-64 sm:w-80 sm:h-80 md:w-[340px] md:h-[340px] rounded-[24px] bg-white shadow-[0_18px_48px_rgba(0,0,0,0.48),0_0_44px_rgba(255,244,214,0.2)] ring-1 ring-amber-100/45 flex items-center justify-center overflow-hidden">
            <video
              ref={videoRef}
              src={videoSrc}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              className="w-full h-full object-contain scale-[1.16] pointer-events-none"
            />
          </div>

          {/* Login-Matched Display Typography & Progress */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12, duration: 0.4, ease: APPLE_EASE }}
            className="relative z-10 mt-6 space-y-2 w-full flex flex-col items-center"
          >
            <span className="text-[12px] sm:text-[12.5px] font-semibold tracking-[0.16em] uppercase text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
              {workspaceLabel}
            </span>
            <h1 className="font-display text-[26px] sm:text-[32px] font-bold tracking-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)] leading-tight">
              Welcome, {userName}
            </h1>
            <p className="text-[14px] sm:text-[15.5px] font-medium text-white/95 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)] max-w-md">
              {subtitle}
            </p>

            {/* Smooth Warm Liquid-Glass Progress Bar */}
            <div className="w-64 sm:w-80 h-2 rounded-full bg-black/45 border border-amber-100/25 overflow-hidden mt-4 p-[1px]">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{
                  duration: LOADING_DURATION_MS / 1000,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#FF6B1A] via-[#F59E0B] to-[#FDE68A]"
              />
            </div>
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}
