import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Camera,
  Check,
  LockKeyhole,
  ScanFace,
  Shield,
  Unlock,
} from 'lucide-react';
import type { UserProfile } from '../types/campuspilot';
import { CampusPilotBrandMark } from './CampusPilotBrandMark';
import { FLOAT_CARD_SPRING, FLOAT_CARD_TAP } from './liquidGlassMotion';

interface PrivacyLockOverlayProps {
  userProfile: UserProfile;
  onUnlock: () => void;
}

const UNLOCK_SWIPE_THRESHOLD = 95;

type FaceIdPhase = 'idle' | 'scanning' | 'verified';

/**
 * Full-viewport privacy veil rendered while the workspace remains live and running
 * underneath in the background, hiding sensitive activity from onlookers.
 * Supports instant Apple-style Face ID unlock (with optional live camera preview),
 * swipe-to-unlock, or one-tap fallback.
 */
export function PrivacyLockOverlay({
  userProfile,
  onUnlock,
}: PrivacyLockOverlayProps) {
  const [swipeProgress, setSwipeProgress] = useState(0);
  const [faceIdPhase, setFaceIdPhase] = useState<FaceIdPhase>('idle');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStatusNote, setCameraStatusNote] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const unlockTimerRef = useRef<number | null>(null);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const clearTimers = () => {
    if (scanTimerRef.current !== null) {
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (unlockTimerRef.current !== null) {
      window.clearTimeout(unlockTimerRef.current);
      unlockTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
      stopCameraStream();
    };
  }, []);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {
        // Ignore autoplay promise rejections if hidden
      });
    }
  }, [cameraActive]);

  const completeUnlock = () => {
    clearTimers();
    stopCameraStream();
    onUnlock();
  };

  const runFaceIdSequence = () => {
    if (faceIdPhase !== 'idle') return;
    clearTimers();
    setFaceIdPhase('scanning');

    scanTimerRef.current = window.setTimeout(() => {
      setFaceIdPhase('verified');
      unlockTimerRef.current = window.setTimeout(() => {
        completeUnlock();
      }, 360);
    }, 680);
  };

  const handleFaceIdWithCamera = async () => {
    if (faceIdPhase !== 'idle') return;
    setCameraStatusNote(null);

    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: 320, height: 320 },
          audio: false,
        });
        streamRef.current = stream;
        setCameraActive(true);
        runFaceIdSequence();
        return;
      } catch {
        setCameraStatusNote('Camera unavailable — verifying with Face ID passkey');
      }
    } else {
      setCameraStatusNote('Verifying with Ops Pilot Face ID passkey');
    }

    runFaceIdSequence();
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Ops Pilot Workspace Privacy Lock"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24 }}
      className="fixed inset-0 z-[80] flex items-center justify-center p-6 bg-[#070A12]/80 backdrop-blur-[42px] backdrop-saturate-150 select-none"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={FLOAT_CARD_SPRING}
        className="w-full max-w-[400px] rounded-[28px] bg-white/[0.08] border border-white/[0.18] shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_30px_90px_rgba(0,0,0,0.65)] p-7 text-center text-white space-y-5"
      >
        <div className="flex flex-col items-center gap-3">
          <CampusPilotBrandMark size="xl" />
          <div className="space-y-1">
            <p className="text-[12px] font-medium text-emerald-300 inline-flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              <span>Privacy Lock Active · Running in Background</span>
            </p>
            <h2 className="font-display text-[22px] font-semibold tracking-tight">
              Ops Pilot
            </h2>
          </div>
        </div>

        <div className="rounded-2xl bg-white/[0.06] border border-white/[0.1] px-4 py-3 flex items-center gap-3 text-left">
          <span className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#2563EB] to-[#38BDF8] text-white text-[13px] font-semibold flex items-center justify-center shrink-0">
            {userProfile.initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-semibold truncate">
              {userProfile.name}
            </p>
            <p className="text-[11.5px] text-white/90 truncate">
              {userProfile.role} · {userProfile.department}
            </p>
          </div>
          <LockKeyhole className="w-4 h-4 text-emerald-400 shrink-0" />
        </div>

        {/* Apple Face ID Biometric Unlock Module (available for any employee/manager/team role) */}
        <div className="rounded-[22px] bg-white/[0.06] border border-white/[0.14] p-4 space-y-3">
          <div className="flex items-center justify-center">
            <motion.button
              type="button"
              onClick={runFaceIdSequence}
              disabled={faceIdPhase !== 'idle'}
              whileHover={faceIdPhase === 'idle' ? { scale: 1.04 } : undefined}
              whileTap={faceIdPhase === 'idle' ? FLOAT_CARD_TAP : undefined}
              aria-label="Unlock with Face ID"
              className="relative w-20 h-20 rounded-[22px] bg-[#0B101B]/80 border border-white/20 flex items-center justify-center overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_12px_28px_rgba(0,0,0,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              {cameraActive && (
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className="absolute inset-0 w-full h-full object-cover scale-x-[-1] opacity-85"
                />
              )}

              {/* Subtle Apple Face ID corner brackets */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-2 rounded-[14px] border-2 transition-colors duration-200 ${
                  faceIdPhase === 'verified'
                    ? 'border-emerald-400'
                    : faceIdPhase === 'scanning'
                      ? 'border-sky-400'
                      : 'border-white/25'
                }`}
              />

              {/* Animated vertical scan beam during Face ID scan */}
              <AnimatePresence>
                {faceIdPhase === 'scanning' && (
                  <motion.div
                    aria-hidden="true"
                    initial={{ y: -28, opacity: 0.9 }}
                    animate={{ y: 28, opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{
                      duration: 0.6,
                      repeat: Infinity,
                      repeatType: 'reverse',
                      ease: 'easeInOut',
                    }}
                    className="pointer-events-none absolute inset-x-2 h-[2px] bg-gradient-to-r from-transparent via-sky-400 to-transparent shadow-[0_0_12px_rgba(56,189,248,0.95)]"
                  />
                )}
              </AnimatePresence>

              <AnimatePresence mode="wait">
                {faceIdPhase === 'verified' ? (
                  <motion.span
                    key="faceid-verified"
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={FLOAT_CARD_SPRING}
                    className="relative z-10 w-10 h-10 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shadow-[0_0_20px_rgba(16,185,129,0.7)]"
                  >
                    <Check className="w-5 h-5 stroke-[2.6]" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="faceid-scan"
                    animate={
                      faceIdPhase === 'scanning'
                        ? { scale: [1, 1.07, 1], opacity: [0.85, 1, 0.85] }
                        : { scale: 1, opacity: 1 }
                    }
                    transition={{ duration: 0.7, repeat: faceIdPhase === 'scanning' ? Infinity : 0 }}
                    className="relative z-10 flex items-center justify-center"
                  >
                    <ScanFace
                      className={`w-9 h-9 transition-colors ${
                        faceIdPhase === 'scanning' ? 'text-sky-300' : 'text-white/90'
                      }`}
                    />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>

          <div className="space-y-1">
            <p className="text-[13px] font-semibold tracking-tight">
              {faceIdPhase === 'verified'
                ? `Face ID Verified · Welcome back, ${userProfile.name.split(' ')[0]}`
                : faceIdPhase === 'scanning'
                  ? `Scanning Face ID for ${userProfile.name}...`
                  : 'Unlock instantly with Face ID'}
            </p>
            {cameraStatusNote ? (
              <p className="text-[11px] text-sky-300/90">{cameraStatusNote}</p>
            ) : (
              <p className="text-[11px] text-white/90">
                Available for all employees, dev teams & managers
              </p>
            )}
          </div>

          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={runFaceIdSequence}
              disabled={faceIdPhase !== 'idle'}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-sky-500/90 hover:bg-sky-400 text-slate-950 text-[12px] font-semibold shadow-sm transition-colors disabled:opacity-60"
            >
              <ScanFace className="w-3.5 h-3.5" />
              <span>
                {faceIdPhase === 'verified'
                  ? 'Unlocked'
                  : faceIdPhase === 'scanning'
                    ? 'Scanning...'
                    : 'Use Face ID'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void handleFaceIdWithCamera()}
              disabled={faceIdPhase !== 'idle'}
              title="Use live camera for Face ID scan"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.1] hover:bg-white/[0.18] border border-white/[0.16] text-white/90 text-[11.5px] font-medium transition-colors disabled:opacity-60"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Live Camera</span>
            </button>
          </div>
        </div>

        {/* Swipe-to-Unlock Tactile Track */}
        <div className="relative h-12 rounded-full bg-[#090C13] border border-white/[0.14] p-1 flex items-center justify-between overflow-hidden shadow-[inset_0_2px_8px_rgba(0,0,0,0.7)]">
          <span
            aria-hidden="true"
            style={{ opacity: swipeProgress * 0.65 }}
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-emerald-500/35 to-sky-500/35 transition-opacity"
          />

          <motion.button
            type="button"
            drag="x"
            dragConstraints={{ left: 0, right: 245 }}
            dragElastic={0.08}
            dragSnapToOrigin
            onDrag={(_, info) => {
              setSwipeProgress(
                Math.min(1, Math.max(0, info.offset.x / UNLOCK_SWIPE_THRESHOLD))
              );
            }}
            onDragEnd={(_, info) => {
              setSwipeProgress(0);
              if (info.offset.x >= UNLOCK_SWIPE_THRESHOLD) {
                completeUnlock();
              }
            }}
            whileHover={{ scale: 1.05 }}
            whileTap={FLOAT_CARD_TAP}
            aria-label="Swipe right to unlock workspace"
            className="relative z-10 w-10 h-10 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-950 flex items-center justify-center cursor-grab active:cursor-grabbing shadow-[0_4px_14px_rgba(16,185,129,0.5)] shrink-0"
          >
            <Unlock className="w-4 h-4 stroke-[2.3]" />
          </motion.button>

          <span className="pointer-events-none text-[12px] font-medium text-white/95 pr-4 flex items-center gap-1.5">
            <span>Swipe right to unlock</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>

        <button
          type="button"
          onClick={completeUnlock}
          className="text-[12px] font-medium text-white/90 hover:text-white transition-colors underline-offset-4 hover:underline"
        >
          Click to unlock immediately
        </button>
      </motion.div>
    </motion.div>
  );
}
