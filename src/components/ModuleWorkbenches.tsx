import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  GitBranch,
  History,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Video,
} from 'lucide-react';
import type {
  BitbucketPullRequest,
  BusinessSlaRecord,
  ColleagueExpert,
  ContextBridgeHandover,
  DecisionRecord,
  Department,
  JiraIssue,
  KnowledgeDocument,
  ModuleKind,
  TeamCategory,
  TeamFocusMode,
  VideoBriefing,
  WorkspaceTrack,
} from '../types/campuspilot';
import {
  analyzeIssueIntelligence,
  computeHandoverReadiness,
  filterDecisions,
  formatFreshness,
  hasDepartmentAccess,
  searchKnowledgeFlow,
} from '../engine/intelligence';
import { rankExpertsForTopicWithDetails } from '../engine/expertConnect';
import { ForgeExpertRunner, ForgeIssueRunner } from './ForgeResolverPanel';
import { JiraAnalystChart } from './JiraAnalystChart';
import { PrDeployWorkbench } from './PrDeployWorkbench';
import { SpringChecklistItem } from './SpringChecklistItem';
import { TeamworkGraphWorkbench } from './TeamworkGraphWorkbench';
import { TicketStatusBadge } from './TicketStatusBadge';
import { VideoBriefingPlayer } from './VideoBriefingPlayer';
import type { QuickCreateTab } from './WorkspaceModals';
import {
  FLOAT_CARD_HOVER,
  FLOAT_CARD_INTERACTIVE_HOVER,
  FLOAT_CARD_LARGE_HOVER,
  FLOAT_CARD_SPRING,
  FLOAT_CARD_TAP,
  SOFT_PRESS_TAP,
  SOFT_TAB_SPRING,
  WORKBENCH_ACTIVE_CARD_MOTION,
  WORKBENCH_CARD_ITEM,
  WORKBENCH_CARD_SPRING,
  WORKBENCH_STAGGER_CONTAINER,
} from './liquidGlassMotion';

interface ModuleWorkbenchesProps {
  kind: ModuleKind;
  issues: JiraIssue[];
  selectedIssueKey: string;
  onSelectIssueKey: (key: string) => void;
  onConfirmResolveIssue: (issueKey: string) => void;
  onOpenKnowledgeCapture: (issueKey: string) => void;
  onOpenCreateModal: (tab: QuickCreateTab) => void;
  experts: ColleagueExpert[];
  onInviteExpert: (expert: ColleagueExpert, topic?: string) => void;
  handovers: ContextBridgeHandover[];
  selectedHandoverId: string;
  onSelectHandoverId: (id: string) => void;
  onToggleHandoverItem: (handoverId: string, itemId: string) => void;
  decisions: DecisionRecord[];
  onSupersedeDecision: (decisionId: string) => void;
  docs: KnowledgeDocument[];
  videos: VideoBriefing[];
  selectedVideoId: string;
  onSelectVideoId: (videoId: string) => void;
  onOpenVideoRecorder: (defaultRef?: string) => void;
  pullRequests: BitbucketPullRequest[];
  selectedPrId: string;
  onSelectPrId: (id: string) => void;
  onTogglePrChecklistItem: (prId: string, itemId: string) => void;
  onConfirmDeploymentGate: (prId: string) => void;
  onFlagPrHold: (prId: string) => void;
  slas: BusinessSlaRecord[];
  teamFocusMode: TeamFocusMode;
  workspaceTrack?: WorkspaceTrack;
  authToken?: string | null;
  onAskRovo: (prompt: string) => void;
  onJumpToRef: (ref: string) => void;
  onOpenDocumentAnalyzer?: () => void;
  permittedDepartments: Department[];
}

const SOFTWARE_EXPERT_TOPICS = [
  'student portal password reset',
  'PostgreSQL PgBouncer',
  'Okta SAML authentication',
  'Auth Service handover',
];

const BUSINESS_EXPERT_TOPICS = [
  'enterprise renewal SLA',
  'GDPR DPA compliance',
  'admissions campaign',
  'onboarding handover',
  'cloud FinOps',
];

const EXECUTIVE_EXPERT_TOPICS = [
  'student portal password reset',
  'PostgreSQL PgBouncer',
  'enterprise renewal SLA',
  'GDPR DPA compliance',
  'admissions campaign',
  'cloud FinOps',
];

