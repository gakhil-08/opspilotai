import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Bell,
  BellOff,
  BookOpen,
  Check,
  CheckCircle2,
  Download,
  FileText,
  GitBranch,
  ListChecks,
  Maximize2,
  MessageSquareText,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  X,
} from 'lucide-react';
import {
  computeAgendaCompletion,
  computeTimerProgress,
  formatTimerClock,
  type MeetingTimerSession,
} from '../engine/meetingTimer';
import {
  STICKY_NOTE_CATEGORIES,
  STICKY_NOTE_CATEGORY_META,
  type StickyNoteCategory,
} from '../engine/stickyNotes';
import {
  APPLE_EASE,
  FLOAT_CARD_HOVER,
  FLOAT_CARD_SPRING,
  SOFT_MODAL_SPRING,
  SOFT_PRESS_TAP,
  SOFT_TAB_SPRING,
} from './liquidGlassMotion';

export interface MeetingWrapUpOptions {
  mode: 'chat' | 'chat-and-confluence';
  createFollowUpStickyNotes: boolean;
  archiveCompletedStickyNotes: boolean;
}

interface MeetingTimerWidgetProps {
  session: MeetingTimerSession | null;
  onTogglePlayPause: () => void;
  onReset: () => void;
  onExtendMinutes: (minutes: number) => void;
  onAddNote: (noteText: string) => void;
  onToggleAgendaPoint: (pointId: string) => void;
  onAddAgendaPoint: (text: string, category: StickyNoteCategory) => void;
  onRemoveAgendaPoint: (pointId: string) => void;
  onJumpToRef: (ref: string) => void;
  onCompleteWrapUp: (options: MeetingWrapUpOptions) => void;
  onDownloadMarkdown: () => void;
  onClose: () => void;
}

function playGentleCompletionChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const tones = [523.25, 659.25, 783.99];
    tones.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.14 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.58);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 1500);
  } catch {
    // Ignore audio context restrictions
  }
}

