import { useEffect, useId, useState } from 'react';
import { motion } from 'motion/react';
import { CampusPilotBrandMark } from './CampusPilotBrandMark';

export type LoginFocusField = 'none' | 'name' | 'email' | 'password';

interface LoginCharactersStageProps {
  focusField: LoginFocusField;
  showPassword: boolean;
  hasError: boolean;
  isExcited: boolean;
  typingLength: number;
  pointerOffset: { x: number; y: number };
  headline?: string;
  subtitle?: string;
}

const CHAR_SPRING = {
  type: 'spring' as const,
  stiffness: 185,
  damping: 19,
  mass: 0.9,
};

const EYE_SPRING = {
  type: 'spring' as const,
  stiffness: 260,
  damping: 22,
};

const INK = '#1A1816';

/**
 * Clean flat 2D interactive 7-Bot Circular Ring Stage:
 * All 7 animated flat 2D Campus Pilot bots evenly arranged around a centered circle:
 *  1. Top-Center: Snowy Cloud (winking + opening/closing eye)
 *  2. Upper-Right: Coral Scalloped Puff (monocle & wide eyes)
 *  3. Mid-Right: Lime-Green Frog (protruding top eyes & bowtie)
 *  4. Bottom-Right: Hot-Pink Heart (dark round sunglasses & peeking eyes)
 *  5. Bottom-Left: Royal-Blue 3-Tuft Crest Bot (round glasses & crescent eyes)
 *  6. Mid-Left: Hot-Pink Bunny-Ears Bot with Black Over-Ear Headphones
 *  7. Upper-Left: Golden Scholar Triangle (round glasses & bowtie)
 * Center: Luminous circle with the Campus Pilot logo, name, and reactive tagline.
 */
