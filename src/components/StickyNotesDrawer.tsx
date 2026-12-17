import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  Link2,
  Pin,
  PinOff,
  Plus,
  Search,
  StickyNote as StickyNoteIcon,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type { DecisionRecord, JiraIssue } from '../types/campuspilot';
import {
  STICKY_NOTE_CATEGORIES,
  STICKY_NOTE_CATEGORY_META,
  filterStickyNotes,
  type StickyNote,
  type StickyNoteCategory,
  type StickyNoteLinkedType,
} from '../engine/stickyNotes';
import {
  APPLE_EASE,
  FLOAT_CARD_HOVER,
  FLOAT_CARD_SPRING,
  SOFT_DRAWER_TRANSITION,
  SOFT_PRESS_TAP,
  SOFT_TAB_SPRING,
} from './liquidGlassMotion';

interface StickyNotesDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notes: StickyNote[];
  issues: JiraIssue[];
  decisions: DecisionRecord[];
  hasActiveTimer: boolean;
  onCreateNote: (payload: {
    text: string;
    category: StickyNoteCategory;
    linkedType: StickyNoteLinkedType;
    linkedRef?: string;
    linkedTitle?: string;
  }) => void;
  onTogglePin: (noteId: string) => void;
  onToggleArchive: (noteId: string) => void;
  onDeleteNote: (noteId: string) => void;
  onJumpToRef: (ref: string) => void;
  onSendNoteToTimer: (note: StickyNote) => void;
}