export function MeetingTimerWidget({
  session,
  onTogglePlayPause,
  onReset,
  onExtendMinutes,
  onAddNote,
  onToggleAgendaPoint,
  onAddAgendaPoint,
  onRemoveAgendaPoint,
  onJumpToRef,
  onCompleteWrapUp,
  onDownloadMarkdown,
  onClose,
}: MeetingTimerWidgetProps) {
  const [minimized, setMinimized] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState<'checklist' | 'notes'>('checklist');
  const [noteDraft, setNoteDraft] = useState('');
  const [pointDraft, setPointDraft] = useState('');
  const [pointCategory, setPointCategory] = useState<StickyNoteCategory>('action');
  const [wrapUpOpen, setWrapUpOpen] = useState(false);
  const [createFollowUps, setCreateFollowUps] = useState(true);
  const [archiveCompleted, setArchiveCompleted] = useState(true);
  const [mdDownloadedNotice, setMdDownloadedNotice] = useState(false);
  const prevStatusRef = useRef<string | null>(null);
  const prevSessionIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!session) {
      prevStatusRef.current = null;
      prevSessionIdRef.current = null;
      setWrapUpOpen(false);
      return;
    }
    if (prevSessionIdRef.current !== session.id) {
      prevSessionIdRef.current = session.id;
      setWrapUpOpen(false);
      setMinimized(false);
      setActiveSubTab(session.checklist.length > 0 ? 'checklist' : 'notes');
      setCreateFollowUps(true);
      setArchiveCompleted(true);
    }
    if (prevStatusRef.current === 'running' && session.status === 'completed') {
      setWrapUpOpen(true);
      setMinimized(false);
      if (soundEnabled) {
        playGentleCompletionChime();
      }
    }
    prevStatusRef.current = session.status;
  }, [session, soundEnabled]);

  const progress = session
    ? computeTimerProgress(session.durationSec, session.remainingSec)
    : null;

  const agendaStats = useMemo(
    () => (session ? computeAgendaCompletion(session.checklist) : null),
    [session]
  );

  const uncheckedCount = useMemo(
    () => (session ? session.checklist.filter((p) => !p.completed).length : 0),
    [session]
  );

  const completedLinkedNotesCount = useMemo(
    () =>
      session
        ? session.checklist.filter((p) => p.completed && p.sourceStickyNoteId).length
        : 0,
    [session]
  );

  const ringRadius = 30;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const dashOffset = progress
    ? ringCircumference * (1 - progress.remainingRatio)
    : 0;

  const strokeColor =
    progress?.urgency === 'done'
      ? '#16A34A'
      : progress?.urgency === 'critical'
        ? '#E11D48'
        : progress?.urgency === 'warning'
          ? '#D97706'
          : '#2563EB';

  const statusText = !session
    ? ''
    : session.status === 'completed'
      ? 'Meeting time complete'
      : session.status === 'paused'
        ? 'Paused'
        : progress?.urgency === 'critical'
          ? 'Final seconds'
          : progress?.urgency === 'warning'
            ? 'Wrapping up'
            : 'In progress';

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteDraft.trim();
    if (!trimmed) return;
    onAddNote(trimmed);
    setNoteDraft('');
  };

  const handleSubmitPoint = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pointDraft.trim();
    if (!trimmed) return;
    onAddAgendaPoint(trimmed, pointCategory);
    setPointDraft('');
  };

  const handleDownloadClick = () => {
    onDownloadMarkdown();
    setMdDownloadedNotice(true);
    window.setTimeout(() => setMdDownloadedNotice(false), 2000);
  };

  return (
    <AnimatePresence>
      {session && progress && agendaStats && (
        <motion.aside
          key={session.id}
          aria-label="Meeting Timer widget"
          initial={{ opacity: 0, y: 18, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.94 }}
          transition={SOFT_MODAL_SPRING}
          className={`fixed bottom-20 right-6 z-40 rounded-[22px] liquid-glass shadow-2xl overflow-hidden ${
            minimized ? 'w-auto max-w-[340px]' : 'w-[376px] max-w-[calc(100vw-2rem)]'
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            {minimized ? (
              <motion.div
                key="timer-mini"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.16, ease: APPLE_EASE }}
                className="px-3.5 py-2 flex items-center gap-2.5"
              >
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: strokeColor }}
                >
                  <Timer className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[13.5px] font-bold tabular-nums text-[#0F172A] dark:text-slate-100">
                      {formatTimerClock(session.remainingSec)}
                    </span>
                    <span className="text-[11px] font-mono font-semibold text-[#2563EB] dark:text-[#60A5FA] truncate">
                      {session.targetRef}
                    </span>
                    {agendaStats.total > 0 && (
                      <span className="text-[10.5px] font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                        · {agendaStats.completed}/{agendaStats.total}
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] text-slate-700 dark:text-slate-200 truncate">
                    {statusText}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <motion.button
                    type="button"
                    whileTap={SOFT_PRESS_TAP}
                    onClick={onTogglePlayPause}
                    aria-label={
                      session.status === 'running' ? 'Pause meeting timer' : 'Resume meeting timer'
                    }
                    className="w-7 h-7 rounded-full liquid-glass-pill flex items-center justify-center text-[#0F172A] dark:text-slate-100"
                  >
                    {session.status === 'running' ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5 ml-0.5" />
                    )}
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={SOFT_PRESS_TAP}
                    onClick={() => setMinimized(false)}
                    aria-label="Expand meeting timer"
                    title="Expand timer"
                    className="w-7 h-7 rounded-full liquid-glass-pill flex items-center justify-center text-slate-700 dark:text-slate-200"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </motion.button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="timer-full"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.18, ease: APPLE_EASE }}
                className="p-4 space-y-3 max-h-[82vh] overflow-y-auto workspace-scroll"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      {session.topicType === 'ticket' ? (
                        <FileText className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FF853D] shrink-0" />
                      ) : (
                        <GitBranch className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                      )}
                      <span>
                        {session.topicType === 'ticket'
                          ? 'Ticket Timer'
                          : 'Decision Timer'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => onJumpToRef(session.targetRef)}
                        className="inline-flex items-center gap-0.5 font-mono text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                        title={`Open ${session.targetRef}`}
                      >
                        <span>{session.targetRef}</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </div>
                    <h3 className="text-[13.5px] font-semibold text-[#0F172A] dark:text-slate-100 leading-snug line-clamp-2 mt-0.5">
                      {session.targetTitle}
                    </h3>
                    {session.agendaNote && (
                      <p className="text-[11.5px] text-slate-700 dark:text-slate-200 mt-0.5 line-clamp-2">
                        Focus: {session.agendaNote}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <motion.button
                      type="button"
                      whileTap={SOFT_PRESS_TAP}
                      onClick={() => setSoundEnabled((prev) => !prev)}
                      aria-label={
                        soundEnabled ? 'Mute timer chime' : 'Enable timer chime'
                      }
                      title={soundEnabled ? 'Chime enabled' : 'Chime muted'}
                      className="w-7 h-7 rounded-full liquid-glass-pill flex items-center justify-center text-slate-700 dark:text-slate-200"
                    >
                      {soundEnabled ? (
                        <Bell className="w-3.5 h-3.5" />
                      ) : (
                        <BellOff className="w-3.5 h-3.5" />
                      )}
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={SOFT_PRESS_TAP}
                      onClick={() => setMinimized(true)}
                      aria-label="Minimize meeting timer"
                      title="Minimize"
                      className="w-7 h-7 rounded-full liquid-glass-pill flex items-center justify-center text-slate-700 dark:text-slate-200"
                    >
                      <Minimize2 className="w-3.5 h-3.5" />
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={SOFT_PRESS_TAP}
                      onClick={onClose}
                      aria-label="Close meeting timer"
                      title="Close timer"
                      className="w-7 h-7 rounded-full liquid-glass-pill flex items-center justify-center text-slate-700 dark:text-slate-200"
                    >
                      <X className="w-3.5 h-3.5" />
                    </motion.button>
                  </div>
                </div>

                {/* Radial Countdown Ring & Action Controls */}
                <motion.div
                  whileHover={FLOAT_CARD_HOVER}
                  transition={FLOAT_CARD_SPRING}
                  className="rounded-2xl liquid-glass-card p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-[74px] h-[74px] flex items-center justify-center shrink-0">
                      <svg
                        viewBox="0 0 74 74"
                        className="w-[74px] h-[74px] -rotate-90"
                        aria-hidden="true"
                      >
                        <circle
                          cx="37"
                          cy="37"
                          r={ringRadius}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="5"
                          className="text-slate-900/10 dark:text-white/15"
                        />
                        <motion.circle
                          cx="37"
                          cy="37"
                          r={ringRadius}
                          fill="none"
                          stroke={strokeColor}
                          strokeWidth="5"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          animate={{ strokeDashoffset: dashOffset }}
                          transition={{ duration: 0.45, ease: APPLE_EASE }}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="font-mono text-[14.5px] font-bold tabular-nums text-[#0F172A] dark:text-white leading-none">
                          {formatTimerClock(session.remainingSec)}
                        </span>
                      </div>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <p
                        className="text-[12px] font-semibold"
                        style={{ color: strokeColor }}
                      >
                        {statusText}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        Total {Math.round(session.durationSec / 60)}m window
                      </p>
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <motion.button
                          type="button"
                          whileTap={SOFT_PRESS_TAP}
                          onClick={() => onExtendMinutes(2)}
                          className="px-2 py-0.5 rounded-full liquid-glass-pill text-[11px] font-semibold text-[#0F172A] dark:text-slate-100 whitespace-nowrap"
                        >
                          +2m
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={SOFT_PRESS_TAP}
                          onClick={() => onExtendMinutes(5)}
                          className="px-2 py-0.5 rounded-full liquid-glass-pill text-[11px] font-semibold text-[#0F172A] dark:text-slate-100 whitespace-nowrap"
                        >
                          +5m
                        </motion.button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-1.5 shrink-0">
                    <motion.button
                      type="button"
                      whileTap={SOFT_PRESS_TAP}
                      onClick={onTogglePlayPause}
                      aria-label={
                        session.status === 'running'
                          ? 'Pause timer'
                          : session.status === 'completed'
                            ? 'Restart timer'
                            : 'Start timer'
                      }
                      className="w-10 h-10 rounded-full bg-[#111318] dark:bg-[#FF6B1A] text-white flex items-center justify-center shadow-md hover:opacity-95"
                    >
                      {session.status === 'running' ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4 ml-0.5" />
                      )}
                    </motion.button>
                    <motion.button
                      type="button"
                      whileTap={SOFT_PRESS_TAP}
                      onClick={onReset}
                      aria-label="Reset meeting timer"
                      title="Reset timer"
                      className="w-7 h-7 rounded-full liquid-glass-pill flex items-center justify-center text-slate-700 dark:text-slate-200"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </motion.button>
                  </div>
                </motion.div>

                {/* Live Agenda Completion Bar */}
                {agendaStats.total > 0 && (
                  <div className="rounded-xl liquid-glass-card px-3 py-2 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#0F172A] dark:text-slate-100 inline-flex items-center gap-1.5">
                        <ListChecks className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Agenda Progress</span>
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-[#0F172A] dark:text-slate-100">
                        {agendaStats.completed}/{agendaStats.total} · {agendaStats.percent}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-900/10 dark:bg-white/15 overflow-hidden">
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-emerald-500"
                        initial={{ width: 0 }}
                        animate={{ width: `${agendaStats.percent}%` }}
                        transition={{ duration: 0.35, ease: APPLE_EASE }}
                      />
                    </div>
                  </div>
                )}

                {/* Segmented Switcher: Checklist vs Notes */}
                <div className="grid grid-cols-2 p-0.5 rounded-full liquid-glass-pill">
                  {(
                    [
                      {
                        id: 'checklist',
                        label: `Checklist (${agendaStats.completed}/${agendaStats.total})`,
                      },
                      {
                        id: 'notes',
                        label: `Notes (${session.notes.length})`,
                      },
                    ] as const
                  ).map((sub) => {
                    const active = activeSubTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setActiveSubTab(sub.id)}
                        className={`relative py-1 px-2 rounded-full text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                          active
                            ? 'text-[#0F172A] dark:text-slate-100 font-semibold'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="timer-subtab-pill"
                            transition={SOFT_TAB_SPRING}
                            className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2536] shadow-xs"
                          />
                        )}
                        <span className="relative z-10 font-mono tabular-nums">
                          {sub.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Checklist or Notes Body */}
                <AnimatePresence mode="wait" initial={false}>
                  {activeSubTab === 'checklist' ? (
                    <motion.div
                      key="timer-checklist-pane"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.14, ease: APPLE_EASE }}
                      className="space-y-2"
                    >
                      {session.checklist.length === 0 ? (
                        <p className="text-[11.5px] text-slate-700 dark:text-slate-200 px-1 py-1">
                          No agenda points yet. Add a must-complete point below to track progress live.
                        </p>
                      ) : (
                        <ul className="max-h-32 overflow-y-auto workspace-scroll space-y-1.5 pr-0.5">
                          {session.checklist.map((item) => {
                            const meta = STICKY_NOTE_CATEGORY_META[item.category];
                            return (
                              <li
                                key={item.id}
                                className={`flex items-start gap-2 rounded-xl px-2.5 py-1.5 border transition-colors ${
                                  item.completed
                                    ? 'bg-emerald-500/8 dark:bg-emerald-400/10 border-emerald-500/20'
                                    : `${meta.washClass} ${meta.borderClass}`
                                }`}
                              >
                                <motion.button
                                  type="button"
                                  whileTap={SOFT_PRESS_TAP}
                                  onClick={() => onToggleAgendaPoint(item.id)}
                                  aria-label={`Mark "${item.text}" as ${
                                    item.completed ? 'incomplete' : 'complete'
                                  }`}
                                  className={`mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                    item.completed
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'border-slate-500/60 dark:border-slate-300/60 bg-white/70 dark:bg-slate-900/50'
                                  }`}
                                >
                                  {item.completed && <Check className="w-3 h-3" />}
                                </motion.button>
                                <button
                                  type="button"
                                  onClick={() => onToggleAgendaPoint(item.id)}
                                  className="flex-1 min-w-0 text-left"
                                >
                                  <span
                                    className={`inline-flex items-center gap-1 text-[10px] font-semibold ${meta.textClass} mr-1.5`}
                                  >
                                    <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                                    {meta.label}
                                  </span>
                                  <span
                                    className={`block text-[11.5px] leading-snug ${
                                      item.completed
                                        ? 'line-through text-slate-600 dark:text-slate-400'
                                        : 'text-[#0F172A] dark:text-slate-100'
                                    }`}
                                  >
                                    {item.text}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onRemoveAgendaPoint(item.id)}
                                  aria-label={`Remove point ${item.text}`}
                                  className="p-0.5 text-slate-600 dark:text-slate-300 hover:text-rose-600 shrink-0"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      <form onSubmit={handleSubmitPoint} className="flex items-center gap-1.5">
                        <select
                          aria-label="Ad-hoc agenda point category"
                          value={pointCategory}
                          onChange={(e) =>
                            setPointCategory(e.target.value as StickyNoteCategory)
                          }
                          className="px-2 py-1.5 rounded-xl liquid-glass-input text-[11px] font-medium text-[#0F172A] dark:text-slate-100 focus:outline-none shrink-0"
                        >
                          {STICKY_NOTE_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {STICKY_NOTE_CATEGORY_META[cat].label}
                            </option>
                          ))}
                        </select>
                        <div className="flex-1 min-w-0 flex items-center gap-1 rounded-xl liquid-glass-input px-2.5 py-1">
                          <input
                            type="text"
                            value={pointDraft}
                            onChange={(e) => setPointDraft(e.target.value)}
                            placeholder="Add checklist point..."
                            aria-label="Add checklist point"
                            className="flex-1 min-w-0 bg-transparent text-[11.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:outline-none"
                          />
                          <motion.button
                            type="submit"
                            whileTap={SOFT_PRESS_TAP}
                            disabled={!pointDraft.trim()}
                            aria-label="Add agenda point"
                            className="w-6 h-6 rounded-full bg-[#2563EB] text-white flex items-center justify-center disabled:opacity-40 shrink-0"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </motion.button>
                        </div>
                      </form>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="timer-notes-pane"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.14, ease: APPLE_EASE }}
                      className="space-y-2"
                    >
                      <form onSubmit={handleSubmitNote} className="space-y-2">
                        <div className="flex items-center gap-1.5 rounded-xl liquid-glass-input px-2.5 py-1.5">
                          <input
                            type="text"
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            placeholder="Capture decision or timestamped note..."
                            aria-label="Capture discussion note"
                            className="flex-1 min-w-0 bg-transparent text-[12px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:outline-none"
                          />
                          <motion.button
                            type="submit"
                            whileTap={SOFT_PRESS_TAP}
                            disabled={!noteDraft.trim()}
                            aria-label="Add discussion note"
                            className="w-6 h-6 rounded-full bg-[#2563EB] text-white flex items-center justify-center disabled:opacity-40 shrink-0"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </motion.button>
                        </div>

                        {session.notes.length > 0 ? (
                          <ul className="max-h-24 overflow-y-auto workspace-scroll space-y-1 text-[11.5px] text-slate-700 dark:text-slate-200 px-0.5">
                            {session.notes.map((n) => (
                              <li key={n.id} className="flex items-start gap-1.5">
                                <span className="font-mono text-[10.5px] text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5 tabular-nums">
                                  {n.recordedAtClock}
                                </span>
                                <span className="leading-snug">{n.text}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-[11.5px] text-slate-700 dark:text-slate-200 px-1">
                            Timestamped notes recorded during this meeting appear here and export with your meeting summary.
                          </p>
                        )}
                      </form>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Post-Meeting Wrap-Up & Multi-Format Documentation Tray */}
                <AnimatePresence initial={false}>
                  {wrapUpOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: APPLE_EASE }}
                      className="overflow-hidden"
                    >
                      <div className="rounded-2xl liquid-glass-card p-3 space-y-2.5 border border-[#2563EB]/25 dark:border-[#60A5FA]/25">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-100">
                            Document & Wrap Up
                          </span>
                          <span className="font-mono text-[10.5px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                            {agendaStats.completed} done · {uncheckedCount} open
                          </span>
                        </div>

                        {/* Sticky Board Automation Toggles */}
                        {(uncheckedCount > 0 || completedLinkedNotesCount > 0) && (
                          <div className="space-y-1.5 text-[11.5px] text-[#0F172A] dark:text-slate-100">
                            {uncheckedCount > 0 && (
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={createFollowUps}
                                  onChange={(e) => setCreateFollowUps(e.target.checked)}
                                  className="rounded border-slate-400 accent-[#2563EB]"
                                />
                                <span>
                                  Save {uncheckedCount} unchecked point
                                  {uncheckedCount === 1 ? '' : 's'} as follow-up Sticky Note
                                  {uncheckedCount === 1 ? '' : 's'}
                                </span>
                              </label>
                            )}
                            {completedLinkedNotesCount > 0 && (
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={archiveCompleted}
                                  onChange={(e) => setArchiveCompleted(e.target.checked)}
                                  className="rounded border-slate-400 accent-emerald-600"
                                />
                                <span>
                                  Archive {completedLinkedNotesCount} completed note
                                  {completedLinkedNotesCount === 1 ? '' : 's'} on Sticky Board
                                </span>
                              </label>
                            )}
                          </div>
                        )}

                        {/* Documentation Export Actions */}
                        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                          <motion.button
                            type="button"
                            whileTap={SOFT_PRESS_TAP}
                            onClick={() =>
                              onCompleteWrapUp({
                                mode: 'chat',
                                createFollowUpStickyNotes: createFollowUps,
                                archiveCompletedStickyNotes: archiveCompleted,
                              })
                            }
                            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl liquid-glass-pill text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-100 whitespace-nowrap"
                          >
                            <MessageSquareText className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                            <span>Log to Chat</span>
                          </motion.button>
                          <motion.button
                            type="button"
                            whileTap={SOFT_PRESS_TAP}
                            onClick={() =>
                              onCompleteWrapUp({
                                mode: 'chat-and-confluence',
                                createFollowUpStickyNotes: createFollowUps,
                                archiveCompletedStickyNotes: archiveCompleted,
                              })
                            }
                            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#111318] dark:bg-[#FF6B1A] text-white text-[11.5px] font-semibold whitespace-nowrap"
                          >
                            <BookOpen className="w-3.5 h-3.5 shrink-0" />
                            <span>Log & Runbook</span>
                          </motion.button>
                        </div>

                        <motion.button
                          type="button"
                          whileTap={SOFT_PRESS_TAP}
                          onClick={handleDownloadClick}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl liquid-glass-pill text-[11.5px] font-semibold text-[#0F172A] dark:text-slate-100 whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>
                            {mdDownloadedNotice
                              ? 'Markdown Brief Downloaded (.md)'
                              : 'Download Markdown Meeting Brief (.md)'}
                          </span>
                        </motion.button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Footer Action Bar */}
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/45 dark:border-white/[0.08]">
                  <motion.button
                    type="button"
                    whileTap={SOFT_PRESS_TAP}
                    onClick={handleDownloadClick}
                    title="Download Markdown meeting brief"
                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 hover:text-[#2563EB] dark:hover:text-[#60A5FA] whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>{mdDownloadedNotice ? 'Saved .md' : 'Brief .md'}</span>
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={SOFT_PRESS_TAP}
                    onClick={() => setWrapUpOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#111318] dark:bg-[#FF6B1A] text-white text-[12px] font-medium hover:opacity-95 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{wrapUpOpen ? 'Hide Wrap-Up' : 'Wrap Up & Document'}</span>
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
