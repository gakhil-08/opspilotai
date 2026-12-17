import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ArrowUp, Lock, Power, ShieldCheck } from 'lucide-react';
import { FLOAT_CARD_SPRING, FLOAT_CARD_TAP } from './liquidGlassMotion';

interface WorkspaceLockLogoutControlProps {
  variant?: 'inline' | 'rail';
  isLocked: boolean;
  onLock: () => void;
  onLogout: () => void;
}

const SWIPE_THRESHOLD = 22;

/**
 * Tactile Apple-style Lock & Swipe-to-Logout squircle pod (with background privacy lock
 * and swipe-up or swipe-right power puck gesture).
 */
export function WorkspaceLockLogoutControl({
  variant = 'inline',
  isLocked,
  onLock,
  onLogout,
}: WorkspaceLockLogoutControlProps) {
  const [dragProgress, setDragProgress] = useState(0);
  const [confirmReady, setConfirmReady] = useState(false);

  const handleDrag = (
    _: unknown,
    info: { offset: { x: number; y: number } }
  ) => {
    const upRatio = Math.max(0, -info.offset.y / SWIPE_THRESHOLD);
    const rightRatio = Math.max(0, info.offset.x / SWIPE_THRESHOLD);
    const ratio = Math.min(1, Math.max(upRatio, rightRatio));
    setDragProgress(ratio);
    setConfirmReady(ratio >= 0.92);
  };

  const handleDragEnd = (
    _: unknown,
    info: { offset: { x: number; y: number } }
  ) => {
    const triggered =
      info.offset.y <= -SWIPE_THRESHOLD || info.offset.x >= SWIPE_THRESHOLD;
    setDragProgress(0);
    setConfirmReady(false);
    if (triggered) {
      onLogout();
    }
  };

  if (variant === 'rail') {
    return (
      <div
        aria-label="Workspace privacy lock and swipe to logout"
        className="w-[54px] rounded-[18px] p-[2.5px] bg-gradient-to-b from-white/80 via-slate-300/70 to-slate-400/60 dark:from-white/25 dark:via-white/10 dark:to-black/40 shadow-[0_10px_24px_rgba(15,23,42,0.22),inset_0_1px_0_rgba(255,255,255,0.85)]"
      >
        <div className="rounded-[15.5px] bg-[#16181D] p-1.5 flex flex-col items-center gap-1.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.7)]">
          {/* Circular Lock Button Well */}
          <motion.button
            type="button"
            onClick={onLock}
            whileHover={{ scale: 1.07 }}
            whileTap={FLOAT_CARD_TAP}
            transition={FLOAT_CARD_SPRING}
            aria-label="Lock workspace for privacy"
            title="Privacy Lock (keeps workspace running in background)"
            className="relative w-9 h-9 rounded-full bg-gradient-to-b from-[#272A32] to-[#111318] border border-white/[0.12] shadow-[inset_0_1px_1px_rgba(255,255,255,0.18),0_3px_8px_rgba(0,0,0,0.45)] flex items-center justify-center group"
          >
            <motion.span
              animate={{
                scale: isLocked ? [1, 1.12, 1] : 1,
                opacity: [0.85, 1, 0.85],
              }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              className="text-[#4ADE80] drop-shadow-[0_0_8px_rgba(74,222,128,0.5)]"
            >
              {isLocked ? (
                <ShieldCheck className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
            </motion.span>
          </motion.button>

          {/* Tall Vertical Swipe-Up Power Logout Capsule */}
          <div className="relative w-9 h-[68px] rounded-full bg-[#0A0B0E] border border-white/[0.1] shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)] flex flex-col items-center justify-between py-1.5 overflow-hidden">
            {/* Ambient animated upward guide arrow */}
            <motion.span
              aria-hidden="true"
              animate={{ y: [1.5, -2.5, 1.5], opacity: [0.55, 1, 0.55] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none text-white/85"
            >
              <ArrowUp className="w-3.5 h-3.5 stroke-[2.2]" />
            </motion.span>

            {/* Glow overlay as puck approaches logout */}
            <span
              aria-hidden="true"
              style={{ opacity: dragProgress * 0.7 }}
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-rose-600/40 via-rose-500/20 to-transparent transition-opacity"
            />

            {/* Draggable Red Power Puck (Swipe Up or Right) */}
            <motion.button
              type="button"
              drag
              dragConstraints={{ top: -30, bottom: 0, left: 0, right: 28 }}
              dragElastic={0.14}
              dragSnapToOrigin
              onDrag={handleDrag}
              onDragEnd={handleDragEnd}
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.96 }}
              aria-label="Swipe up or right to logout"
              title="Swipe up or right to logout"
              className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center text-white cursor-grab active:cursor-grabbing shadow-[0_3px_10px_rgba(220,38,38,0.55),inset_0_1px_1px_rgba(255,255,255,0.35)] ${
                confirmReady
                  ? 'bg-rose-500 ring-2 ring-white/70'
                  : 'bg-gradient-to-b from-[#EF4444] to-[#DC2626]'
              }`}
            >
              <Power className="w-3.5 h-3.5 stroke-[2.3]" />
            </motion.button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      aria-label="Workspace privacy lock and swipe to logout"
      className="w-full rounded-[18px] p-[2.5px] bg-gradient-to-b from-white/85 via-slate-200/75 to-slate-300/70 dark:from-white/22 dark:via-white/10 dark:to-black/45 shadow-[0_8px_22px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.9)]"
    >
      <div className="rounded-[15.5px] bg-[#16181D] px-2 py-2 flex items-center justify-between gap-2 shadow-[inset_0_1px_3px_rgba(0,0,0,0.68)]">
        {/* Left: Privacy Lock Button */}
        <motion.button
          type="button"
          onClick={onLock}
          whileHover={{ scale: 1.04 }}
          whileTap={FLOAT_CARD_TAP}
          transition={FLOAT_CARD_SPRING}
          aria-label="Lock workspace in background for privacy"
          title="Lock screen (workspace stays active in background)"
          className="flex items-center gap-2 px-2.5 h-10 rounded-full bg-gradient-to-b from-[#262932] to-[#121419] border border-white/[0.11] shadow-[inset_0_1px_1px_rgba(255,255,255,0.18),0_3px_8px_rgba(0,0,0,0.4)] text-left shrink-0"
        >
          <motion.span
            animate={{ opacity: [0.85, 1, 0.85] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            className="text-[#4ADE80] drop-shadow-[0_0_8px_rgba(74,222,128,0.45)]"
          >
            {isLocked ? (
              <ShieldCheck className="w-4 h-4" />
            ) : (
              <Lock className="w-4 h-4" />
            )}
          </motion.span>
          <span className="text-[11px] font-semibold text-white/90 whitespace-nowrap">
            Lock
          </span>
        </motion.button>

        {/* Right: Swipe-Right or Swipe-Up Power Capsule */}
        <div className="relative flex-1 h-10 rounded-full bg-[#090B0E] border border-white/[0.1] shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)] px-1 flex items-center justify-between overflow-hidden">
          <span
            aria-hidden="true"
            style={{ opacity: dragProgress * 0.75 }}
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-rose-600/35 to-rose-500/55 transition-opacity"
          />

          <motion.button
            type="button"
            drag
            dragConstraints={{ top: -28, bottom: 0, left: 0, right: 64 }}
            dragElastic={0.14}
            dragSnapToOrigin
            onDrag={handleDrag}
            onDragEnd={handleDragEnd}
            whileHover={{ scale: 1.07 }}
            whileTap={{ scale: 0.96 }}
            aria-label="Swipe right or up to logout"
            title="Swipe right or up to logout"
            className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-white cursor-grab active:cursor-grabbing shrink-0 shadow-[0_3px_10px_rgba(220,38,38,0.55),inset_0_1px_1px_rgba(255,255,255,0.35)] ${
              confirmReady
                ? 'bg-rose-500 ring-2 ring-white/75'
                : 'bg-gradient-to-b from-[#EF4444] to-[#DC2626]'
            }`}
          >
            <Power className="w-3.5 h-3.5 stroke-[2.3]" />
          </motion.button>

          <div className="pointer-events-none flex items-center gap-1 pr-2 text-[10.5px] font-medium text-white/95 whitespace-nowrap">
            <span>{confirmReady ? 'Release' : 'Swipe'}</span>
            <motion.span
              animate={{ x: [0, 2.5, 0], opacity: [0.6, 1, 0.6] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              className="inline-flex items-center"
            >
              <ArrowRight className="w-3 h-3" />
            </motion.span>
          </div>
        </div>
      </div>
    </div>
  );
}
