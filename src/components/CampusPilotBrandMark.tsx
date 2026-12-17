import { motion } from 'motion/react';

export type BrandMarkSize = 'sm' | 'md' | 'lg' | 'xl';

interface CampusPilotBrandMarkProps {
  size?: BrandMarkSize;
  className?: string;
  showHalo?: boolean;
}

const SIZE_CLASSES: Record<BrandMarkSize, string> = {
  sm: 'w-7 h-7 rounded-[9px]',
  md: 'w-9 h-9 rounded-[11px]',
  lg: 'w-11 h-11 rounded-[13px]',
  xl: 'w-14 h-14 rounded-[16px]',
};

/**
 * Custom animated Campus Pilot brand mark using the studio icon asset,
 * styled with subtle ambient levitation and liquid-glass surface sheen.
 */
export function CampusPilotBrandMark({
  size = 'md',
  className = '',
  showHalo = true,
}: CampusPilotBrandMarkProps) {
  const boxSize = SIZE_CLASSES[size];

  return (
    <motion.div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${boxSize} ${className}`}
      animate={{
        y: [0, -3.5, 0],
        rotate: [0, 1.4, -1.2, 0],
        scale: [1, 1.025, 1],
      }}
      transition={{
        duration: 4.4,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
      whileHover={{
        scale: 1.09,
        y: -2,
        rotate: 3,
        transition: { type: 'spring', stiffness: 420, damping: 24 },
      }}
      whileTap={{
        scale: 0.94,
      }}
    >
      {showHalo && (
        <motion.span
          aria-hidden="true"
          animate={{
            opacity: [0.35, 0.72, 0.35],
            scale: [0.92, 1.08, 0.92],
          }}
          transition={{
            duration: 3.6,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="pointer-events-none absolute -inset-1 rounded-[inherit] bg-[#38BDF8]/35 blur-md"
        />
      )}

      <div
        className={`relative w-full h-full overflow-hidden shadow-[0_6px_16px_rgba(37,99,235,0.28),inset_0_1px_0_rgba(255,255,255,0.6)] ring-1 ring-white/45 dark:ring-white/20 ${boxSize}`}
      >
        <img
          src="/assets/aistudio/image_6dd6d100.png"
          alt="Ops Pilot"
          referrerPolicy="no-referrer"
          draggable={false}
          className="w-full h-full object-cover"
        />
        {/* Subtle top liquid-glass reflection sheen */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent"
        />
      </div>
    </motion.div>
  );
}
