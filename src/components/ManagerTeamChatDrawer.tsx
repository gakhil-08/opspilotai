import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  MessageSquare,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type { ManagerTeammateEntry } from '../engine/managerProjects';
import {
  FLOAT_CARD_SPRING,
  FLOAT_CARD_TAP,
  SOFT_TAB_SPRING,
  SOFT_VIEW_TRANSITION,
} from './liquidGlassMotion';

export interface ManagerChatMessage {
  id: string;
  sender: 'manager' | 'teammate';
  senderName: string;
  text: string;
  timestamp: string;
  concernTag?: 'Delay' | 'Blocker' | 'Leave Coverage' | 'General';
}

interface ManagerTeamChatDrawerProps {
  open: boolean;
  teammates: ManagerTeammateEntry[];
  activeTeammateId: string;
  threads: Record<string, ManagerChatMessage[]>;
  unreadByTeammate: Record<string, number>;
  draftMessage: string;
  concernTag: 'Delay' | 'Blocker' | 'Leave Coverage' | 'General';
  onClose: () => void;
  onSelectTeammate: (teammateId: string) => void;
  onChangeDraft: (value: string) => void;
  onChangeConcernTag: (
    tag: 'Delay' | 'Blocker' | 'Leave Coverage' | 'General'
  ) => void;
  onSendMessage: (
    teammateId: string,
    text: string,
    tag: 'Delay' | 'Blocker' | 'Leave Coverage' | 'General'
  ) => void;
  onAskRovoFollowUp: (teammate: ManagerTeammateEntry, recentText: string) => void;
}

const CONCERN_TAGS: Array<'Delay' | 'Blocker' | 'Leave Coverage' | 'General'> = [
  'Delay',
  'Blocker',
  'Leave Coverage',
  'General',
];

const QUICK_PROMPTS = [
  'What is the latest ETA on the current blocker?',
  'Do you need backup coverage while teammates are on leave?',
  'Can we clear this milestone before the Dec 15 deadline?',
];

