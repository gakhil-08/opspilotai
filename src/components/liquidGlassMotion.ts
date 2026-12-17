import type { Transition, Variants } from 'motion/react';

/**
 * Unified Apple-inspired curves and spring physics for smooth, responsive Liquid Glass UI.
 */
export const APPLE_EASE = [0.22, 1, 0.36, 1] as const;

export const FLOAT_CARD_SPRING: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 30,
  mass: 0.72,
};

export const WORKBENCH_CARD_SPRING: Transition = {
  type: 'spring',
  stiffness: 320,
  damping: 26,
  mass: 0.78,
};

export const WORKBENCH_STAGGER_CONTAINER: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.03,
    },
  },
};

export const WORKBENCH_CARD_ITEM: Variants = {
  hidden: {
    opacity: 0,
    y: 12,
    scale: 0.965,
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: WORKBENCH_CARD_SPRING,
  },
};

export const WORKBENCH_ACTIVE_CARD_MOTION = {
  initial: { opacity: 0, y: 12, scale: 0.965 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -6, scale: 0.985 },
};

export const SOFT_TAB_SPRING: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 34,
  mass: 0.65,
};

export const SOFT_MODAL_SPRING: Transition = {
  type: 'spring',
  stiffness: 360,
  damping: 30,
  mass: 0.8,
};

export const SOFT_VIEW_TRANSITION: Transition = {
  duration: 0.2,
  ease: APPLE_EASE,
};

export const SOFT_DRAWER_TRANSITION: Transition = {
  type: 'spring',
  stiffness: 340,
  damping: 32,
  mass: 0.82,
};

export const FLOAT_CARD_HOVER = {
  scale: 1.012,
  y: -1.5,
};

export const FLOAT_CARD_LARGE_HOVER = {
  scale: 1.006,
  y: -1,
};

export const FLOAT_CARD_INTERACTIVE_HOVER = {
  scale: 1.014,
  y: -1.5,
};

export const FLOAT_CARD_TAP = {
  scale: 0.985,
};

export const SOFT_PRESS_TAP = {
  scale: 0.96,
};
