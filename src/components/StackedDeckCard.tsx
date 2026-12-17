import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, ChevronRight, Clock, Zap } from 'lucide-react';

export type DeckPriorityTone = 'high' | 'medium' | 'low' | 'neutral';

export interface StackedDeckItem {
  id: string;
  title: string;
  subtitle?: string;
  subtitleIcon?: 'clock' | 'zap';
  categoryLabel: string;
  priorityLabel: string;
  priorityTone: DeckPriorityTone;
  metaRight: string;
  participants: Array<{
    initials: string;
    color: string;
    name?: string;
  }>;
  onInspect?: () => void;
  onCompleteAction?: () => void;
}

interface StackedDeckCardProps {
  items: StackedDeckItem[];
  heading: string;
  emptyText?: string;
}

const PRIORITY_TONE_CLASSES: Record<DeckPriorityTone, string> = {
  high: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
  medium: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
  low: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  neutral: 'bg-slate-100 text-slate-600 dark:bg-white/[0.08] dark:text-slate-300',
};

const STACK_SPRING = {
  type: 'spring' as const,
  stiffness: 300,
  damping: 27,
  mass: 0.9,
};

/**
 * Interactive 3-card stacked deck with animated blue check pop, sweeping title strikethrough,
 * smooth card peel-out, and spring promotion of the next stacked card underneath.
 */