export function ManagerTeamChatDrawer({
  open,
  teammates,
  activeTeammateId,
  threads,
  unreadByTeammate,
  draftMessage,
  concernTag,
  onClose,
  onSelectTeammate,
  onChangeDraft,
  onChangeConcernTag,
  onSendMessage,
  onAskRovoFollowUp,
}: ManagerTeamChatDrawerProps) {
  const [mateFilter, setMateFilter] = useState('');

  const filteredTeammates = useMemo(() => {
    const q = mateFilter.trim().toLowerCase();
    if (!q) return teammates;
    return teammates.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.role.toLowerCase().includes(q) ||
        t.departmentName.toLowerCase().includes(q)
    );
  }, [teammates, mateFilter]);

  const activeTeammate = useMemo(
    () =>
      teammates.find((t) => t.id === activeTeammateId) ??
      teammates[0] ??
      null,
    [teammates, activeTeammateId]
  );

  const activeMessages = useMemo(
    () => (activeTeammate ? threads[activeTeammate.id] ?? [] : []),
    [activeTeammate, threads]
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          aria-label="Manager Team Concern Chatbox"
          initial={{ opacity: 0, x: -24, scale: 0.98 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -20, scale: 0.98 }}
          transition={FLOAT_CARD_SPRING}
          className="absolute left-[66px] sm:left-[78px] top-3 bottom-3 w-[calc(100%-78px)] sm:w-[400px] z-40 rounded-[22px] liquid-glass flex flex-col overflow-hidden shadow-2xl"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-white/45 dark:border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-full bg-[#2563EB]/15 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-[15px] font-semibold leading-tight truncate">
                  Team Concern Chat
                </h2>
                <p className="text-[11px] text-slate-700 dark:text-slate-200 truncate">
                  Direct manager threads · {teammates.length} teammates
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close team chatbox"
              className="w-8 h-8 rounded-full liquid-glass-pill flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Teammate Selector Strip */}
          <div className="px-3.5 pt-2.5 pb-2 border-b border-white/35 dark:border-white/[0.06] space-y-2 shrink-0">
            <div className="flex items-center gap-1.5 px-2.5 h-8 rounded-xl liquid-glass-input">
              <Search className="w-3.5 h-3.5 text-slate-700 shrink-0" />
              <input
                type="search"
                value={mateFilter}
                onChange={(e) => setMateFilter(e.target.value)}
                placeholder="Find teammate..."
                aria-label="Filter teammates in chat"
                className="w-full bg-transparent text-[12px] placeholder:text-slate-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto workspace-scroll pb-1">
              {filteredTeammates.map((mate) => {
                const isSelected = activeTeammate?.id === mate.id;
                const unread = unreadByTeammate[mate.id] ?? 0;
                return (
                  <button
                    key={mate.id}
                    type="button"
                    onClick={() => onSelectTeammate(mate.id)}
                    className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11.5px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      isSelected
                        ? 'text-white'
                        : 'liquid-glass-pill text-slate-700 dark:text-slate-200 hover:bg-white/80 dark:hover:bg-white/[0.12]'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="mgr-chat-mate-pill"
                        transition={SOFT_TAB_SPRING}
                        className="absolute inset-0 rounded-full bg-[#2563EB] shadow-sm"
                      />
                    )}
                    <span
                      style={{ backgroundColor: mate.accent }}
                      className="relative z-10 w-5 h-5 rounded-full text-white text-[9px] font-semibold flex items-center justify-center shrink-0"
                    >
                      {mate.initials}
                    </span>
                    <span className="relative z-10">{mate.name.split(' ')[0]}</span>
                    {unread > 0 && !isSelected && (
                      <span className="relative z-10 w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                        {unread}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Teammate Context Banner & Conversation Feed (smooth chat switch) */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTeammate?.id ?? 'none'}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={SOFT_VIEW_TRANSITION}
              className="flex-1 min-h-0 flex flex-col"
            >
              {activeTeammate && (
                <div className="px-4 py-2.5 bg-white/40 dark:bg-white/[0.03] border-b border-white/35 dark:border-white/[0.06] flex items-start justify-between gap-2 shrink-0">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      style={{ backgroundColor: activeTeammate.accent }}
                      className="w-9 h-9 rounded-full text-white text-[11.5px] font-semibold flex items-center justify-center shrink-0 mt-0.5"
                    >
                      {activeTeammate.initials}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold truncate">
                        {activeTeammate.name}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                        {activeTeammate.role} · {activeTeammate.departmentName}
                      </p>
                      <p className="text-[11px] text-slate-700 dark:text-slate-200 truncate mt-0.5">
                        {activeTeammate.product} · {activeTeammate.workItemRef} ·{' '}
                        {activeTeammate.activityState}
                        {activeTeammate.leaveBadge
                          ? ` · ${activeTeammate.leaveBadge}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onAskRovoFollowUp(
                        activeTeammate,
                        activeMessages[activeMessages.length - 1]?.text ??
                          activeTeammate.taskTitle
                      )
                    }
                    title="Analyze this teammate's workload & concern with Ops Pilot AI"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full liquid-glass-pill text-[10.5px] font-medium text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Ops Pilot Check</span>
                  </button>
                </div>
              )}

              <div className="flex-1 overflow-y-auto workspace-scroll px-4 py-3 space-y-2.5">
                {activeMessages.length === 0 ? (
                  <div className="rounded-2xl liquid-glass-manager-subcard p-3.5 text-center space-y-1.5">
                    <p className="text-[12.5px] font-medium">
                      Start a direct concern thread with {activeTeammate?.name}
                    </p>
                    <p className="text-[11.5px] text-slate-700 dark:text-slate-200">
                      Discuss schedule delays, leave handovers, or open incident blockers.
                    </p>
                  </div>
                ) : (
                  activeMessages.map((msg) => {
                    const isMgr = msg.sender === 'manager';
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={SOFT_VIEW_TRANSITION}
                        className={`flex flex-col ${
                          isMgr ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 mb-0.5 px-1 text-[10.5px] text-slate-700 dark:text-slate-200">
                          <span className="font-medium">{msg.senderName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{msg.timestamp}</span>
                          {msg.concernTag && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-amber-700 dark:text-amber-300 font-medium">
                                {msg.concernTag}
                              </span>
                            </>
                          )}
                        </div>
                        <div
                          className={`max-w-[88%] rounded-2xl px-3 py-2 text-[12.5px] leading-relaxed ${
                            isMgr
                              ? 'bg-[#2563EB] text-white shadow-[0_8px_18px_rgba(37,99,235,0.26)]'
                              : 'liquid-glass-manager-subcard text-[#0F172A] dark:text-slate-100'
                          }`}
                        >
                          {msg.text}
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Quick Concern Chips + Composer */}
          {activeTeammate && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = draftMessage.trim();
                if (!trimmed) return;
                onSendMessage(activeTeammate.id, trimmed, concernTag);
              }}
              className="p-3 border-t border-white/45 dark:border-white/[0.08] space-y-2 shrink-0 bg-white/25 dark:bg-white/[0.02]"
            >
              {/* Quick Prompts */}
              <div className="flex items-center gap-1.5 overflow-x-auto workspace-scroll pb-0.5">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onChangeDraft(q)}
                    className="px-2.5 py-1 rounded-full liquid-glass-pill text-[10.5px] text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0 hover:text-[#2563EB]"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Concern Category Selector */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 flex-wrap">
                  <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                  {CONCERN_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => onChangeConcernTag(tag)}
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                        concernTag === tag
                          ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                          : 'text-slate-700 dark:text-slate-200 hover:text-slate-800 dark:hover:text-white'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* Message Input */}
              <div className="flex items-end gap-2 rounded-2xl liquid-glass-input p-2">
                <textarea
                  rows={2}
                  value={draftMessage}
                  onChange={(e) => onChangeDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      const trimmed = draftMessage.trim();
                      if (!trimmed) return;
                      onSendMessage(activeTeammate.id, trimmed, concernTag);
                    }
                  }}
                  placeholder={`Message ${activeTeammate.name.split(' ')[0]} about any concern...`}
                  aria-label={`Message ${activeTeammate.name}`}
                  className="flex-1 resize-none bg-transparent text-[12.5px] placeholder:text-slate-600 focus:outline-none"
                />
                <motion.button
                  type="submit"
                  disabled={!draftMessage.trim()}
                  whileTap={FLOAT_CARD_TAP}
                  aria-label="Send message to teammate"
                  className="w-8 h-8 rounded-full bg-[#2563EB] hover:bg-blue-700 text-white flex items-center justify-center disabled:opacity-40 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            </form>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
