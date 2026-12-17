import { useId, type CSSProperties, type ReactNode } from 'react';
import type { AvatarVariant } from '../types/campuspilot';

export type AvatarMotionPreset =
  | 'none'
  | 'float'
  | 'jump'
  | 'sleep'
  | 'peek'
  | 'nod';

interface AvatarIconProps {
  variant: AvatarVariant;
  size?: 'sm' | 'md' | 'lg';
  animateFloat?: boolean;
  motionPreset?: AvatarMotionPreset;
  animationDelayMs?: number;
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-6 h-6',
  md: 'w-9 h-9',
  lg: 'w-12 h-12',
};

const INK = '#1A1816';

type BotArchetype = 'cloud' | 'scholar' | 'puff' | 'crest' | 'heart' | 'bunny' | 'frog';

interface BotStyleConfig {
  archetype: BotArchetype;
  fill: string;
  /** Optional crisp flat border stroke (used for snowy white cloud so it reads cleanly on light surfaces) */
  stroke?: string;
  accent: string;
  defaultMotion: AvatarMotionPreset;
}

/**
 * Clean flat 2D vector avatars matching the 6 reference characters:
 * 1. Golden Scholar Triangle (round glasses & bowtie)
 * 2. Snowy Cloud (winking & opening/closing eyes)
 * 3. Coral Scalloped Puff (monocle & wide eyes)
 * 4. Royal-Blue 3-Tuft Crest Bot (round glasses & crescent eyes)
 * 5. Hot-Pink Heart (flat dark round sunglasses & peeking eyes)
 * 6. Lime-Green Frog (protruding top eyes & bowtie)
 */
const BOT_CONFIG: Record<AvatarVariant, BotStyleConfig> = {
  // 6 primary characters matching the circular reference composition
  hub: {
    archetype: 'cloud',
    fill: '#EEF3F8',
    stroke: '#CBD5E1',
    accent: '#60A5FA',
    defaultMotion: 'float',
  },
  decisions: {
    archetype: 'scholar',
    fill: '#F5BD1E',
    accent: '#231A10',
    defaultMotion: 'nod',
  },
  issues: {
    archetype: 'puff',
    fill: '#F24C36',
    accent: '#1F1410',
    defaultMotion: 'jump',
  },
  engineering: {
    archetype: 'crest',
    fill: '#1E82F0',
    accent: '#1E242E',
    defaultMotion: 'jump',
  },
  video: {
    archetype: 'heart',
    fill: '#F03E9E',
    accent: '#181118',
    defaultMotion: 'float',
  },
  experts: {
    archetype: 'frog',
    fill: '#6ED120',
    accent: '#1C1B19',
    defaultMotion: 'peek',
  },

  // Extended workflow & department bots
  teamworkGraph: {
    archetype: 'crest',
    fill: '#756AF7',
    accent: '#1E242E',
    defaultMotion: 'float',
  },
  prDeploy: {
    archetype: 'bunny',
    fill: '#38BDF8',
    accent: '#1A1816',
    defaultMotion: 'jump',
  },
  hr: {
    archetype: 'bunny',
    fill: '#EC3B99',
    accent: '#1A1816',
    defaultMotion: 'float',
  },
  finance: {
    archetype: 'scholar',
    fill: '#E8A61C',
    accent: '#231A10',
    defaultMotion: 'sleep',
  },
  legal: {
    archetype: 'scholar',
    fill: '#14B8A6',
    accent: '#132A28',
    defaultMotion: 'nod',
  },
  bridge: {
    archetype: 'puff',
    fill: '#F2782C',
    accent: '#231510',
    defaultMotion: 'nod',
  },
  sales: {
    archetype: 'puff',
    fill: '#EA3E62',
    accent: '#231510',
    defaultMotion: 'peek',
  },
  knowledge: {
    archetype: 'frog',
    fill: '#24B88A',
    accent: '#1C1B19',
    defaultMotion: 'float',
  },
  marketing: {
    archetype: 'frog',
    fill: '#84CC16',
    accent: '#1C1B19',
    defaultMotion: 'jump',
  },
};

