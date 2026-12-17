import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronsRight,
  Clock,
  FileCheck2,
  Filter,
  GitBranch,
  GitPullRequest,
  Network,
  Play,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  Users,
  Video,
  Zap,
} from 'lucide-react';
import type {
  AutomationRoutine,
  BitbucketPullRequest,
  BusinessSlaRecord,
  ColleagueExpert,
  ContextBridgeHandover,
  DecisionRecord,
  JiraIssue,
  KnowledgeDocument,
  VideoBriefing,
  WorkspaceThread,
  WorkspaceTrack,
} from '../types/campuspilot';
import { computeHandoverReadiness, formatFreshness } from '../engine/intelligence';
import {
  canAccessBusinessSlas,
  canAccessPullRequests,
  canExportExecutiveBrief,
} from '../engine/rbac';
import { MiniJiraAnalystChart } from './JiraAnalystChart';
import {
  StackedDeckCard,
  type DeckPriorityTone,
  type StackedDeckItem,
} from './StackedDeckCard';
import { TicketStatusBadge } from './TicketStatusBadge';
import {
  FLOAT_CARD_INTERACTIVE_HOVER,
  FLOAT_CARD_LARGE_HOVER,
  FLOAT_CARD_SPRING,
  SOFT_DRAWER_TRANSITION,
  SOFT_TAB_SPRING,
  SOFT_VIEW_TRANSITION,
} from './liquidGlassMotion';

interface RightContextPanelProps {
  activeThread: WorkspaceThread;
  workspaceTrack?: WorkspaceTrack;
  issues: JiraIssue[];
  docs: KnowledgeDocument[];
  decisions: DecisionRecord[];
  experts: ColleagueExpert[];
  handovers: ContextBridgeHandover[];
  videos: VideoBriefing[];
  pullRequests: BitbucketPullRequest[];
  selectedPrId?: string;
  slas: BusinessSlaRecord[];
  routines: AutomationRoutine[];
  onToggleRoutine: (routineId: string) => void;
  onAddRoutine: (title: string, schedule: string) => void;
  onCollapse: () => void;
  onOpenSettings: () => void;
  onInspectIssue: (issueKey: string) => void;
  onInspectPr?: (prId: string) => void;
  onInspectDecision: (decisionCode: string) => void;
  onInspectHandover: (handoverId: string) => void;
  onInspectVideo: (videoId: string) => void;
  onOpenVideoRecorder: (defaultRef?: string) => void;
  onOpenBusinessBrief?: () => void;
  onInviteExpert: (expert: ColleagueExpert) => void;
  onOpenKnowledgeCapture: (issueKey: string) => void;
}

