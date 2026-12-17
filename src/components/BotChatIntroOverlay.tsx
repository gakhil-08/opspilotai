import { useEffect, useRef, useState, type RefObject } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { AvatarVariant } from '../types/campuspilot';
import { AvatarIcon, getDefaultMotionForBot } from './AvatarIcon';

type IntroPhase = 'idle' | 'maximize' | 'animate' | 'minimize';

interface BotChatIntroOverlayProps {
  /** Changes whenever a chat is opened or switched to */
  triggerKey: string;
  enabled: boolean;
  variant: AvatarVariant;
  botName: string;
  botSubtitle: string;
  containerRef: RefObject<HTMLElement | null>;
  headerAvatarRef: RefObject<HTMLDivElement | null>;
  onDockComplete?: () => void;
}

const HERO_AVATAR_PX = 116;
const SILK_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const WAVE_EASE: [number, number, number, number] = [0.42, 0, 0.58, 1];

function getGreetingMotion(variant: AvatarVariant) {
  switch (variant) {
    case 'issues':
    case 'bridge':
    case 'sales':
      // Smooth cushioned double hop (coral scalloped puff bots)
      return {
        y: [0, 4, -16, 2, -8, 0],
        scaleX: [1, 1.07, 0.95, 1.04, 0.98, 1],
        scaleY: [1, 0.93, 1.06, 0.96, 1.03, 1],
        rotate: [0, -2.5, 3, -1.5, 1.5, 0],
      };
    case 'experts':
    case 'knowledge':
    case 'marketing':
      // Graceful curious frog glide + side-to-side peek
      return {
        x: [0, -9, 9, 0],
        y: [0, -12, -8, 0],
        rotate: [0, -6, 6, 0],
        scale: [1, 1.05, 1.03, 1],
      };
    case 'video':
      // Playful sunglasses heart sway & pulse
      return {
        y: [0, -10, 2, -7, 0],
        rotate: [0, -6.5, 6.5, -3.5, 0],
        scale: [1, 1.07, 0.98, 1.04, 1],
      };
    case 'hr':
    case 'prDeploy':
      // Rhythmic headphone bunny ear-bob groove sway
      return {
        y: [0, -11, 2, -8, 0],
        rotate: [0, -7, 7, -4, 0],
        scale: [1, 1.05, 0.98, 1.03, 1],
      };
    case 'engineering':
    case 'teamworkGraph':
      // Energetic royal-blue 3-tuft crest hop & tilt
      return {
        y: [0, -14, 2, -8, 0],
        rotate: [0, 6, -5.5, 3, 0],
        scale: [1, 1.06, 0.97, 1.03, 1],
      };
    case 'decisions':
    case 'finance':
    case 'legal':
      // Calm, thoughtful scholar triangle nod
      return {
        y: [0, 3.5, -6, 2.5, 0],
        rotate: [0, 5.5, -4, 3, 0],
        scale: [1, 1.04, 1, 1.02, 1],
      };
    case 'hub':
    default:
      // Buoyant snowy cloud float-wave
      return {
        y: [0, -11, 2, -6, 0],
        rotate: [0, -7, 5, -2.5, 0],
        scale: [1, 1.06, 0.99, 1.03, 1],
      };
  }
}

function getHaloTint(variant: AvatarVariant): string {
  switch (variant) {
    case 'video':
    case 'hr':
      return 'rgba(236, 58, 152, 0.24)';
    case 'decisions':
    case 'finance':
      return 'rgba(243, 183, 24, 0.24)';
    case 'issues':
    case 'bridge':
    case 'sales':
      return 'rgba(240, 71, 49, 0.24)';
    case 'experts':
    case 'knowledge':
    case 'marketing':
      return 'rgba(106, 201, 29, 0.24)';
    case 'legal':
      return 'rgba(20, 184, 166, 0.24)';
    case 'engineering':
      return 'rgba(24, 119, 232, 0.24)';
    case 'prDeploy':
      return 'rgba(56, 189, 248, 0.24)';
    case 'teamworkGraph':
      return 'rgba(109, 98, 245, 0.24)';
    case 'hub':
    default:
      return 'rgba(96, 165, 250, 0.24)';
  }
}

/**
 * Preview intro overlay: when opening a chat, smoothly maximizes the bot in the center,
 * plays its tailored greeting animation, then smoothly minimizes and docks into the chat header.
 */
