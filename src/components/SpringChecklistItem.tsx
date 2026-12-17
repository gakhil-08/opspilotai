import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface SpringChecklistItemProps {
  id: string;
  checked: boolean;
  label: string;
  meta?: string;
  accent?: 'emerald' | 'sky' | 'indigo';
  onToggle: () => void;
  className?: string;
}

const ACCENT_STYLES = {
  emerald: {
    boxChecked:
      'bg-emerald-500 border-emerald-500 dark:bg-emerald-500 dark:border-emerald-400 shadow-[0_0_0_3px_rgba(16,185,129,0.16)]',
    ring: 'border-emerald-400 dark:border-emerald-300',
    spark: 'bg-emerald-400 dark:bg-emerald-300',
    rowChecked:
      'bg-emerald-50/45 dark:bg-emerald-500/[0.08] border-emerald-200/70 dark:border-emerald-400/25',
  },
  sky: {
    boxChecked:
      'bg-sky-600 border-sky-600 dark:bg-sky-500 dark:border-sky-400 shadow-[0_0_0_3px_rgba(14,165,233,0.18)]',
    ring: 'border-sky-400 dark:border-sky-300',
    spark: 'bg-sky-400 dark:bg-sky-300',
    rowChecked:
      'bg-sky-50/45 dark:bg-sky-500/[0.08] border-sky-200/70 dark:border-sky-400/25',
  },
  indigo: {
    boxChecked:
      'bg-indigo-600 border-indigo-600 dark:bg-indigo-500 dark:border-indigo-400 shadow-[0_0_0_3px_rgba(99,102,241,0.18)]',
    ring: 'border-indigo-400 dark:border-indigo-300',
    spark: 'bg-indigo-400 dark:bg-indigo-300',
    rowChecked:
      'bg-indigo-50/45 dark:bg-indigo-500/[0.08] border-indigo-200/70 dark:border-indigo-400/25',
  },
} as const;

const SPARK_VECTORS = [
  { x: -10, y: -9 },
  { x: 10, y: -9 },
  { x: -11, y: 8 },
  { x: 11, y: 8 },
];

export function SpringChecklistItem({
  id,
  checked,
  label,
  meta,
  accent = 'emerald',
  onToggle,
  className = '',
}: SpringChecklistItemProps) {
  const [burstKey, setBurstKey] = useState(0);
  const palette = ACCENT_STYLES[accent];

  const handleChange = () => {
    if (!checked) {
      setBurstKey((prev) => prev + 1);
    }
    onToggle();
  };

  return (
    <motion.label
      htmlFor={id}
      whileHover={{ scale: 1.008, y: -0.5 }}
      whileTap={{ scale: 0.982 }}
      transition={{ type: 'spring', stiffness: 460, damping: 28, mass: 0.65 }}
      className={`group relative flex items-start gap-2.5 p-2.5 rounded-xl border transition-colors duration-200 cursor-pointer select-none focus-within:ring-2 focus-within:ring-[#FF6B1A]/45 ${
        checked
          ? palette.rowChecked
          : 'liquid-glass-float-subcard border-transparent hover:border-slate-200/80 dark:hover:border-white/[0.14]'
      } ${className}`}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={handleChange}
        className="sr-only"
      />

      {/* Spring-animated tactile checkbox badge + celebration ring/sparks */}
      <span className="relative mt-0.5 flex items-center justify-center w-[18px] h-[18px] shrink-0">
        <AnimatePresence>
          {checked && burstKey > 0 && (
            <motion.span
              key={`ring-${burstKey}`}
              aria-hidden="true"
              initial={{ scale: 0.65, opacity: 0.7 }}
              animate={{ scale: 1.85, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              className={`pointer-events-none absolute inset-0 rounded-full border-2 ${palette.ring}`}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {checked &&
            burstKey > 0 &&
            SPARK_VECTORS.map((vec, idx) => (
              <motion.span
                key={`spark-${burstKey}-${idx}`}
                aria-hidden="true"
                initial={{ x: 0, y: 0, scale: 0.4, opacity: 0.95 }}
                animate={{ x: vec.x, y: vec.y, scale: 0, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                className={`pointer-events-none absolute w-1.5 h-1.5 rounded-full ${palette.spark}`}
              />
            ))}
        </AnimatePresence>

        <motion.span
          aria-hidden="true"
          animate={
            checked
              ? { scale: [0.76, 1.18, 1], rotate: [0, -6, 0] }
              : { scale: [1.08, 0.94, 1], rotate: 0 }
          }
          transition={{
            type: 'spring',
            stiffness: 520,
            damping: 22,
            mass: 0.55,
          }}
          className={`flex items-center justify-center w-[18px] h-[18px] rounded-[6px] border transition-colors duration-150 ${
            checked
              ? palette.boxChecked
              : 'bg-white/85 dark:bg-slate-900/75 border-slate-300/90 dark:border-white/25 group-hover:border-slate-400 dark:group-hover:border-white/40'
          }`}
        >
          <svg
            viewBox="0 0 14 14"
            className="w-3 h-3 text-white overflow-visible"
            fill="none"
            aria-hidden="true"
          >
            <motion.path
              d="M2.6 7.3L5.6 10.2L11.4 3.9"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={false}
              animate={{
                pathLength: checked ? 1 : 0,
                opacity: checked ? 1 : 0,
              }}
              transition={{
                pathLength: {
                  type: 'spring',
                  stiffness: 420,
                  damping: 26,
                },
                opacity: { duration: 0.12 },
              }}
            />
          </svg>
        </motion.span>
      </span>

      {/* Label + optional subtitle with smooth opacity & subtle horizontal nudge */}
      <motion.span
        animate={{ x: checked ? 2 : 0, opacity: checked ? 0.72 : 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
        className="min-w-0 flex-1"
      >
        <span
          className={`block text-[12.5px] leading-snug transition-colors duration-200 ${
            checked
              ? 'line-through text-slate-600 dark:text-slate-300'
              : 'text-[#111827] dark:text-slate-100 font-medium'
          }`}
        >
          {label}
        </span>
        {meta && (
          <span className="block text-[11px] text-slate-700 dark:text-slate-300 mt-0.5 tabular-nums">
            {meta}
          </span>
        )}
      </motion.span>
    </motion.label>
  );
}
