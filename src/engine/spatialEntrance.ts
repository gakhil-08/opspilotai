export interface AvatarEntranceSample {
  opacity: number;
  scale: number;
  bounceY: number;
  settled: boolean;
}

export const AVATAR_ENTRANCE_DURATION_SEC = 0.85;

/**
 * Computes a smooth, damped scale-up + gentle-bounce + fade-in curve
 * for 3D workspace avatars on join or department change.
 */
export function evaluateAvatarEntranceSpring(
  elapsedSec: number,
  delaySec = 0
): AvatarEntranceSample {
  const localT = elapsedSec - delaySec;
  if (localT <= 0) {
    return {
      opacity: 0,
      scale: 0.35,
      bounceY: 0,
      settled: false,
    };
  }

  if (localT >= AVATAR_ENTRANCE_DURATION_SEC) {
    return {
      opacity: 1,
      scale: 1,
      bounceY: 0,
      settled: true,
    };
  }

  const progress = localT / AVATAR_ENTRANCE_DURATION_SEC;

  // Crisp ease-out opacity fade-in finishing in the first ~45% of entrance
  const fadeNorm = Math.min(1, progress / 0.45);
  const opacity = Number((1 - Math.pow(1 - fadeNorm, 3)).toFixed(4));

  // Critically underdamped spring for scale-up + gentle bounce:
  // rises from 0.35 -> ~1.13 overshoot -> ~0.97 -> ~1.02 -> 1.0
  const envelope = Math.exp(-5.4 * progress);
  const oscillation = Math.cos(progress * Math.PI * 2.65);
  const scaleRaw = 1 - 0.65 * envelope * oscillation;
  const scale = Number(Math.max(0.35, Math.min(1.18, scaleRaw)).toFixed(4));

  // Gentle vertical arrival hop that settles smoothly to 0
  const hopEnvelope = Math.exp(-4.6 * progress);
  const bounceY = Number(
    (Math.max(0, Math.sin(progress * Math.PI * 1.85)) * 0.34 * hopEnvelope).toFixed(4)
  );

  return {
    opacity,
    scale,
    bounceY,
    settled: false,
  };
}