export function LoginCharactersStage({
  focusField,
  showPassword,
  hasError,
  isExcited,
  typingLength,
  pointerOffset,
  headline = 'Ops Pilot',
  subtitle = 'Dev Team Communication & AI Agent Workspace',
}: LoginCharactersStageProps) {
  const rawId = useId();
  const safeId = `login-ring-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [closedEyes, setClosedEyes] = useState([
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ]);
  const [hasEntered, setHasEntered] = useState(false);

  useEffect(() => {
    const enterTimer = window.setTimeout(() => setHasEntered(true), 760);
    return () => window.clearTimeout(enterTimer);
  }, []);

  // Smooth staggered opening & closing eyes across all 7 bots
  useEffect(() => {
    const timers: number[] = [];
    const scheduleEyeCycle = (
      idx: number,
      initialDelay: number,
      intervalBase: number
    ) => {
      const start = window.setTimeout(() => {
        const loop = () => {
          setClosedEyes((prev) => {
            const next = [...prev];
            next[idx] = true;
            return next;
          });
          const tOpen = window.setTimeout(() => {
            setClosedEyes((prev) => {
              const next = [...prev];
              next[idx] = false;
              return next;
            });
            const tNext = window.setTimeout(
              loop,
              intervalBase + Math.random() * 1400
            );
            timers.push(tNext);
          }, 340);
          timers.push(tOpen);
        };
        loop();
      }, initialDelay);
      timers.push(start);
    };

    scheduleEyeCycle(0, 750, 2300);
    scheduleEyeCycle(1, 1250, 2550);
    scheduleEyeCycle(2, 500, 2100);
    scheduleEyeCycle(3, 1650, 2400);
    scheduleEyeCycle(4, 1000, 2500);
    scheduleEyeCycle(5, 1900, 2250);
    scheduleEyeCycle(6, 1450, 2350);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const isLookingAway = showPassword;
  const isWatchingForm =
    !isLookingAway &&
    (focusField === 'email' || focusField === 'name' || focusField === 'password');

  const typingSweep = Math.min(2.6, typingLength * 0.09);

  const gazeX = isLookingAway
    ? -1.25
    : hasError
      ? -0.35
      : isWatchingForm
        ? 1.05
        : pointerOffset.x;

  const gazeY = isLookingAway
    ? -0.2
    : hasError
      ? -0.2
      : isWatchingForm
        ? focusField === 'password'
          ? 0.35
          : -0.06 + typingSweep * 0.1
        : pointerOffset.y;

  const px = (mult: number) => gazeX * mult;
  const py = (mult: number) => gazeY * mult;

  const getReactiveAnimate = (idx: number, baseRot: number, excitedLift = -10) => {
    if (hasError) {
      return {
        opacity: 1,
        scale: 1,
        x: [-9, 8, -7, 5, -3],
        y: 2,
        rotate: baseRot - 7,
      };
    }
    if (isLookingAway) {
      return {
        opacity: 1,
        scale: 1,
        x: -10,
        y: 0,
        rotate: baseRot - 8 - idx * 0.35,
      };
    }
    if (isExcited) {
      return {
        opacity: 1,
        scale: [1, 1.05, 1],
        x: 2,
        y: [0, excitedLift, 0],
        rotate: [baseRot, baseRot + (idx % 2 === 0 ? 4 : -4), baseRot],
      };
    }
    if (isWatchingForm) {
      return {
        opacity: 1,
        scale: 1.02,
        x: 9,
        y: -2,
        rotate: baseRot + 6.5,
      };
    }
    return {
      opacity: 1,
      scale: 1,
      x: pointerOffset.x * 4,
      y: pointerOffset.y * 2.5,
      rotate: baseRot + pointerOffset.x * 3.5,
    };
  };

  const getReactiveTransition = (delay: number) => {
    if (hasError) {
      return {
        duration: 0.48,
        ease: 'easeInOut' as const,
      };
    }
    if (isExcited) {
      return {
        y: { duration: 0.68, repeat: Infinity, ease: 'easeInOut' as const, delay },
        rotate: { duration: 0.68, repeat: Infinity, ease: 'easeInOut' as const, delay },
        scale: { duration: 0.68, repeat: Infinity, ease: 'easeInOut' as const, delay },
        opacity: { duration: 0.3 },
      };
    }
    return { ...CHAR_SPRING, delay: hasEntered ? 0 : delay };
  };

  // Precompute 10-lobe scalloped coral puff circles centered at (378, 130)
  const puffLobes = Array.from({ length: 10 }, (_, idx) => {
    const angle = (idx * Math.PI * 2) / 10 - Math.PI / 2;
    const rOrbit = 34 + (idx % 2 === 0 ? 2.6 : -0.8);
    return {
      cx: 378 + Math.cos(angle) * rOrbit,
      cy: 130 + Math.sin(angle) * rOrbit,
      r: idx % 2 === 0 ? 22.5 : 20,
    };
  });

  const frogClipL = `${safeId}-fl`;
  const frogClipR = `${safeId}-fr`;

  // Smoothly animated flat 2D opening & closing oval eye
  const renderAnimatedEye = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    isClosed: boolean,
    archUp: boolean,
    glintColor: string
  ) => {
    const ctrlY = archUp ? cy - 7 : cy + 7;
    return (
      <g>
        <motion.g
          animate={{
            scaleY: isClosed ? 0.06 : 1,
            opacity: isClosed ? 0 : 1,
          }}
          transition={{ duration: 0.16, ease: 'easeInOut' }}
          style={{ transformOrigin: `${cx}px ${cy}px` }}
        >
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={INK} />
          <circle
            cx={cx - rx * 0.26}
            cy={cy - ry * 0.3}
            r={rx * 0.34}
            fill="#FFFFFF"
          />
          <circle
            cx={cx + rx * 0.18}
            cy={cy + ry * 0.32}
            r={rx * 0.18}
            fill={glintColor}
            opacity="0.72"
          />
        </motion.g>
        <motion.path
          d={`M${cx - rx - 2.4} ${cy + 1} Q${cx} ${ctrlY} ${cx + rx + 2.4} ${cy + 1}`}
          stroke={INK}
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
          animate={{
            opacity: isClosed ? 1 : 0,
            scaleY: isClosed ? 1 : 0.65,
          }}
          transition={{ duration: 0.16, ease: 'easeInOut' }}
          style={{ transformOrigin: `${cx}px ${cy}px` }}
        />
      </g>
    );
  };

  return (
    <div className="relative w-full h-full min-h-[430px] lg:min-h-[548px] flex items-center justify-center overflow-hidden select-none">
      {/* Centered liquid-glass circle framing the Campus Pilot logo & name */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[228px] h-[228px] sm:w-[254px] sm:h-[254px] rounded-full bg-white/54 dark:bg-[#080D1B]/68 border border-white/75 dark:border-white/[0.16] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.9),0_18px_46px_-14px_rgba(15,23,42,0.14)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_24px_56px_-12px_rgba(0,0,0,0.68)] backdrop-blur-md transition-colors duration-300"
      />

      {/* Flat 2D Circular 7-Bot Ring SVG Layer */}
      <svg
        viewBox="0 0 460 520"
        aria-hidden="true"
        className="relative z-10 w-full h-full max-w-[460px] max-h-[540px] overflow-visible"
      >
        <defs>
          <clipPath id={frogClipL}>
            <circle cx="382" cy="250" r="12.5" />
          </clipPath>
          <clipPath id={frogClipR}>
            <circle cx="428" cy="253" r="12.5" />
          </clipPath>
        </defs>

        {/* 1. TOP-CENTER (12:00): Flat 2D Snowy-White 6-Lobe Cloud Bot */}
        <motion.g
          initial={{ scale: 0.72, opacity: 0, y: -42 }}
          animate={getReactiveAnimate(0, 0, -11)}
          transition={getReactiveTransition(0)}
          style={{ transformOrigin: '230px 64px' }}
        >
          <g className="animate-icon-float" style={{ animationDelay: '0ms' }}>
            <g transform="translate(160, -4) scale(2.18)">
              <path
                d="M32 6.5 C37.2 6.5 40.4 11.4 42.3 15.1 C46.6 14.3 53.5 14.8 55.6 19.6 C57.8 24.5 54.4 29.7 51.8 33.1 C55.4 36.8 58.6 42.2 55.8 47.4 C53.1 52.3 46.1 52 41.8 51 C40.1 55.2 37.3 59.5 31.8 59.5 C26.4 59.5 23.6 54.9 21.8 50.8 C17.1 51.9 10.6 51.4 8.2 46.4 C5.9 41.6 9.6 36.5 12.2 33.2 C8.7 29.5 5.4 23.8 8.3 18.8 C11.1 13.8 17.9 14.4 22.1 15.4 C24 11.5 26.8 6.5 32 6.5 Z"
                fill="#EEF3F8"
                stroke="#CBD5E1"
                strokeWidth="1.2"
              />
            </g>

            <motion.g animate={{ x: px(8), y: py(5) }} transition={EYE_SPRING}>
              <g className="animate-plush-wink" style={{ animationDelay: '450ms' }}>
                <path
                  d="M203 57 Q212 49 221 58"
                  stroke={INK}
                  strokeWidth="4.6"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
              {renderAnimatedEye(
                249,
                61,
                7.1,
                10.2,
                closedEyes[0] || isExcited,
                true,
                '#60A5FA'
              )}
              {hasError && (
                <path
                  d="M220 82 Q230 74 240 82"
                  stroke={INK}
                  strokeWidth="3.4"
                  strokeLinecap="round"
                  fill="none"
                />
              )}
            </motion.g>
          </g>
        </motion.g>

        {/* 2. UPPER-RIGHT (1:45): Flat 2D Coral-Red Scalloped Puff Bot (Monocle) */}
        <motion.g
          initial={{ scale: 0.72, opacity: 0, x: 34, y: -32 }}
          animate={getReactiveAnimate(1, 8, -10)}
          transition={getReactiveTransition(0.05)}
          style={{ transformOrigin: '378px 130px' }}
        >
          <g className="animate-avatar-jump" style={{ animationDelay: '650ms' }}>
            {puffLobes.map((lobe, i) => (
              <circle
                key={i}
                cx={lobe.cx}
                cy={lobe.cy}
                r={lobe.r}
                fill="#F24C36"
              />
            ))}
            <circle cx="378" cy="130" r="39" fill="#F24C36" />

            <motion.g animate={{ x: px(5.8), y: py(4) }} transition={EYE_SPRING}>
              {renderAnimatedEye(
                360,
                129,
                7.8,
                8.8,
                closedEyes[1] || isExcited,
                isExcited,
                '#FECACA'
              )}
              {renderAnimatedEye(
                396,
                128,
                8.4,
                9.2,
                closedEyes[1] || isExcited,
                isExcited,
                '#FECACA'
              )}
            </motion.g>

            <g className="animate-plush-monocle" style={{ animationDelay: '500ms' }}>
              <path
                d="M415 130 C421 140 424 157 434 163 C438 165 442 163 443 158"
                stroke="#1F1410"
                strokeWidth="4.6"
                strokeLinecap="round"
                fill="none"
              />
              <circle
                cx="396"
                cy="128"
                r="18.8"
                fill="none"
                stroke="#1F1410"
                strokeWidth="4.8"
              />
            </g>
          </g>
        </motion.g>

        {/* 3. MID-RIGHT (3:30): Flat 2D Lime-Green Frog Bot (Protruding Top Eyes + Bowtie) */}
        <motion.g
          initial={{ scale: 0.72, opacity: 0, x: 42 }}
          animate={getReactiveAnimate(2, -5, -11)}
          transition={getReactiveTransition(0.1)}
          style={{ transformOrigin: '404px 292px' }}
        >
          <g className="animate-avatar-peek" style={{ animationDelay: '380ms' }}>
            <circle cx="382" cy="250" r="19.5" fill="#6ED120" />
            <circle cx="428" cy="253" r="19.5" fill="#6ED120" />
            <ellipse cx="404" cy="291" rx="49" ry="41" fill="#6ED120" />

            <circle cx="382" cy="250" r="12.5" fill="#FFFFFF" />
            <circle cx="428" cy="253" r="12.5" fill="#FFFFFF" />

            <motion.g animate={{ x: px(5.5), y: py(4) }} transition={EYE_SPRING}>
              <circle cx="382" cy="250" r="7.8" fill={INK} />
              <circle cx="379.5" cy="247" r="2.4" fill="#FFFFFF" />
              <circle cx="428" cy="253" r="7.8" fill={INK} />
              <circle cx="425.5" cy="250" r="2.4" fill="#FFFFFF" />
            </motion.g>

            {/* Sliding green frog eyelids */}
            <g clipPath={`url(#${frogClipL})`}>
              <motion.g
                animate={{
                  y: closedEyes[2] ? 0 : hasError ? -14 : -30,
                }}
                transition={{ duration: 0.18, ease: 'easeInOut' }}
              >
                <rect x="367" y="236" width="30" height="28" fill="#6ED120" />
                <path
                  d="M370 257 Q382 263 394 257"
                  stroke={INK}
                  strokeWidth="2.9"
                  strokeLinecap="round"
                  fill="none"
                />
              </motion.g>
            </g>
            <g clipPath={`url(#${frogClipR})`}>
              <motion.g
                animate={{
                  y: closedEyes[2] ? 0 : hasError ? -14 : -30,
                }}
                transition={{ duration: 0.18, ease: 'easeInOut' }}
              >
                <rect x="413" y="239" width="30" height="28" fill="#6ED120" />
                <path
                  d="M416 260 Q428 266 440 260"
                  stroke={INK}
                  strokeWidth="2.9"
                  strokeLinecap="round"
                  fill="none"
                />
              </motion.g>
            </g>

            <g transform="translate(402, 329) scale(1.75)">
              <g className="animate-plush-bowtie" style={{ animationDelay: '650ms' }}>
                <path
                  d="M-1.5 -1.4 L-11.2 -5.2 C-12.6 -5.7 -13.5 -4.1 -13.2 -1.3 L-12.8 2.2 C-12.5 4.8 -11.2 5.7 -9.6 5.0 L-1.5 1.8 Z"
                  fill={INK}
                />
                <path
                  d="M1.5 -1.4 L11.2 -5.2 C12.6 -5.7 13.5 -4.1 13.2 -1.3 L12.8 2.2 C12.5 4.8 11.2 5.7 9.6 5.0 L1.5 1.8 Z"
                  fill={INK}
                />
                <rect x="-2.6" y="-2.6" width="5.2" height="5.2" rx="1.9" fill="#2E2B28" />
              </g>
            </g>
          </g>
        </motion.g>

        {/* 4. BOTTOM-RIGHT (5:15): Flat 2D Hot-Pink Heart Bot (Dark Round Sunglasses) */}
        <motion.g
          initial={{ scale: 0.72, opacity: 0, x: 26, y: 38 }}
          animate={getReactiveAnimate(3, 4, -12)}
          transition={getReactiveTransition(0.15)}
          style={{ transformOrigin: '316px 436px' }}
        >
          <g className="animate-icon-float" style={{ animationDelay: '520ms' }}>
            <g transform="translate(246, 372) scale(2.18)">
              <path
                d="M32 58.2 C24.5 52.8 8.5 41.2 7.2 26.8 C6 15.8 14.2 8.2 23.4 9.2 C28.2 9.7 30.8 13.1 32 16.2 C33.2 13.1 35.8 9.7 40.6 9.2 C49.8 8.2 58 15.8 56.8 26.8 C55.5 41.2 39.5 52.8 32 58.2 Z"
                fill="#F03E9E"
              />
            </g>

            <motion.g animate={{ x: px(6), y: py(4) }} transition={EYE_SPRING}>
              <g className="animate-plush-wink" style={{ animationDelay: '800ms' }}>
                <path
                  d="M286 426 Q295 416 305 426"
                  stroke={INK}
                  strokeWidth="4.6"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
              {renderAnimatedEye(
                335,
                425,
                6.4,
                10.4,
                closedEyes[3] || isExcited,
                true,
                '#FBCFE8'
              )}
            </motion.g>

            <g className="animate-plush-monocle" style={{ animationDelay: '350ms' }}>
              <path
                d="M309 446 Q316 437 323 446"
                stroke="#181118"
                strokeWidth="4.5"
                strokeLinecap="round"
                fill="none"
              />
              <circle
                cx="294"
                cy="448"
                r="19"
                fill="#261329"
                stroke="#181118"
                strokeWidth="4.2"
              />
              <circle
                cx="338"
                cy="448"
                r="19"
                fill="#261329"
                stroke="#181118"
                strokeWidth="4.2"
              />
              <path
                d="M283 442 Q287 435 295 435"
                stroke="#FFFFFF"
                strokeWidth="2.1"
                strokeLinecap="round"
                opacity="0.28"
                fill="none"
              />
              <path
                d="M327 442 Q331 435 339 435"
                stroke="#FFFFFF"
                strokeWidth="2.1"
                strokeLinecap="round"
                opacity="0.28"
                fill="none"
              />
            </g>
          </g>
        </motion.g>

        {/* 5. BOTTOM-LEFT (6:45): Flat 2D Royal-Blue 3-Tuft Crest Bot (Round Glasses) */}
        <motion.g
          initial={{ scale: 0.72, opacity: 0, x: -26, y: 38 }}
          animate={getReactiveAnimate(4, 6, -12)}
          transition={getReactiveTransition(0.2)}
          style={{ transformOrigin: '146px 436px' }}
        >
          <g className="animate-avatar-jump" style={{ animationDelay: '1020ms' }}>
            <g className="animate-plush-ear-bob" style={{ animationDelay: '220ms' }}>
              <ellipse
                cx="104"
                cy="392"
                rx="9.5"
                ry="16.2"
                transform="rotate(-48 104 392)"
                fill="#1E82F0"
              />
              <ellipse
                cx="117"
                cy="378"
                rx="10.5"
                ry="18.2"
                transform="rotate(-22 117 378)"
                fill="#1E82F0"
              />
              <ellipse
                cx="133"
                cy="375"
                rx="10.2"
                ry="17.8"
                transform="rotate(4 133 375)"
                fill="#1E82F0"
              />
            </g>

            <path
              d="M135 383 C158 379 187 394 194 418 C201 441 181 466 155 473 C131 480 104 464 96 439 C89 413 109 387 135 383 Z"
              fill="#1E82F0"
            />

            <circle cx="124" cy="428" r="16" fill="#FFFFFF" />
            <circle cx="164" cy="420" r="17" fill="#FFFFFF" />

            <motion.g animate={{ x: px(5.6), y: py(4) }} transition={EYE_SPRING}>
              {renderAnimatedEye(
                126,
                428,
                9.5,
                9.8,
                closedEyes[4] || isExcited,
                isExcited,
                '#93C5FD'
              )}
              {renderAnimatedEye(
                166,
                420,
                9.8,
                10.2,
                closedEyes[4] || isExcited,
                isExcited,
                '#93C5FD'
              )}
            </motion.g>

            <g>
              <path
                d="M142 424 Q144 420 146 423"
                stroke="#1E242E"
                strokeWidth="4.4"
                strokeLinecap="round"
                fill="none"
              />
              <circle
                cx="124"
                cy="428"
                r="18.5"
                fill="none"
                stroke="#1E242E"
                strokeWidth="4.6"
              />
              <circle
                cx="164"
                cy="420"
                r="19.5"
                fill="none"
                stroke="#1E242E"
                strokeWidth="4.6"
              />
            </g>
          </g>
        </motion.g>

        {/* 6. MID-LEFT (8:30): Flat 2D Bunny-Ears Bot with Black Over-Ear Headphones */}
        <motion.g
          initial={{ scale: 0.72, opacity: 0, x: -42 }}
          animate={getReactiveAnimate(5, -6, -12)}
          transition={getReactiveTransition(0.25)}
          style={{ transformOrigin: '56px 290px' }}
        >
          <g className="animate-icon-float" style={{ animationDelay: '320ms' }}>
            {/* Bouncing bunny ears + over-ear headphone arch */}
            <g className="animate-plush-ear-bob" style={{ animationDelay: '140ms' }}>
              <ellipse
                cx="40"
                cy="236"
                rx="12.5"
                ry="21.5"
                transform="rotate(-12 40 236)"
                fill="#EC3B99"
              />
              <ellipse
                cx="72"
                cy="236"
                rx="12.5"
                ry="21.5"
                transform="rotate(12 72 236)"
                fill="#EC3B99"
              />
              <path
                d="M8 292 C5 254 27 232 56 232 C85 232 107 254 104 292"
                stroke={INK}
                strokeWidth="8.6"
                strokeLinecap="round"
                fill="none"
              />
            </g>

            {/* Clean flat 2D pink round body */}
            <circle cx="56" cy="290" r="44" fill="#EC3B99" />

            {/* Over-ear black headphone cups */}
            <g className="animate-plush-ear-bob" style={{ animationDelay: '140ms' }}>
              <ellipse
                cx="12"
                cy="297"
                rx="9.5"
                ry="16.5"
                transform="rotate(-12 12 297)"
                fill={INK}
              />
              <ellipse
                cx="100"
                cy="297"
                rx="9.5"
                ry="16.5"
                transform="rotate(12 100 297)"
                fill={INK}
              />
            </g>

            {/* Tracking + smoothly opening/closing eyes */}
            <motion.g animate={{ x: px(7), y: py(4.5) }} transition={EYE_SPRING}>
              {renderAnimatedEye(
                42,
                289,
                5.6,
                7.6,
                closedEyes[5] || isExcited,
                isExcited,
                '#FBCFE8'
              )}
              {renderAnimatedEye(
                70,
                289,
                5.6,
                7.6,
                closedEyes[5] || isExcited,
                isExcited,
                '#FBCFE8'
              )}
              {hasError && (
                <path
                  d="M48 305 Q56 298 64 305"
                  stroke={INK}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  fill="none"
                />
              )}
            </motion.g>
          </g>
        </motion.g>

        {/* 7. UPPER-LEFT (10:15): Flat 2D Golden-Yellow Scholar Triangle Bot (Glasses + Bowtie) */}
        <motion.g
          initial={{ scale: 0.72, opacity: 0, x: -34, y: -32 }}
          animate={getReactiveAnimate(6, -10, -10)}
          transition={getReactiveTransition(0.3)}
          style={{ transformOrigin: '84px 128px' }}
        >
          <g className="animate-avatar-nod" style={{ animationDelay: '180ms' }}>
            <path
              d="M84 58 C101 58 115 82 129 109 C142 135 149 154 138 169 C127 183 106 176 84 176 C62 176 41 183 30 169 C19 154 26 135 39 109 C53 82 67 58 84 58 Z"
              fill="#F5BD1E"
            />

            <motion.g animate={{ x: px(5.6), y: py(4) }} transition={EYE_SPRING}>
              {renderAnimatedEye(
                63,
                123,
                6.2,
                9.8,
                closedEyes[6] || isExcited,
                true,
                '#FDE68A'
              )}
              {renderAnimatedEye(
                104,
                120,
                6.5,
                10.2,
                closedEyes[6] || isExcited,
                true,
                '#FDE68A'
              )}
            </motion.g>

            <g>
              <path
                d="M44 122 L34 120 M123 118 L133 116"
                stroke="#231A10"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <path
                d="M82 122 Q84 118 86 121"
                stroke="#231A10"
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
              />
              <circle
                cx="63"
                cy="123"
                r="18.8"
                fill="none"
                stroke="#231A10"
                strokeWidth="4.6"
              />
              <circle
                cx="104"
                cy="120"
                r="18.8"
                fill="none"
                stroke="#231A10"
                strokeWidth="4.6"
              />
            </g>

            <g transform="translate(85, 174) scale(1.9)">
              <g className="animate-plush-bowtie" style={{ animationDelay: '300ms' }}>
                <path
                  d="M-1.5 -1.4 L-11.2 -5.2 C-12.6 -5.7 -13.5 -4.1 -13.2 -1.3 L-12.8 2.2 C-12.5 4.8 -11.2 5.7 -9.6 5.0 L-1.5 1.8 Z"
                  fill={INK}
                />
                <path
                  d="M1.5 -1.4 L11.2 -5.2 C12.6 -5.7 13.5 -4.1 13.2 -1.3 L12.8 2.2 C12.5 4.8 11.2 5.7 9.6 5.0 L1.5 1.8 Z"
                  fill={INK}
                />
                <rect x="-2.6" y="-2.6" width="5.2" height="5.2" rx="1.9" fill="#2E2B28" />
              </g>
            </g>
          </g>
        </motion.g>
      </svg>

      {/* Centered Medallion Content: Campus Pilot Logo + Name + Dynamic Tagline */}
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-8"
      >
        <div className="flex flex-col items-center text-center max-w-[214px]">
          <CampusPilotBrandMark size="lg" />
          <h2 className="mt-2.5 font-display text-[24px] sm:text-[26px] font-bold tracking-tight text-[#111827] dark:text-white leading-[1.12] text-balance">
            {headline}
          </h2>
          <p className="mt-1.5 text-[12px] sm:text-[12.5px] font-medium text-slate-700 dark:text-slate-200 leading-snug text-balance">
            {subtitle}
          </p>
        </div>
      </motion.div>
    </div>
  );
}