export function StickyNotesDrawer({
  open,
  onOpenChange,
  notes,
  issues,
  decisions,
  hasActiveTimer,
  onCreateNote,
  onTogglePin,
  onToggleArchive,
  onDeleteNote,
  onJumpToRef,
  onSendNoteToTimer,
}: StickyNotesDrawerProps) {
  const [view, setView] = useState<'active' | 'archived'>('active');
  const [categoryFilter, setCategoryFilter] = useState<StickyNoteCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick composer state
  const [draftText, setDraftText] = useState('');
  const [draftCategory, setDraftCategory] = useState<StickyNoteCategory>('action');
  const [draftLinkValue, setDraftLinkValue] = useState('none');
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const activeCount = useMemo(
    () => notes.filter((n) => !n.archived).length,
    [notes]
  );
  const archivedCount = useMemo(
    () => notes.filter((n) => n.archived).length,
    [notes]
  );

  const visibleNotes = useMemo(
    () =>
      filterStickyNotes(notes, {
        view,
        category: categoryFilter,
        search: searchQuery,
      }),
    [notes, view, categoryFilter, searchQuery]
  );

  const showFeedback = (msg: string) => {
    setFeedbackBanner(msg);
    window.setTimeout(() => {
      setFeedbackBanner((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftText.trim();
    if (!trimmed) return;

    let linkedType: StickyNoteLinkedType = 'none';
    let linkedRef: string | undefined;
    let linkedTitle: string | undefined;

    if (draftLinkValue.startsWith('ticket::')) {
      const ref = draftLinkValue.slice('ticket::'.length);
      const found = issues.find((i) => i.key === ref);
      if (found) {
        linkedType = 'ticket';
        linkedRef = found.key;
        linkedTitle = found.title;
      }
    } else if (draftLinkValue.startsWith('decision::')) {
      const ref = draftLinkValue.slice('decision::'.length);
      const found = decisions.find((d) => d.code === ref);
      if (found) {
        linkedType = 'decision';
        linkedRef = found.code;
        linkedTitle = found.title;
      }
    }

    onCreateNote({
      text: trimmed,
      category: draftCategory,
      linkedType,
      linkedRef,
      linkedTitle,
    });
    setDraftText('');
    setView('active');
    showFeedback(
      linkedRef ? `Saved sticky note linked to ${linkedRef}` : 'Saved sticky note'
    );
  };

  return (
    <>
      {/* Mid-Right Docked Edge Handle (stays clear of bottom-right Rovo & Meeting Timer) */}
      <AnimatePresence>
        {!open && (
          <motion.button
            key="sticky-notes-edge-tab"
            type="button"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={SOFT_DRAWER_TRANSITION}
            whileHover={{ x: -3 }}
            whileTap={SOFT_PRESS_TAP}
            onClick={() => onOpenChange(true)}
            aria-label={`Open Sticky Notes drawer (${activeCount} active notes)`}
            className="fixed right-0 top-1/2 -translate-y-1/2 z-40 rounded-l-2xl liquid-glass shadow-xl px-2.5 py-3.5 flex flex-col items-center gap-2 text-[#0F172A] dark:text-slate-100 border-r-0"
          >
            <span className="w-7 h-7 rounded-xl bg-amber-500/15 dark:bg-amber-400/20 text-amber-700 dark:text-amber-300 flex items-center justify-center">
              <StickyNoteIcon className="w-4 h-4" />
            </span>
            <span
              className="text-[11px] font-semibold tracking-wide text-[#0F172A] dark:text-slate-100 whitespace-nowrap"
              style={{ writingMode: 'vertical-rl' }}
            >
              Notes
            </span>
            <span className="min-w-[22px] px-1.5 py-0.5 rounded-full bg-[#111318] dark:bg-[#FF6B1A] text-white font-mono text-[10.5px] font-bold tabular-nums text-center">
              {activeCount}
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Slide-out Liquid Glass Sticky Notes Drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="sticky-notes-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: APPLE_EASE }}
            onClick={() => onOpenChange(false)}
            className="fixed inset-0 z-40 bg-slate-950/20 dark:bg-black/35 backdrop-blur-[2px]"
            aria-hidden="true"
          />
        )}
        {open && (
          <motion.aside
              key="sticky-notes-panel"
              role="dialog"
              aria-modal="true"
              aria-label="Pre-Meeting Sticky Notes"
              initial={{ x: '104%', opacity: 0.6 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '104%', opacity: 0.6 }}
              transition={SOFT_DRAWER_TRANSITION}
              className="fixed top-3 bottom-3 right-3 z-50 w-[400px] max-w-[calc(100vw-1.5rem)] rounded-[24px] liquid-glass shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Drawer Header */}
              <div className="px-5 py-4 border-b border-white/50 dark:border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-amber-500/15 dark:bg-amber-400/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <StickyNoteIcon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-semibold text-[#0F172A] dark:text-slate-100 leading-tight">
                      Pre-Meeting Sticky Notes
                    </h2>
                    <p className="text-[11.5px] text-slate-700 dark:text-slate-200 font-mono tabular-nums">
                      {activeCount} active · {archivedCount} archived
                    </p>
                  </div>
                </div>
                <motion.button
                  type="button"
                  whileTap={SOFT_PRESS_TAP}
                  onClick={() => onOpenChange(false)}
                  aria-label="Close Sticky Notes drawer"
                  className="w-8 h-8 rounded-full liquid-glass-pill flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0"
                >
                  <X className="w-4 h-4" />
                </motion.button>
              </div>

              {/* Quick Composer */}
              <form
                onSubmit={handleSubmitNote}
                className="px-4 pt-3.5 pb-3 border-b border-white/45 dark:border-white/[0.08] space-y-2.5 shrink-0"
              >
                <div className="rounded-2xl liquid-glass-input p-2.5">
                  <textarea
                    rows={2}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        e.preventDefault();
                        handleSubmitNote(e);
                      }
                    }}
                    placeholder="Capture an important point, blocker, or decision before your meeting..."
                    aria-label="New sticky note content"
                    className="w-full resize-none bg-transparent text-[12.5px] leading-snug text-[#0F172A] dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:outline-none"
                  />
                </div>

                {/* Category Selector */}
                <div className="grid grid-cols-4 gap-1">
                  {STICKY_NOTE_CATEGORIES.map((cat) => {
                    const meta = STICKY_NOTE_CATEGORY_META[cat];
                    const selected = draftCategory === cat;
                    return (
                      <motion.button
                        key={cat}
                        type="button"
                        whileTap={SOFT_PRESS_TAP}
                        onClick={() => setDraftCategory(cat)}
                        className={`px-2 py-1.5 rounded-xl text-[11.5px] font-medium flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap ${
                          selected
                            ? `${meta.washClass} ${meta.borderClass} ${meta.textClass} font-semibold`
                            : 'border-transparent liquid-glass-pill text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotClass}`} />
                        <span>{meta.label}</span>
                      </motion.button>
                    );
                  })}
                </div>

                {/* Ticket/ADR Link + Add Button */}
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Link2 className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      aria-label="Link sticky note to incident ticket or ADR"
                      value={draftLinkValue}
                      onChange={(e) => setDraftLinkValue(e.target.value)}
                      className="w-full pl-7 pr-2.5 py-1.5 text-[12px] rounded-xl liquid-glass-input text-[#0F172A] dark:text-slate-100 focus:outline-none"
                    >
                      <option value="none">No Ticket / ADR link</option>
                      <optgroup label="Incident & Issue Tickets">
                        {issues.map((issue) => (
                          <option key={issue.id} value={`ticket::${issue.key}`}>
                            {issue.key} — {issue.title.slice(0, 38)}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Decision Records (ADR)">
                        {decisions.map((dec) => (
                          <option key={dec.id} value={`decision::${dec.code}`}>
                            {dec.code} — {dec.title.slice(0, 38)}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                  <motion.button
                    type="submit"
                    whileTap={SOFT_PRESS_TAP}
                    disabled={!draftText.trim()}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#111318] dark:bg-[#FF6B1A] text-white text-[12px] font-semibold disabled:opacity-40 whitespace-nowrap shrink-0 shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Note</span>
                  </motion.button>
                </div>
              </form>

              {/* View Tabs, Search & Category Filter */}
              <div className="px-4 py-2.5 space-y-2 border-b border-white/40 dark:border-white/[0.06] shrink-0">
                <div className="flex items-center gap-2">
                  <div className="grid grid-cols-2 p-0.5 rounded-full liquid-glass-pill shrink-0">
                    {(
                      [
                        { id: 'active', label: `Active (${activeCount})` },
                        { id: 'archived', label: `Archived (${archivedCount})` },
                      ] as const
                    ).map((tab) => {
                      const active = view === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setView(tab.id)}
                          className={`relative px-3 py-1 rounded-full text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                            active
                              ? 'text-[#0F172A] dark:text-slate-100 font-semibold'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="sticky-notes-view-pill"
                              transition={SOFT_TAB_SPRING}
                              className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2536] shadow-xs"
                            />
                          )}
                          <span className="relative z-10 font-mono tabular-nums">
                            {tab.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative flex-1 min-w-0">
                    <Search className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter notes..."
                      aria-label="Search sticky notes"
                      className="w-full pl-7 pr-2.5 py-1 text-[12px] rounded-full liquid-glass-input text-[#0F172A] dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-300 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      categoryFilter === 'all'
                        ? 'bg-[#111318] dark:bg-white text-white dark:text-[#0F172A] font-semibold'
                        : 'liquid-glass-pill text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    All
                  </button>
                  {STICKY_NOTE_CATEGORIES.map((cat) => {
                    const meta = STICKY_NOTE_CATEGORY_META[cat];
                    const active = categoryFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 border transition-colors ${
                          active
                            ? `${meta.washClass} ${meta.borderClass} ${meta.textClass} font-semibold`
                            : 'border-transparent liquid-glass-pill text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sticky Notes List */}
              <div className="flex-1 overflow-y-auto workspace-scroll p-4 space-y-2.5">
                {visibleNotes.length === 0 ? (
                  <div className="rounded-2xl liquid-glass-card p-6 text-center space-y-1.5">
                    <StickyNoteIcon className="w-6 h-6 mx-auto text-amber-600 dark:text-amber-300 opacity-80" />
                    <p className="text-[13px] font-semibold text-[#0F172A] dark:text-slate-100">
                      {view === 'archived'
                        ? 'No archived notes yet'
                        : 'No sticky notes match this view'}
                    </p>
                    <p className="text-[11.5px] text-slate-700 dark:text-slate-200">
                      {view === 'archived'
                        ? 'Completed notes from your timed meetings will appear here automatically.'
                        : 'Add a point above or adjust your category filter to prepare for your next discussion.'}
                    </p>
                  </div>
                ) : (
                  <AnimatePresence initial={false}>
                    {visibleNotes.map((note) => {
                      const meta = STICKY_NOTE_CATEGORY_META[note.category];
                      return (
                        <motion.article
                          key={note.id}
                          layout
                          initial={{ opacity: 0, y: 8, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          whileHover={FLOAT_CARD_HOVER}
                          transition={FLOAT_CARD_SPRING}
                          className={`rounded-2xl liquid-glass-card p-3.5 border ${meta.borderClass} space-y-2`}
                        >
                          {/* Top Metadata Row */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${meta.textClass} whitespace-nowrap`}
                              >
                                <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} />
                                <span>{meta.label}</span>
                              </span>
                              {note.origin === 'meeting-followup' && (
                                <span className="text-[10.5px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                                  · Follow-up
                                </span>
                              )}
                              {note.linkedRef && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onJumpToRef(note.linkedRef!);
                                    onOpenChange(false);
                                  }}
                                  className="inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                                  title={`Open ${note.linkedRef}`}
                                >
                                  <span>{note.linkedRef}</span>
                                  <ArrowUpRight className="w-3 h-3" />
                                </button>
                              )}
                            </div>

                            <span className="text-[10.5px] font-mono tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
                              {note.archived && note.archivedAt
                                ? `Archived ${note.archivedAt}`
                                : note.createdAt}
                            </span>
                          </div>

                          {/* Note Text */}
                          <p className="text-[12.5px] leading-relaxed text-[#0F172A] dark:text-slate-100">
                            {note.text}
                          </p>

                          {/* Action Row */}
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/40 dark:border-white/[0.06]">
                            {!note.archived ? (
                              <motion.button
                                type="button"
                                whileTap={SOFT_PRESS_TAP}
                                onClick={() => {
                                  onSendNoteToTimer(note);
                                  showFeedback(
                                    hasActiveTimer
                                      ? 'Added note to active Meeting Timer checklist'
                                      : 'Opened Meeting Timer with note pre-loaded'
                                  );
                                }}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full liquid-glass-pill text-[11px] font-semibold text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap"
                              >
                                <Timer className="w-3 h-3" />
                                <span>
                                  {hasActiveTimer ? 'Add to Active Timer' : 'Add to Timer'}
                                </span>
                              </motion.button>
                            ) : (
                              <span className="text-[11px] text-slate-700 dark:text-slate-200">
                                Completed & archived
                              </span>
                            )}

                            <div className="flex items-center gap-1 shrink-0">
                              {!note.archived && (
                                <motion.button
                                  type="button"
                                  whileTap={SOFT_PRESS_TAP}
                                  onClick={() => onTogglePin(note.id)}
                                  aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                                  title={note.pinned ? 'Unpin' : 'Pin to top'}
                                  className={`w-7 h-7 rounded-full liquid-glass-pill flex items-center justify-center ${
                                    note.pinned
                                      ? 'text-amber-600 dark:text-amber-300'
                                      : 'text-slate-700 dark:text-slate-200'
                                  }`}
                                >
                                  {note.pinned ? (
                                    <PinOff className="w-3.5 h-3.5" />
                                  ) : (
                                    <Pin className="w-3.5 h-3.5" />
                                  )}
                                </motion.button>
                              )}
                              <motion.button
                                type="button"
                                whileTap={SOFT_PRESS_TAP}
                                onClick={() => {
                                  onToggleArchive(note.id);
                                  showFeedback(
                                    note.archived ? 'Restored to active notes' : 'Moved to archived notes'
                                  );
                                }}
                                aria-label={note.archived ? 'Restore note' : 'Archive note'}
                                title={note.archived ? 'Restore' : 'Archive'}
                                className="w-7 h-7 rounded-full liquid-glass-pill flex items-center justify-center text-slate-700 dark:text-slate-200"
                              >
                                {note.archived ? (
                                  <ArchiveRestore className="w-3.5 h-3.5" />
                                ) : (
                                  <Archive className="w-3.5 h-3.5" />
                                )}
                              </motion.button>
                              <motion.button
                                type="button"
                                whileTap={SOFT_PRESS_TAP}
                                onClick={() => onDeleteNote(note.id)}
                                aria-label="Delete note"
                                title="Delete"
                                className="w-7 h-7 rounded-full liquid-glass-pill flex items-center justify-center text-rose-600 dark:text-rose-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </motion.button>
                            </div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </AnimatePresence>
                )}
              </div>

              {/* Subtle Confirmation Toast */}
              <AnimatePresence>
                {feedbackBanner && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={{ duration: 0.16, ease: APPLE_EASE }}
                    className="mx-4 mb-3 px-3.5 py-2 rounded-xl bg-[#111318] dark:bg-[#FF6B1A] text-white text-[12px] font-medium shadow-md"
                  >
                    {feedbackBanner}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
