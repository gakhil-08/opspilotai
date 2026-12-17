import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  FileText,
  Loader2,
  Minus,
  Plug,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  StickyNote as StickyNoteIcon,
  Timer,
  X,
} from 'lucide-react';
import type {
  AtlassianBackendQueryResult,
  AtlassianIntegration,
  DecisionRecord,
  Department,
  JiraIssue,
  KnowledgeCaptureDraft,
  UserActivityContext,
  UserPresenceStatus,
  UserProfile,
  WorkspaceTrack,
} from '../types/campuspilot';
import {
  canAccessIssueIntelligence,
  getDefaultDepartmentForTrack,
  getDepartmentsForTrack,
  getWorkspacePrivacyNotice,
  resolveWorkspaceTrack,
} from '../engine/rbac';
import { mapUserProfileToAvatarAnimation } from '../data/spatialDirectory';
import {
  MEETING_TIMER_PRESETS_MIN,
  createAgendaPoint,
  mergeAgendaPoints,
  type MeetingAgendaPoint,
  type MeetingTimerTopicType,
} from '../engine/meetingTimer';
import {
  STICKY_NOTE_CATEGORIES,
  STICKY_NOTE_CATEGORY_META,
  getActiveStickyNotesForRef,
  type StickyNote,
  type StickyNoteCategory,
} from '../engine/stickyNotes';
import {
  APPLE_EASE,
  SOFT_MODAL_SPRING,
  SOFT_PRESS_TAP,
  SOFT_TAB_SPRING,
} from './liquidGlassMotion';

interface IntegrationsModalProps {
  open: boolean;
  integrations: AtlassianIntegration[];
  authToken?: string | null;
  onToggleIntegration: (id: string) => void;
  onRefreshBackendStatus: () => Promise<void>;
  onQueryBackend: (query: string) => Promise<AtlassianBackendQueryResult>;
  onClose: () => void;
}