export function getDefaultMotionForBot(variant: AvatarVariant): AvatarMotionPreset {
  return BOT_CONFIG[variant]?.defaultMotion ?? 'float';
}

function renderFlatBowtie(cx: number, cy: number, animStyle?: CSSProperties) {
  return (
    <g
      transform={`translate(${cx}, ${cy})`}
      className="animate-plush-bowtie"
      style={animStyle}
    >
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
  );
}

function renderClosedSmileEye(
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number
) {
  return (
    <path
      d={`M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`}
      stroke={INK}
      strokeWidth="2.9"
      strokeLinecap="round"
      fill="none"
    />
  );
}

/**
 * Renders a crisp flat 2D eye that smoothly opens (oval with clean highlight dot) and closes into a curved eyelid.
 */
function renderOpeningClosingOvalEye(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  catchlightColor: string,
  closedArchUp: boolean,
  eyeStyle?: CSSProperties
) {
  const x1 = cx - rx - 0.9;
  const x2 = cx + rx + 0.9;
  const ctrlY = closedArchUp ? cy - 3.8 : cy + 3.5;

  return (
    <g>
      {/* Open eye state */}
      <g className="animate-bot-eye-open" style={eyeStyle}>
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={INK} />
        <circle
          cx={cx - rx * 0.25}
          cy={cy - ry * 0.3}
          r={rx * 0.34}
          fill="#FFFFFF"
        />
        <circle
          cx={cx + rx * 0.16}
          cy={cy + ry * 0.34}
          r={rx * 0.18}
          fill={catchlightColor}
          opacity="0.72"
        />
      </g>
      {/* Closed eyelid state */}
      <g className="animate-bot-eye-closed" style={eyeStyle}>
        <path
          d={`M${x1} ${cy + 0.4} Q${cx} ${ctrlY} ${x2} ${cy + 0.4}`}
          stroke={INK}
          strokeWidth="2.9"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    </g>
  );
}