export function StackedDeckCard({
  items,
  heading,
  emptyText = 'All items reviewed.',
}: StackedDeckCardProps) {
  const [orderIds, setOrderIds] = useState<string[]>(() => items.map((i) => i.id));
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  // Sync deck order cleanly when the underlying item list changes (e.g., switching threads or adding a routine)
  useEffect(() => {
    const incomingIds = items.map((i) => i.id);
    setOrderIds((prev) => {
      const incomingSet = new Set(incomingIds);
      const preserved = prev.filter((id) => incomingSet.has(id));
      const added = incomingIds.filter((id) => !preserved.includes(id));
      return [...added, ...preserved];
    });
  }, [items]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const itemMap = new Map(items.map((item) => [item.id, item]));
  const orderedItems = orderIds
    .map((id) => itemMap.get(id))
    .filter((item): item is StackedDeckItem => Boolean(item));

  if (orderedItems.length === 0) {
    return (
      <div className="rounded-2xl liquid-glass-float-subcard px-3.5 py-4 text-center text-[12px] text-slate-600 dark:text-slate-300">
        {emptyText}
      </div>
    );
  }

  const visibleStack = orderedItems.slice(0, Math.min(3, orderedItems.length));

  const advanceDeck = (completedId: string, invokeAction: boolean) => {
    if (checkingId) return;
    const item = itemMap.get(completedId);

    if (!invokeAction) {
      // Quick cycle without check animation
      setOrderIds((prev) => {
        if (prev.length <= 1) return prev;
        const idx = prev.indexOf(completedId);
        if (idx === -1) return prev;
        const next = [...prev.slice(idx + 1), ...prev.slice(0, idx + 1)];
        return next;
      });
      return;
    }

    setCheckingId(completedId);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }

    timerRef.current = window.setTimeout(() => {
      item?.onCompleteAction?.();
      setOrderIds((prev) => {
        if (prev.length <= 1) return prev;
        const rest = prev.filter((id) => id !== completedId);
        return [...rest, completedId];
      });
      setCheckingId(null);
      timerRef.current = null;
    }, 560);
  };

  const frontItem = visibleStack[0];
  const currentIndex = items.findIndex((i) => i.id === frontItem.id) + 1;

  return (
    <section aria-label={heading} className="space-y-2">
      <div className="flex items-center justify-between px-0.5">
        <span className="text-[11.5px] font-semibold text-slate-700 dark:text-slate-200">
          {heading}
        </span>
        <div className="flex items-center gap-1.5">
          <span className="text-[10.5px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {currentIndex}/{items.length}
          </span>
          {orderedItems.length > 1 && (
            <button
              type="button"
              onClick={() => advanceDeck(frontItem.id, false)}
              disabled={Boolean(checkingId)}
              aria-label={`Next card in ${heading}`}
              title="Next card"
              className="w-5 h-5 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/[0.1] transition-colors disabled:opacity-40"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 3-Layer Physical Card Stack */}
      <div className="relative h-[138px] w-full select-none">
        <AnimatePresence initial={false} mode="popLayout">
          {visibleStack
            .slice()
            .reverse()
            .map((card) => {
              const stackIndex = visibleStack.findIndex((c) => c.id === card.id);
              const isFront = stackIndex === 0;
              const isChecking = checkingId === card.id;

              const yOffset = stackIndex === 0 ? 0 : stackIndex === 1 ? 10 : 19;
              const scaleVal = stackIndex === 0 ? 1 : stackIndex === 1 ? 0.945 : 0.89;
              const zIndex = 30 - stackIndex * 10;
              const opacityVal = stackIndex === 0 ? 1 : stackIndex === 1 ? 0.92 : 0.72;

              return (
                <motion.div
                  key={card.id}
                  layout
                  initial={{
                    opacity: 0,
                    scale: 0.86,
                    y: 26,
                  }}
                  animate={{
                    opacity: opacityVal,
                    scale: scaleVal,
                    y: yOffset,
                    zIndex,
                  }}
                  whileHover={
                    isFront && !checkingId
                      ? { scale: 1.016, y: -2.5 }
                      : undefined
                  }
                  exit={{
                    opacity: 0,
                    y: -18,
                    scale: 0.95,
                    transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
                  }}
                  transition={STACK_SPRING}
                  style={{
                    zIndex,
                    transformOrigin: 'center bottom',
                  }}
                  onClick={
                    !isFront && !checkingId
                      ? () => advanceDeck(frontItem.id, false)
                      : undefined
                  }
                  className={`absolute inset-x-0 top-0 h-[116px] rounded-[20px] px-3.5 py-3 flex flex-col justify-between bg-white/95 dark:bg-[#171E2E]/95 border border-slate-200/85 dark:border-white/[0.12] shadow-[0_10px_28px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_12px_30px_-10px_rgba(0,0,0,0.62)] ${
                    isFront
                      ? 'workbench-deck-card hover:border-white dark:hover:border-sky-300/35'
                      : 'cursor-pointer'
                  }`}
                >
                  {/* Top Row: Circular Check + Title + Category/Priority Badges */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <motion.button
                        type="button"
                        disabled={!isFront || Boolean(checkingId)}
                        onClick={(e) => {
                          e.stopPropagation();
                          advanceDeck(card.id, true);
                        }}
                        aria-label={`Complete ${card.title}`}
                        whileTap={isFront ? { scale: 0.88 } : undefined}
                        animate={
                          isChecking
                            ? { scale: [0.88, 1.16, 1] }
                            : { scale: 1 }
                        }
                        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                        className={`mt-0.5 w-5 h-5 rounded-full shrink-0 flex items-center justify-center transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B6EF6] ${
                          isChecking
                            ? 'bg-[#3B6EF6] border border-[#3B6EF6]'
                            : 'bg-slate-50/90 dark:bg-white/[0.04] border-[1.5px] border-slate-300/90 dark:border-slate-500/80 hover:border-[#3B6EF6] dark:hover:border-[#60A5FA]'
                        }`}
                      >
                        <svg
                          viewBox="0 0 20 20"
                          className="w-3 h-3 overflow-visible"
                          fill="none"
                        >
                          <motion.path
                            d="M4.5 10.5 L8.2 14.2 L15.5 6.8"
                            stroke="#FFFFFF"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            initial={{ pathLength: 0, opacity: 0 }}
                            animate={
                              isChecking
                                ? { pathLength: 1, opacity: 1 }
                                : { pathLength: 0, opacity: 0 }
                            }
                            transition={{ duration: 0.28, ease: 'easeOut' }}
                          />
                        </svg>
                      </motion.button>

                      <div className="min-w-0 flex-1">
                        <div className="relative inline-block max-w-full">
                          <p
                            className={`text-[13px] font-semibold leading-snug truncate transition-colors duration-250 ${
                              isChecking
                                ? 'text-slate-400 dark:text-slate-500'
                                : 'text-[#111827] dark:text-slate-100'
                            }`}
                          >
                            {card.title}
                          </p>
                          {/* Animated sweeping strikethrough bar */}
                          <motion.span
                            aria-hidden="true"
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: isChecking ? 1 : 0 }}
                            transition={{
                              duration: 0.34,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            style={{ transformOrigin: 'left center' }}
                            className="pointer-events-none absolute left-0 right-0 top-1/2 h-[1.5px] bg-slate-400 dark:bg-slate-500 rounded-full"
                          />
                        </div>

                        {card.subtitle && (
                          <p
                            className={`mt-0.5 flex items-center gap-1 text-[11px] truncate transition-opacity duration-200 ${
                              isChecking
                                ? 'text-slate-400 dark:text-slate-500 opacity-75'
                                : 'text-slate-500 dark:text-slate-300'
                            }`}
                          >
                            {card.subtitleIcon === 'zap' ? (
                              <Zap className="w-3 h-3 shrink-0" />
                            ) : (
                              <Clock className="w-3 h-3 shrink-0" />
                            )}
                            <span className="truncate">{card.subtitle}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right Badges: Category + Priority */}
                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      <span className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 text-[9px] font-semibold tracking-wider uppercase">
                        {card.categoryLabel}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[9px] font-semibold tracking-wider uppercase ${PRIORITY_TONE_CLASSES[card.priorityTone]}`}
                      >
                        {card.priorityLabel}
                      </span>
                    </div>
                  </div>

                  {/* Bottom Row: Overlapping Avatars + Right Timestamp / Open Link */}
                  <div className="flex items-center justify-between gap-2 pl-7">
                    <div className="flex items-center -space-x-1.5">
                      {card.participants.slice(0, 3).map((p, idx) => (
                        <span
                          key={`${card.id}-p-${idx}`}
                          title={p.name ?? p.initials}
                          style={{ backgroundColor: p.color }}
                          className="w-6 h-6 rounded-full ring-2 ring-white dark:ring-[#171E2E] text-white text-[9.5px] font-semibold flex items-center justify-center shadow-2xs"
                        >
                          {p.initials}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {card.metaRight}
                      </span>
                      {isFront && card.onInspect && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            card.onInspect?.();
                          }}
                          aria-label={`Inspect ${card.title}`}
                          className="w-5 h-5 rounded-full flex items-center justify-center text-indigo-600 dark:text-cyan-400 hover:bg-indigo-50 dark:hover:bg-white/[0.08] transition-colors shrink-0"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
        </AnimatePresence>
      </div>
    </section>
  );
}