export function IntegrationsModal({
  open,
  integrations,
  authToken,
  onToggleIntegration,
  onRefreshBackendStatus,
  onQueryBackend,
  onClose,
}: IntegrationsModalProps) {
  const connectedCount = integrations.filter((i) => i.connected).length;

  const [backendQueryInput, setBackendQueryInput] = useState('JSM-418');
  const [isQuerying, setIsQuerying] = useState(false);
  const [queryResult, setQueryResult] = useState<AtlassianBackendQueryResult | null>(null);
  const [queryError, setQueryError] = useState<string | null>(null);

  useEffect(() => {
    if (open && authToken) {
      void onRefreshBackendStatus();
    }
  }, [open, authToken]);

  const handleRunBackendQuery = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? backendQueryInput).trim();
    if (overrideQuery !== undefined) {
      setBackendQueryInput(overrideQuery);
    }
    setIsQuerying(true);
    setQueryError(null);
    try {
      const res = await onQueryBackend(q);
      setQueryResult(res);
    } catch (err) {
      setQueryError(err instanceof Error ? err.message : 'Backend query failed.');
    } finally {
      setIsQuerying(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: APPLE_EASE }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="integrations-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.965 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={SOFT_MODAL_SPRING}
            className="w-full max-w-3xl max-h-[88vh] rounded-[24px] liquid-glass shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-between gap-4">
              <div>
                <h2
                  id="integrations-modal-title"
                  className="text-[16px] font-semibold text-[#111827] dark:text-slate-100 flex items-center gap-2"
                >
                  <Plug className="w-4 h-4 text-[#EA580C] dark:text-[#FF6B1A]" />
                  <span>Quick Connect DevOps Stack & Backend</span>
                </h2>
                <p className="text-[12.5px] text-slate-700 dark:text-slate-200 mt-0.5">
                  {connectedCount} of {integrations.length} workspace tools synced · Direct backend API & agent bridge
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Connected Stack modal"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto workspace-scroll px-6 py-4 space-y-4">
              {/* Communicate Directly with Backend (Live Ops Query) */}
              <section className="rounded-2xl bg-white/70 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.12] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Search className="w-4 h-4 text-[#EA580C] dark:text-[#FF6B1A]" />
                    <h3 className="text-[13px] font-semibold text-[#111827] dark:text-slate-100">
                      Communicate with Backend (Live Incident & Runbook Query)
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {['JSM-418', 'password reset', 'PostgreSQL', 'SAL-310'].map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => void handleRunBackendQuery(sample)}
                        className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.08] hover:bg-[#FF6B1A]/15 text-[11px] font-mono text-slate-700 dark:text-slate-200"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleRunBackendQuery();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={backendQueryInput}
                    onChange={(e) => setBackendQueryInput(e.target.value)}
                    placeholder="Ask backend: ticket key (JSM-418), topic (SAML), or keyword..."
                    className="flex-1 h-9 px-3 rounded-xl bg-white dark:bg-[#111726] border border-slate-200 dark:border-white/[0.14] text-[12.5px] text-[#111827] dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/40"
                  />
                  <button
                    type="submit"
                    disabled={isQuerying}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#111318] dark:bg-[#FF6B1A] text-white text-[12px] font-semibold hover:opacity-90 disabled:opacity-60 shrink-0"
                  >
                    {isQuerying ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Query Backend</span>
                  </button>
                </form>

                {queryError && (
                  <p className="text-[12px] text-rose-700 dark:text-rose-300">{queryError}</p>
                )}

                {queryResult && (
                  <div className="rounded-xl bg-white/85 dark:bg-[#0F1422]/85 border border-slate-200/80 dark:border-white/[0.1] p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-600 dark:text-slate-300">
                      <span>
                        Backend returned{' '}
                        <strong className="text-[#111827] dark:text-slate-100">
                          {queryResult.issues.length} incidents/issues
                        </strong>{' '}
                        and{' '}
                        <strong className="text-[#111827] dark:text-slate-100">
                          {queryResult.pages.length} runbook pages
                        </strong>
                      </span>
                      <span className="font-mono">
                        {queryResult.source}
                      </span>
                    </div>

                    {queryResult.issues.length === 0 && queryResult.pages.length === 0 ? (
                      <p className="text-[12px] text-slate-600 dark:text-slate-300">
                        No matching records inside your permitted department scope.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto workspace-scroll">
                        {queryResult.issues.map((issue) => (
                          <div
                            key={issue.key}
                            className="rounded-lg bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08] px-2.5 py-2 text-[11.5px]"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-mono font-semibold text-[#EA580C] dark:text-[#FF853D]">
                                {issue.key}
                              </span>
                              <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-white/[0.1] text-slate-700 dark:text-slate-200">
                                {issue.status} · {issue.priority}
                              </span>
                            </div>
                            <p className="font-medium text-[#111827] dark:text-slate-100 mt-0.5 line-clamp-1">
                              {issue.summary}
                            </p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                              Owner: {issue.assignee}
                            </p>
                          </div>
                        ))}
                        {queryResult.pages.map((page) => (
                          <div
                            key={page.id}
                            className="rounded-lg bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08] px-2.5 py-2 text-[11.5px]"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-300">
                                <FileText className="w-3 h-3" />
                                {page.spaceName}
                              </span>
                              <span className="text-[10.5px] text-slate-600 dark:text-slate-300">
                                {page.author}
                              </span>
                            </div>
                            <p className="font-medium text-[#111827] dark:text-slate-100 mt-0.5 line-clamp-1">
                              {page.title}
                            </p>
                            {page.excerpt && (
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-1">
                                {page.excerpt}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Individual Atlassian Product Toggles */}
              <div className="divide-y divide-neutral-100 dark:divide-white/[0.07] rounded-2xl bg-white/55 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08] px-4">
                {integrations.map((app) => (
                  <div
                    key={app.id}
                    className="py-3 flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[13.5px]">
                        <span className="font-semibold text-[#111827] dark:text-slate-100">
                          {app.product}
                        </span>
                        <span className="text-[11.5px] text-slate-600 dark:text-slate-300">
                          · {app.category}
                        </span>
                        {app.connected && (
                          <span className="text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                            <RefreshCw className="w-2.5 h-2.5" />
                            Backend Synced
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-neutral-600 dark:text-slate-300 mt-0.5">
                        {app.purpose}
                      </p>
                      <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300 mt-1">
                        Permission scope: {app.forgeScope}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={app.connected}
                      aria-label={`Toggle ${app.product} integration`}
                      onClick={() => onToggleIntegration(app.id)}
                      className={`mt-1 relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                        app.connected ? 'bg-[#FF6B1A]' : 'bg-neutral-200 dark:bg-white/[0.15]'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform mt-0.5 ${
                          app.connected ? 'translate-x-4.5' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-between text-[12px] text-slate-700 dark:text-slate-200">
              <span>Respects engineer-level OAuth &amp; department permissions.</span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-lg bg-[#111318] dark:bg-[#FF6B1A] text-white font-medium hover:opacity-90"
              >
                Done
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface KnowledgeCaptureModalProps {
  draft: KnowledgeCaptureDraft | null;
  onPublish: (draft: KnowledgeCaptureDraft) => void;
  onClose: () => void;
}

export function KnowledgeCaptureModal({
  draft,
  onPublish,
  onClose,
}: KnowledgeCaptureModalProps) {
  const [title, setTitle] = useState(draft?.title ?? '');
  const [problem, setProblem] = useState(draft?.problemOrObjective ?? '');
  const [investigation, setInvestigation] = useState(draft?.investigation ?? '');
  const [actionsTaken, setActionsTaken] = useState(draft?.actionsTaken ?? '');
  const [outcome, setOutcome] = useState(draft?.outcome ?? '');
  const [lessons, setLessons] = useState(draft?.lessonsLearned ?? '');
  const [error, setError] = useState('');

  useEffect(() => {
    if (draft) {
      setTitle(draft.title);
      setProblem(draft.problemOrObjective);
      setInvestigation(draft.investigation);
      setActionsTaken(draft.actionsTaken);
      setOutcome(draft.outcome);
      setLessons(draft.lessonsLearned);
      setError('');
    }
  }, [draft]);

  return (
    <AnimatePresence>
      {draft && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: APPLE_EASE }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="capture-modal-title"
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
            <div className="px-6 py-4 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2
              id="capture-modal-title"
              className="text-[16px] font-semibold text-[#111827] dark:text-slate-100"
            >
              Review Post-Mortem Runbook Draft
            </h2>
            <p className="text-[12.5px] text-slate-700 dark:text-slate-200 mt-0.5">
              Source: <span className="font-mono">{draft?.sourceIssueKey}</span> · Target Space:{' '}
              {draft?.space} · Requires engineer review before publishing to Runbooks
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Runbook Draft modal"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 hover:bg-neutral-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft) return;
            if (!title.trim() || !actionsTaken.trim()) {
              setError('Title and Actions Taken are required before publishing to Runbooks.');
              return;
            }
            onPublish({
              ...draft,
              title: title.trim(),
              problemOrObjective: problem.trim(),
              investigation: investigation.trim(),
              actionsTaken: actionsTaken.trim(),
              outcome: outcome.trim(),
              lessonsLearned: lessons.trim(),
              status: 'Published',
            });
          }}
          className="flex-1 overflow-y-auto workspace-scroll px-6 py-4 space-y-3.5"
        >
          {error && (
            <p className="text-[12.5px] text-rose-600 dark:text-rose-400">{error}</p>
          )}
          <div>
            <label htmlFor="kc-title" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
              Runbook Page Title
            </label>
            <input
              id="kc-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="kc-problem" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
              Problem or Objective
            </label>
            <textarea
              id="kc-problem"
              rows={2}
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="kc-investigation" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
              Investigation & Root Cause
            </label>
            <textarea
              id="kc-investigation"
              rows={2}
              value={investigation}
              onChange={(e) => setInvestigation(e.target.value)}
              className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="kc-actions" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
              Actions Taken
            </label>
            <textarea
              id="kc-actions"
              rows={3}
              value={actionsTaken}
              onChange={(e) => setActionsTaken(e.target.value)}
              className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="kc-outcome" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                Final Outcome
              </label>
              <textarea
                id="kc-outcome"
                rows={2}
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="kc-lessons" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                Lessons Learned
              </label>
              <textarea
                id="kc-lessons"
                rows={2}
                value={lessons}
                onChange={(e) => setLessons(e.target.value)}
                className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-3">
            <span className="text-[12px] text-slate-700 dark:text-slate-200">
              Publishes directly to Runbooks and updates incident memory.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-lg text-[13px] font-medium text-neutral-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#111318] dark:bg-[#FF6B1A] text-white text-[13px] font-medium hover:opacity-90 whitespace-nowrap"
              >
                <Check className="w-4 h-4" />
                <span>Approve & Publish to Runbooks</span>
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </motion.div>
      )}
    </AnimatePresence>
  );
}

export type QuickCreateTab = 'ticket' | 'handover' | 'decision' | 'meeting-timer';

export interface MeetingTimerPrefill {
  topicType?: MeetingTimerTopicType;
  targetRef?: string;
  initialPoint?: {
    text: string;
    category: StickyNoteCategory;
    sourceStickyNoteId?: string;
  };
}

interface QuickCreateModalProps {
  open: boolean;
  initialTab: QuickCreateTab;
  issues?: JiraIssue[];
  decisions?: DecisionRecord[];
  stickyNotes?: StickyNote[];
  defaultIssueKey?: string;
  timerPrefill?: MeetingTimerPrefill | null;
  workspaceTrack?: WorkspaceTrack;
  authToken?: string | null;
  onClose: () => void;
  onCreateTicket: (payload: {
    title: string;
    description: string;
    department: Department;
    symptoms: string[];
  }) => void;
  onCreateHandover: (payload: {
    title: string;
    projectKey: string;
    department: Department;
    incomingOwner: string;
    deadline: string;
    background: string;
  }) => void;
  onCreateDecision: (payload: {
    title: string;
    decisionSummary: string;
    rationale: string;
    approver: string;
    department: Department;
    affectedScope: string;
  }) => void;
  onLaunchMeetingTimer?: (payload: {
    topicType: MeetingTimerTopicType;
    targetRef: string;
    targetTitle: string;
    department?: string;
    durationMinutes: number;
    agendaNote?: string;
    checklist: MeetingAgendaPoint[];
  }) => void;
}

export function QuickCreateModal({
  open,
  initialTab,
  issues = [],
  decisions = [],
  stickyNotes = [],
  defaultIssueKey,
  timerPrefill = null,
  workspaceTrack = 'software',
  authToken,
  onClose,
  onCreateTicket,
  onCreateHandover,
  onCreateDecision,
  onLaunchMeetingTimer,
}: QuickCreateModalProps) {
  const allowedDepartments = useMemo(
    () => getDepartmentsForTrack(workspaceTrack),
    [workspaceTrack]
  );
  const allowTicketIntelligence = canAccessIssueIntelligence(workspaceTrack);
  const fallbackDepartment = getDefaultDepartmentForTrack(workspaceTrack);

  const resolvedInitialTab: QuickCreateTab =
    initialTab === 'ticket' && !allowTicketIntelligence ? 'handover' : initialTab;

  const [tab, setTab] = useState<QuickCreateTab>(resolvedInitialTab);
  const [error, setError] = useState('');

  // Ticket fields
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [ticketDept, setTicketDept] = useState<Department>(
    workspaceTrack === 'software' ? 'Customer Support' : fallbackDepartment
  );
  const [ticketSymptoms, setTicketSymptoms] = useState('portal login redirect loop, password reset token mismatch');

  // Handover fields
  const [hoTitle, setHoTitle] = useState('');
  const [hoKey, setHoKey] = useState(workspaceTrack === 'business' ? 'BIZ-Q4' : 'OPS-Q4');
  const [hoDept, setHoDept] = useState<Department>(fallbackDepartment);
  const [hoIncoming, setHoIncoming] = useState('');
  const [hoDeadline, setHoDeadline] = useState('Dec 28, 2026');
  const [hoBackground, setHoBackground] = useState('');

  // Decision fields
  const [decTitle, setDecTitle] = useState('');
  const [decSummary, setDecSummary] = useState('');
  const [decRationale, setDecRationale] = useState('');
  const [decApprover, setDecApprover] = useState(
    workspaceTrack === 'business' ? 'Commercial & Legal Review' : 'Architecture Review Board'
  );
  const [decDept, setDecDept] = useState<Department>(fallbackDepartment);
  const [decScope, setDecScope] = useState(
    workspaceTrack === 'business' ? 'Sales & Legal Operations' : 'Engineering & Operations'
  );

  // Meeting Timer fields
  const [timerTopicType, setTimerTopicType] = useState<MeetingTimerTopicType>('ticket');
  const [timerTargetRef, setTimerTargetRef] = useState(
    defaultIssueKey || issues[0]?.key || ''
  );
  const [timerDurationMin, setTimerDurationMin] = useState<number>(15);
  const [timerAgendaNote, setTimerAgendaNote] = useState('');
  const [timerChecklist, setTimerChecklist] = useState<MeetingAgendaPoint[]>([]);
  const [newPointText, setNewPointText] = useState('');
  const [newPointCategory, setNewPointCategory] = useState<StickyNoteCategory>('action');
  const [aiSuggesting, setAiSuggesting] = useState(false);
  const [aiError, setAiError] = useState('');

  useEffect(() => {
    if (open) {
      setTab(initialTab === 'ticket' && !allowTicketIntelligence ? 'handover' : initialTab);
      if (!allowedDepartments.includes(ticketDept)) {
        setTicketDept(fallbackDepartment);
      }
      if (!allowedDepartments.includes(hoDept)) {
        setHoDept(fallbackDepartment);
      }
      if (!allowedDepartments.includes(decDept)) {
        setDecDept(fallbackDepartment);
      }
      setError('');
      setAiError('');
      if (initialTab === 'meeting-timer' && timerPrefill) {
        if (timerPrefill.topicType) {
          setTimerTopicType(timerPrefill.topicType);
        }
        if (timerPrefill.targetRef) {
          setTimerTargetRef(timerPrefill.targetRef);
        }
        if (timerPrefill.initialPoint) {
          setTimerChecklist((prev) =>
            mergeAgendaPoints(prev, [timerPrefill.initialPoint!])
          );
        }
      }
    }
  }, [
    open,
    initialTab,
    timerPrefill,
    allowTicketIntelligence,
    allowedDepartments,
    fallbackDepartment,
    ticketDept,
    hoDept,
    decDept,
  ]);

  useEffect(() => {
    if (timerTopicType === 'ticket') {
      if (!issues.some((i) => i.key === timerTargetRef)) {
        setTimerTargetRef(defaultIssueKey || issues[0]?.key || '');
      }
    } else if (!decisions.some((d) => d.code === timerTargetRef)) {
      setTimerTargetRef(decisions[0]?.code || '');
    }
  }, [timerTopicType, issues, decisions, defaultIssueKey, timerTargetRef]);

  const selectedTimerIssue = issues.find((i) => i.key === timerTargetRef) ?? issues[0];
  const selectedTimerDecision =
    decisions.find((d) => d.code === timerTargetRef) ?? decisions[0];

  const activeStickyNotes = useMemo(
    () => stickyNotes.filter((n) => !n.archived),
    [stickyNotes]
  );

  const matchingStickyNotes = useMemo(() => {
    const activeRef =
      timerTopicType === 'ticket'
        ? selectedTimerIssue?.key ?? ''
        : selectedTimerDecision?.code ?? '';
    return getActiveStickyNotesForRef(stickyNotes, activeRef);
  }, [stickyNotes, timerTopicType, selectedTimerIssue, selectedTimerDecision]);

  const handleAddChecklistPoint = () => {
    const trimmed = newPointText.trim();
    if (!trimmed) return;
    setTimerChecklist((prev) =>
      mergeAgendaPoints(prev, [{ text: trimmed, category: newPointCategory }])
    );
    setNewPointText('');
  };

  const handleImportStickyNotes = () => {
    const sourceNotes =
      matchingStickyNotes.length > 0 ? matchingStickyNotes : activeStickyNotes;
    if (sourceNotes.length === 0) return;
    setTimerChecklist((prev) =>
      mergeAgendaPoints(
        prev,
        sourceNotes.map((n) => ({
          text: n.text,
          category: n.category,
          sourceStickyNoteId: n.id,
        }))
      )
    );
  };

  const handleSuggestAgendaWithRovo = async () => {
    setAiError('');
    const targetRef =
      timerTopicType === 'ticket'
        ? selectedTimerIssue?.key
        : selectedTimerDecision?.code;
    const targetTitle =
      timerTopicType === 'ticket'
        ? selectedTimerIssue?.title
        : selectedTimerDecision?.title;
    const description =
      timerTopicType === 'ticket'
        ? [
            selectedTimerIssue?.description,
            selectedTimerIssue?.symptoms?.length
              ? `Symptoms: ${selectedTimerIssue.symptoms.join(', ')}`
              : '',
          ]
            .filter(Boolean)
            .join('\n')
        : [
            selectedTimerDecision?.decisionSummary,
            selectedTimerDecision?.rationale
              ? `Why: ${selectedTimerDecision.rationale}`
              : '',
          ]
            .filter(Boolean)
            .join('\n');
    const department =
      timerTopicType === 'ticket'
        ? selectedTimerIssue?.department
        : selectedTimerDecision?.department;

    if (!targetRef || !targetTitle) {
      setAiError('Select a ticket or decision record first.');
      return;
    }

    setAiSuggesting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const response = await fetch('/api/meeting-agenda', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          topicType: timerTopicType,
          targetRef,
          targetTitle,
          description,
          department,
          durationMinutes: timerDurationMin,
          existingNotes: [
            ...timerChecklist.map((c) => c.text),
            ...matchingStickyNotes.map((n) => n.text),
          ],
        }),
      });
      const data = (await response.json()) as {
        agendaPoints?: Array<{ text: string; category: StickyNoteCategory }>;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || 'Ops Pilot AI could not generate agenda points.');
      }
      const suggestions = Array.isArray(data.agendaPoints) ? data.agendaPoints : [];
      if (suggestions.length === 0) {
        setAiError('Ops Pilot AI returned no new suggestions for this topic.');
      } else {
        setTimerChecklist((prev) => mergeAgendaPoints(prev, suggestions));
      }
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Unable to reach Ops Pilot AI agenda service.'
      );
    } finally {
      setAiSuggesting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (tab === 'meeting-timer') {
      const finalChecklist = newPointText.trim()
        ? mergeAgendaPoints(timerChecklist, [
            createAgendaPoint({
              text: newPointText.trim(),
              category: newPointCategory,
            }),
          ])
        : timerChecklist;

      if (timerTopicType === 'ticket') {
        const target = selectedTimerIssue;
        if (!target) {
          setError('Select an active incident ticket for the timer.');
          return;
        }
        onLaunchMeetingTimer?.({
          topicType: 'ticket',
          targetRef: target.key,
          targetTitle: target.title,
          department: target.department,
          durationMinutes: timerDurationMin,
          agendaNote: timerAgendaNote,
          checklist: finalChecklist,
        });
      } else {
        const target = selectedTimerDecision;
        if (!target) {
          setError('Select a decision record for the timer.');
          return;
        }
        onLaunchMeetingTimer?.({
          topicType: 'decision',
          targetRef: target.code,
          targetTitle: target.title,
          department: target.department,
          durationMinutes: timerDurationMin,
          agendaNote: timerAgendaNote,
          checklist: finalChecklist,
        });
      }
      setTimerAgendaNote('');
      setTimerChecklist([]);
      setNewPointText('');
      setAiError('');
      onClose();
      return;
    }

    if (tab === 'ticket') {
      if (!ticketTitle.trim() || !ticketDesc.trim()) {
        setError('Provide both an incident title and description to run triage.');
        return;
      }
      onCreateTicket({
        title: ticketTitle.trim(),
        description: ticketDesc.trim(),
        department: ticketDept,
        symptoms: ticketSymptoms
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setTicketTitle('');
      setTicketDesc('');
      onClose();
      return;
    }

    if (tab === 'handover') {
      if (!hoTitle.trim() || !hoIncoming.trim() || !hoBackground.trim()) {
        setError('Title, incoming owner, and project background are required.');
        return;
      }
      onCreateHandover({
        title: hoTitle.trim(),
        projectKey: hoKey.trim().toUpperCase() || 'PROJ-HO',
        department: hoDept,
        incomingOwner: hoIncoming.trim(),
        deadline: hoDeadline.trim() || 'TBD',
        background: hoBackground.trim(),
      });
      setHoTitle('');
      setHoIncoming('');
      setHoBackground('');
      onClose();
      return;
    }

    if (!decTitle.trim() || !decSummary.trim() || !decRationale.trim()) {
      setError('Decision title, summary, and reason ("why") are required.');
      return;
    }
    onCreateDecision({
      title: decTitle.trim(),
      decisionSummary: decSummary.trim(),
      rationale: decRationale.trim(),
      approver: decApprover.trim() || 'Leadership Review',
      department: decDept,
      affectedScope: decScope.trim() || decDept,
    });
    setDecTitle('');
    setDecSummary('');
    setDecRationale('');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: APPLE_EASE }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-create-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.965 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={SOFT_MODAL_SPRING}
            className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-[24px] liquid-glass shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-white/50 dark:border-white/[0.08] flex items-center justify-between gap-4">
              <h2 id="quick-create-title" className="text-[16px] font-semibold text-[#111827] dark:text-slate-100">
                New Ops Pilot Workflow
              </h2>
              <motion.button
                type="button"
                whileTap={SOFT_PRESS_TAP}
                onClick={onClose}
                aria-label="Close modal"
                className="w-8 h-8 rounded-full liquid-glass-pill flex items-center justify-center text-slate-700 hover:scale-105"
              >
                <X className="w-4 h-4" />
              </motion.button>
            </div>

            <div className="px-6 pt-4">
              <div
                className={`grid gap-1 p-1 rounded-2xl sm:rounded-full liquid-glass-pill ${
                  allowTicketIntelligence
                    ? 'grid-cols-2 sm:grid-cols-4'
                    : 'grid-cols-3'
                }`}
              >
                {(
                  [
                    ...(allowTicketIntelligence
                      ? [{ id: 'ticket' as const, label: 'Analyze Ticket' }]
                      : []),
                    { id: 'handover' as const, label: 'New Handover' },
                    { id: 'decision' as const, label: 'Record Decision' },
                    { id: 'meeting-timer' as const, label: 'Meeting Timer' },
                  ]
                ).map((item) => {
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id);
                        setError('');
                      }}
                      className={`relative py-1.5 px-2 text-[12px] font-medium rounded-full transition-colors whitespace-nowrap ${
                        active
                          ? 'text-[#111827] dark:text-slate-100'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="quick-create-tab-pill"
                          transition={SOFT_TAB_SPRING}
                          className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2536] shadow-xs"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center justify-center gap-1">
                        {item.id === 'meeting-timer' && (
                          <Timer className="w-3 h-3 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                        )}
                        <span>{item.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="px-6 py-4 space-y-3.5 overflow-y-auto workspace-scroll">
              {error && (
                <p role="alert" className="text-[12.5px] text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={tab}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: APPLE_EASE }}
                  className="space-y-3.5"
                >

          {tab === 'ticket' && (
            <>
              <div>
                <label htmlFor="qc-ticket-title" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                  Incident / Issue Title
                </label>
                <input
                  id="qc-ticket-title"
                  type="text"
                  value={ticketTitle}
                  onChange={(e) => setTicketTitle(e.target.value)}
                  placeholder="e.g. Student portal stuck in login loop after password reset"
                  className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="qc-ticket-desc" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                  Issue Description
                </label>
                <textarea
                  id="qc-ticket-desc"
                  rows={3}
                  value={ticketDesc}
                  onChange={(e) => setTicketDesc(e.target.value)}
                  placeholder="Describe symptoms, error codes, or affected service..."
                  className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qc-ticket-dept" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                    Department
                  </label>
                  <select
                    id="qc-ticket-dept"
                    value={ticketDept}
                    onChange={(e) => setTicketDept(e.target.value as Department)}
                    className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                  >
                    {allowedDepartments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="qc-ticket-sym" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                    Symptoms (comma-separated)
                  </label>
                  <input
                    id="qc-ticket-sym"
                    type="text"
                    value={ticketSymptoms}
                    onChange={(e) => setTicketSymptoms(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                  />
                </div>
              </div>
            </>
          )}

          {tab === 'handover' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="qc-ho-title" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                    Handover Title
                  </label>
                  <input
                    id="qc-ho-title"
                    type="text"
                    value={hoTitle}
                    onChange={(e) => setHoTitle(e.target.value)}
                    placeholder="e.g. Enrollment API Cutover Handover"
                    className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="qc-ho-key" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                    Project Key
                  </label>
                  <input
                    id="qc-ho-key"
                    type="text"
                    value={hoKey}
                    onChange={(e) => setHoKey(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] font-mono rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="qc-ho-incoming" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                    Incoming Owner
                  </label>
                  <input
                    id="qc-ho-incoming"
                    type="text"
                    value={hoIncoming}
                    onChange={(e) => setHoIncoming(e.target.value)}
                    placeholder="e.g. Rohan Deshmukh"
                    className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="qc-ho-dept" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                    Department
                  </label>
                  <select
                    id="qc-ho-dept"
                    value={hoDept}
                    onChange={(e) => setHoDept(e.target.value as Department)}
                    className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                  >
                    {allowedDepartments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="qc-ho-deadline" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                    Deadline
                  </label>
                  <input
                    id="qc-ho-deadline"
                    type="text"
                    value={hoDeadline}
                    onChange={(e) => setHoDeadline(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="qc-ho-bg" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                  Background & Current Status
                </label>
                <textarea
                  id="qc-ho-bg"
                  rows={3}
                  value={hoBackground}
                  onChange={(e) => setHoBackground(e.target.value)}
                  placeholder="Summarize project background, what is complete, and key context for the incoming owner..."
                  className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                />
              </div>
            </>
          )}

          {tab === 'decision' && (
            <>
              <div>
                <label htmlFor="qc-dec-title" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                  Decision Title
                </label>
                <input
                  id="qc-dec-title"
                  type="text"
                  value={decTitle}
                  onChange={(e) => setDecTitle(e.target.value)}
                  placeholder="e.g. Adopt Redis Cluster for Distributed SSO Session Cache"
                  className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="qc-dec-summary" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                  What Was Decided
                </label>
                <textarea
                  id="qc-dec-summary"
                  rows={2}
                  value={decSummary}
                  onChange={(e) => setDecSummary(e.target.value)}
                  placeholder="Concise summary of the approved choice..."
                  className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="qc-dec-why" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                  Why It Was Decided
                </label>
                <textarea
                  id="qc-dec-why"
                  rows={2}
                  value={decRationale}
                  onChange={(e) => setDecRationale(e.target.value)}
                  placeholder="Key trade-offs, benchmarks, or policy drivers..."
                  className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="qc-dec-approver" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                    Approver
                  </label>
                  <input
                    id="qc-dec-approver"
                    type="text"
                    value={decApprover}
                    onChange={(e) => setDecApprover(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="qc-dec-dept" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                    Department
                  </label>
                  <select
                    id="qc-dec-dept"
                    value={decDept}
                    onChange={(e) => setDecDept(e.target.value as Department)}
                    className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                  >
                    {allowedDepartments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="qc-dec-scope" className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1">
                    Affected Scope
                  </label>
                  <input
                    id="qc-dec-scope"
                    type="text"
                    value={decScope}
                    onChange={(e) => setDecScope(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                  />
                </div>
              </div>
            </>
          )}

          {tab === 'meeting-timer' && (
            <>
              <div>
                <span className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1.5">
                  Discussion Subject Type
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-full liquid-glass-pill">
                  {(
                    [
                      { id: 'ticket', label: 'Incident Ticket' },
                      { id: 'decision', label: 'Decision (ADR)' },
                    ] as const
                  ).map((opt) => {
                    const active = timerTopicType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTimerTopicType(opt.id)}
                        className={`relative py-1.5 text-[12.5px] font-medium rounded-full transition-colors ${
                          active
                            ? 'text-[#111827] dark:text-slate-100'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="qc-timer-topic-pill"
                            transition={SOFT_TAB_SPRING}
                            className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2536] shadow-xs"
                          />
                        )}
                        <span className="relative z-10">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="qc-timer-target"
                  className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1"
                >
                  {timerTopicType === 'ticket'
                    ? 'Select Incident / Issue Ticket'
                    : 'Select Decision Record (ADR)'}
                </label>
                <select
                  id="qc-timer-target"
                  value={timerTargetRef}
                  onChange={(e) => setTimerTargetRef(e.target.value)}
                  className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                >
                  {timerTopicType === 'ticket'
                    ? issues.map((issue) => (
                        <option key={issue.id} value={issue.key}>
                          {issue.key} — {issue.title} ({issue.status})
                        </option>
                      ))
                    : decisions.map((dec) => (
                        <option key={dec.id} value={dec.code}>
                          {dec.code} — {dec.title} ({dec.status})
                        </option>
                      ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[12px] font-medium text-neutral-600 dark:text-slate-300">
                    Meeting Duration
                  </span>
                  <div className="inline-flex items-center gap-1.5">
                    <motion.button
                      type="button"
                      whileTap={SOFT_PRESS_TAP}
                      onClick={() =>
                        setTimerDurationMin((prev) => Math.max(1, prev - 1))
                      }
                      aria-label="Decrease timer minutes"
                      className="w-6 h-6 rounded-full liquid-glass-pill flex items-center justify-center text-slate-700 dark:text-slate-200"
                    >
                      <Minus className="w-3 h-3" />
                    </motion.button>
                    <span className="font-mono text-[12.5px] font-semibold tabular-nums text-[#0F172A] dark:text-slate-100 min-w-[44px] text-center">
                      {timerDurationMin} min
                    </span>
                    <motion.button
                      type="button"
                      whileTap={SOFT_PRESS_TAP}
                      onClick={() =>
                        setTimerDurationMin((prev) => Math.min(90, prev + 1))
                      }
                      aria-label="Increase timer minutes"
                      className="w-6 h-6 rounded-full liquid-glass-pill flex items-center justify-center text-slate-700 dark:text-slate-200"
                    >
                      <Plus className="w-3 h-3" />
                    </motion.button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {MEETING_TIMER_PRESETS_MIN.map((mins) => {
                    const active = timerDurationMin === mins;
                    return (
                      <motion.button
                        key={mins}
                        type="button"
                        whileTap={SOFT_PRESS_TAP}
                        onClick={() => setTimerDurationMin(mins)}
                        className={`px-3 py-1 rounded-full text-[12px] font-mono font-semibold tabular-nums transition-colors ${
                          active
                            ? 'bg-[#111318] dark:bg-[#FF6B1A] text-white shadow-xs'
                            : 'liquid-glass-pill text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {mins}m
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="qc-timer-agenda"
                  className="block text-[12px] font-medium text-neutral-700 dark:text-slate-200 mb-1"
                >
                  Discussion Goal (Optional)
                </label>
                <input
                  id="qc-timer-agenda"
                  type="text"
                  value={timerAgendaNote}
                  onChange={(e) => setTimerAgendaNote(e.target.value)}
                  placeholder="e.g. Confirm root-cause fix owner and deploy window"
                  className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                />
              </div>

              {/* Pre-Meeting Completion Checklist Builder */}
              <div className="rounded-2xl liquid-glass-card p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-100">
                      Points to Complete Before Ending
                    </span>
                    <span className="font-mono text-[11px] font-semibold tabular-nums text-[#2563EB] dark:text-[#60A5FA]">
                      ({timerChecklist.length})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {activeStickyNotes.length > 0 && (
                      <motion.button
                        type="button"
                        whileTap={SOFT_PRESS_TAP}
                        onClick={handleImportStickyNotes}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full liquid-glass-pill text-[11px] font-semibold text-amber-800 dark:text-amber-300 whitespace-nowrap"
                      >
                        <StickyNoteIcon className="w-3 h-3 shrink-0" />
                        <span>
                          {matchingStickyNotes.length > 0
                            ? `Import ${matchingStickyNotes.length} Linked Note${matchingStickyNotes.length === 1 ? '' : 's'}`
                            : `Import ${activeStickyNotes.length} Sticky Note${activeStickyNotes.length === 1 ? '' : 's'}`}
                        </span>
                      </motion.button>
                    )}
                    <motion.button
                      type="button"
                      whileTap={SOFT_PRESS_TAP}
                      disabled={aiSuggesting}
                      onClick={() => void handleSuggestAgendaWithRovo()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#111318] dark:bg-[#FF6B1A] text-white text-[11px] font-semibold disabled:opacity-55 whitespace-nowrap"
                    >
                      {aiSuggesting ? (
                        <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                      ) : (
                        <Sparkles className="w-3 h-3 shrink-0" />
                      )}
                      <span>{aiSuggesting ? 'Drafting...' : 'Suggest with Ops Pilot AI'}</span>
                    </motion.button>
                  </div>
                </div>

                {aiError && (
                  <p
                    role="alert"
                    className="text-[11.5px] font-medium text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl px-2.5 py-1.5"
                  >
                    {aiError}
                  </p>
                )}

                {/* Add Checklist Point Inline */}
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Checklist point category"
                    value={newPointCategory}
                    onChange={(e) =>
                      setNewPointCategory(e.target.value as StickyNoteCategory)
                    }
                    className="px-2 py-1.5 text-[11.5px] font-medium rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100 shrink-0"
                  >
                    {STICKY_NOTE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {STICKY_NOTE_CATEGORY_META[cat].label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newPointText}
                    onChange={(e) => setNewPointText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddChecklistPoint();
                      }
                    }}
                    placeholder="Add a key point to complete during the call..."
                    aria-label="New pre-meeting checklist point"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-[12.5px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
                  />
                  <motion.button
                    type="button"
                    whileTap={SOFT_PRESS_TAP}
                    onClick={handleAddChecklistPoint}
                    disabled={!newPointText.trim()}
                    aria-label="Add checklist point"
                    className="w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center disabled:opacity-40 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </motion.button>
                </div>

                {/* Staged Checklist Items */}
                {timerChecklist.length === 0 ? (
                  <p className="text-[11.5px] text-slate-700 dark:text-slate-200 px-0.5">
                    Add points manually, import linked Sticky Notes, or click Suggest with Ops Pilot AI. You can check them off live inside the timer.
                  </p>
                ) : (
                  <ul className="max-h-36 overflow-y-auto workspace-scroll space-y-1.5 pr-0.5">
                    {timerChecklist.map((point) => {
                      const meta = STICKY_NOTE_CATEGORY_META[point.category];
                      return (
                        <li
                          key={point.id}
                          className={`flex items-start justify-between gap-2 rounded-xl px-2.5 py-1.5 border ${meta.washClass} ${meta.borderClass}`}
                        >
                          <div className="flex items-start gap-2 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${meta.dotClass}`}
                            />
                            <div className="min-w-0">
                              <span className={`text-[10.5px] font-semibold ${meta.textClass} mr-1.5`}>
                                {meta.label}
                              </span>
                              {point.sourceStickyNoteId && (
                                <span className="text-[10px] font-medium text-slate-700 dark:text-slate-200 mr-1.5">
                                  · Sticky Note
                                </span>
                              )}
                              <p className="text-[12px] text-[#0F172A] dark:text-slate-100 leading-snug">
                                {point.text}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setTimerChecklist((prev) =>
                                prev.filter((item) => item.id !== point.id)
                              )
                            }
                            aria-label={`Remove point ${point.text}`}
                            className="p-1 text-slate-700 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-400 shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </>
          )}
                </motion.div>
              </AnimatePresence>

          <div className="pt-3 border-t border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-2">
            {(tab === 'ticket' || tab === 'decision') && onLaunchMeetingTimer ? (
              <motion.button
                type="button"
                whileTap={SOFT_PRESS_TAP}
                onClick={() => {
                  setTimerTopicType(tab === 'decision' ? 'decision' : 'ticket');
                  setTab('meeting-timer');
                  setError('');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass-pill text-[12px] font-medium text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap"
              >
                <Timer className="w-3.5 h-3.5" />
                <span>Set Timer for This</span>
              </motion.button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-lg text-[13px] font-medium text-neutral-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <motion.button
                type="submit"
                whileTap={SOFT_PRESS_TAP}
                className="px-4 py-1.5 rounded-lg bg-[#111318] dark:bg-[#FF6B1A] text-white text-[13px] font-medium hover:opacity-90 whitespace-nowrap"
              >
                {tab === 'ticket'
                  ? 'Run Incident Agent'
                  : tab === 'handover'
                    ? 'Create Handover'
                    : tab === 'decision'
                      ? 'Save Decision'
                      : 'Launch Meeting Timer'}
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

interface SettingsModalProps {
  open: boolean;
  userProfile: UserProfile;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onToggleDepartmentPermission: (dept: Department) => void;
  onUpdateUserPresence: (
    status: UserPresenceStatus,
    currentActivity?: UserActivityContext
  ) => void;
  onUpdateUserDepartment?: (dept: Department) => void;
  onClose: () => void;
}

const PRESENCE_STATUS_OPTIONS: UserPresenceStatus[] = [
  'Available',
  'Pushing Code',
  'In Meeting',
  'Deep Work',
  'Away',
];

const ACTIVITY_CONTEXT_OPTIONS: UserActivityContext[] = [
  'Pushing Code',
  'Triaging Issues',
  'Recording Loom',
  'Reviewing Docs',
  'Idle',
];

export function SettingsModal({
  open,
  userProfile,
  darkMode,
  onToggleDarkMode,
  onToggleDepartmentPermission,
  onUpdateUserPresence,
  onUpdateUserDepartment,
  onClose,
}: SettingsModalProps) {
  const mappedAnimation = mapUserProfileToAvatarAnimation(userProfile);
  const workspaceTrack = resolveWorkspaceTrack(
    userProfile.accountRole,
    userProfile.workspaceTrack
  );
  const trackDepartments = getDepartmentsForTrack(workspaceTrack);
  const scopedPermittedCount = userProfile.permittedDepartments.filter((d) =>
    trackDepartments.includes(d)
  ).length;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: APPLE_EASE }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.965 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={SOFT_MODAL_SPRING}
            className="w-full max-w-lg rounded-[24px] liquid-glass shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-white/50 dark:border-white/[0.08] flex items-center justify-between">
          <h2 id="settings-modal-title" className="text-[16px] font-semibold text-[#111827] dark:text-slate-100">
            Workspace Permissions & Appearance
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings modal"
            className="w-8 h-8 rounded-full liquid-glass-pill flex items-center justify-center text-slate-700 hover:scale-105"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-5 max-h-[72vh] overflow-y-auto workspace-scroll">
          {/* Live Presence & 3D Avatar State */}
          <div className="p-3.5 rounded-2xl liquid-glass-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[13px] font-semibold text-[#111827] dark:text-slate-100">
                  Live Status & 3D Avatar Animation
                </p>
                <p className="text-[11.5px] text-slate-700 dark:text-slate-200">
                  Maps your live presence to your 3D Space avatar ({mappedAnimation}).
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-orange-50 dark:bg-[#FF6B1A]/15 text-[11px] font-mono font-medium text-[#EA580C] dark:text-[#FFA066]">
                {mappedAnimation}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="settings-user-status"
                  className="block text-[11.5px] font-medium text-neutral-600 dark:text-slate-300 mb-1"
                >
                  Presence Status
                </label>
                <select
                  id="settings-user-status"
                  value={userProfile.status}
                  onChange={(e) =>
                    onUpdateUserPresence(e.target.value as UserPresenceStatus)
                  }
                  className="w-full px-2.5 py-1.5 text-[12.5px] rounded-lg border border-neutral-300 dark:border-white/[0.12] bg-white dark:bg-[#080A0F] text-[#111827] dark:text-slate-100"
                >
                  {PRESENCE_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="settings-user-activity"
                  className="block text-[11.5px] font-medium text-neutral-600 dark:text-slate-300 mb-1"
                >
                  Current Activity
                </label>
                <select
                  id="settings-user-activity"
                  value={userProfile.currentActivity}
                  onChange={(e) =>
                    onUpdateUserPresence(
                      userProfile.status,
                      e.target.value as UserActivityContext
                    )
                  }
                  className="w-full px-2.5 py-1.5 text-[12.5px] rounded-lg border border-neutral-300 dark:border-white/[0.12] bg-white dark:bg-[#080A0F] text-[#111827] dark:text-slate-100"
                >
                  {ACTIVITY_CONTEXT_OPTIONS.map((activity) => (
                    <option key={activity} value={activity}>
                      {activity === 'Recording Loom' ? 'Recording Video Briefing' : activity}
                    </option>
                  ))}
                </select>
              </div>
              {onUpdateUserDepartment && (
                <div>
                  <label
                    htmlFor="settings-user-department"
                    className="block text-[11.5px] font-medium text-neutral-600 dark:text-slate-300 mb-1"
                  >
                    Active Department
                  </label>
                  <select
                    id="settings-user-department"
                    value={userProfile.department}
                    onChange={(e) =>
                      onUpdateUserDepartment(e.target.value as Department)
                    }
                    className="w-full px-2.5 py-1.5 text-[12.5px] rounded-lg border border-neutral-300 dark:border-white/[0.12] bg-white dark:bg-[#080A0F] text-[#111827] dark:text-slate-100"
                  >
                    {trackDepartments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Theme */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[13.5px] font-semibold text-[#111827] dark:text-slate-100">
                Dark Theme
              </p>
              <p className="text-[12px] text-slate-700 dark:text-slate-200">
                Switch between Light mode and Dark mode.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={darkMode}
              aria-label="Toggle dark theme"
              onClick={onToggleDarkMode}
              className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                darkMode ? 'bg-[#FF6B1A]' : 'bg-neutral-200 dark:bg-white/[0.15]'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform mt-0.5 ${
                  darkMode ? 'translate-x-4.5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* Guardrails */}
          <div className="p-3.5 rounded-2xl liquid-glass-card space-y-1.5">
            <p className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Active Ops Pilot AI Safety Guardrails</span>
            </p>
            <p className="text-[12px] text-neutral-600 dark:text-slate-300 leading-relaxed">
              Ops Pilot never closes incident tickets, reassigns ownership via Expert Connect, or publishes post-mortem articles to Runbooks without explicit engineer confirmation.
            </p>
          </div>

          {/* Permission Simulation */}
          <div>
            <p className="text-[13px] font-semibold text-[#111827] dark:text-slate-100">
              Permitted Department Scopes ({scopedPermittedCount}/{trackDepartments.length})
            </p>
            <p className="text-[12px] text-slate-700 dark:text-slate-200 mt-0.5 mb-3">
              {getWorkspacePrivacyNotice(workspaceTrack)}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {trackDepartments.map((dept) => {
                const enabled = userProfile.permittedDepartments.includes(dept);
                return (
                  <label
                    key={dept}
                    className="flex items-center gap-2 text-[12.5px] text-[#111827] dark:text-slate-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={() => onToggleDepartmentPermission(dept)}
                      className="rounded border-neutral-300 text-[#FF6B1A] focus:ring-[#FF6B1A]"
                    />
                    <span>{dept}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-[#E5E7EB] dark:border-white/[0.08] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#111318] dark:bg-[#FF6B1A] text-white text-[13px] font-medium hover:opacity-90"
          >
            Done
          </button>
        </div>
      </motion.div>
    </motion.div>
      )}
    </AnimatePresence>
  );
}