function renderBotSvg(
  config: BotStyleConfig,
  uid: string,
  isSleeping: boolean,
  blinkStyle?: CSSProperties,
  partStyle?: CSSProperties
): ReactNode {
  switch (config.archetype) {
    // 1. Flat 2D Snowy 6-lobe Cloud: winking left eye + opening/closing right eye
    case 'cloud': {
      const cloudPath =
        'M32 6.5 C37.2 6.5 40.4 11.4 42.3 15.1 C46.6 14.3 53.5 14.8 55.6 19.6 C57.8 24.5 54.4 29.7 51.8 33.1 C55.4 36.8 58.6 42.2 55.8 47.4 C53.1 52.3 46.1 52 41.8 51 C40.1 55.2 37.3 59.5 31.8 59.5 C26.4 59.5 23.6 54.9 21.8 50.8 C17.1 51.9 10.6 51.4 8.2 46.4 C5.9 41.6 9.6 36.5 12.2 33.2 C8.7 29.5 5.4 23.8 8.3 18.8 C11.1 13.8 17.9 14.4 22.1 15.4 C24 11.5 26.8 6.5 32 6.5 Z';
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
          <path
            d={cloudPath}
            fill={config.fill}
            stroke={config.stroke}
            strokeWidth={config.stroke ? 1.8 : 0}
          />
          {isSleeping ? (
            <g>
              {renderClosedSmileEye(20.5, 31.5, 24.5, 35, 28.5, 31.5)}
              {renderClosedSmileEye(35.5, 31.5, 39.5, 35, 43.5, 31.5)}
            </g>
          ) : (
            <g>
              <g className="animate-plush-wink" style={partStyle}>
                <path
                  d="M21 28.4 Q25 24.4 28.8 28.8"
                  stroke={INK}
                  strokeWidth="3.1"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
              {renderOpeningClosingOvalEye(39.4, 30.2, 3.8, 5.4, config.accent, true, blinkStyle)}
            </g>
          )}
        </svg>
      );
    }

    // 2. Flat 2D Golden Scholar Rounded Triangle with round glasses & bowtie
    case 'scholar': {
      const triPath =
        'M32 7.4 C38.8 7.4 44.2 17.6 49.4 28.4 C54.5 39 58 46.8 53.6 52.4 C49.4 57.6 41.2 55.2 32 55.2 C22.8 55.2 14.6 57.6 10.4 52.4 C6 46.8 9.5 39 14.6 28.4 C19.8 17.6 25.2 7.4 32 7.4 Z';
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
          <path d={triPath} fill={config.fill} />

          {/* Eyes smoothly opening & closing behind round wire glasses */}
          {isSleeping ? (
            <g>
              {renderClosedSmileEye(19.5, 33.8, 23, 36.8, 26.5, 33.8)}
              {renderClosedSmileEye(36.5, 33.8, 40, 36.8, 43.5, 33.8)}
            </g>
          ) : (
            <g>
              {renderOpeningClosingOvalEye(23.2, 33.6, 3.1, 4.7, '#FDE68A', true, blinkStyle)}
              {renderOpeningClosingOvalEye(40.2, 32.8, 3.3, 4.9, '#FDE68A', true, blinkStyle)}
            </g>
          )}

          {/* Crisp flat 2D round glasses */}
          <g>
            <path
              d="M14.6 33.2 L10.2 32.6 M48.6 32.2 L53 31.4"
              stroke={config.accent}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M31 33.2 Q31.8 31.6 32.6 33"
              stroke={config.accent}
              strokeWidth="2.1"
              strokeLinecap="round"
              fill="none"
            />
            <circle
              cx="23.2"
              cy="33.8"
              r="8.4"
              fill="none"
              stroke={config.accent}
              strokeWidth="2.5"
            />
            <circle
              cx="40.4"
              cy="33"
              r="8.4"
              fill="none"
              stroke={config.accent}
              strokeWidth="2.5"
            />
          </g>

          {/* Flat bowtie */}
          {renderFlatBowtie(32.2, 54.4, partStyle)}
        </svg>
      );
    }

    // 3. Flat 2D Coral Scalloped Puff with wide catchlight eyes & curved monocle
    case 'puff': {
      const lobes = Array.from({ length: 10 }, (_, idx) => {
        const angle = (idx * Math.PI * 2) / 10 - Math.PI / 2;
        const rOrbit = 14.5 + (idx % 2 === 0 ? 1.2 : -0.4);
        const cx = 31 + Math.cos(angle) * rOrbit;
        const cy = 32.5 + Math.sin(angle) * rOrbit;
        return { cx, cy, r: idx % 2 === 0 ? 9.5 : 8.6 };
      });

      return (
        <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
          {lobes.map((lobe, i) => (
            <circle
              key={i}
              cx={lobe.cx}
              cy={lobe.cy}
              r={lobe.r}
              fill={config.fill}
            />
          ))}
          <circle cx="31" cy="32.5" r="16.5" fill={config.fill} />

          {/* Wide flat 2D eyes with crisp catchlights */}
          {isSleeping ? (
            <g>
              {renderClosedSmileEye(19.6, 33.4, 23.2, 36.2, 26.8, 33.2)}
              {renderClosedSmileEye(34.6, 31.6, 38.2, 34.4, 41.8, 31.6)}
            </g>
          ) : (
            <g>
              {renderOpeningClosingOvalEye(23.2, 33.2, 3.6, 4.1, '#FECACA', false, blinkStyle)}
              {renderOpeningClosingOvalEye(38.4, 32.2, 3.9, 4.3, '#FECACA', false, blinkStyle)}
            </g>
          )}

          {/* Curved flat 2D monocle */}
          <g className="animate-plush-monocle" style={partStyle}>
            <path
              d="M46.8 32.8 C49.6 36.8 51.4 44.5 55.8 47 C57.3 47.9 59.1 46.9 59.6 45.2"
              stroke={config.accent}
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
            />
            <circle
              cx="38.4"
              cy="32.4"
              r="8.8"
              fill="none"
              stroke={config.accent}
              strokeWidth="2.6"
            />
          </g>
        </svg>
      );
    }

    // 4. Flat 2D Royal-Blue 3-Tuft Crest Bot with round glasses & side-glancing crescent eyes
    case 'crest': {
      const bodyPath =
        'M28 16 C39 14 52 21 55 32 C58 43 49 54 37 57.5 C26 60.5 14 53 10.5 41.5 C7 30 16 18 28 16 Z';
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
          {/* Animated 3-finger crest tuft */}
          <g className="animate-plush-ear-bob" style={partStyle}>
            <ellipse
              cx="14.2"
              cy="19.5"
              rx="4.4"
              ry="7.4"
              transform="rotate(-48 14.2 19.5)"
              fill={config.fill}
            />
            <ellipse
              cx="19.8"
              cy="13.2"
              rx="4.8"
              ry="8.4"
              transform="rotate(-22 19.8 13.2)"
              fill={config.fill}
            />
            <ellipse
              cx="27.2"
              cy="12.2"
              rx="4.7"
              ry="8.2"
              transform="rotate(4 27.2 12.2)"
              fill={config.fill}
            />
          </g>

          {/* Flat 2D hexagonal body */}
          <path d={bodyPath} fill={config.fill} />

          {/* Expressive side-glancing eyes inside glasses */}
          {isSleeping ? (
            <g>
              {renderClosedSmileEye(18.5, 36.2, 23, 39.2, 27.5, 36.2)}
              {renderClosedSmileEye(36.5, 33.4, 41, 36.4, 45.5, 33.4)}
            </g>
          ) : (
            <g>
              <circle cx="23.2" cy="36.2" r="7.5" fill="#FFFFFF" />
              <circle cx="41.4" cy="33.2" r="7.8" fill="#FFFFFF" />
              <g className="animate-bot-eye-open" style={blinkStyle}>
                <g className="animate-plush-frog-look" style={partStyle}>
                  <circle cx="24.2" cy="36.2" r="4.6" fill={INK} />
                  <circle cx="22.1" cy="34.8" r="1.8" fill="#FFFFFF" />
                  <circle cx="42.4" cy="33.2" r="4.8" fill={INK} />
                  <circle cx="40.2" cy="31.8" r="1.9" fill="#FFFFFF" />
                </g>
              </g>
              <g className="animate-bot-eye-closed" style={blinkStyle}>
                <path
                  d="M17.2 36.4 Q23.2 39.4 29.2 36.4"
                  stroke={INK}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M35.2 33.4 Q41.4 36.4 47.4 33.4"
                  stroke={INK}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            </g>
          )}

          {/* Crisp flat 2D round glasses rims */}
          <g>
            <path
              d="M31.6 35 Q32.6 33.2 33.6 34.4"
              stroke={config.accent}
              strokeWidth="2.3"
              strokeLinecap="round"
              fill="none"
            />
            <circle
              cx="23.2"
              cy="36.2"
              r="8.8"
              fill="none"
              stroke={config.accent}
              strokeWidth="2.5"
            />
            <circle
              cx="41.4"
              cy="33.2"
              r="9.1"
              fill="none"
              stroke={config.accent}
              strokeWidth="2.5"
            />
          </g>
        </svg>
      );
    }

    // 5. Flat 2D Hot-Pink Heart with dark round sunglasses & playful peeking eyes
    case 'heart': {
      const heartPath =
        'M32 58.2 C24.5 52.8 8.5 41.2 7.2 26.8 C6 15.8 14.2 8.2 23.4 9.2 C28.2 9.7 30.8 13.1 32 16.2 C33.2 13.1 35.8 9.7 40.6 9.2 C49.8 8.2 58 15.8 56.8 26.8 C55.5 41.2 39.5 52.8 32 58.2 Z';
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
          {/* Flat 2D pink heart body */}
          <path d={heartPath} fill={config.fill} />

          {/* Peeking winking brow + right eye above the dark round sunglasses */}
          {isSleeping ? (
            <g>
              {renderClosedSmileEye(19, 25.5, 22.8, 28, 26.6, 25.5)}
              {renderClosedSmileEye(37.4, 25.5, 41.2, 28, 45, 25.5)}
            </g>
          ) : (
            <g>
              <g className="animate-plush-wink" style={partStyle}>
                <path
                  d="M19.8 26.6 Q23.4 22.2 27.2 26.6"
                  stroke={INK}
                  strokeWidth="2.9"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
              {renderOpeningClosingOvalEye(40.6, 26.2, 3.1, 4.9, '#FBCFE8', true, blinkStyle)}
            </g>
          )}

          {/* Crisp flat 2D dark round sunglasses */}
          <g className="animate-plush-monocle" style={partStyle}>
            <path
              d="M29.6 34.6 Q32 31.6 34.4 34.6"
              stroke={config.accent}
              strokeWidth="2.3"
              strokeLinecap="round"
              fill="none"
            />
            <circle
              cx="22.4"
              cy="35.6"
              r="8.4"
              fill="#261329"
              stroke={config.accent}
              strokeWidth="2.1"
            />
            <circle
              cx="41.6"
              cy="35.6"
              r="8.4"
              fill="#261329"
              stroke={config.accent}
              strokeWidth="2.1"
            />
            <path
              d="M17.6 33.2 Q19.4 30.2 22.8 30.4"
              stroke="#FFFFFF"
              strokeWidth="1.3"
              strokeLinecap="round"
              opacity="0.28"
              fill="none"
            />
            <path
              d="M36.8 33.2 Q38.6 30.2 42 30.4"
              stroke="#FFFFFF"
              strokeWidth="1.3"
              strokeLinecap="round"
              opacity="0.28"
              fill="none"
            />
          </g>
        </svg>
      );
    }

    // 6. Flat 2D Bunny-Ears Bot with Black Over-Ear Headphones & opening/closing eyes
    case 'bunny':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
          {/* Animated ears + over-ear headphone arch */}
          <g className="animate-plush-ear-bob" style={partStyle}>
            <ellipse
              cx="25.2"
              cy="14.2"
              rx="6.2"
              ry="10"
              transform="rotate(-12 25.2 14.2)"
              fill={config.fill}
            />
            <ellipse
              cx="38.8"
              cy="14.2"
              rx="6.2"
              ry="10"
              transform="rotate(12 38.8 14.2)"
              fill={config.fill}
            />
            <path
              d="M10.2 39 C8.6 21.6 18.2 11.6 32 11.6 C45.8 11.6 55.4 21.6 53.8 39"
              stroke={config.accent}
              strokeWidth="4.4"
              strokeLinecap="round"
              fill="none"
            />
          </g>

          {/* Clean flat 2D round body */}
          <circle cx="32" cy="37" r="20.4" fill={config.fill} />

          {/* Over-ear headphone cups */}
          <g className="animate-plush-ear-bob" style={partStyle}>
            <ellipse
              cx="11.4"
              cy="41.2"
              rx="4.4"
              ry="7.4"
              transform="rotate(-12 11.4 41.2)"
              fill={config.accent}
            />
            <ellipse
              cx="52.6"
              cy="41.2"
              rx="4.4"
              ry="7.4"
              transform="rotate(12 52.6 41.2)"
              fill={config.accent}
            />
          </g>

          {/* Opening & closing eyes */}
          {isSleeping ? (
            <g>
              {renderClosedSmileEye(21.4, 37.8, 25.4, 41.6, 29.4, 38.4)}
              {renderClosedSmileEye(34.6, 38.4, 38.8, 41.2, 42.6, 36.8)}
            </g>
          ) : (
            <g>
              {renderOpeningClosingOvalEye(25.4, 38.2, 3.1, 4.2, '#FBCFE8', false, blinkStyle)}
              {renderOpeningClosingOvalEye(38.6, 38.2, 3.1, 4.2, '#FBCFE8', false, blinkStyle)}
            </g>
          )}
        </svg>
      );

    // 7. Flat 2D Lime-Green Frog with protruding top eyes, sliding closing/opening eyelids & bowtie
    case 'frog':
    default: {
      const leftEyeClipId = `${uid}-frog-l`;
      const rightEyeClipId = `${uid}-frog-r`;
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
          <defs>
            <clipPath id={leftEyeClipId}>
              <circle cx="20.4" cy="18.4" r="6.8" />
            </clipPath>
            <clipPath id={rightEyeClipId}>
              <circle cx="43.6" cy="18.4" r="6.8" />
            </clipPath>
          </defs>

          {/* Flat 2D frog head + protruding eye mounds */}
          <circle cx="20.4" cy="18.2" r="10.4" fill={config.fill} />
          <circle cx="43.6" cy="18.2" r="10.4" fill={config.fill} />
          <ellipse cx="32" cy="38.2" rx="23.4" ry="19.6" fill={config.fill} />

          {/* Protruding frog eyes with animated closing & opening eyelids */}
          {isSleeping ? (
            <g>
              <circle cx="20.4" cy="18.4" r="6.6" fill="#FFFFFF" />
              <circle cx="43.6" cy="18.4" r="6.6" fill="#FFFFFF" />
              {renderClosedSmileEye(16.4, 18.4, 20.4, 21.4, 24.4, 18.4)}
              {renderClosedSmileEye(39.6, 18.4, 43.6, 21.4, 47.6, 18.4)}
            </g>
          ) : (
            <g>
              <circle cx="20.4" cy="18.4" r="6.8" fill="#FFFFFF" />
              <circle cx="43.6" cy="18.4" r="6.8" fill="#FFFFFF" />
              <g className="animate-plush-frog-look" style={partStyle}>
                <circle cx="20.6" cy="18.6" r="4.6" fill={INK} />
                <circle cx="19.2" cy="17.0" r="1.5" fill="#FFFFFF" />
                <circle cx="43.8" cy="18.6" r="4.6" fill={INK} />
                <circle cx="42.4" cy="17.0" r="1.5" fill="#FFFFFF" />
              </g>
              {/* Left sliding eyelid */}
              <g clipPath={`url(#${leftEyeClipId})`}>
                <g className="animate-bot-frog-lid" style={blinkStyle}>
                  <rect x="13" y="11" width="15" height="15" fill={config.fill} />
                  <path
                    d="M14.4 22.8 Q20.4 25.4 26.4 22.8"
                    stroke={INK}
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>
              </g>
              {/* Right sliding eyelid */}
              <g clipPath={`url(#${rightEyeClipId})`}>
                <g className="animate-bot-frog-lid" style={blinkStyle}>
                  <rect x="36" y="11" width="15" height="15" fill={config.fill} />
                  <path
                    d="M37.6 22.8 Q43.6 25.4 49.6 22.8"
                    stroke={INK}
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>
              </g>
            </g>
          )}

          {/* Flat bowtie */}
          {renderFlatBowtie(32, 54.4, partStyle)}
        </svg>
      );
    }
  }
}

