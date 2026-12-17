import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowUp,
  BookOpen,
  Loader2,
  Mic,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { ChatMessage, WorkspaceTrack } from '../types/campuspilot';
import { useVoiceChat } from '../hooks/useVoiceChat';
import {
  SOFT_DRAWER_TRANSITION,
  SOFT_PRESS_TAP,
  SOFT_VIEW_TRANSITION,
} from './liquidGlassMotion';

interface FloatingRovoDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contextLabel: string;
  activeIssueKey: string;
  activeVideoCode?: string;
  messages: ChatMessage[];
  isSending: boolean;
  workspaceTrack?: WorkspaceTrack;
  onSendPrompt: (prompt: string) => void;
  onDismissMessage: (messageId: string) => void;
  onJumpToCitation: (ref: string) => void;
}

export function FloatingRovoDrawer({
  open,
  onOpenChange,
  contextLabel,
  activeIssueKey,
  activeVideoCode,
  messages,
  isSending,
  workspaceTrack = 'software',
  onSendPrompt,
  onDismissMessage,
  onJumpToCitation,
}: FloatingRovoDrawerProps) {
  const [input, setInput] = useState('');
  const listBottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const prevMsgCountRef = useRef<number>(messages.length);

  const {
    isListening,
    interimText,
    audioLevel,
    speakingMessageId,
    voiceNotice,
    clearVoiceNotice,
    toggleListening,
    stopListening,
    speakText,
    stopSpeaking,
  } = useVoiceChat({
    onFinalTranscript: (transcript) => {
      const cleaned = transcript.trim();
      if (cleaned) {
        onSendPrompt(cleaned);
      }
    },
  });

  useEffect(() => {
    if (!open) {
      stopListening();
      stopSpeaking();
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [open, onOpenChange, stopListening, stopSpeaking]);

  useEffect(() => {
    prevMsgCountRef.current = messages.length;
    if (open) {
      listBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput('');
    onSendPrompt(trimmed);
  };

  const quickActions =
    workspaceTrack === 'business'
      ? [
          {
            label: 'Summarize SAL-310 Deal SLA',
            prompt:
              'Summarize SAL-310 Enterprise Renewal SLA status, escalation timers, and commercial guardrails from SAL-KB-09.',
          },
          {
            label: 'Check LEG-118 Compliance',
            prompt:
              'Check GDPR DPA compliance criteria in LEG-DPA-04 and LEG-005 for LEG-118.',
          },
          {
            label: 'Review MKT-Q4 Handover',
            prompt:
              'Summarize Q4 Admissions Launch handover readiness, pending milestones, and MKT-014 brand decisions.',
          },
          {
            label: 'Find Business SLA Experts',
            prompt:
              'Who are the recommended colleagues across Sales, Legal, HR, Marketing, and Finance for SLA escalations?',
          },
          ...(activeVideoCode
            ? [
                {
                  label: `Summarize ${activeVideoCode}`,
                  prompt: `Summarize the key takeaways and runbook links from video briefing ${activeVideoCode}.`,
                },
              ]
            : []),
        ]
      : workspaceTrack === 'software'
        ? [
            {
              label: `Incident Memory: ${activeIssueKey}`,
              prompt: `Recall past incidents matching ${activeIssueKey}: root causes, resolution steps, and which runbooks worked.`,
            },
            {
              label: 'Predict PR #284 Risk',
              prompt:
                'Predict deployment risk for PR #284 using deployment history, build failures, CI gates, and infra changes.',
            },
            {
              label: 'Trace PR #284 → JSM-418',
              prompt:
                'Trace the service dependency chain from Meera Nair and PR #284 through JSM-418 and Auth v3 10% test rollout.',
            },
            {
              label: 'Rank SAML Experts',
              prompt:
                'Who are the top colleagues for student portal password reset and Okta SAML based on incident history and runbooks?',
            },
            {
              label: 'Query ADR-042',
              prompt:
                'Why did we select PostgreSQL over MongoDB in ADR-042 and is it still valid?',
            },
            ...(activeVideoCode
              ? [
                  {
                    label: `Summarize ${activeVideoCode}`,
                    prompt: `Summarize the key takeaways and runbook links from video briefing ${activeVideoCode}.`,
                  },
                ]
              : []),
          ]
        : [
            {
              label: `Incident Memory: ${activeIssueKey}`,
              prompt: `Recall past incidents matching ${activeIssueKey}: root causes, resolution steps, and which runbooks worked.`,
            },
            {
              label: 'Predict PR #284 Risk',
              prompt:
                'Predict deployment risk for PR #284 using deployment history, build failures, CI gates, and infra changes.',
            },
            {
              label: 'Trace PR #295 → SAL-310',
              prompt:
                'Explain the cross-team service dependency between PR #295, LEG-118 DPA compliance, and SAL-310 Enterprise SLA.',
            },
            {
              label: 'Rank SAML Experts',
              prompt:
                'Who are the top colleagues for student portal password reset and Okta SAML based on incident history and runbooks?',
            },
            {
              label: 'Query ADR-042',
              prompt:
                'Why did we select PostgreSQL over MongoDB in ADR-042 and is it still valid?',
            },
            ...(activeVideoCode
              ? [
                  {
                    label: `Summarize ${activeVideoCode}`,
                    prompt: `Summarize the key takeaways and runbook links from video briefing ${activeVideoCode}.`,
                  },
                ]
              : []),
          ];

  return (
    <>
      {/* Persistent Bottom-Right Floating Rovo AI Launcher */}
      <AnimatePresence>
        {!open && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 8 }}
            whileHover={{ scale: 1.03 }}
            whileTap={SOFT_PRESS_TAP}
            transition={SOFT_DRAWER_TRANSITION}
            onClick={() => onOpenChange(true)}
            aria-label="Open Unified Ops Pilot AI Assistant"
            className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#111318] dark:bg-[#FF6B1A] hover:bg-[#1E222B] dark:hover:bg-[#FF7B33] text-white text-[13px] font-semibold shadow-lg transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A] focus-visible:ring-offset-2 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 text-[#FF853D] dark:text-white shrink-0 animate-icon-float" />
            <span>Ops Pilot AI</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Slide-Over Drawer */}
      <AnimatePresence>
        {open && (
          <div
            className="fixed inset-0 z-50 flex justify-end p-2.5 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rovo-drawer-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/35 backdrop-blur-xs"
              onClick={() => onOpenChange(false)}
              aria-hidden="true"
            />

            <motion.aside
              initial={{ opacity: 0, x: 36, scale: 0.985 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 32, scale: 0.985 }}
              transition={SOFT_DRAWER_TRANSITION}
              className="relative z-10 w-full max-w-[440px] h-full liquid-glass-float rounded-[26px] border-0 shadow-2xl flex flex-col overflow-hidden"
            >
            {/* Header */}
            <div className="relative z-10 px-5 py-4 bg-white/20 dark:bg-white/[0.02] flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2
                  id="rovo-drawer-title"
                  className="font-display text-[15.5px] font-semibold text-[#111827] dark:text-slate-100 flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-[#EA580C] dark:text-[#FF6B1A] shrink-0 animate-icon-float" />
                  <span>Ops Pilot AI</span>
                </h2>
                <p className="text-[11.5px] text-slate-700 dark:text-slate-200 mt-0.5 truncate">
                  Incident Response + DevOps Pipeline · {contextLabel} ·{' '}
                  <span className="font-mono">{activeIssueKey}</span>
                  {activeVideoCode ? (
                    <>
                      {' '}
                      · <span className="font-mono">{activeVideoCode}</span>
                    </>
                  ) : null}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Close Ops Pilot AI Assistant"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 hover:bg-neutral-100 dark:hover:bg-white/[0.08] shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* One-Click Unified Agent Actions */}
            <div className="relative z-10 px-5 py-3 bg-white/15 dark:bg-white/[0.02] shrink-0">
              <p className="text-[11.5px] font-medium text-slate-700 dark:text-slate-200 mb-2">
                Unified Agent Actions (Incident Memory + Pipeline Risk)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {quickActions.map((action) => (
                  <button
                    key={action.label}
                    type="button"
                    disabled={isSending}
                    onClick={() => onSendPrompt(action.prompt)}
                    className="px-2.5 py-1.5 rounded-full liquid-glass-float-pill text-[12px] font-medium text-[#111827] dark:text-slate-200 hover:scale-[1.02] transition-all disabled:opacity-45 whitespace-nowrap"
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Conversation Stream */}
            <div className="relative z-10 flex-1 overflow-y-auto workspace-scroll px-5 py-4 space-y-4">
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={SOFT_VIEW_TRANSITION}
                >
                  {msg.sender === 'user' && (
                    <div className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#111318] dark:bg-[#FF6B1A] text-white px-3.5 py-2 text-[13.5px] leading-relaxed">
                        {msg.text}
                      </div>
                    </div>
                  )}

                  {msg.sender === 'assistant' && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11.5px] text-slate-700 dark:text-slate-200">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#111827] dark:text-slate-200">
                            {msg.senderName ?? 'Ops Pilot AI'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{msg.timestamp}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            speakingMessageId === msg.id
                              ? stopSpeaking()
                              : speakText(msg.text, msg.id)
                          }
                          aria-label={
                            speakingMessageId === msg.id
                              ? 'Stop voice playback'
                              : 'Listen to Ops Pilot AI response'
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-cyan-300 hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                        >
                          {speakingMessageId === msg.id ? (
                            <>
                              <Square className="w-2.5 h-2.5 fill-current" />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3 h-3" />
                              <span>Listen</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-[13.5px] text-[#1F2937] dark:text-slate-200 leading-relaxed whitespace-pre-line">
                        {msg.text}
                      </p>
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {msg.citations.map((cit, idx) => (
                            <button
                              key={`${msg.id}-cit-${idx}`}
                              type="button"
                              onClick={() => onJumpToCitation(cit.ref)}
                              className="inline-flex items-center gap-1 text-[12px] text-indigo-600 dark:text-cyan-400 hover:underline"
                            >
                              <BookOpen className="w-3 h-3 shrink-0" />
                              <span className="font-mono font-medium">{cit.ref}</span>
                              <span className="text-slate-700 dark:text-slate-200">
                                ({cit.source})
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {msg.sender === 'system-error' && (
                    <div
                      role="alert"
                      className="rounded-2xl bg-rose-50/85 dark:bg-rose-950/45 shadow-sm px-3.5 py-2.5 flex items-start justify-between gap-2.5"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-semibold text-rose-900 dark:text-rose-200">
                            Ops Pilot AI request failed
                          </p>
                          <p className="text-[12px] text-rose-800/90 dark:text-rose-300/90 mt-0.5 leading-relaxed">
                            {msg.text}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {msg.retryPrompt && (
                          <button
                            type="button"
                            onClick={() => onSendPrompt(msg.retryPrompt!)}
                            aria-label="Retry Ops Pilot AI prompt"
                            title="Retry"
                            className="p-1.5 rounded-md text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDismissMessage(msg.id)}
                          aria-label="Dismiss error"
                          title="Dismiss"
                          className="p-1.5 rounded-md text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              ))}

              {isSending && (
                <div className="flex items-center gap-2 text-[12.5px] text-slate-700 dark:text-slate-200">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-cyan-400" />
                  <span>Querying incident memory, deployment history & runbooks…</span>
                </div>
              )}

              <div ref={listBottomRef} />
            </div>

            {/* Guardrail Footer + Compact Rovo Voice Bar + Composer */}
            <div className="relative z-10 px-5 pb-4 pt-3 bg-white/18 dark:bg-white/[0.02] space-y-2.5 shrink-0">
              <AnimatePresence>
                {voiceNotice && (
                  <motion.div
                    role="status"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={SOFT_VIEW_TRANSITION}
                    className="rounded-xl bg-amber-50/85 dark:bg-amber-950/45 shadow-xs px-3 py-1.5 text-[11.5px] text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2"
                  >
                    <span>{voiceNotice}</span>
                    <button
                      type="button"
                      onClick={clearVoiceNotice}
                      aria-label="Dismiss voice notice"
                      className="p-0.5 rounded hover:bg-amber-200/50 dark:hover:bg-amber-900/50"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {isListening && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.985 }}
                    transition={SOFT_VIEW_TRANSITION}
                    className="rounded-2xl bg-orange-50/85 dark:bg-[#FF6B1A]/15 shadow-sm px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex items-center gap-0.5 h-4 shrink-0" aria-hidden="true">
                        {[0.4, 0.85, 1, 0.7, 0.5].map((scale, idx) => (
                          <span
                            key={idx}
                            className="w-1 rounded-full bg-[#EA580C] dark:bg-[#FF6B1A] animate-voice-bar"
                            style={{
                              height: `${Math.max(4, Math.round(14 * (0.28 + audioLevel * 0.72) * scale))}px`,
                              animationDelay: `${idx * 85}ms`,
                            }}
                          />
                        ))}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11.5px] font-semibold text-orange-950 dark:text-[#FFA066] truncate">
                          Ops Pilot Voice listening
                        </p>
                        {interimText && (
                          <p className="text-[11.5px] text-orange-900/90 dark:text-slate-200 truncate">
                            {interimText}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={stopListening}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-medium whitespace-nowrap"
                      >
                        <Square className="w-2.5 h-2.5 fill-current" />
                        <span>Stop</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <p className="text-[11.5px] text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Human confirmation required before closing incidents or changing ownership.</span>
              </p>

              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-1.5 rounded-full liquid-glass-float-pill px-3 py-1.5 focus-within:ring-2 focus-within:ring-[#FF6B1A]/25"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask Ops Pilot AI across incidents, pipelines & runbooks..."
                  aria-label="Ask Ops Pilot AI"
                  className="flex-1 min-w-0 bg-transparent text-[13.5px] text-[#111827] dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    toggleListening();
                  }}
                  aria-pressed={isListening}
                  aria-label={
                    isListening
                      ? 'Stop Ops Pilot Voice dictation'
                      : 'Start Ops Pilot Voice dictation'
                  }
                  title={
                    isListening
                      ? 'Stop Ops Pilot Voice'
                      : 'Ops Pilot Voice dictation'
                  }
                  className={`h-8 px-2.5 rounded-full inline-flex items-center gap-1 text-[11.5px] font-medium transition-colors shrink-0 whitespace-nowrap ${
                    isListening
                      ? 'bg-rose-600 text-white hover:bg-rose-700'
                      : 'text-[#EA580C] dark:text-[#FFA066] bg-orange-50/90 dark:bg-[#FF6B1A]/15 hover:bg-orange-100 dark:hover:bg-[#FF6B1A]/25'
                  }`}
                >
                  {isListening ? (
                    <>
                      <Square className="w-3 h-3 fill-current shrink-0" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 shrink-0" />
                      <span>Voice</span>
                    </>
                  )}
                </button>
                <motion.button
                  type="submit"
                  whileTap={SOFT_PRESS_TAP}
                  disabled={isSending || !input.trim()}
                  aria-label="Send prompt to Ops Pilot AI"
                  className="w-8 h-8 rounded-full bg-[#111318] dark:bg-[#FF6B1A] text-white flex items-center justify-center hover:opacity-90 disabled:opacity-35 transition-opacity shrink-0"
                >
                  <ArrowUp className="w-4 h-4" />
                </motion.button>
              </form>
            </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
