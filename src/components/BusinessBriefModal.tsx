import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, FileCheck2, ShieldCheck, X } from 'lucide-react';
import type { ExecutiveBriefDraft } from '../types/campuspilot';
import { APPLE_EASE, SOFT_MODAL_SPRING, SOFT_PRESS_TAP } from './liquidGlassMotion';

interface BusinessBriefModalProps {
  draft: ExecutiveBriefDraft | null;
  onPublish: (draft: ExecutiveBriefDraft) => void;
  onDownloadMarkdown: (draft: ExecutiveBriefDraft) => void;
  onClose: () => void;
}

export function BusinessBriefModal({
  draft,
  onPublish,
  onDownloadMarkdown,
  onClose,
}: BusinessBriefModalProps) {
  const [title, setTitle] = useState('');
  const [periodLabel, setPeriodLabel] = useState('');
  const [highlights, setHighlights] = useState('');
  const [slaSummary, setSlaSummary] = useState('');
  const [blockersAndRisks, setBlockersAndRisks] = useState('');
  const [decisionsAndApprovals, setDecisionsAndApprovals] = useState('');
  const [nextActions, setNextActions] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (draft) {
      setTitle(draft.title);
      setPeriodLabel(draft.periodLabel);
      setHighlights(draft.highlights);
      setSlaSummary(draft.slaSummary);
      setBlockersAndRisks(draft.blockersAndRisks);
      setDecisionsAndApprovals(draft.decisionsAndApprovals);
      setNextActions(draft.nextActions);
      setError('');
    }
  }, [draft]);

  const buildCurrentDraft = (): ExecutiveBriefDraft | null => {
    if (!draft) return null;
    return {
      ...draft,
      title: title.trim(),
      periodLabel: periodLabel.trim() || draft.periodLabel,
      highlights: highlights.trim(),
      slaSummary: slaSummary.trim(),
      blockersAndRisks: blockersAndRisks.trim(),
      decisionsAndApprovals: decisionsAndApprovals.trim(),
      nextActions: nextActions.trim(),
    };
  };

  return (
    <AnimatePresence>
      {draft && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: APPLE_EASE }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="business-brief-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.965 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={SOFT_MODAL_SPRING}
            className="w-full max-w-2xl max-h-[88vh] rounded-[24px] liquid-glass shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h2
                  id="business-brief-modal-title"
                  className="text-[16px] font-semibold text-[#111827] dark:text-slate-100 truncate"
                >
                  Executive Business Brief · Runbook Export
                </h2>
                <p className="text-[12px] text-slate-700 dark:text-slate-200 mt-0.5 truncate">
                  Target Space: {draft.space} · Scope:{' '}
                  <span className="font-mono uppercase">{draft.teamFocus}</span> · Prepared by{' '}
                  {draft.author}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Executive Business Brief modal"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-white/[0.08] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const current = buildCurrentDraft();
                if (!current) return;
                if (!current.title || !current.highlights) {
                  setError(
                    'Brief title and executive highlights are required before publishing to Runbooks.'
                  );
                  return;
                }
                onPublish({
                  ...current,
                  status: 'Published',
                });
              }}
              className="flex-1 overflow-y-auto workspace-scroll px-6 py-4 space-y-3.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="brief-title"
                    className="block text-[12px] font-medium text-[#111827] dark:text-slate-200 mb-1"
                  >
                    Runbook Brief Title
                  </label>
                  <input
                    id="brief-title"
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (error) setError('');
                    }}
                    className="w-full px-3 py-2 text-[13px] rounded-lg liquid-glass-input text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/35"
                  />
                </div>
                <div>
                  <label
                    htmlFor="brief-period"
                    className="block text-[12px] font-medium text-[#111827] dark:text-slate-200 mb-1"
                  >
                    Reporting Period
                  </label>
                  <input
                    id="brief-period"
                    type="text"
                    value={periodLabel}
                    onChange={(e) => setPeriodLabel(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] rounded-lg liquid-glass-input text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/35"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="brief-highlights"
                  className="block text-[12px] font-medium text-[#111827] dark:text-slate-200 mb-1"
                >
                  Executive Highlights
                </label>
                <textarea
                  id="brief-highlights"
                  rows={3}
                  value={highlights}
                  onChange={(e) => {
                    setHighlights(e.target.value);
                    if (error) setError('');
                  }}
                  className="w-full px-3 py-2 text-[13px] rounded-lg liquid-glass-input text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/35"
                />
              </div>

              <div>
                <label
                  htmlFor="brief-slas"
                  className="block text-[12px] font-medium text-[#111827] dark:text-slate-200 mb-1"
                >
                  Business Team SLA & Deal Health (Sales · Legal · HR · Finance · Marketing)
                </label>
                <textarea
                  id="brief-slas"
                  rows={3}
                  value={slaSummary}
                  onChange={(e) => setSlaSummary(e.target.value)}
                  className="w-full px-3 py-2 text-[12.5px] font-mono rounded-lg liquid-glass-input text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/35"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="brief-blockers"
                    className="block text-[12px] font-medium text-[#111827] dark:text-slate-200 mb-1"
                  >
                    Cross-Team Blockers & PR Risks
                  </label>
                  <textarea
                    id="brief-blockers"
                    rows={3}
                    value={blockersAndRisks}
                    onChange={(e) => setBlockersAndRisks(e.target.value)}
                    className="w-full px-3 py-2 text-[12.5px] rounded-lg liquid-glass-input text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/35"
                  />
                </div>
                <div>
                  <label
                    htmlFor="brief-decisions"
                    className="block text-[12px] font-medium text-[#111827] dark:text-slate-200 mb-1"
                  >
                    Valid Governance Decisions (ADRs)
                  </label>
                  <textarea
                    id="brief-decisions"
                    rows={3}
                    value={decisionsAndApprovals}
                    onChange={(e) => setDecisionsAndApprovals(e.target.value)}
                    className="w-full px-3 py-2 text-[12.5px] rounded-lg liquid-glass-input text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/35"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="brief-actions"
                  className="block text-[12px] font-medium text-[#111827] dark:text-slate-200 mb-1"
                >
                  Confirmed Next Actions
                </label>
                <textarea
                  id="brief-actions"
                  rows={3}
                  value={nextActions}
                  onChange={(e) => setNextActions(e.target.value)}
                  className="w-full px-3 py-2 text-[13px] rounded-lg liquid-glass-input text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/35"
                />
              </div>

              {error && (
                <p role="alert" className="text-[12.5px] text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}

              <div className="pt-2 border-t border-[#E5E7EB] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5">
                <span className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-700 dark:text-slate-200">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Requires team lead review before Runbook publish.</span>
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <motion.button
                    type="button"
                    whileTap={SOFT_PRESS_TAP}
                    onClick={() => {
                      const current = buildCurrentDraft();
                      if (current) onDownloadMarkdown(current);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg liquid-glass-pill text-[12.5px] font-medium text-[#111827] dark:text-slate-100 hover:scale-[1.02] whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .md</span>
                  </motion.button>
                  <motion.button
                    type="submit"
                    whileTap={SOFT_PRESS_TAP}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#111318] dark:bg-[#FF6B1A] text-white text-[12.5px] font-semibold hover:opacity-90 whitespace-nowrap"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>Publish Brief to Runbooks</span>
                  </motion.button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