const PRESET_CLASS: Record<AvatarMotionPreset, string> = {
  none: '',
  float: 'animate-icon-float',
  jump: 'animate-avatar-jump',
  sleep: 'animate-avatar-sleep',
  peek: 'animate-avatar-peek',
  nod: 'animate-avatar-nod',
};

/**
 * Clean flat 2D animated character avatars matching the 6 Campus Pilot bots,
 * with per-bot motion presets and smooth opening & closing eyes.
 */
export function AvatarIcon({
  variant,
  size = 'md',
  animateFloat = false,
  motionPreset,
  animationDelayMs = 0,
  className = '',
}: AvatarIconProps) {
  const rawId = useId();
  const safeId = `bot-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const dim = SIZE_CLASSES[size];
  const config = BOT_CONFIG[variant] ?? BOT_CONFIG.hub;
  const resolvedPreset: AvatarMotionPreset =
    motionPreset ?? (animateFloat ? config.defaultMotion : 'none');
  const isSleeping = resolvedPreset === 'sleep';
  const motionClass = PRESET_CLASS[resolvedPreset];

  const motionStyle: CSSProperties | undefined =
    animationDelayMs > 0
      ? { animationDelay: `${animationDelayMs}ms` }
      : undefined;

  const blinkStyle: CSSProperties | undefined =
    animationDelayMs > 0
      ? { animationDelay: `${(animationDelayMs + 600) % 3600}ms` }
      : undefined;

  const partStyle: CSSProperties | undefined =
    animationDelayMs > 0
      ? { animationDelay: `${(animationDelayMs + 350) % 3800}ms` }
      : undefined;

  return (
    <span
      className={`plush-avatar relative ${dim} shrink-0 inline-flex items-center justify-center ${className}`}
      aria-hidden="true"
    >
      <span
        className={`w-full h-full inline-flex items-center justify-center ${motionClass}`}
        style={motionStyle}
      >
        {renderBotSvg(config, safeId, isSleeping, blinkStyle, partStyle)}
      </span>
      {isSleeping && (
        <span className="pointer-events-none absolute -top-1.5 -right-1 flex flex-col items-end leading-none font-display font-bold text-[9px] text-amber-800 dark:text-cyan-300 select-none">
          <span className="animate-avatar-zzz-1">z</span>
          <span className="animate-avatar-zzz-2 text-[7px] -mt-1 mr-1">Z</span>
        </span>
      )}
    </span>
  );
}

interface TeamTrackAvatarProps {
  track: 'software' | 'business' | 'all' | 'executive';
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const TEAM_AVATAR_SIZE_CLASSES: Record<NonNullable<TeamTrackAvatarProps['size']>, string> = {
  xs: 'w-4 h-4',
  sm: 'w-6 h-6',
  md: 'w-8 h-8',
};

/**
 * Distinct flat 2D character avatars clearly differentiating Software Engineering
 * (blue hoodie/headphones & code visor) vs Business Operations (amber/coral blazer,
 * round glasses & necktie) teams.
 */
export function TeamTrackAvatar({
  track,
  size = 'md',
  className = '',
}: TeamTrackAvatarProps) {
  const dim = TEAM_AVATAR_SIZE_CLASSES[size];

  if (track === 'software') {
    return (
      <span
        className={`plush-avatar relative ${dim} shrink-0 inline-flex items-center justify-center ${className}`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible animate-icon-float">
          {/* Over-ear developer headset band */}
          <path
            d="M11 33 C10 17 20 8 32 8 C44 8 54 17 53 33"
            stroke="#0F172A"
            strokeWidth="4.4"
            strokeLinecap="round"
            fill="none"
          />
          {/* Antenna / code spark crest */}
          <circle cx="32" cy="7" r="3.4" fill="#22D3EE" />
          {/* Royal-blue & indigo rounded coder head */}
          <rect x="13" y="15" width="38" height="34" rx="15" fill="#2563EB" />
          {/* Cyan visor band */}
          <rect x="18.5" y="23" width="27" height="14" rx="7" fill="#0F172A" />
          {/* Animated glowing cyan eyes inside visor */}
          <g className="animate-bot-eye-open">
            <circle cx="26.2" cy="30" r="2.7" fill="#38BDF8" />
            <circle cx="25.3" cy="29" r="0.9" fill="#FFFFFF" />
            <circle cx="37.8" cy="30" r="2.7" fill="#38BDF8" />
            <circle cx="36.9" cy="29" r="0.9" fill="#FFFFFF" />
          </g>
          <g className="animate-bot-eye-closed">
            <path
              d="M23.5 30 Q26.2 27.6 28.9 30 M35.1 30 Q37.8 27.6 40.5 30"
              stroke="#38BDF8"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
          </g>
          {/* Earcups */}
          <rect x="7.5" y="25" width="6.5" height="14" rx="3.2" fill="#0F172A" />
          <rect x="50" y="25" width="6.5" height="14" rx="3.2" fill="#0F172A" />
          {/* Hoodie collar & crisp code brackets badge */}
          <path
            d="M19 48 C22 44.5 27 43 32 43 C37 43 42 44.5 45 48 L47 57 C47 58.6 45.7 59.5 44 59.5 L20 59.5 C18.3 59.5 17 58.6 17 57 Z"
            fill="#1E3A8A"
          />
          <path
            d="M27.5 49.5 L24 52.5 L27.5 55.5 M36.5 49.5 L40 52.5 L36.5 55.5 M33 48.8 L31 56.2"
            stroke="#22D3EE"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      </span>
    );
  }

  if (track === 'business') {
    return (
      <span
        className={`plush-avatar relative ${dim} shrink-0 inline-flex items-center justify-center ${className}`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible animate-avatar-nod">
          {/* Warm amber golden strategist character head */}
          <circle cx="32" cy="28.5" r="19" fill="#F59E0B" />
          {/* Stylish side wave */}
          <path
            d="M14.5 24 C17 12.5 28 8 39 10.5 C46.5 12.2 49.5 17 48.5 20 C42.5 16.5 28.5 16.5 14.5 24 Z"
            fill="#D97706"
          />
          {/* Opening & closing expressive eyes */}
          <g className="animate-bot-eye-open">
            <ellipse cx="25.2" cy="28.5" rx="2.9" ry="4" fill={INK} />
            <circle cx="24.2" cy="27" r="1.1" fill="#FFFFFF" />
            <ellipse cx="38.8" cy="28.5" rx="2.9" ry="4" fill={INK} />
            <circle cx="37.8" cy="27" r="1.1" fill="#FFFFFF" />
          </g>
          <g className="animate-bot-eye-closed">
            <path
              d="M22.2 28.8 Q25.2 25.8 28.2 28.8 M35.8 28.8 Q38.8 25.8 41.8 28.8"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
            />
          </g>
          {/* Crisp executive round glasses */}
          <circle cx="25.2" cy="28.5" r="7.2" fill="none" stroke="#1E293B" strokeWidth="2.3" />
          <circle cx="38.8" cy="28.5" r="7.2" fill="none" stroke="#1E293B" strokeWidth="2.3" />
          <path d="M32.4 28.3 L31.6 28.3" stroke="#1E293B" strokeWidth="2.3" strokeLinecap="round" />
          {/* Rosy cheeks + warm smile */}
          <circle cx="19" cy="34.5" r="2.2" fill="#FB7185" opacity="0.55" />
          <circle cx="45" cy="34.5" r="2.2" fill="#FB7185" opacity="0.55" />
          <path d="M28.5 36.2 Q32 39 35.5 36.2" stroke={INK} strokeWidth="2.1" strokeLinecap="round" fill="none" />
          {/* Coral blazer shoulders + crisp white collar + tie */}
          <path
            d="M17 57.5 C17.5 48.8 23.5 45 32 45 C40.5 45 46.5 48.8 47 57.5 C47 59 45.8 59.8 44 59.8 L20 59.8 C18.2 59.8 17 59 17 57.5 Z"
            fill="#E11D48"
          />
          <polygon points="27.5,45.5 32,51 36.5,45.5" fill="#FFFFFF" />
          <polygon points="30.6,49 33.4,49 34.4,57.8 32,59.8 29.6,57.8" fill="#1E293B" />
        </svg>
      </span>
    );
  }

  return (
    <AvatarIcon
      variant="hub"
      size={size === 'xs' ? 'sm' : size === 'sm' ? 'sm' : 'md'}
      motionPreset="float"
      className={className}
    />
  );
}