export function RightContextPanel({
  activeThread,
  workspaceTrack = 'software',
  issues,
  docs,
  decisions,
  experts,
  handovers,
  videos,
  pullRequests,
  selectedPrId,
  slas,
  routines,
  onToggleRoutine,
  onAddRoutine,
  onCollapse,
  onOpenSettings,
  onInspectIssue,
  onInspectPr,
  onInspectDecision,
  onInspectHandover,
  onInspectVideo,
  onOpenVideoRecorder,
  onOpenBusinessBrief,
  onInviteExpert,
  onOpenKnowledgeCapture,
}: RightContextPanelProps) {
  const showBusinessSlas = canAccessBusinessSlas(workspaceTrack) && slas.length > 0;
  const showPullRequests = canAccessPullRequests(workspaceTrack);
  const allowExecutiveBrief = canExportExecutiveBrief(workspaceTrack);
  const [activeTab, setActiveTab] = useState<'context' | 'routines'>('context');
  const [contextCardExpanded, setContextCardExpanded] = useState(false);
  const [metricPriorityFilter, setMetricPriorityFilter] = useState<
    'All' | JiraIssue['priority']
  >('All');
  const [metricAssigneeFilter, setMetricAssigneeFilter] = useState<string>('All');
  const [metricSortBy, setMetricSortBy] = useState<'priority' | 'assignee'>('priority');
  const [metricSortDir, setMetricSortDir] = useState<'desc' | 'asc'>('desc');
  const [addingRoutine, setAddingRoutine] = useState(false);
  const [routineTitle, setRoutineTitle] = useState('');
  const [routineSchedule, setRoutineSchedule] = useState('Every day at 9:30 AM');
  const [routineError, setRoutineError] = useState('');

  const availableAssignees = useMemo(
    () =>
      Array.from(new Set(issues.map((i) => i.assignee).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [issues]
  );

  const effectiveAssigneeFilter =
    metricAssigneeFilter === 'All' || availableAssignees.includes(metricAssigneeFilter)
      ? metricAssigneeFilter
      : 'All';

  const filteredSortedMetricIssues = useMemo(() => {
    const priorityRank: Record<JiraIssue['priority'], number> = {
      Critical: 4,
      High: 3,
      Medium: 2,
      Low: 1,
    };

    const filtered = issues.filter((issue) => {
      if (metricPriorityFilter !== 'All' && issue.priority !== metricPriorityFilter) {
        return false;
      }
      if (effectiveAssigneeFilter !== 'All' && issue.assignee !== effectiveAssigneeFilter) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (metricSortBy === 'priority') {
        cmp = priorityRank[a.priority] - priorityRank[b.priority];
        if (cmp === 0) cmp = a.assignee.localeCompare(b.assignee);
      } else {
        cmp = a.assignee.localeCompare(b.assignee);
        if (cmp === 0) cmp = priorityRank[b.priority] - priorityRank[a.priority];
      }
      return metricSortDir === 'desc' ? -cmp : cmp;
    });
  }, [
    issues,
    metricPriorityFilter,
    effectiveAssigneeFilter,
    metricSortBy,
    metricSortDir,
  ]);

  const hasActiveMetricFilter =
    metricPriorityFilter !== 'All' || effectiveAssigneeFilter !== 'All';

  const featuredIssue =
    issues.find((i) => i.key === activeThread.activeContextId) ?? issues[0];
  const featuredHandover =
    handovers.find((h) => h.id === activeThread.activeContextId) ?? handovers[0];
  const featuredDecision =
    decisions.find((d) => d.code === activeThread.activeContextId) ?? decisions[0];
  const featuredDoc =
    docs.find((d) => d.id === activeThread.activeContextId) ?? docs[0];
  const featuredVideo =
    videos.find(
      (v) =>
        v.id === activeThread.activeContextId ||
        v.linkedIssueKey === featuredIssue?.key
    ) ?? videos[0];
  const featuredPr =
    pullRequests.find(
      (p) => p.id === selectedPrId || p.id === activeThread.activeContextId
    ) ?? pullRequests[0];
  const featuredSla =
    slas.find((s) => s.department === activeThread.department) ??
    slas.find((s) => s.status !== 'On Track') ??
    slas[0];

  const handleSaveRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineTitle.trim()) {
      setRoutineError('Enter a routine name.');
      return;
    }
    onAddRoutine(routineTitle.trim(), routineSchedule.trim() || 'Runs on matching events');
    setRoutineTitle('');
    setRoutineSchedule('Every day at 9:30 AM');
    setRoutineError('');
    setAddingRoutine(false);
  };

  const getInitials = (name: string) =>
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'CP';

  const contextDeckItems: StackedDeckItem[] = [
    ...(showBusinessSlas
      ? slas.slice(0, 2).map((sla) => ({
          id: `deck-sla-${sla.id}`,
          title: sla.title,
          subtitle: `${sla.remainingHours}h of ${sla.targetHours}h left`,
          subtitleIcon: 'clock' as const,
          categoryLabel: sla.department.slice(0, 8),
          priorityLabel: sla.status === 'On Track' ? 'LOW' : sla.status === 'At Risk' ? 'MEDIUM' : 'HIGH',
          priorityTone: (sla.status === 'On Track'
            ? 'low'
            : sla.status === 'At Risk'
              ? 'medium'
              : 'high') as DeckPriorityTone,
          metaRight: sla.code,
          participants: [
            { initials: getInitials(sla.owner), color: '#EA580C', name: sla.owner },
            { initials: 'SL', color: '#475569', name: `${sla.department} SLA` },
          ],
          onInspect: () => onInspectIssue(sla.linkedIssueKey),
        }))
      : []),
    ...issues.slice(0, 3).map((issue, idx) => {
      const pLower = issue.priority.toLowerCase();
      const tone: DeckPriorityTone =
        pLower.includes('critical') || pLower.includes('high')
          ? 'high'
          : pLower.includes('medium')
            ? 'medium'
            : 'low';
      const avatarColors = ['#3B82F6', '#6366F1', '#0EA5E9', '#10B981'];
      return {
        id: `deck-issue-${issue.id}`,
        title: issue.title,
        subtitle: `${issue.key} · ${issue.status}`,
        subtitleIcon: 'clock' as const,
        categoryLabel: issue.product === 'Jira Service Management' ? 'SVC DESK' : 'INCIDENT',
        priorityLabel: issue.priority.toUpperCase(),
        priorityTone: tone,
        metaRight: issue.department,
        participants: [
          {
            initials: getInitials(issue.assignee),
            color: avatarColors[idx % avatarColors.length],
            name: issue.assignee,
          },
          {
            initials: getInitials(issue.reporter),
            color: '#64748B',
            name: issue.reporter,
          },
        ],
        onInspect: () => onInspectIssue(issue.key),
      };
    }),
    ...decisions.slice(0, 1).map((decision) => ({
      id: `deck-decision-${decision.id}`,
      title: decision.title,
      subtitle: `Approved by ${decision.approver}`,
      subtitleIcon: 'clock' as const,
      categoryLabel: 'ADR',
      priorityLabel: decision.status.toUpperCase(),
      priorityTone: 'low' as DeckPriorityTone,
      metaRight: decision.decidedAt,
      participants: [
        { initials: getInitials(decision.approver), color: '#8B5CF6', name: decision.approver },
      ],
      onInspect: () => onInspectDecision(decision.code),
    })),
    ...handovers.slice(0, 1).map((handover) => {
      const readiness = computeHandoverReadiness(handover);
      return {
        id: `deck-handover-${handover.id}`,
        title: handover.title,
        subtitle: `Due ${handover.deadline} · ${readiness.percent}% ready`,
        subtitleIcon: 'clock' as const,
        categoryLabel: 'HANDOVER',
        priorityLabel: readiness.percent < 60 ? 'HIGH' : 'MEDIUM',
        priorityTone: (readiness.percent < 60 ? 'high' : 'medium') as DeckPriorityTone,
        metaRight: handover.projectKey,
        participants: [
          {
            initials: getInitials(handover.outgoingOwner),
            color: '#F97316',
            name: handover.outgoingOwner,
          },
          {
            initials: getInitials(handover.incomingOwner),
            color: '#0EA5E9',
            name: handover.incomingOwner,
          },
        ],
        onInspect: () => onInspectHandover(handover.id),
      };
    }),
  ];

  const routineDeckItems: StackedDeckItem[] = routines.map((routine, idx) => {
    const palette = ['#4F46E5', '#FF6B1A', '#0EA5E9', '#10B981', '#EC4899'];
    return {
      id: `deck-routine-${routine.id}`,
      title: routine.title,
      subtitle: routine.schedule,
      subtitleIcon: routine.triggerType === 'event' ? 'zap' : 'clock',
      categoryLabel: routine.triggerType === 'event' ? 'EVENT' : 'SCHEDULE',
      priorityLabel: routine.enabled ? 'ACTIVE' : 'PAUSED',
      priorityTone: routine.enabled ? 'low' : 'medium',
      metaRight: routine.enabled ? 'Auto-running' : 'Paused',
      participants: [
        {
          initials: routine.triggerType === 'event' ? 'EV' : 'SC',
          color: palette[idx % palette.length],
          name: routine.title,
        },
        {
          initials: 'OP',
          color: '#334155',
          name: 'Ops Pilot AI',
        },
      ],
      onCompleteAction: () => onToggleRoutine(routine.id),
    };
  });

  // Determine live preview "screen" card content matching the reference's top preview surface
  const renderContextScreen = () => {
    if (activeThread.kind === 'context-bridge' && featuredHandover) {
      const readiness = computeHandoverReadiness(featuredHandover);
      return (
        <div className="flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-200">
              <span className="font-mono font-medium text-indigo-600 dark:text-indigo-400">
                {featuredHandover.projectKey}
              </span>
              <span className="tabular-nums">Due {featuredHandover.deadline}</span>
            </div>
            <p className="mt-1.5 text-[13px] font-semibold text-[#111827] dark:text-slate-100 leading-snug line-clamp-2">
              {featuredHandover.title}
            </p>
            <p className="mt-1 text-[11.5px] text-slate-700 dark:text-slate-200 truncate">
              {featuredHandover.outgoingOwner.split('(')[0].trim()} → {featuredHandover.incomingOwner}
            </p>
          </div>
          <div className="mt-3">
            <div className="flex items-center justify-between text-[11.5px] mb-1">
              <span className="text-neutral-600 dark:text-slate-300">Handover progress</span>
              <span className="font-mono tabular-nums font-medium text-[#111827] dark:text-slate-100">
                {readiness.completedCount}/{readiness.totalCount} ({readiness.percent}%)
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-neutral-200 dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full bg-indigo-600 dark:bg-cyan-400 rounded-full transition-all"
                style={{ width: `${readiness.percent}%` }}
              />
            </div>
          </div>
        </div>
      );
    }

    if (activeThread.kind === 'decision-memory' && featuredDecision) {
      return (
        <div className="flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-200">
              <span className="font-mono font-medium text-indigo-600 dark:text-indigo-400">
                {featuredDecision.code}
              </span>
              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                {featuredDecision.status}
              </span>
            </div>
            <p className="mt-1.5 text-[13px] font-semibold text-[#111827] dark:text-slate-100 leading-snug line-clamp-2">
              {featuredDecision.title}
            </p>
            <p className="mt-1.5 text-[11.5px] text-slate-700 dark:text-slate-200 line-clamp-2">
              Approved by {featuredDecision.approver}
            </p>
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-200">
            <span>{featuredDecision.decidedAt}</span>
            <button
              type="button"
              onClick={() => onInspectDecision(featuredDecision.code)}
              className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline inline-flex items-center gap-0.5"
            >
              <span>Inspect ADR</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      );
    }

    if (activeThread.kind === 'knowledge-flow' && featuredDoc) {
      return (
        <div className="flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-200">
              <span className="font-mono font-medium text-cyan-700 dark:text-cyan-400">
                {featuredDoc.code} · {featuredDoc.source}
              </span>
              <span>{formatFreshness(featuredDoc.freshnessDays)}</span>
            </div>
            <p className="mt-1.5 text-[13px] font-semibold text-[#111827] dark:text-slate-100 leading-snug line-clamp-2">
              {featuredDoc.title}
            </p>
            <p className="mt-1 text-[11.5px] text-slate-700 dark:text-slate-200">
              Space: {featuredDoc.space} · Author: {featuredDoc.author}
            </p>
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Permission verified</span>
            </span>
            <button
              type="button"
              onClick={() => onOpenKnowledgeCapture(featuredIssue?.key ?? '')}
              className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline"
            >
              Draft capture
            </button>
          </div>
        </div>
      );
    }

    if (activeThread.kind === 'video-briefings' && featuredVideo) {
      return (
        <div className="flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-200">
              <span className="font-mono font-medium text-blue-600 dark:text-cyan-400">
                {featuredVideo.code} · {featuredVideo.source}
              </span>
              <span className="font-mono tabular-nums">
                {Math.floor(featuredVideo.durationSec / 60)}:
                {(featuredVideo.durationSec % 60).toString().padStart(2, '0')}
              </span>
            </div>
            <p className="mt-1.5 text-[13px] font-semibold text-[#111827] dark:text-slate-100 leading-snug line-clamp-2">
              {featuredVideo.title}
            </p>
            <p className="mt-1 text-[11.5px] text-slate-700 dark:text-slate-200 truncate">
              Speaker: {featuredVideo.speaker}
            </p>
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] pt-2">
            <button
              type="button"
              onClick={() => onInspectVideo(featuredVideo.id)}
              className="text-indigo-600 dark:text-cyan-400 font-medium hover:underline inline-flex items-center gap-1"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Play briefing</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenVideoRecorder(featuredIssue?.key)}
              className="text-neutral-600 dark:text-slate-300 font-medium hover:underline"
            >
              Record new
            </button>
          </div>
        </div>
      );
    }

    if (activeThread.kind === 'pr-deploy' && showPullRequests && featuredPr) {
      return (
        <div className="flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-200">
              <span className="font-mono font-medium text-sky-700 dark:text-cyan-400 inline-flex items-center gap-1">
                <GitPullRequest className="w-3 h-3" />
                <span>PR #{featuredPr.prNumber}</span>
              </span>
              <span className="font-medium text-[#EA580C] dark:text-[#FFA066]">
                {featuredPr.status}
              </span>
            </div>
            <p className="mt-1.5 text-[13px] font-semibold text-[#111827] dark:text-slate-100 leading-snug line-clamp-2">
              {featuredPr.title}
            </p>
            <p className="mt-1 text-[11.5px] text-slate-700 dark:text-slate-200 truncate font-mono">
              CI {featuredPr.ciPipeline.passedChecks}/{featuredPr.ciPipeline.totalChecks} ·{' '}
              {featuredPr.ciPipeline.coveragePercent}% cov · Risk {featuredPr.riskLevel}
            </p>
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] pt-2">
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Gate confirmation</span>
            </span>
            {onInspectPr && (
              <button
                type="button"
                onClick={() => onInspectPr(featuredPr.id)}
                className="text-indigo-600 dark:text-cyan-400 font-medium hover:underline inline-flex items-center gap-0.5"
              >
                <span>Open Workbench</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      );
    }

    if (activeThread.kind === 'teamwork-graph') {
      const blockedCount =
        (showBusinessSlas ? slas.filter((s) => s.status !== 'On Track').length : 0) +
        (showPullRequests
          ? pullRequests.filter((p) => p.status === 'Hold Flagged').length
          : 0);
      const graphPreviewCopy =
        workspaceTrack === 'business'
          ? 'Links Karan → SAL-310 → LEG-118 → LEG-005 and Ananya → MKT-204 → MKT-014.'
          : workspaceTrack === 'software'
            ? 'Links PR #284 → JSM-418 → 10% Test Rollout and PR #291 → ENG-742 → ADR-042.'
            : 'Links PR #295 → LEG-118 → SAL-310 and PR #284 → JSM-418 → 10% Test Rollout.';
      return (
        <div className="flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-200">
              <span className="font-mono font-medium text-indigo-600 dark:text-cyan-400 inline-flex items-center gap-1">
                <Network className="w-3 h-3" />
                <span>SERVICE GRAPH</span>
              </span>
              <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
                {blockedCount} flagged
              </span>
            </div>
            <p className="mt-1.5 text-[13px] font-semibold text-[#111827] dark:text-slate-100 leading-snug">
              {workspaceTrack === 'executive'
                ? 'Cross-Team Linked Work'
                : workspaceTrack === 'business'
                  ? 'Business Deadlines & Links'
                  : 'Engineering Linked Work'}
            </p>
            <p className="mt-1 text-[11.5px] text-slate-700 dark:text-slate-200 line-clamp-2">
              {graphPreviewCopy}
            </p>
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] pt-2">
            <span className="text-slate-700 dark:text-slate-200">Live dependency trace</span>
            {allowExecutiveBrief && onOpenBusinessBrief && (
              <button
                type="button"
                onClick={onOpenBusinessBrief}
                className="text-[#EA580C] dark:text-[#FFA066] font-medium hover:underline"
              >
                Export Brief
              </button>
            )}
          </div>
        </div>
      );
    }

    if (
      activeThread.kind === 'department' &&
      (activeThread.department === 'Sales' ||
        activeThread.department === 'Legal' ||
        activeThread.department === 'Marketing' ||
        activeThread.department === 'Finance' ||
        activeThread.department === 'HR') &&
      featuredSla
    ) {
      return (
        <div className="flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-200">
              <span className="font-mono font-medium text-amber-700 dark:text-amber-300">
                {featuredSla.code} · {featuredSla.department} SLA
              </span>
              <span className="font-mono tabular-nums font-semibold">
                {featuredSla.remainingHours}h / {featuredSla.targetHours}h
              </span>
            </div>
            <p className="mt-1.5 text-[13px] font-semibold text-[#111827] dark:text-slate-100 leading-snug line-clamp-2">
              {featuredSla.title}
            </p>
            <p className="mt-1 text-[11.5px] text-slate-700 dark:text-slate-200 truncate">
              Owner: {featuredSla.owner} · {featuredSla.status}
            </p>
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] pt-2">
            <button
              type="button"
              onClick={() => onInspectIssue(featuredSla.linkedIssueKey)}
              className="text-indigo-600 dark:text-cyan-400 font-medium hover:underline font-mono"
            >
              {featuredSla.linkedIssueKey}
            </button>
            {allowExecutiveBrief && onOpenBusinessBrief && (
              <button
                type="button"
                onClick={onOpenBusinessBrief}
                className="text-[#EA580C] dark:text-[#FFA066] font-medium hover:underline"
              >
                Export Executive Brief
              </button>
            )}
          </div>
        </div>
      );
    }

    if (!featuredIssue) {
      return (
        <div className="flex flex-col justify-between h-full">
          <div>
            <p className="text-[11px] font-mono text-indigo-600 dark:text-cyan-400 font-medium">
              SCOPED CONTEXT
            </p>
            <p className="mt-1.5 text-[13px] font-semibold text-[#111827] dark:text-slate-100">
              {activeThread.name}
            </p>
            <p className="mt-1 text-[11.5px] text-slate-700 dark:text-slate-200">
              Permitted engineering & operations records loaded for your scope.
            </p>
          </div>
        </div>
      );
    }

    // Default / Hub / Incident Agent / Department: Live Incident Context Screen
    return (
      <div className="flex flex-col justify-between h-full">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-200">
            <span className="font-mono font-medium text-indigo-600 dark:text-indigo-400 truncate">
              {featuredIssue.key} · {featuredIssue.product === 'Jira Service Management' ? 'Service Desk' : 'Ops Tracker'}
            </span>
            <span className="inline-flex items-center gap-1.5 shrink-0">
              <span className="font-medium text-amber-700 dark:text-amber-400">
                {featuredIssue.priority}
              </span>
              <TicketStatusBadge status={featuredIssue.status} compact />
            </span>
          </div>
          <p className="mt-1.5 text-[13px] font-semibold text-[#111827] dark:text-slate-100 leading-snug line-clamp-2">
            {featuredIssue.title}
          </p>
          <p className="mt-1 text-[11.5px] text-slate-700 dark:text-slate-200">
            Owner: {featuredIssue.assignee} · Reporter: {featuredIssue.reporter}
          </p>
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[11px] pt-2">
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Human confirmation active</span>
          </span>
          <button
            type="button"
            onClick={() => onInspectIssue(featuredIssue.key)}
            className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline inline-flex items-center gap-0.5"
          >
            <span>Open</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  };

  const screenCaption =
    activeThread.kind === 'pr-deploy'
      ? `${activeThread.name} screen · PR #${featuredPr?.prNumber ?? 284}`
      : activeThread.kind === 'teamwork-graph'
        ? `${activeThread.name} screen · People & Artifacts`
        : activeThread.kind === 'context-bridge'
          ? `${activeThread.name} screen · ${featuredHandover?.projectKey ?? 'AUTH-V3'}`
          : activeThread.kind === 'decision-memory'
            ? `${activeThread.name} screen · ${featuredDecision?.code ?? 'ADR-042'}`
            : activeThread.kind === 'knowledge-flow'
              ? `${activeThread.name} screen · ${featuredDoc?.code ?? 'KB-104'}`
              : activeThread.kind === 'video-briefings'
                ? `${activeThread.name} screen · ${featuredVideo?.code ?? 'LOOM-912'}`
                : `${activeThread.name} screen · ${featuredIssue?.key ?? activeThread.department}`;

  return (
    <motion.aside
      aria-label="Related operational context and routines"
      initial={{ opacity: 0, x: 24, scale: 0.985 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 24, scale: 0.985 }}
      transition={SOFT_DRAWER_TRANSITION}
      className="workbench-surface hidden xl:flex w-[320px] shrink-0 liquid-glass-float rounded-[26px] border-0 flex-col h-full overflow-hidden"
    >
      {/* Right Panel Top Controls */}
      <div className="h-14 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Ops Pilot settings"
            title="Settings & Permissions"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-white/[0.08] hover:text-[#111827] dark:hover:text-slate-100 transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse right context panel"
            title="Collapse panel"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-white/[0.08] hover:text-[#111827] dark:hover:text-slate-100 transition-colors"
          >
            <ChevronsRight className="w-4 h-4" />
          </button>
        </div>
        <span className="text-[11.5px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
          Live Ops Context
        </span>
      </div>

      {/* Live Context Screen Preview (Expandable on Click for Jira Metrics & Confluence Links) */}
      <div className="px-4 shrink-0">
        {(() => {
          const metricIssues = filteredSortedMetricIssues;
          const resolvedCount = metricIssues.filter(
            (i) => i.status === 'Resolved'
          ).length;
          const openCount = Math.max(0, metricIssues.length - resolvedCount);
          const highPriorityCount = metricIssues.filter((i) => {
            const p = i.priority.toLowerCase();
            return (
              (p.includes('critical') || p.includes('high')) &&
              i.status !== 'Resolved'
            );
          }).length;
          const resolutionPercent =
            metricIssues.length > 0
              ? Math.round((resolvedCount / metricIssues.length) * 100)
              : 0;

          const priorityDotClass: Record<JiraIssue['priority'], string> = {
            Critical: 'bg-rose-600 dark:bg-rose-400',
            High: 'bg-orange-500 dark:bg-orange-400',
            Medium: 'bg-amber-500 dark:bg-amber-300',
            Low: 'bg-emerald-500 dark:bg-emerald-400',
          };

          const priorityTextClass: Record<JiraIssue['priority'], string> = {
            Critical: 'text-rose-700 dark:text-rose-300',
            High: 'text-orange-700 dark:text-orange-300',
            Medium: 'text-amber-700 dark:text-amber-300',
            Low: 'text-emerald-700 dark:text-emerald-300',
          };

          return (
            <motion.div
              role="button"
              tabIndex={0}
              aria-expanded={contextCardExpanded}
              aria-label={
                contextCardExpanded
                  ? 'Collapse incident metrics and runbook links'
                  : 'Expand incident metrics and runbook links'
              }
              onClick={(e) => {
                // Allow inner controls/buttons/links inside the card to work without toggling
                if (
                  (e.target as HTMLElement).closest(
                    'button, a, select, input, label, [data-no-card-toggle]'
                  )
                ) {
                  return;
                }
                setContextCardExpanded((prev) => !prev);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  if (
                    (e.target as HTMLElement).closest(
                      'button, a, select, input, label, [data-no-card-toggle]'
                    )
                  ) {
                    return;
                  }
                  e.preventDefault();
                  setContextCardExpanded((prev) => !prev);
                }
              }}
              whileHover={FLOAT_CARD_INTERACTIVE_HOVER}
              whileTap={{ scale: 0.992 }}
              transition={FLOAT_CARD_SPRING}
              className="group relative rounded-2xl liquid-glass-float-card p-3.5 min-h-[146px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A]"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`ctx-preview-${activeThread.id}`}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={SOFT_VIEW_TRANSITION}
                  className="h-full"
                >
                  {renderContextScreen()}
                </motion.div>
              </AnimatePresence>

              {/* Expandable Deeper Breakdown: Jira Issue Metrics & Confluence Knowledge Links */}
              <AnimatePresence initial={false}>
                {contextCardExpanded && (
                  <motion.div
                    key="ctx-expanded-breakdown"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3 pt-3 border-t border-slate-200/75 dark:border-white/[0.12] space-y-3 max-h-[380px] overflow-y-auto workspace-scroll pr-0.5">
                      {/* Jira Issue Metrics Breakdown */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-[#111827] dark:text-slate-100 inline-flex items-center gap-1">
                            <FileCheck2 className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" />
                            <span>Incident & Issue Metrics</span>
                            {hasActiveMetricFilter && (
                              <span className="font-mono text-[10px] font-medium text-indigo-600 dark:text-cyan-300">
                                ({metricIssues.length}/{issues.length})
                              </span>
                            )}
                          </span>
                          <span className="font-mono tabular-nums text-[10.5px] font-medium text-emerald-700 dark:text-emerald-400">
                            {resolutionPercent}% resolved
                          </span>
                        </div>

                        {/* Filtering & Sorting Toolbar (Priority + Assignee) */}
                        <div
                          data-no-card-toggle
                          role="toolbar"
                          aria-label="Filter and sort incident metrics"
                          className="rounded-xl bg-white/65 dark:bg-white/[0.05] border border-slate-200/75 dark:border-white/[0.1] p-2 space-y-1.5 cursor-default"
                        >
                          <div className="grid grid-cols-2 gap-1.5">
                            <label className="block min-w-0">
                              <span className="sr-only">Filter incident metrics by priority</span>
                              <select
                                aria-label="Filter by priority"
                                value={metricPriorityFilter}
                                onChange={(e) =>
                                  setMetricPriorityFilter(
                                    e.target.value as 'All' | JiraIssue['priority']
                                  )
                                }
                                className="w-full h-7 px-2 rounded-lg bg-white/85 dark:bg-[#131A2A]/90 border border-slate-200/80 dark:border-white/[0.12] text-[10.5px] font-medium text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#FF6B1A]/60 truncate"
                              >
                                <option value="All">All Priorities</option>
                                <option value="Critical">Critical</option>
                                <option value="High">High</option>
                                <option value="Medium">Medium</option>
                                <option value="Low">Low</option>
                              </select>
                            </label>
                            <label className="block min-w-0">
                              <span className="sr-only">Filter incident metrics by assignee</span>
                              <select
                                aria-label="Filter by assignee"
                                value={effectiveAssigneeFilter}
                                onChange={(e) => setMetricAssigneeFilter(e.target.value)}
                                className="w-full h-7 px-2 rounded-lg bg-white/85 dark:bg-[#131A2A]/90 border border-slate-200/80 dark:border-white/[0.12] text-[10.5px] font-medium text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#FF6B1A]/60 truncate"
                              >
                                <option value="All">All Assignees</option>
                                {availableAssignees.map((assignee) => (
                                  <option key={assignee} value={assignee}>
                                    {assignee}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>

                          <div className="flex items-center justify-between gap-1.5">
                            <div className="inline-flex items-center gap-1 min-w-0">
                              <Filter className="w-3 h-3 text-slate-500 dark:text-slate-400 shrink-0" />
                              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/65 dark:bg-white/[0.08]">
                                {(
                                  [
                                    { id: 'priority', label: 'Priority' },
                                    { id: 'assignee', label: 'Assignee' },
                                  ] as const
                                ).map((opt) => {
                                  const active = metricSortBy === opt.id;
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() => {
                                        if (metricSortBy === opt.id) {
                                          setMetricSortDir((prev) =>
                                            prev === 'desc' ? 'asc' : 'desc'
                                          );
                                        } else {
                                          setMetricSortBy(opt.id);
                                          setMetricSortDir(
                                            opt.id === 'priority' ? 'desc' : 'asc'
                                          );
                                        }
                                      }}
                                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors whitespace-nowrap ${
                                        active
                                          ? 'bg-white dark:bg-[#1E2638] text-[#111827] dark:text-white shadow-2xs'
                                          : 'text-slate-600 dark:text-slate-300 hover:text-[#111827] dark:hover:text-white'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setMetricSortDir((prev) =>
                                    prev === 'desc' ? 'asc' : 'desc'
                                  )
                                }
                                aria-label={
                                  metricSortBy === 'priority'
                                    ? metricSortDir === 'desc'
                                      ? 'Sorted highest priority first. Toggle direction.'
                                      : 'Sorted lowest priority first. Toggle direction.'
                                    : metricSortDir === 'asc'
                                      ? 'Sorted assignee A to Z. Toggle direction.'
                                      : 'Sorted assignee Z to A. Toggle direction.'
                                }
                                title={
                                  metricSortBy === 'priority'
                                    ? metricSortDir === 'desc'
                                      ? 'Highest → Lowest'
                                      : 'Lowest → Highest'
                                    : metricSortDir === 'asc'
                                      ? 'Assignee A → Z'
                                      : 'Assignee Z → A'
                                }
                                className="inline-flex items-center gap-0.5 h-6 px-1.5 rounded-md bg-white/80 dark:bg-white/[0.08] border border-slate-200/75 dark:border-white/[0.1] text-[10px] font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/[0.14] transition-colors"
                              >
                                {metricSortDir === 'desc' ? (
                                  <ArrowDown className="w-2.5 h-2.5" />
                                ) : (
                                  <ArrowUp className="w-2.5 h-2.5" />
                                )}
                                <span>
                                  {metricSortBy === 'priority'
                                    ? metricSortDir === 'desc'
                                      ? 'Hi→Lo'
                                      : 'Lo→Hi'
                                    : metricSortDir === 'asc'
                                      ? 'A→Z'
                                      : 'Z→A'}
                                </span>
                              </button>

                              {hasActiveMetricFilter && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMetricPriorityFilter('All');
                                    setMetricAssigneeFilter('All');
                                  }}
                                  aria-label="Reset incident metrics filters"
                                  title="Reset filters"
                                  className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-rose-50/90 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/25 transition-colors"
                                >
                                  <RotateCcw className="w-2.5 h-2.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          <div className="rounded-xl bg-white/75 dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/[0.08] px-2 py-1.5 text-center">
                            <p className="font-mono tabular-nums text-[14px] font-bold text-[#111827] dark:text-slate-100 leading-tight">
                              {openCount}
                            </p>
                            <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                              Open
                            </p>
                          </div>
                          <div className="rounded-xl bg-rose-50/85 dark:bg-rose-500/12 border border-rose-200/70 dark:border-rose-400/20 px-2 py-1.5 text-center">
                            <p className="font-mono tabular-nums text-[14px] font-bold text-rose-600 dark:text-rose-300 leading-tight">
                              {highPriorityCount}
                            </p>
                            <p className="text-[10px] font-medium text-rose-700/85 dark:text-rose-200 mt-0.5">
                              High / Crit
                            </p>
                          </div>
                          <div className="rounded-xl bg-emerald-50/85 dark:bg-emerald-500/12 border border-emerald-200/70 dark:border-emerald-400/20 px-2 py-1.5 text-center">
                            <p className="font-mono tabular-nums text-[14px] font-bold text-emerald-700 dark:text-emerald-300 leading-tight">
                              {resolvedCount}
                            </p>
                            <p className="text-[10px] font-medium text-emerald-700/85 dark:text-emerald-200 mt-0.5">
                              Resolved
                            </p>
                          </div>
                        </div>

                        <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-white/[0.1] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-300"
                            style={{ width: `${resolutionPercent}%` }}
                          />
                        </div>

                        {/* Live Compact Analyst Distribution Chart */}
                        <MiniJiraAnalystChart issues={metricIssues} />

                        {/* Sorted & Filtered Jira Issues Breakdown */}
                        {metricIssues.length > 0 ? (
                          <div className="space-y-1 max-h-[144px] overflow-y-auto workspace-scroll pr-0.5">
                            {metricIssues.map((issue) => (
                              <button
                                key={`metric-issue-${issue.id}`}
                                type="button"
                                onClick={() => onInspectIssue(issue.key)}
                                className="w-full text-left flex items-center justify-between gap-2 rounded-xl bg-white/70 dark:bg-white/[0.06] hover:bg-white/95 dark:hover:bg-white/[0.12] border border-slate-200/70 dark:border-white/[0.08] px-2.5 py-1.5 transition-colors"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 text-[10px]">
                                    <span
                                      aria-hidden="true"
                                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${priorityDotClass[issue.priority]}`}
                                    />
                                    <span className="font-mono font-semibold text-indigo-600 dark:text-cyan-400 shrink-0">
                                      {issue.key}
                                    </span>
                                    <span
                                      className={`font-semibold shrink-0 ${priorityTextClass[issue.priority]}`}
                                    >
                                      {issue.priority}
                                    </span>
                                    <span aria-hidden="true" className="text-slate-400">
                                      ·
                                    </span>
                                    <span className="text-slate-600 dark:text-slate-300 truncate">
                                      {issue.assignee}
                                    </span>
                                  </div>
                                  <p className="text-[11px] font-medium text-[#111827] dark:text-slate-100 truncate mt-0.5">
                                    {issue.title}
                                  </p>
                                </div>
                                <TicketStatusBadge status={issue.status} compact />
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="rounded-xl bg-white/60 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/[0.08] px-2.5 py-2 text-center space-y-1">
                            <p className="text-[11px] text-slate-600 dark:text-slate-300">
                              No incidents match the active filters.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setMetricPriorityFilter('All');
                                setMetricAssigneeFilter('All');
                              }}
                              className="text-[10.5px] font-semibold text-indigo-600 dark:text-cyan-400 hover:underline"
                            >
                              Reset filters
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Runbook Knowledge Links */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-[#111827] dark:text-slate-100 inline-flex items-center gap-1">
                            <BookOpen className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                            <span>Runbook Links</span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenKnowledgeCapture(featuredIssue?.key ?? '')
                            }
                            className="text-[10.5px] font-medium text-indigo-600 dark:text-cyan-400 hover:underline"
                          >
                            Draft KB
                          </button>
                        </div>

                        {docs.length > 0 ? (
                          <div className="space-y-1">
                            {docs.slice(0, 3).map((doc) => (
                              <button
                                key={`exp-doc-${doc.id}`}
                                type="button"
                                onClick={() => {
                                  setActiveTab('context');
                                  onOpenKnowledgeCapture(featuredIssue?.key ?? '');
                                }}
                                className="w-full text-left flex items-center justify-between gap-2 rounded-xl bg-white/70 dark:bg-white/[0.06] hover:bg-white/95 dark:hover:bg-white/[0.12] border border-slate-200/70 dark:border-white/[0.08] px-2.5 py-1.5 transition-colors"
                              >
                                <div className="min-w-0">
                                  <p className="text-[11.5px] font-medium text-[#111827] dark:text-slate-100 truncate">
                                    {doc.title}
                                  </p>
                                  <p className="text-[10px] text-slate-600 dark:text-slate-300 truncate">
                                    <span className="font-mono font-medium text-cyan-700 dark:text-cyan-400">
                                      {doc.code}
                                    </span>{' '}
                                    · {doc.space} · {formatFreshness(doc.freshnessDays)}
                                  </p>
                                </div>
                                <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300 shrink-0" />
                              </button>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-600 dark:text-slate-300">
                            No runbooks linked in this scope yet.
                          </p>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Subtle Expand / Collapse Cue */}
              <div className="mt-2.5 pt-2 border-t border-slate-200/60 dark:border-white/[0.08] flex items-center justify-between text-[10.5px] font-medium text-slate-600 dark:text-slate-300">
                <span>
                  {contextCardExpanded
                    ? 'Hide incident metrics & runbook links'
                    : 'Incident metrics & runbook links'}
                </span>
                <motion.span
                  animate={{ rotate: contextCardExpanded ? 180 : 0 }}
                  transition={{ duration: 0.22 }}
                  className="inline-flex items-center justify-center"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </motion.span>
              </div>
            </motion.div>
          );
        })()}
        <p className="text-[12px] text-neutral-600 dark:text-slate-200 text-center mt-2 mb-4 truncate">
          {screenCaption}
        </p>
      </div>

      {/* Segmented Header: Context | Routines + Add button */}
      <div className="px-4 pb-2.5 flex items-center justify-between gap-2 shrink-0">
        <div
          role="tablist"
          aria-label="Right panel view"
          className="inline-flex items-center gap-1 p-0.5 rounded-full liquid-glass-float-pill"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'context'}
            onClick={() => setActiveTab('context')}
            className={`relative px-3 py-1 text-[12px] font-medium rounded-full transition-colors duration-200 whitespace-nowrap ${
              activeTab === 'context'
                ? 'text-[#111827] dark:text-slate-100'
                : 'text-slate-700 dark:text-slate-200 hover:text-[#111827] dark:hover:text-slate-200'
            }`}
          >
            {activeTab === 'context' && (
              <motion.span
                layoutId="right-panel-tab-pill"
                transition={SOFT_TAB_SPRING}
                className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2536] shadow-xs"
              />
            )}
            <span className="relative z-10">Context</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'routines'}
            onClick={() => setActiveTab('routines')}
            className={`relative px-3 py-1 text-[12px] font-medium rounded-full transition-colors duration-200 whitespace-nowrap ${
              activeTab === 'routines'
                ? 'text-[#111827] dark:text-slate-100'
                : 'text-slate-700 dark:text-slate-200 hover:text-[#111827] dark:hover:text-slate-200'
            }`}
          >
            {activeTab === 'routines' && (
              <motion.span
                layoutId="right-panel-tab-pill"
                transition={SOFT_TAB_SPRING}
                className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2536] shadow-xs"
              />
            )}
            <span className="relative z-10">
              Routines ({routines.filter((r) => r.enabled).length})
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveTab('routines');
            setAddingRoutine((prev) => !prev);
          }}
          aria-label="Add automation routine"
          title="Add routine"
          className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-white/[0.08] hover:text-[#111827] dark:hover:text-slate-100 transition-colors"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto workspace-scroll px-4 pb-6">
        <AnimatePresence mode="wait" initial={false}>
        {activeTab === 'routines' ? (
          <motion.div
            key="tab-routines"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={SOFT_VIEW_TRANSITION}
            className="space-y-2.5"
          >
            <AnimatePresence>
              {addingRoutine && (
                <motion.form
                  onSubmit={handleSaveRoutine}
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  whileHover={FLOAT_CARD_LARGE_HOVER}
                  transition={FLOAT_CARD_SPRING}
                  className="p-3 rounded-2xl liquid-glass-float-card space-y-2.5 mb-3"
                >
                <div>
                  <label
                    htmlFor="new-routine-title"
                    className="block text-[11.5px] font-medium text-neutral-600 dark:text-slate-300 mb-1"
                  >
                    Routine name
                  </label>
                  <input
                    id="new-routine-title"
                    type="text"
                    value={routineTitle}
                    onChange={(e) => {
                      setRoutineTitle(e.target.value);
                      if (routineError) setRoutineError('');
                    }}
                    placeholder="e.g. Daily service SLA escalation check"
                    className="w-full px-2.5 py-1.5 text-[12.5px] rounded-xl liquid-glass-float-input text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/30"
                  />
                  {routineError && (
                    <p className="mt-1 text-[11.5px] text-rose-600 dark:text-rose-400">
                      {routineError}
                    </p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="new-routine-schedule"
                    className="block text-[11.5px] font-medium text-neutral-600 dark:text-slate-300 mb-1"
                  >
                    Trigger or schedule
                  </label>
                  <input
                    id="new-routine-schedule"
                    type="text"
                    value={routineSchedule}
                    onChange={(e) => setRoutineSchedule(e.target.value)}
                    placeholder="Every weekday at 9:00 AM"
                    className="w-full px-2.5 py-1.5 text-[12.5px] rounded-xl liquid-glass-float-input text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/30"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAddingRoutine(false);
                      setRoutineError('');
                    }}
                    className="px-2.5 py-1 text-[12px] font-medium text-neutral-600 dark:text-slate-200 hover:text-[#111827] dark:hover:text-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1 text-[12px] font-medium rounded-lg bg-[#111318] dark:bg-[#FF6B1A] dark:hover:bg-[#FF7B33] text-white hover:opacity-95"
                  >
                    Save routine
                  </button>
                </div>
              </motion.form>
              )}
            </AnimatePresence>

            {routineDeckItems.length > 0 && (
              <div className="mb-3.5">
                <StackedDeckCard
                  items={routineDeckItems}
                  heading="Routine Queue"
                  emptyText="No routines configured yet."
                />
              </div>
            )}

            {routines.map((routine) => (
              <div
                key={routine.id}
                className="flex items-start justify-between gap-2.5 px-3 py-2.5 rounded-xl liquid-glass-float-subcard"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="mt-0.5 text-slate-700 dark:text-slate-200 shrink-0">
                    {routine.triggerType === 'event' ? (
                      <Zap className="w-4 h-4" />
                    ) : (
                      <Clock className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-[13px] font-medium leading-snug ${
                        routine.enabled
                          ? 'text-[#111827] dark:text-slate-100'
                          : 'text-slate-700 dark:text-slate-200 line-through'
                      }`}
                    >
                      {routine.title}
                    </p>
                    <p className="text-[11.5px] text-slate-700 dark:text-slate-200 mt-0.5">
                      {routine.schedule}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={routine.enabled}
                  aria-label={`Toggle routine ${routine.title}`}
                  onClick={() => onToggleRoutine(routine.id)}
                  className={`mt-0.5 relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A] ${
                    routine.enabled
                      ? 'bg-[#FF6B1A]'
                      : 'bg-neutral-200 dark:bg-white/[0.15]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform mt-0.5 ${
                      routine.enabled ? 'translate-x-4.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            ))}
          </motion.div>
        ) : (
          <motion.div
            key="tab-context"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={SOFT_VIEW_TRANSITION}
            className="space-y-5"
          >
            {/* Interactive Context Card Stack */}
            {contextDeckItems.length > 0 && (
              <StackedDeckCard
                items={contextDeckItems}
                heading="Context Queue"
                emptyText="All context cards reviewed."
              />
            )}

            {/* Active Business SLAs */}
            {showBusinessSlas && (
              <section aria-labelledby="ctx-slas-heading">
                <div className="flex items-center justify-between mb-2">
                  <h3
                    id="ctx-slas-heading"
                    className="text-[12px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Business SLAs</span>
                  </h3>
                  {allowExecutiveBrief && onOpenBusinessBrief && (
                    <button
                      type="button"
                      onClick={onOpenBusinessBrief}
                      className="text-[11px] font-medium text-[#EA580C] dark:text-[#FFA066] hover:underline"
                    >
                      Export Brief
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  {slas.slice(0, 3).map((sla) => (
                    <button
                      key={sla.id}
                      type="button"
                      onClick={() => onInspectIssue(sla.linkedIssueKey)}
                      className="w-full text-left px-2.5 py-2 rounded-xl liquid-glass-float-subcard hover:bg-white/55 dark:hover:bg-white/[0.08] transition-colors"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono font-medium text-amber-700 dark:text-amber-300">
                          {sla.code} · {sla.department}
                        </span>
                        <span
                          className={`font-mono tabular-nums font-semibold ${
                            sla.status === 'On Track'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : sla.status === 'At Risk'
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {sla.remainingHours}h left
                        </span>
                      </div>
                      <p className="text-[12px] font-medium text-[#111827] dark:text-slate-100 truncate mt-0.5">
                        {sla.title}
                      </p>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Related Incidents & Issues */}
            <section aria-labelledby="ctx-issues-heading">
              <div className="flex items-center justify-between mb-2">
                <h3
                  id="ctx-issues-heading"
                  className="text-[12px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>Related Incidents & Issues</span>
                </h3>
                <span className="text-[11px] text-slate-700 tabular-nums">{issues.length}</span>
              </div>
              <div className="space-y-1.5">
                {issues.slice(0, 3).map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => onInspectIssue(issue.key)}
                    className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-white/45 dark:hover:bg-white/[0.06] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11.5px]">
                      <span className="font-mono font-medium text-indigo-600 dark:text-indigo-400">
                        {issue.key}
                      </span>
                      <TicketStatusBadge status={issue.status} compact />
                    </div>
                    <p className="text-[12.5px] font-medium text-[#111827] dark:text-slate-100 truncate mt-0.5">
                      {issue.title}
                    </p>
                  </button>
                ))}
              </div>
            </section>

            {/* Relevant Runbooks & Post-Mortems */}
            <section aria-labelledby="ctx-docs-heading">
              <div className="flex items-center justify-between mb-2">
                <h3
                  id="ctx-docs-heading"
                  className="text-[12px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Runbooks & Post-Mortems</span>
                </h3>
                <span className="text-[11px] text-slate-700 tabular-nums">{docs.length}</span>
              </div>
              <div className="space-y-1.5">
                {docs.slice(0, 3).map((doc) => (
                  <div
                    key={doc.id}
                    className="px-2.5 py-2 rounded-xl liquid-glass-float-subcard"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-200">
                      <span className="font-mono text-cyan-700 dark:text-cyan-400 font-medium">
                        {doc.code}
                      </span>
                      <span>{formatFreshness(doc.freshnessDays)}</span>
                    </div>
                    <p className="text-[12.5px] font-medium text-[#111827] dark:text-slate-100 line-clamp-1 mt-0.5">
                      {doc.title}
                    </p>
                    <p className="text-[11px] text-slate-700 dark:text-slate-200 mt-0.5 truncate">
                      {doc.space} · {doc.author}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Matched Experts */}
            <section aria-labelledby="ctx-experts-heading">
              <div className="flex items-center justify-between mb-2">
                <h3
                  id="ctx-experts-heading"
                  className="text-[12px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Matched Experts</span>
                </h3>
              </div>
              <div className="space-y-1.5">
                {experts.slice(0, 3).map((expert) => (
                  <div
                    key={expert.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl hover:bg-white/45 dark:hover:bg-white/[0.06] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-7 h-7 rounded-full text-white text-[11px] font-semibold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: expert.accentColor }}
                      >
                        {expert.initials}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-medium text-[#111827] dark:text-slate-100 truncate">
                          {expert.name}
                        </p>
                        <p className="text-[11px] text-slate-700 dark:text-slate-200 truncate">
                          {expert.department} · {expert.resolvedIssueKeys.length} solved
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInviteExpert(expert)}
                      aria-label={`Invite ${expert.name} for advice`}
                      className="px-2.5 py-1 text-[11.5px] font-medium rounded-full liquid-glass-float-pill text-[#111827] dark:text-slate-200 hover:scale-[1.03] transition-all shrink-0 whitespace-nowrap"
                    >
                      Invite
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Key Decisions & Handovers */}
            <section aria-labelledby="ctx-decisions-heading">
              <div className="flex items-center justify-between mb-2">
                <h3
                  id="ctx-decisions-heading"
                  className="text-[12px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>Decisions & Handovers</span>
                </h3>
              </div>
              <div className="space-y-1.5">
                {decisions.slice(0, 2).map((decision) => (
                  <button
                    key={decision.id}
                    type="button"
                    onClick={() => onInspectDecision(decision.code)}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-medium text-rose-600 dark:text-rose-400">
                        {decision.code}
                      </span>
                      <span className="text-slate-700 dark:text-slate-200">
                        {decision.status}
                      </span>
                    </div>
                    <p className="text-[12.5px] font-medium text-[#111827] dark:text-slate-100 truncate mt-0.5">
                      {decision.title}
                    </p>
                  </button>
                ))}
                {handovers.slice(0, 1).map((handover) => {
                  const stats = computeHandoverReadiness(handover);
                  return (
                    <button
                      key={handover.id}
                      type="button"
                      onClick={() => onInspectHandover(handover.id)}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono font-medium text-orange-600 dark:text-orange-400">
                          {handover.projectKey}
                        </span>
                        <span className="tabular-nums text-slate-700 dark:text-slate-200">
                          {stats.percent}% ready
                        </span>
                      </div>
                      <p className="text-[12.5px] font-medium text-[#111827] dark:text-slate-100 truncate mt-0.5">
                        {handover.title}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Video Briefings (Loom) */}
            <section aria-labelledby="ctx-videos-heading">
              <div className="flex items-center justify-between mb-2">
                <h3
                  id="ctx-videos-heading"
                  className="text-[12px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>Video Briefings</span>
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenVideoRecorder(featuredIssue?.key)}
                  className="text-[11px] font-medium text-indigo-600 dark:text-cyan-400 hover:underline"
                >
                  Record
                </button>
              </div>
              <div className="space-y-1.5">
                {videos.slice(0, 3).map((vid) => (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => onInspectVideo(vid.id)}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#F3F4F6] dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-medium text-blue-600 dark:text-cyan-400">
                        {vid.code}
                      </span>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {Math.floor(vid.durationSec / 60)}:
                        {(vid.durationSec % 60).toString().padStart(2, '0')}
                      </span>
                    </div>
                    <p className="text-[12.5px] font-medium text-[#111827] dark:text-slate-100 truncate mt-0.5">
                      {vid.title}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          </motion.div>
        )}
        </AnimatePresence>
      </div>
    </motion.aside>
  );
}