export function ModuleWorkbenches({
  kind,
  issues,
  selectedIssueKey,
  onSelectIssueKey,
  onConfirmResolveIssue,
  onOpenKnowledgeCapture,
  onOpenCreateModal,
  experts,
  onInviteExpert,
  handovers,
  selectedHandoverId,
  onSelectHandoverId,
  onToggleHandoverItem,
  decisions,
  onSupersedeDecision,
  docs,
  videos,
  selectedVideoId,
  onSelectVideoId,
  onOpenVideoRecorder,
  pullRequests,
  selectedPrId,
  onSelectPrId,
  onTogglePrChecklistItem,
  onConfirmDeploymentGate,
  onFlagPrHold,
  slas,
  teamFocusMode,
  workspaceTrack = 'software',
  authToken,
  onAskRovo,
  onJumpToRef,
  onOpenDocumentAnalyzer,
  permittedDepartments,
}: ModuleWorkbenchesProps) {
  // ExpertConnect state
  const [expertQuery, setExpertQuery] = useState('');
  const [teamFilter, setTeamFilter] = useState<'all' | TeamCategory>(
    workspaceTrack === 'software'
      ? 'software'
      : workspaceTrack === 'business'
        ? 'business'
        : 'all'
  );

  // Decision Memory state
  const [decisionQuery, setDecisionQuery] = useState('');
  const [decisionStatus, setDecisionStatus] = useState<'All' | 'Valid' | 'Superseded'>('All');

  // KnowledgeFlow state
  const [kfQuery, setKfQuery] = useState('');

  // Video Briefings state
  const [videoQuery, setVideoQuery] = useState('');

  // Interactive Jira Issue Troubleshooting Checklist completion map (issueKey -> stepIndex -> done)
  const [issueStepChecks, setIssueStepChecks] = useState<
    Record<string, Record<number, boolean>>
  >({});

  const toggleIssueChecklistStep = (issueKey: string, stepIdx: number) => {
    setIssueStepChecks((prev) => {
      const current = prev[issueKey] ?? {};
      return {
        ...prev,
        [issueKey]: {
          ...current,
          [stepIdx]: !current[stepIdx],
        },
      };
    });
  };

  // Issue Intelligence Workbench
  const activeIssue = useMemo(
    () => issues.find((i) => i.key === selectedIssueKey) ?? issues[0] ?? null,
    [issues, selectedIssueKey]
  );

  const issueAnalysis = useMemo(
    () =>
      activeIssue
        ? analyzeIssueIntelligence(
            activeIssue,
            issues,
            docs,
            experts,
            permittedDepartments,
            pullRequests
          )
        : null,
    [activeIssue, issues, docs, experts, permittedDepartments, pullRequests]
  );

  const effectiveTeamFilter: 'all' | TeamCategory =
    workspaceTrack === 'software'
      ? 'software'
      : workspaceTrack === 'business'
        ? 'business'
        : teamFilter;

  const suggestedExpertTopics =
    workspaceTrack === 'business'
      ? BUSINESS_EXPERT_TOPICS
      : workspaceTrack === 'software'
        ? SOFTWARE_EXPERT_TOPICS
        : EXECUTIVE_EXPERT_TOPICS;

  // ExpertConnect Frequency-Based Topic Ranking (rankExpertsForTopic)
  const rankedExperts = useMemo(
    () =>
      rankExpertsForTopicWithDetails(expertQuery, issues, docs, {
        knownExperts: experts,
        teamCategory: effectiveTeamFilter,
        permittedDepartments,
      }),
    [expertQuery, issues, docs, experts, effectiveTeamFilter, permittedDepartments]
  );

  // Decision Memory Filtered
  const filteredDecisions = useMemo(
    () => filterDecisions(decisions, decisionQuery, decisionStatus, permittedDepartments),
    [decisions, decisionQuery, decisionStatus, permittedDepartments]
  );

  // KnowledgeFlow Search
  const knowledgeResults = useMemo(
    () =>
      searchKnowledgeFlow(
        kfQuery,
        docs,
        decisions,
        issues,
        permittedDepartments
      ),
    [kfQuery, docs, decisions, issues, permittedDepartments]
  );

  // Permitted Video Briefings
  const permittedVideos = useMemo(
    () =>
      videos.filter((v) =>
        hasDepartmentAccess(v.allowedDepartments, permittedDepartments)
      ),
    [videos, permittedDepartments]
  );

  const filteredVideos = useMemo(() => {
    const q = videoQuery.trim().toLowerCase();
    if (!q) return permittedVideos;
    return permittedVideos.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.speaker.toLowerCase().includes(q) ||
        v.code.toLowerCase().includes(q) ||
        v.summary.toLowerCase().includes(q) ||
        (v.linkedIssueKey?.toLowerCase().includes(q) ?? false) ||
        (v.linkedDecisionCode?.toLowerCase().includes(q) ?? false)
    );
  }, [permittedVideos, videoQuery]);

  if (kind === 'pr-deploy') {
    return (
      <PrDeployWorkbench
        pullRequests={pullRequests}
        selectedPrId={selectedPrId}
        onSelectPrId={onSelectPrId}
        issues={issues}
        decisions={decisions}
        docs={docs}
        experts={experts}
        permittedDepartments={permittedDepartments}
        authToken={authToken}
        onTogglePrChecklistItem={onTogglePrChecklistItem}
        onConfirmDeploymentGate={onConfirmDeploymentGate}
        onFlagPrHold={onFlagPrHold}
        onInviteReviewer={onInviteExpert}
        onJumpToRef={onJumpToRef}
        onAskRovo={onAskRovo}
        onOpenMeetingTimer={() => onOpenCreateModal('meeting-timer')}
      />
    );
  }

  if (kind === 'teamwork-graph') {
    return (
      <TeamworkGraphWorkbench
        experts={experts}
        issues={issues}
        pullRequests={pullRequests}
        docs={docs}
        decisions={decisions}
        slas={slas}
        teamFocusMode={teamFocusMode}
        workspaceTrack={workspaceTrack}
        authToken={authToken}
        onJumpToRef={onJumpToRef}
        onAskRovo={onAskRovo}
      />
    );
  }

  if (kind === 'issue-intelligence') {
    if (!activeIssue || !issueAnalysis) {
      return (
        <div className="flex-1 overflow-y-auto workspace-scroll px-6 py-8">
          <motion.div
            {...WORKBENCH_ACTIVE_CARD_MOTION}
            whileHover={FLOAT_CARD_HOVER}
            transition={WORKBENCH_CARD_SPRING}
            className="p-6 rounded-2xl liquid-glass-float-card text-center"
          >
            <p className="text-[13.5px] font-medium text-[#111827] dark:text-slate-100">
              No incidents or service issues available within your current department access scope.
            </p>
          </motion.div>
        </div>
      );
    }

    const recalledMatch =
      issueAnalysis.exactDuplicates[0]?.issue ??
      issueAnalysis.similarIssues[0]?.issue ??
      null;
    const displayRootCause = activeIssue.rootCause ?? recalledMatch?.rootCause;
    const displayRunbook = activeIssue.runbookUsed ?? recalledMatch?.runbookUsed;
    const displayEffectiveness =
      activeIssue.runbookEffectiveness ?? recalledMatch?.runbookEffectiveness;
    const displayMttr = activeIssue.mttrMinutes ?? recalledMatch?.mttrMinutes;
    const displayLearnings =
      activeIssue.postMortemLearnings && activeIssue.postMortemLearnings.length > 0
        ? activeIssue.postMortemLearnings
        : recalledMatch?.postMortemLearnings ?? [];

    return (
      <motion.div
        key="wb-issue-intelligence"
        variants={WORKBENCH_STAGGER_CONTAINER}
        initial="hidden"
        animate="visible"
        className="flex-1 overflow-y-auto workspace-scroll px-6 py-5 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold text-[#111827] dark:text-slate-100">
              Incident Response Agent
            </h2>
            <p className="text-[13px] text-slate-700 dark:text-slate-200 mt-0.5">
              Remembers past incidents, root causes, resolution steps, and effective runbooks to suggest faster fixes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              whileTap={SOFT_PRESS_TAP}
              onClick={() => onOpenCreateModal('meeting-timer')}
              aria-label="Open incident war-room timer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full liquid-glass-float-pill text-[12.5px] font-medium text-[#EA580C] dark:text-[#FFA066] hover:scale-[1.02] transition-transform whitespace-nowrap shrink-0"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Timer</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={SOFT_PRESS_TAP}
              onClick={() =>
                onAskRovo(
                  `Recall past root causes, effective runbooks, and resolution steps for ${activeIssue.key} (${activeIssue.title}).`
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full liquid-glass-float-pill text-[12.5px] font-medium text-[#111827] dark:text-slate-100 hover:scale-[1.02] transition-transform whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FF853D]" />
              <span>Ask Ops Pilot AI</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={SOFT_PRESS_TAP}
              onClick={() => onOpenCreateModal('ticket')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111318] dark:bg-[#FF6B1A] text-white text-[13px] font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Analyze New Incident</span>
            </motion.button>
          </div>
        </div>

        {/* Why Memory Matters & Business Case Banner */}
        <motion.div
          variants={WORKBENCH_CARD_ITEM}
          className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-2xl liquid-glass-float-subcard p-4 border border-orange-200/60 dark:border-[#FF6B1A]/20"
        >
          <div className="space-y-1 md:pr-4 md:border-r md:border-slate-200/70 dark:md:border-white/[0.08]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#EA580C] dark:text-[#FFA066]">
              Why Memory Matters · Incident Response Agent
            </p>
            <p className="text-[12.5px] text-slate-700 dark:text-slate-200 leading-relaxed">
              Remembers past incidents, their root causes, resolution steps, and which runbooks worked. Learns from post-mortems to suggest faster fixes for similar issues.
            </p>
          </div>
          <div className="space-y-1 md:pl-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Business Case
            </p>
            <p className="text-[12.5px] text-slate-700 dark:text-slate-200 leading-relaxed">
              When production is down, every minute counts. An agent that recalls exactly how similar incidents were resolved before is invaluable.
            </p>
          </div>
        </motion.div>

        {/* Ticket Selector Row */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {issues.map((issue) => {
            const active = issue.key === activeIssue.key;
            return (
              <button
                key={issue.id}
                type="button"
                onClick={() => onSelectIssueKey(issue.key)}
                className={`relative px-3 py-1.5 rounded-full text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[#EA580C] dark:text-[#FFA066]'
                    : 'liquid-glass-float-pill text-neutral-600 dark:text-slate-300 hover:scale-[1.02]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="wb-issue-pill"
                    transition={SOFT_TAB_SPRING}
                    className="absolute inset-0 rounded-full bg-orange-50/95 dark:bg-[#FF6B1A]/20 shadow-xs"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <span className="font-mono">{issue.key}</span>
                  <TicketStatusBadge status={issue.status} compact />
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Ticket Details */}
        <motion.div variants={WORKBENCH_CARD_ITEM}>
        <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeIssue.id}
          {...WORKBENCH_ACTIVE_CARD_MOTION}
          whileHover={FLOAT_CARD_LARGE_HOVER}
          transition={WORKBENCH_CARD_SPRING}
          className="rounded-2xl liquid-glass-float-card p-5 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-700 dark:text-slate-200">
                <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {activeIssue.key}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeIssue.product}</span>
                <span aria-hidden="true">·</span>
                <span>Priority: {activeIssue.priority}</span>
                <span aria-hidden="true">·</span>
                <TicketStatusBadge status={activeIssue.status} prefix="Status:" />
                <span aria-hidden="true">·</span>
                <span>Owner: {activeIssue.assignee}</span>
              </div>
              <h3 className="text-[16px] font-semibold text-[#111827] dark:text-slate-100">
                {activeIssue.title}
              </h3>
              <p className="text-[13.5px] text-neutral-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                {activeIssue.description}
              </p>
            </div>
          </div>

          {/* Incident Memory Recall: Root Cause, Runbook Effectiveness, Post-Mortem Learnings */}
          {(displayRootCause || displayRunbook || displayLearnings.length > 0) && (
            <div className="rounded-xl liquid-glass-float-subcard p-3.5 space-y-2.5 border border-indigo-200/60 dark:border-cyan-400/15">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100 inline-flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FF853D]" />
                  <span>
                    Incident Memory Recall
                    {!activeIssue.rootCause && recalledMatch ? ` (from ${recalledMatch.key})` : ''}
                  </span>
                </h4>
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
                  {typeof displayMttr === 'number' && (
                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                      Historical MTTR: {displayMttr}m
                    </span>
                  )}
                  {displayRunbook && (
                    <span className="text-indigo-700 dark:text-cyan-300 font-semibold">
                      Runbook: {displayRunbook}
                    </span>
                  )}
                </div>
              </div>
              {displayRootCause && (
                <p className="text-[12.5px] text-slate-800 dark:text-slate-200 leading-relaxed">
                  <strong className="font-semibold text-[#111827] dark:text-slate-100">
                    Root Cause:
                  </strong>{' '}
                  {displayRootCause}
                </p>
              )}
              {displayEffectiveness && (
                <p className="text-[12px] text-emerald-700 dark:text-emerald-400">
                  Runbook Effectiveness: {displayEffectiveness}
                </p>
              )}
              {displayLearnings.length > 0 && (
                <div>
                  <p className="text-[11.5px] font-semibold text-[#111827] dark:text-slate-100 mb-1">
                    Post-Mortem Learnings
                  </p>
                  <ul className="list-disc list-inside space-y-0.5 text-[12px] text-slate-700 dark:text-slate-200">
                    {displayLearnings.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Exact Duplicates vs Similar Issues Split */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div>
              <h4 className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100 mb-2">
                Exact Duplicates ({issueAnalysis.exactDuplicates.length})
              </h4>
              {issueAnalysis.exactDuplicates.length === 0 ? (
                <p className="text-[12.5px] text-slate-700 dark:text-slate-200">
                  No exact duplicates found in permitted incident queues.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {issueAnalysis.exactDuplicates.map((match) => (
                    <div
                      key={match.issue.id}
                      className="p-3 rounded-xl liquid-glass-float-subcard"
                    >
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                            {match.issue.key}
                          </span>
                          <TicketStatusBadge status={match.issue.status} compact />
                        </div>
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                          {Math.round(match.score * 100)}% match
                        </span>
                      </div>
                      <p className="text-[13px] font-medium text-[#111827] dark:text-slate-100 mt-1">
                        {match.issue.title}
                      </p>
                      <p className="text-[12px] text-slate-700 dark:text-slate-200 mt-1">
                        {match.reason}
                      </p>
                      {match.issue.resolutionSummary && (
                        <p className="text-[12px] text-emerald-700 dark:text-emerald-400 mt-2">
                          Resolution: {match.issue.resolutionSummary}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100 mb-2">
                Similar Historical Issues ({issueAnalysis.similarIssues.length})
              </h4>
              {issueAnalysis.similarIssues.length === 0 ? (
                <p className="text-[12.5px] text-slate-700 dark:text-slate-200">
                  No related similar tickets detected.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {issueAnalysis.similarIssues.map((match) => (
                    <div
                      key={match.issue.id}
                      className="p-3 rounded-xl liquid-glass-float-subcard"
                    >
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                            {match.issue.key}
                          </span>
                          <TicketStatusBadge status={match.issue.status} compact />
                        </div>
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                          {Math.round(match.score * 100)}% related
                        </span>
                      </div>
                      <p className="text-[13px] font-medium text-[#111827] dark:text-slate-100 mt-1">
                        {match.issue.title}
                      </p>
                      <p className="text-[12px] text-slate-700 dark:text-slate-200 mt-1">
                        {match.reason}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recommended Next Steps & Confluence Docs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div>
              {(() => {
                const checkedMap = issueStepChecks[activeIssue.key] ?? {};
                const totalSteps = issueAnalysis.recommendedSteps.length;
                const doneSteps = issueAnalysis.recommendedSteps.filter(
                  (_, idx) => Boolean(checkedMap[idx])
                ).length;
                const pct =
                  totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0;

                return (
                  <>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h4 className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100">
                        Resolution &amp; Recovery Checklist
                      </h4>
                      <span className="font-mono tabular-nums text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        {doneSteps}/{totalSteps} done
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200/75 dark:bg-white/[0.08] overflow-hidden mb-2.5">
                      <motion.div
                        initial={false}
                        animate={{ width: `${pct}%` }}
                        transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500"
                      />
                    </div>
                    <div className="space-y-2">
                      {issueAnalysis.recommendedSteps.map((step, i) => (
                        <SpringChecklistItem
                          key={`${activeIssue.key}-step-${i}`}
                          id={`incident-check-${activeIssue.key}-${i}`}
                          checked={Boolean(checkedMap[i])}
                          label={step}
                          meta={`Step ${i + 1} of ${totalSteps}`}
                          accent="emerald"
                          onToggle={() => toggleIssueChecklistStep(activeIssue.key, i)}
                        />
                      ))}
                    </div>
                  </>
                );
              })()}
            </div>
            <div>
              <h4 className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100 mb-2">
                Effective Runbooks &amp; Matched Experts
              </h4>
              <div className="space-y-2">
                {issueAnalysis.relatedDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="text-[12.5px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg liquid-glass-float-subcard"
                  >
                    <span className="truncate">
                      <span className="font-mono text-cyan-700 dark:text-cyan-400 mr-1.5">
                        {doc.code}
                      </span>
                      <span className="text-[#111827] dark:text-slate-200 font-medium">
                        {doc.title}
                      </span>
                    </span>
                    <span className="text-[11px] text-slate-700 shrink-0">
                      {formatFreshness(doc.freshnessDays)}
                    </span>
                  </div>
                ))}
                {issueAnalysis.recommendedExperts.slice(0, 2).map((match) => (
                  <div
                    key={match.expert.id}
                    className="flex items-center justify-between gap-2 pt-1.5"
                  >
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-[#111827] dark:text-slate-100">
                        {match.expert.name} ·{' '}
                        <span className="text-slate-700 dark:text-slate-200 font-normal">
                          {match.matchedSignals[0]}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInviteExpert(match.expert, activeIssue.key)}
                      aria-label={`Ask ${match.expert.name} via Expert Connect`}
                      className="px-3 py-1 text-[12px] font-medium rounded-full liquid-glass-float-pill hover:scale-[1.02] whitespace-nowrap"
                    >
                      Ask Teammate
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Service Dependency Context */}
          {issueAnalysis.teamworkGraphContext && (
            <div className="rounded-xl liquid-glass-float-subcard p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100">
                  Service Dependency Context
                </h4>
                <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
                  Recalled across Service Desk · Ops Tracker · Runbooks · Git Repos
                </span>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[12px] text-slate-700 dark:text-slate-200 list-disc list-inside">
                <li>
                  <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">
                    {issueAnalysis.teamworkGraphContext.relatedServiceRequests.length}
                  </strong>{' '}
                  related service{' '}
                  {issueAnalysis.teamworkGraphContext.relatedServiceRequests.length === 1
                    ? 'request'
                    : 'requests'}
                  {issueAnalysis.teamworkGraphContext.relatedServiceRequests.length > 0 && (
                    <span className="font-mono text-[11px] text-indigo-700 dark:text-cyan-300 ml-1">
                      (
                      {issueAnalysis.teamworkGraphContext.relatedServiceRequests
                        .map((i) => i.key)
                        .join(', ')}
                      )
                    </span>
                  )}
                </li>
                <li>
                  <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">
                    {issueAnalysis.teamworkGraphContext.connectedJiraIssues.length}
                  </strong>{' '}
                  connected{' '}
                  {issueAnalysis.teamworkGraphContext.connectedJiraIssues.length === 1
                    ? 'incident'
                    : 'incidents'}
                  {issueAnalysis.teamworkGraphContext.connectedJiraIssues.length > 0 && (
                    <span className="font-mono text-[11px] text-indigo-700 dark:text-cyan-300 ml-1">
                      (
                      {issueAnalysis.teamworkGraphContext.connectedJiraIssues
                        .map((i) => i.key)
                        .join(', ')}
                      )
                    </span>
                  )}
                </li>
                <li>
                  <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">
                    {issueAnalysis.teamworkGraphContext.relevantConfluenceDocs.length}
                  </strong>{' '}
                  effective{' '}
                  {issueAnalysis.teamworkGraphContext.relevantConfluenceDocs.length === 1
                    ? 'runbook'
                    : 'runbooks'}
                  {issueAnalysis.teamworkGraphContext.relevantConfluenceDocs.length > 0 && (
                    <span className="font-mono text-[11px] text-teal-700 dark:text-teal-300 ml-1">
                      (
                      {issueAnalysis.teamworkGraphContext.relevantConfluenceDocs
                        .map((d) => d.code)
                        .join(', ')}
                      )
                    </span>
                  )}
                </li>
                <li>
                  <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">
                    {issueAnalysis.teamworkGraphContext.associatedDevelopers.length}
                  </strong>{' '}
                  associated{' '}
                  {issueAnalysis.teamworkGraphContext.associatedDevelopers.length === 1
                    ? 'engineer'
                    : 'engineers'}
                  {issueAnalysis.teamworkGraphContext.associatedDevelopers.length > 0 && (
                    <span className="text-[11px] text-slate-600 dark:text-slate-300 ml-1">
                      (
                      {issueAnalysis.teamworkGraphContext.associatedDevelopers
                        .map((d) => d.name)
                        .join(', ')}
                      )
                    </span>
                  )}
                </li>
                <li className="sm:col-span-2">
                  <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">
                    {issueAnalysis.teamworkGraphContext.relatedRepositories.length}
                  </strong>{' '}
                  related Git{' '}
                  {issueAnalysis.teamworkGraphContext.relatedRepositories.length === 1
                    ? 'repository'
                    : 'repositories'}
                  {issueAnalysis.teamworkGraphContext.relatedRepositories.length > 0 && (
                    <span className="font-mono text-[11px] text-sky-700 dark:text-sky-300 ml-1">
                      (
                      {issueAnalysis.teamworkGraphContext.relatedRepositories
                        .map((r) => `${r.repository} · PR #${r.prNumbers.join(', #')}`)
                        .join('; ')}
                      )
                    </span>
                  )}
                </li>
              </ul>
            </div>
          )}

          {/* Human Confirmation Guardrail Footer */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[12px] text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{issueAnalysis.confirmationRequiredNote}</span>
            </p>
            <div className="flex items-center gap-2">
              {activeIssue.status !== 'Resolved' && (
                <button
                  type="button"
                  onClick={() => onConfirmResolveIssue(activeIssue.key)}
                  className="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-medium transition-colors whitespace-nowrap"
                >
                  Confirm & Mark Resolved
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenKnowledgeCapture(activeIssue.key)}
                aria-label={`Save post-mortem for ${activeIssue.key} to Runbooks`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass-float-pill text-[#111827] dark:text-slate-100 hover:scale-[1.02] text-[12.5px] font-medium transition-all whitespace-nowrap"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>Save Post-Mortem</span>
              </button>
            </div>
          </div>
        </motion.div>
        </AnimatePresence>
        </motion.div>

        {/* Interactive Incident & Issue Analyst Chart */}
        <motion.div variants={WORKBENCH_CARD_ITEM}>
          <JiraAnalystChart
            issues={issues}
            activeIssueKey={activeIssue.key}
            onSelectIssueKey={onSelectIssueKey}
          />
        </motion.div>

        {/* Linked Video Walkthrough for Active Issue */}
        {(() => {
          const issueVideo = permittedVideos.find(
            (v) => v.linkedIssueKey === activeIssue.key
          );
          return (
            <motion.section variants={WORKBENCH_CARD_ITEM} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[14px] font-semibold text-[#111827] dark:text-slate-100">
                    Resolution Video Walkthrough
                  </h3>
                  <p className="text-[12px] text-slate-700 dark:text-slate-200">
                    Indexed debugging walkthrough linked to {activeIssue.key} and prior post-mortem history.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenVideoRecorder(activeIssue.key)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass-float-pill text-[#111827] dark:text-slate-100 hover:scale-[1.02] text-[12px] font-medium whitespace-nowrap"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>Record Walkthrough</span>
                </button>
              </div>
              {issueVideo ? (
                <VideoBriefingPlayer
                  video={issueVideo}
                  onAskRovo={onAskRovo}
                  onJumpToRef={onJumpToRef}
                />
              ) : (
                <motion.div
                  whileHover={FLOAT_CARD_HOVER}
                  transition={FLOAT_CARD_SPRING}
                  className="p-4 rounded-2xl liquid-glass-float-card text-[12.5px] text-slate-700 dark:text-slate-200"
                >
                  No video walkthrough linked to <span className="font-mono">{activeIssue.key}</span> yet. Record one above to share troubleshooting steps visually.
                </motion.div>
              )}
            </motion.section>
          );
        })()}

        {/* Live Forge Backend Resolver Runner */}
        <motion.div variants={WORKBENCH_CARD_ITEM}>
          <ForgeIssueRunner
            activeIssueKey={activeIssue.key}
            activeIssueSummary={activeIssue.title}
            activeIssueDescription={activeIssue.description}
            activeIssueTags={activeIssue.tags}
            authToken={authToken}
          />
        </motion.div>
      </motion.div>
    );
  }

  if (kind === 'expert-connect') {
    return (
      <motion.div
        key="wb-expert-connect"
        variants={WORKBENCH_STAGGER_CONTAINER}
        initial="hidden"
        animate="visible"
        className="flex-1 overflow-y-auto workspace-scroll px-6 py-5 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold text-[#111827] dark:text-slate-100">
              Expert Connect · Find the Right Teammate
            </h2>
            <p className="text-[13px] text-slate-700 dark:text-slate-200 mt-0.5">
              Connects engineers through shared expertise using resolved incidents and operational runbooks. Current ticket owners stay the same.
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative flex-1 min-w-[220px]">
              <span className="sr-only">Search expertise, technologies, or incident history</span>
              <Search className="w-4 h-4 text-slate-700 absolute left-3 top-2.5 z-10" />
              <input
                type="search"
                value={expertQuery}
                onChange={(e) => setExpertQuery(e.target.value)}
                placeholder={
                  workspaceTrack === 'business'
                    ? 'Enter a topic (e.g. enterprise renewal, GDPR DPA, admissions)...'
                    : 'Enter a topic (e.g. student portal password reset, PostgreSQL, Okta)...'
                }
                className="w-full h-9 pl-9 pr-3 rounded-full liquid-glass-float-input text-[13px] text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/35"
              />
            </label>
            {workspaceTrack === 'executive' && (
              <div className="inline-flex p-0.5 rounded-full liquid-glass-float-pill">
                {(
                  [
                    { id: 'all', label: 'All Teams' },
                    { id: 'software', label: 'Software Teams' },
                    { id: 'business', label: 'Business Teams' },
                  ] as const
                ).map((opt) => {
                  const active = effectiveTeamFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTeamFilter(opt.id)}
                      className={`relative px-3 py-1 text-[12px] font-medium rounded-full transition-colors duration-200 whitespace-nowrap ${
                        active
                          ? 'text-[#111827] dark:text-slate-100'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="expert-team-filter-pill"
                          transition={SOFT_TAB_SPRING}
                          className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2536] shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Clickable Topic Presets */}
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className="text-slate-700 dark:text-slate-200 mr-1">Topics:</span>
            {suggestedExpertTopics.map((topic) => {
              const active = expertQuery.toLowerCase() === topic.toLowerCase();
              return (
                <button
                  key={topic}
                  type="button"
                  onClick={() => setExpertQuery(active ? '' : topic)}
                  className={`px-2.5 py-1 rounded-full text-[12px] transition-all whitespace-nowrap ${
                    active
                      ? 'bg-orange-50/90 dark:bg-[#FF6B1A]/20 text-[#EA580C] dark:text-[#FFA066] font-medium shadow-xs'
                      : 'liquid-glass-float-pill text-neutral-600 dark:text-slate-300 hover:scale-[1.02]'
                  }`}
                >
                  {topic}
                </button>
              );
            })}
          </div>
        </div>

        {rankedExperts.length === 0 ? (
          <motion.div
            variants={WORKBENCH_CARD_ITEM}
            whileHover={FLOAT_CARD_HOVER}
            transition={FLOAT_CARD_SPRING}
            className="p-8 rounded-2xl liquid-glass-float-card text-center space-y-2"
          >
            <p className="text-[14px] font-medium text-[#111827] dark:text-slate-100">
              No incident or runbook contributors matched "{expertQuery}"
            </p>
            <p className="text-[12.5px] text-slate-700 dark:text-slate-200 max-w-md mx-auto">
              Try a broader topic within your active department permission scopes.
            </p>
            <button
              type="button"
              onClick={() => {
                setExpertQuery('');
                setTeamFilter(
                  workspaceTrack === 'software'
                    ? 'software'
                    : workspaceTrack === 'business'
                      ? 'business'
                      : 'all'
                );
              }}
              className="mt-1 px-3 py-1.5 rounded-full bg-[#111318] dark:bg-[#FF6B1A] text-white text-[12.5px] font-medium hover:opacity-90"
            >
              Reset Search
            </button>
          </motion.div>
        ) : (
          <motion.div
            variants={WORKBENCH_STAGGER_CONTAINER}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            {rankedExperts.map(({ expert, breakdown }, index) => (
              <motion.div
                key={expert.id}
                variants={WORKBENCH_CARD_ITEM}
                whileHover={FLOAT_CARD_HOVER}
                transition={FLOAT_CARD_SPRING}
                className="p-4 rounded-2xl liquid-glass-float-card flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-10 h-10 rounded-full text-white text-[13px] font-semibold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: expert.accentColor }}
                      >
                        {expert.initials}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[14px] font-semibold text-[#111827] dark:text-slate-100 truncate">
                          #{index + 1} · {expert.name}
                        </h3>
                        <p className="text-[12px] text-slate-700 dark:text-slate-200 truncate">
                          {expert.role} · {expert.department}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[12px] font-mono tabular-nums font-semibold text-indigo-600 dark:text-cyan-400">
                        Score {breakdown.weightedScore.toFixed(1)}
                      </p>
                      <p className="text-[11px] text-slate-700 dark:text-slate-200">
                        {expert.availability}
                      </p>
                    </div>
                  </div>

                  {/* Frequency Contribution Breakdown */}
                  <div className="grid grid-cols-3 gap-2 px-3 py-2 rounded-xl liquid-glass-float-subcard text-[11.5px]">
                    <div>
                      <span className="text-slate-700 dark:text-slate-200 block">
                        Incidents Resolved
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#111827] dark:text-slate-100">
                        {breakdown.resolvedTickets.length}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-700 dark:text-slate-200 block">
                        Active / Reported
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#111827] dark:text-slate-100">
                        {breakdown.activeTickets.length + breakdown.reportedTickets.length}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-700 dark:text-slate-200 block">
                        Runbooks Authored
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#111827] dark:text-slate-100">
                        {breakdown.authoredDocs.length}
                      </span>
                    </div>
                  </div>

                  <p className="text-[12.5px] text-neutral-600 dark:text-slate-300 leading-relaxed">
                    {expert.contributionsSummary}
                  </p>

                  <div className="text-[12px] text-slate-700 dark:text-slate-200 space-y-1">
                    {expert.resolvedIssueKeys.length > 0 && (
                      <p>
                        <strong className="font-medium text-[#111827] dark:text-slate-200">
                          Matched incident history:
                        </strong>{' '}
                        <span className="font-mono">{expert.resolvedIssueKeys.join(', ')}</span>
                      </p>
                    )}
                    {breakdown.authoredDocs.length > 0 && (
                      <p>
                        <strong className="font-medium text-[#111827] dark:text-slate-200">
                          Authored runbooks:
                        </strong>{' '}
                        <span className="font-mono">
                          {breakdown.authoredDocs.map((d) => d.code).join(', ')}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-[11.5px] text-slate-700 dark:text-slate-200">
                    Advice only · Owner stays unchanged
                  </span>
                  <button
                    type="button"
                    onClick={() => onInviteExpert(expert, expertQuery || expert.expertiseAreas[0])}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111318] dark:bg-[#FF6B1A] text-white text-[12px] font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Ask for Advice</span>
                  </button>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}

        {/* Live Forge ExpertConnect Jira + Confluence Scanner */}
        <motion.div variants={WORKBENCH_CARD_ITEM}>
          <ForgeExpertRunner
            topicQuery={expertQuery}
            authToken={authToken}
            workspaceTrack={workspaceTrack}
          />
        </motion.div>
      </motion.div>
    );
  }

  if (kind === 'context-bridge') {
    const activeHandover =
      handovers.find((h) => h.id === selectedHandoverId) ?? handovers[0] ?? null;
    if (!activeHandover) {
      return (
        <div className="flex-1 overflow-y-auto workspace-scroll px-6 py-8">
          <motion.div
            {...WORKBENCH_ACTIVE_CARD_MOTION}
            whileHover={FLOAT_CARD_HOVER}
            transition={WORKBENCH_CARD_SPRING}
            className="p-6 rounded-2xl liquid-glass-float-card text-center"
          >
            <p className="text-[13.5px] font-medium text-[#111827] dark:text-slate-100">
              No shift handovers available for your team right now.
            </p>
          </motion.div>
        </div>
      );
    }
    const readiness = computeHandoverReadiness(activeHandover);

    return (
      <motion.div
        key="wb-context-bridge"
        variants={WORKBENCH_STAGGER_CONTAINER}
        initial="hidden"
        animate="visible"
        className="flex-1 overflow-y-auto workspace-scroll px-6 py-5 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold text-[#111827] dark:text-slate-100">
              Shift &amp; Ownership Handovers
            </h2>
            <p className="text-[13px] text-slate-700 dark:text-slate-200 mt-0.5">
              Preserves full operational context across handovers, including history, architecture decisions, blockers, and next steps.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenCreateModal('handover')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111318] dark:bg-[#FF6B1A] text-white text-[13px] font-medium hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Handover Package</span>
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {handovers.map((ho) => {
            const active = ho.id === activeHandover.id;
            return (
              <button
                key={ho.id}
                type="button"
                onClick={() => onSelectHandoverId(ho.id)}
                className={`relative px-3 py-1.5 rounded-full text-[12.5px] font-medium whitespace-nowrap transition-colors shrink-0 ${
                  active
                    ? 'text-[#EA580C] dark:text-[#FFA066]'
                    : 'liquid-glass-float-pill text-neutral-600 dark:text-slate-300 hover:scale-[1.02]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="wb-handover-pill"
                    transition={SOFT_TAB_SPRING}
                    className="absolute inset-0 rounded-full bg-orange-50/95 dark:bg-[#FF6B1A]/20 shadow-xs"
                  />
                )}
                <span className="relative z-10">
                  <span className="font-mono">{ho.projectKey}</span> · {ho.incomingOwner}
                </span>
              </button>
            );
          })}
        </div>

        <motion.div variants={WORKBENCH_CARD_ITEM}>
        <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeHandover.id}
          {...WORKBENCH_ACTIVE_CARD_MOTION}
          whileHover={FLOAT_CARD_LARGE_HOVER}
          transition={WORKBENCH_CARD_SPRING}
          className="rounded-2xl liquid-glass-float-card p-5 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[12px] text-slate-700 dark:text-slate-200">
                <span className="font-mono font-semibold text-orange-600 dark:text-orange-400">
                  {activeHandover.projectKey}
                </span>{' '}
                · {activeHandover.department} · Deadline: {activeHandover.deadline}
              </p>
              <h3 className="text-[16px] font-semibold text-[#111827] dark:text-slate-100 mt-1">
                {activeHandover.title}
              </h3>
              <p className="text-[13px] text-neutral-600 dark:text-slate-300 mt-1">
                {activeHandover.outgoingOwner} →{' '}
                <strong className="font-semibold text-[#111827] dark:text-slate-100">
                  {activeHandover.incomingOwner}
                </strong>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[12px] text-slate-700 dark:text-slate-200">Readiness</p>
              <p className="text-[20px] font-bold font-mono tabular-nums text-[#111827] dark:text-slate-100">
                {readiness.percent}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
            <div className="space-y-3">
              <div>
                <h4 className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100">
                  Project Background
                </h4>
                <p className="text-[13px] text-neutral-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {activeHandover.background}
                </p>
              </div>
              <div>
                <h4 className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100">
                  Current Status
                </h4>
                <p className="text-[13px] text-neutral-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {activeHandover.currentStatus}
                </p>
              </div>
              <div>
                <h4 className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100">
                  Completed Work
                </h4>
                <ul className="mt-1.5 space-y-1 text-[13px] text-neutral-600 dark:text-slate-300 list-disc list-inside">
                  {activeHandover.completedWork.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100 mb-2">
                  Pending Handover Checklist ({readiness.completedCount}/{readiness.totalCount})
                </h4>
                <div className="space-y-2">
                  {activeHandover.pendingItems.map((item) => (
                    <SpringChecklistItem
                      key={item.id}
                      id={`handover-check-${activeHandover.id}-${item.id}`}
                      checked={item.completed}
                      label={item.label}
                      meta={`${item.owner} · Due ${item.dueDate}`}
                      accent="indigo"
                      onToggle={() => onToggleHandoverItem(activeHandover.id, item.id)}
                    />
                  ))}
                </div>
              </div>

              {activeHandover.blockers.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50/75 dark:bg-amber-950/35 shadow-xs">
                  <h4 className="text-[12px] font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Blockers & Dependencies</span>
                  </h4>
                  <ul className="mt-1 space-y-1 text-[12.5px] text-amber-800 dark:text-amber-200/90">
                    {activeHandover.blockers.map((blocker, idx) => (
                      <li key={idx}>{blocker}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="text-[12px] text-slate-700 dark:text-slate-200 space-y-1 pt-2">
                <p>
                  <strong className="font-medium text-[#111827] dark:text-slate-200">
                    Linked Incidents &amp; Tasks:
                  </strong>{' '}
                  <span className="font-mono">{activeHandover.linkedIssueKeys.join(', ')}</span>
                </p>
                <p>
                  <strong className="font-medium text-[#111827] dark:text-slate-200">
                    Linked Decisions:
                  </strong>{' '}
                  <span className="font-mono">{activeHandover.linkedDecisionIds.join(', ')}</span>
                </p>
              </div>
            </div>
          </div>
        </motion.div>
        </AnimatePresence>
        </motion.div>

        {/* Handover Video Walkthrough */}
        {(() => {
          const handoverVideo = permittedVideos.find(
            (v) => v.linkedHandoverId === activeHandover.id
          );
          return (
            <motion.section variants={WORKBENCH_CARD_ITEM} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[14px] font-semibold text-[#111827] dark:text-slate-100">
                    Handover Video Walkthrough
                  </h3>
                  <p className="text-[12px] text-slate-700 dark:text-slate-200">
                    Async video briefing recorded by the outgoing owner for {activeHandover.incomingOwner}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenVideoRecorder(activeHandover.projectKey)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass-float-pill text-[#111827] dark:text-slate-100 hover:scale-[1.02] text-[12px] font-medium whitespace-nowrap"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>Record Handover Video</span>
                </button>
              </div>
              {handoverVideo ? (
                <VideoBriefingPlayer
                  video={handoverVideo}
                  onAskRovo={onAskRovo}
                  onJumpToRef={onJumpToRef}
                />
              ) : (
                <motion.div
                  whileHover={FLOAT_CARD_HOVER}
                  transition={FLOAT_CARD_SPRING}
                  className="p-4 rounded-2xl liquid-glass-float-card text-[12.5px] text-slate-700 dark:text-slate-200"
                >
                  No video attached to <span className="font-mono">{activeHandover.projectKey}</span> yet. Record a short handover briefing to capture nuance beyond text checklists.
                </motion.div>
              )}
            </motion.section>
          );
        })()}
      </motion.div>
    );
  }

  if (kind === 'decision-memory') {
    return (
      <motion.div
        key="wb-decision-memory"
        variants={WORKBENCH_STAGGER_CONTAINER}
        initial="hidden"
        animate="visible"
        className="flex-1 overflow-y-auto workspace-scroll px-6 py-5 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold text-[#111827] dark:text-slate-100">
              Architecture Decision Log
            </h2>
            <p className="text-[13px] text-slate-700 dark:text-slate-200 mt-0.5">
              Makes engineering and architectural decisions searchable and traceable, showing rationale, approvers, and current validity.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              whileTap={SOFT_PRESS_TAP}
              onClick={() => onOpenCreateModal('meeting-timer')}
              aria-label="Open meeting timer for a decision"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full liquid-glass-float-pill text-[12.5px] font-medium text-[#EA580C] dark:text-[#FFA066] hover:scale-[1.02] transition-transform whitespace-nowrap shrink-0"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Timer</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={SOFT_PRESS_TAP}
              onClick={() => onOpenCreateModal('decision')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111318] dark:bg-[#FF6B1A] text-white text-[13px] font-medium hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Save Decision</span>
            </motion.button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="relative flex-1 min-w-[220px]">
            <span className="sr-only">Search architecture decision records</span>
            <Search className="w-4 h-4 text-slate-700 absolute left-3 top-2.5 z-10" />
            <input
              type="search"
              value={decisionQuery}
              onChange={(e) => setDecisionQuery(e.target.value)}
              placeholder="Search decisions (e.g. PostgreSQL, Ops Pilot AI, Brand, FinOps)..."
              className="w-full h-9 pl-9 pr-3 rounded-full liquid-glass-float-input text-[13px] text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/35"
            />
          </label>
          <div className="inline-flex p-0.5 rounded-full liquid-glass-float-pill">
            {(['All', 'Valid', 'Superseded'] as const).map((status) => {
              const active = decisionStatus === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setDecisionStatus(status)}
                  className={`relative px-3 py-1 text-[12px] font-medium rounded-full transition-colors duration-200 whitespace-nowrap ${
                    active
                      ? 'text-[#111827] dark:text-slate-100'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="decision-status-pill"
                      transition={SOFT_TAB_SPRING}
                      className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2536] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{status}</span>
                </button>
              );
            })}
          </div>
        </div>

        {filteredDecisions.length === 0 ? (
          <motion.div
            variants={WORKBENCH_CARD_ITEM}
            whileHover={FLOAT_CARD_HOVER}
            transition={FLOAT_CARD_SPRING}
            className="p-8 rounded-2xl liquid-glass-float-card text-center"
          >
            <p className="text-[13.5px] text-slate-700 dark:text-slate-200">
              No matching decisions found within your permitted departments.
            </p>
          </motion.div>
        ) : (
          <motion.div
            variants={WORKBENCH_STAGGER_CONTAINER}
            initial="hidden"
            animate="visible"
            className="space-y-3.5"
          >
            {filteredDecisions.map((decision) => (
              <motion.article
                key={decision.id}
                variants={WORKBENCH_CARD_ITEM}
                whileHover={FLOAT_CARD_HOVER}
                transition={FLOAT_CARD_SPRING}
                className="p-4 rounded-2xl liquid-glass-float-card space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-700 dark:text-slate-200">
                    <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                      {decision.code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-medium ${
                        decision.status === 'Valid'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {decision.status}
                      {decision.supersededByCode ? ` by ${decision.supersededByCode}` : ''}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{decision.decidedAt}</span>
                    <span aria-hidden="true">·</span>
                    <span>{decision.department}</span>
                  </div>
                  {decision.status === 'Valid' && (
                    <button
                      type="button"
                      onClick={() => onSupersedeDecision(decision.id)}
                      className="text-[12px] font-medium text-slate-700 hover:text-[#111827] dark:text-slate-200 dark:hover:text-slate-100 underline-offset-2 hover:underline"
                    >
                      Mark Superseded
                    </button>
                  )}
                </div>

                <h3 className="text-[15px] font-semibold text-[#111827] dark:text-slate-100">
                  {decision.title}
                </h3>

                <p className="text-[13px] text-neutral-700 dark:text-slate-300 leading-relaxed">
                  <strong className="font-medium text-[#111827] dark:text-slate-100">
                    Decision:
                  </strong>{' '}
                  {decision.decisionSummary}
                </p>

                <p className="text-[13px] text-neutral-600 dark:text-slate-300 leading-relaxed">
                  <strong className="font-medium text-[#111827] dark:text-slate-100">
                    Why:
                  </strong>{' '}
                  {decision.rationale}
                </p>

                {decision.supersedeReason && (
                  <p className="text-[12.5px] text-amber-800 dark:text-amber-300">
                    Superseded note: {decision.supersedeReason}
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-700 dark:text-slate-200">
                  <span>Approved by {decision.approver} · Affects {decision.affectedScope}</span>
                  <div className="flex items-center gap-3">
                    {permittedVideos.some((v) => v.linkedDecisionCode === decision.code) && (
                      <button
                        type="button"
                        onClick={() => {
                          const linkedVid = permittedVideos.find(
                            (v) => v.linkedDecisionCode === decision.code
                          );
                          if (linkedVid) {
                            onSelectVideoId(linkedVid.id);
                            onJumpToRef(linkedVid.code);
                          }
                        }}
                        className="inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-cyan-400 hover:underline whitespace-nowrap"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Watch Video</span>
                      </button>
                    )}
                    <span className="font-mono text-[11.5px]">
                      Sources: {decision.supportingSources.map((s) => `${s.sourceType} ${s.ref}`).join(' · ')}
                    </span>
                  </div>
                </div>
              </motion.article>
            ))}
          </motion.div>
        )}
      </motion.div>
    );
  }

  if (kind === 'video-briefings') {
    const activeVideo =
      permittedVideos.find((v) => v.id === selectedVideoId) ?? permittedVideos[0];

    return (
      <motion.div
        key="wb-video-briefings"
        variants={WORKBENCH_STAGGER_CONTAINER}
        initial="hidden"
        animate="visible"
        className="flex-1 overflow-y-auto workspace-scroll px-6 py-5 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold text-[#111827] dark:text-slate-100">
              Video Briefings &amp; Incident Walkthroughs
            </h2>
            <p className="text-[13px] text-slate-700 dark:text-slate-200 mt-0.5">
              Watch chapter-indexed debugging videos, shift handover walkthroughs, and record new briefings directly in your workspace.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenVideoRecorder(activeIssue?.key)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111318] dark:bg-[#FF6B1A] text-white text-[13px] font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Video className="w-4 h-4" />
            <span>Record Video Briefing</span>
          </button>
        </div>

        {activeVideo && (
          <motion.div variants={WORKBENCH_CARD_ITEM}>
            <VideoBriefingPlayer
              video={activeVideo}
              onAskRovo={onAskRovo}
              onJumpToRef={onJumpToRef}
            />
          </motion.div>
        )}

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[14px] font-semibold text-[#111827] dark:text-slate-100">
              Indexed Organizational Videos ({filteredVideos.length})
            </h3>
            <label className="relative w-full sm:w-72">
              <span className="sr-only">Filter video briefings</span>
              <Search className="w-3.5 h-3.5 text-slate-700 absolute left-3 top-2.5 z-10" />
              <input
                type="search"
                value={videoQuery}
                onChange={(e) => setVideoQuery(e.target.value)}
                placeholder="Filter by speaker, issue, or ADR..."
                className="w-full h-8.5 pl-8.5 pr-3 rounded-full liquid-glass-float-input text-[12.5px] text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/35"
              />
            </label>
          </div>

          {filteredVideos.length === 0 ? (
            <motion.div
              variants={WORKBENCH_CARD_ITEM}
              whileHover={FLOAT_CARD_HOVER}
              transition={FLOAT_CARD_SPRING}
              className="p-8 rounded-2xl liquid-glass-float-card text-center"
            >
              <p className="text-[13px] text-slate-700 dark:text-slate-200">
                No permitted video briefings matched "{videoQuery}".
              </p>
            </motion.div>
          ) : (
            <motion.div
              variants={WORKBENCH_STAGGER_CONTAINER}
              initial="hidden"
              animate="visible"
              className="grid grid-cols-1 md:grid-cols-2 gap-3.5"
            >
              {filteredVideos.map((vid) => {
                const isSelected = activeVideo?.id === vid.id;
                return (
                  <motion.button
                    key={vid.id}
                    type="button"
                    variants={WORKBENCH_CARD_ITEM}
                    onClick={() => onSelectVideoId(vid.id)}
                    whileHover={FLOAT_CARD_INTERACTIVE_HOVER}
                    whileTap={FLOAT_CARD_TAP}
                    transition={FLOAT_CARD_SPRING}
                    className={`text-left p-4 rounded-2xl transition-colors space-y-2 ${
                      isSelected
                        ? 'workbench-card-selected bg-orange-50/85 dark:bg-[#FF6B1A]/20 shadow-md'
                        : 'liquid-glass-float-card'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11.5px] text-slate-700 dark:text-slate-200">
                      <span className="font-mono font-semibold text-[#EA580C] dark:text-[#FF853D]">
                        {vid.code} · {vid.source}
                      </span>
                      <span className="font-mono tabular-nums">
                        {Math.floor(vid.durationSec / 60)}:
                        {(vid.durationSec % 60).toString().padStart(2, '0')}
                      </span>
                    </div>
                    <h4 className="text-[13.5px] font-semibold text-[#111827] dark:text-slate-100 line-clamp-2">
                      {vid.title}
                    </h4>
                    <p className="text-[12px] text-neutral-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                      {vid.summary}
                    </p>
                    <div className="flex items-center justify-between pt-1.5 text-[11.5px] text-slate-700 dark:text-slate-200">
                      <span>
                        {vid.speaker} · {vid.department}
                      </span>
                      <span className="font-mono text-[#111827] dark:text-slate-200">
                        {vid.linkedIssueKey ?? vid.linkedDecisionCode ?? vid.department}
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </motion.div>
          )}
        </div>
      </motion.div>
    );
  }

  // KnowledgeFlow & Knowledge Capture Workbench
  return (
    <motion.div
      key="wb-knowledge-flow"
      variants={WORKBENCH_STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="flex-1 overflow-y-auto workspace-scroll px-6 py-5 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold text-[#111827] dark:text-slate-100">
            Runbooks &amp; Post-Mortems
          </h2>
          <p className="text-[13px] text-slate-700 dark:text-slate-200 mt-0.5">
            Connects engineers with verified operational runbooks, post-mortem write-ups, past incident fixes, and architecture decisions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenDocumentAnalyzer && (
            <button
              type="button"
              onClick={onOpenDocumentAnalyzer}
              aria-label="Analyze PDF, Word, Excel, or PowerPoint file"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full liquid-glass-float-pill text-[13px] font-medium text-[#111827] dark:text-slate-100 hover:scale-[1.02] whitespace-nowrap"
            >
              <FileText className="w-4 h-4 text-indigo-600 dark:text-cyan-400" />
              <span>Analyze Docs &amp; Files</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenKnowledgeCapture(activeIssue?.key ?? '')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#111318] dark:bg-[#FF6B1A] text-white text-[13px] font-medium hover:opacity-90 whitespace-nowrap"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>Publish Runbook / Post-Mortem</span>
          </button>
        </div>
      </div>

      <label className="relative block">
        <span className="sr-only">Search runbooks and post-mortems in plain language</span>
        <Search className="w-4 h-4 text-slate-700 absolute left-3.5 top-3 z-10" />
        <input
          type="search"
          value={kfQuery}
          onChange={(e) => setKfQuery(e.target.value)}
          placeholder='Search runbooks & post-mortems (e.g. "Show me the previous solution for authentication failure")...'
          className="w-full h-10 pl-10 pr-4 rounded-full liquid-glass-float-input text-[13.5px] text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/35"
        />
      </label>

      <motion.div
        variants={WORKBENCH_STAGGER_CONTAINER}
        initial="hidden"
        animate="visible"
        className="space-y-3"
      >
        {knowledgeResults.length === 0 ? (
          <motion.div
            variants={WORKBENCH_CARD_ITEM}
            whileHover={FLOAT_CARD_HOVER}
            transition={FLOAT_CARD_SPRING}
            className="p-8 rounded-2xl liquid-glass-float-card text-center"
          >
            <p className="text-[13.5px] text-slate-700 dark:text-slate-200">
              No permitted knowledge sources matched "{kfQuery}".
            </p>
          </motion.div>
        ) : (
          knowledgeResults.map((result) => (
            <motion.article
              key={result.id}
              variants={WORKBENCH_CARD_ITEM}
              whileHover={FLOAT_CARD_HOVER}
              transition={FLOAT_CARD_SPRING}
              className="p-4 rounded-2xl liquid-glass-float-card space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-700 dark:text-slate-200">
                <span className="inline-flex items-center gap-1.5">
                  {result.sourceType === 'Decision Memory' ? (
                    <GitBranch className="w-3.5 h-3.5 text-rose-500" />
                  ) : result.sourceType === 'Confluence' ? (
                    <BookOpen className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  )}
                  <span className="font-mono font-medium text-[#111827] dark:text-slate-200">
                    {result.sourceRef}
                  </span>
                </span>
                <span>{result.freshnessLabel}</span>
              </div>
              <h3 className="text-[14.5px] font-semibold text-[#111827] dark:text-slate-100">
                {result.title}
              </h3>
              <p className="text-[13px] text-neutral-600 dark:text-slate-300 leading-relaxed">
                {result.summary}
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="text-slate-700 dark:text-slate-200">
                  Relevance: {result.relevanceExplanation}
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                  <Check className="w-3.5 h-3.5" />
                  <span>{result.accessVerifiedLabel}</span>
                </span>
              </div>
            </motion.article>
          ))
        )}
      </motion.div>
    </motion.div>
  );
}