export function BotChatIntroOverlay({
  triggerKey,
  enabled,
  variant,
  botName,
  botSubtitle,
  containerRef,
  headerAvatarRef,
  onDockComplete,
}: BotChatIntroOverlayProps) {
  const [phase, setPhase] = useState<IntroPhase>('idle');
  const [dockTarget, setDockTarget] = useState({ x: -240, y: -220, scale: 0.22 });
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const computeDockTarget = () => {
    const container = containerRef.current;
    const headerAvatar = headerAvatarRef.current;
    if (!container || !headerAvatar) return;

    const cRect = container.getBoundingClientRect();
    const aRect = headerAvatar.getBoundingClientRect();
    if (cRect.width === 0 || cRect.height === 0 || aRect.width === 0) return;

    const centerX = cRect.left + cRect.width / 2;
    const centerY = cRect.top + cRect.height / 2;
    const targetX = aRect.left + aRect.width / 2 - centerX;
    const targetY = aRect.top + aRect.height / 2 - centerY;
    const targetScale = Math.max(0.18, Math.min(0.32, aRect.width / HERO_AVATAR_PX));

    setDockTarget({ x: targetX, y: targetY, scale: targetScale });
  };

  useEffect(() => {
    clearTimers();

    if (!enabled) {
      setPhase('idle');
      return;
    }

    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setPhase('idle');
      return;
    }

    computeDockTarget();
    setPhase('maximize');

    const tAnimate = window.setTimeout(() => {
      setPhase('animate');
    }, 620);

    const tMinimize = window.setTimeout(() => {
      computeDockTarget();
      setPhase('minimize');
    }, 1920);

    const tDone = window.setTimeout(() => {
      setPhase('idle');
      onDockComplete?.();
    }, 2680);

    timersRef.current = [tAnimate, tMinimize, tDone];

    return clearTimers;
  }, [triggerKey, enabled]);

  const handleDismissEarly = () => {
    if (phase === 'maximize' || phase === 'animate') {
      clearTimers();
      computeDockTarget();
      setPhase('minimize');
      const tDone = window.setTimeout(() => {
        setPhase('idle');
        onDockComplete?.();
      }, 680);
      timersRef.current = [tDone];
    }
  };

  const defaultMotion = getDefaultMotionForBot(variant);
  const introMotionPreset = defaultMotion === 'sleep' ? 'nod' : defaultMotion;
  const greetingAnim = getGreetingMotion(variant);
  const haloTint = getHaloTint(variant);

  return (
    <AnimatePresence>
      {phase !== 'idle' && (
        <motion.div
          key={`bot-intro-${triggerKey}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: phase === 'minimize' ? 0 : 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: phase === 'minimize' ? 0.64 : 0.44,
            ease: SILK_EASE,
          }}
          onClick={handleDismissEarly}
          className="absolute inset-0 z-30 flex items-center justify-center cursor-pointer select-none"
          aria-hidden="true"
        >
          {/* Soft translucent frosted stage backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: phase === 'minimize' ? 0 : 1 }}
            transition={{
              duration: phase === 'minimize' ? 0.58 : 0.44,
              ease: SILK_EASE,
            }}
            className="absolute inset-0 bg-white/55 dark:bg-slate-950/55 backdrop-blur-md"
          />

          {/* Centered bot stage that maximizes, animates, and minimizes smoothly into the header slot */}
          <div className="relative flex flex-col items-center justify-center pointer-events-none">
            {/* Soft radial halo pulse behind maximized bot */}
            <motion.div
              initial={{ scale: 0.35, opacity: 0 }}
              animate={
                phase === 'maximize'
                  ? { scale: 1, opacity: 0.9 }
                  : phase === 'animate'
                    ? { scale: [1, 1.24, 1.05], opacity: [0.9, 0.55, 0.8] }
                    : { scale: 0.25, opacity: 0 }
              }
              transition={{
                duration: phase === 'animate' ? 1.25 : phase === 'minimize' ? 0.58 : 0.56,
                ease: phase === 'animate' ? WAVE_EASE : SILK_EASE,
              }}
              style={{
                background: `radial-gradient(circle, ${haloTint} 0%, transparent 70%)`,
              }}
              className="absolute w-56 h-56 rounded-full"
            />

            {/* Maximizing -> Animating -> Minimizing Bot Avatar */}
            <motion.div
              initial={{ scale: 0.26, opacity: 0, x: 0, y: 26 }}
              animate={
                phase === 'maximize'
                  ? { scale: 1, scaleX: 1, scaleY: 1, opacity: 1, x: 0, y: 0, rotate: 0 }
                  : phase === 'animate'
                    ? {
                        scale: 1,
                        opacity: 1,
                        ...greetingAnim,
                      }
                    : {
                        x: dockTarget.x,
                        y: dockTarget.y,
                        scale: dockTarget.scale,
                        scaleX: 1,
                        scaleY: 1,
                        opacity: [1, 1, 0.85, 0],
                        rotate: 0,
                      }
              }
              transition={
                phase === 'maximize'
                  ? { type: 'spring', stiffness: 150, damping: 20, mass: 1.05 }
                  : phase === 'animate'
                    ? { duration: 1.25, ease: WAVE_EASE }
                    : {
                        duration: 0.72,
                        ease: SILK_EASE,
                        opacity: { duration: 0.72, times: [0, 0.62, 0.86, 1], ease: 'easeOut' },
                      }
              }
              className="relative z-10 flex items-center justify-center"
              style={{ width: HERO_AVATAR_PX, height: HERO_AVATAR_PX }}
            >
              <AvatarIcon
                variant={variant}
                motionPreset={introMotionPreset}
                className="!w-full !h-full"
              />
            </motion.div>

            {/* Bot name & role caption underneath during maximize/animate */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={
                phase === 'minimize'
                  ? { opacity: 0, y: -6, scale: 0.95 }
                  : { opacity: 1, y: 0, scale: 1 }
              }
              transition={{
                duration: phase === 'minimize' ? 0.3 : 0.48,
                delay: phase === 'maximize' ? 0.1 : 0,
                ease: SILK_EASE,
              }}
              className="relative z-10 mt-4 text-center max-w-xs px-4"
            >
              <p className="font-display text-[19px] font-semibold text-[#111827] dark:text-slate-100 tracking-tight">
                {botName}
              </p>
              <p className="mt-0.5 text-[12.5px] text-slate-600 dark:text-slate-300 line-clamp-1">
                {botSubtitle}
              </p>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
