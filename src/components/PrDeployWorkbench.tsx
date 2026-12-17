import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  GitBranch,
  GitPullRequest,
  History,
  Layers,
  Loader2,
  Play,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import type {
  BitbucketPullRequest,
  ColleagueExpert,
  DecisionRecord,
  Department,
  JiraIssue,
  KnowledgeDocument,
} from '../types/campuspilot';
import { evaluatePullRequestReadiness } from '../engine/hackathonWorkflows';
import type { PrDeploymentAnalysisResult } from '../../forge/src/prDeploymentAnalyzer';
import { SpringChecklistItem } from './SpringChecklistItem';
import { TicketStatusBadge } from './TicketStatusBadge';
import {
  FLOAT_CARD_HOVER,
  FLOAT_CARD_LARGE_HOVER,
  FLOAT_CARD_SPRING,
  SOFT_PRESS_TAP,
  SOFT_TAB_SPRING,
  WORKBENCH_ACTIVE_CARD_MOTION,
  WORKBENCH_CARD_ITEM,
  WORKBENCH_CARD_SPRING,
  WORKBENCH_STAGGER_CONTAINER,
} from './liquidGlassMotion';

interface PrDeployWorkbenchProps {
  pullRequests: BitbucketPullRequest[];
  selectedPrId: string;
  onSelectPrId: (id: string) => void;
  issues: JiraIssue[];
  decisions: DecisionRecord[];
  docs: KnowledgeDocument[];
  experts: ColleagueExpert[];
  permittedDepartments: Department[];
  authToken?: string | null;
  onTogglePrChecklistItem: (prId: string, itemId: string) => void;
  onConfirmDeploymentGate: (prId: string) => void;
  onFlagPrHold: (prId: string) => void;
  onInviteReviewer: (expert: ColleagueExpert, topic?: string) => void;
  onJumpToRef: (ref: string) => void;
  onAskRovo: (prompt: string) => void;
  onOpenMeetingTimer: () => void;
}

const GATE_LABEL: Record<'passed' | 'pending' | 'blocked', { label: string; cls: string }> = {
  passed: {
    label: 'Passed',
    cls: 'text-emerald-700 dark:text-emerald-400',
  },
  pending: {
    label: 'Pending Gate',
    cls: 'text-amber-700 dark:text-amber-300',
  },
  blocked: {
    label: 'Blocked',
    cls: 'text-rose-600 dark:text-rose-400',
  },
};

export function PrDeployWorkbench({
  pullRequests,
  selectedPrId,
  onSelectPrId,
  issues,
  decisions,
  docs,
  experts,
  permittedDepartments,
  authToken,
  onTogglePrChecklistItem,
  onConfirmDeploymentGate,
  onFlagPrHold,
  onInviteReviewer,
  onJumpToRef,
  onAskRovo,
  onOpenMeetingTimer,
}: PrDeployWorkbenchProps) {
  const [forgeLoading, setForgeLoading] = useState(false);
  const [forgeError, setForgeError] = useState('');
  const [forgeResult, setForgeResult] = useState<PrDeploymentAnalysisResult | null>(null);

  const activePr = useMemo(
    () => pullRequests.find((pr) => pr.id === selectedPrId) ?? pullRequests[0] ?? null,
    [pullRequests, selectedPrId]
  );

  const report = useMemo(
    () =>
      activePr
        ? evaluatePullRequestReadiness(
            activePr,
            issues,
            decisions,
            docs,
            experts,
            permittedDepartments
          )
        : null,
    [activePr, issues, decisions, docs, experts, permittedDepartments]
  );

  if (!activePr || !report) {
    return (
      <div className="flex-1 overflow-y-auto workspace-scroll px-6 py-8">
        <motion.div
          {...WORKBENCH_ACTIVE_CARD_MOTION}
          whileHover={FLOAT_CARD_HOVER}
          transition={WORKBENCH_CARD_SPRING}
          className="p-6 rounded-2xl liquid-glass-float-card text-center"
        >
          <p className="text-[13.5px] font-medium text-[#111827] dark:text-slate-100">
            No Git pull requests or deployment pipelines available for your workspace access track.
          </p>
        </motion.div>
      </div>
    );
  }

  const handleRunForgePrCheck = async () => {
    setForgeLoading(true);
    setForgeError('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const response = await fetch('/api/forge/pr-readiness', {
        method: 'POST',
        headers,
        body: JSON.stringify({ prId: activePr.id }),
      });
      const data = (await response.json()) as PrDeploymentAnalysisResult & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'DevOps Pipeline Agent check failed.');
      }
      setForgeResult(data);
    } catch (err) {
      setForgeError(
        err instanceof Error ? err.message : 'Unable to execute DevOps Pipeline Agent check.'
      );
    } finally {
      setForgeLoading(false);
    }
  };

  return (
    <motion.div
      key="wb-pr-deploy"
      variants={WORKBENCH_STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="flex-1 overflow-y-auto workspace-scroll px-6 py-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold text-[#111827] dark:text-slate-100">
            DevOps Pipeline Agent
          </h2>
          <p className="text-[13px] text-slate-700 dark:text-slate-200 mt-0.5">
            Tracks deployment history, build failures, infrastructure changes, and downstream effects to predict risks before production.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <motion.button
            type="button"
            whileTap={SOFT_PRESS_TAP}
            onClick={onOpenMeetingTimer}
            aria-label="Open Go/No-Go release meeting timer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full liquid-glass-float-pill text-[12.5px] font-medium text-[#EA580C] dark:text-[#FFA066] hover:scale-[1.02] whitespace-nowrap shrink-0"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Go/No-Go Timer</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={SOFT_PRESS_TAP}
            onClick={() =>
              onAskRovo(
                `Analyze Git PR #${activePr.prNumber} (${activePr.title}) deployment history, infrastructure blast radius, linked issues ${activePr.linkedIssueKeys.join(', ')}, and architecture decisions ${activePr.linkedDecisionCodes.join(', ')}. Is it safe for rollout?`
              )
            }
            aria-label={`Analyze PR #${activePr.prNumber} with Ops Pilot AI`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111318] dark:bg-[#FF6B1A] text-white text-[13px] font-medium hover:opacity-90 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>Analyze with Ops Pilot AI</span>
          </motion.button>
        </div>
      </div>

      {/* Why Memory Matters & Business Case Banner */}
      <motion.div
        variants={WORKBENCH_CARD_ITEM}
        className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-2xl liquid-glass-float-subcard p-4 border border-sky-200/60 dark:border-sky-400/15"
      >
        <div className="space-y-1 md:pr-4 md:border-r md:border-slate-200/70 dark:md:border-white/[0.08]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300">
            Why Memory Matters · DevOps Pipeline Agent
          </p>
          <p className="text-[12.5px] text-slate-700 dark:text-slate-200 leading-relaxed">
            Tracks deployment history, build failures, infrastructure changes, and their downstream effects. Learns which changes tend to cause problems.
          </p>
        </div>
        <div className="space-y-1 md:pl-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            Business Case
          </p>
          <p className="text-[12.5px] text-slate-700 dark:text-slate-200 leading-relaxed">
            An agent that remembers every deployment failure and what caused it can predict risks before they hit production.
          </p>
        </div>
      </motion.div>

      {/* PR Selector Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {pullRequests.map((pr) => {
          const active = pr.id === activePr.id;
          return (
            <button
              key={pr.id}
              type="button"
              onClick={() => {
                onSelectPrId(pr.id);
                setForgeResult(null);
              }}
              aria-label={`Select Git PR #${pr.prNumber}`}
              className={`relative px-3.5 py-1.5 rounded-full text-[12.5px] font-medium whitespace-nowrap transition-colors shrink-0 ${
                active
                  ? 'text-[#0369A1] dark:text-[#38BDF8]'
                  : 'liquid-glass-float-pill text-neutral-600 dark:text-slate-300 hover:scale-[1.02]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="wb-pr-pill"
                  transition={SOFT_TAB_SPRING}
                  className="absolute inset-0 rounded-full bg-sky-50/95 dark:bg-sky-500/20 shadow-xs"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                <span className="font-mono">PR #{pr.prNumber}</span>
                <span aria-hidden="true">·</span>
                <span>{pr.status}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Active PR Detail Card */}
      <motion.div variants={WORKBENCH_CARD_ITEM}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activePr.id}
            {...WORKBENCH_ACTIVE_CARD_MOTION}
            whileHover={FLOAT_CARD_LARGE_HOVER}
            transition={WORKBENCH_CARD_SPRING}
            className="rounded-2xl liquid-glass-float-card p-5 space-y-5"
          >
          {/* Title + Score */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-700 dark:text-slate-200">
                <span className="font-mono font-semibold text-sky-700 dark:text-sky-400">
                  PR #{activePr.prNumber}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{activePr.repository}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11.5px]">
                  {activePr.sourceBranch} → {activePr.targetBranch}
                </span>
                <span aria-hidden="true">·</span>
                <span>Author: {activePr.author}</span>
              </div>
              <h3 className="text-[16px] font-semibold text-[#111827] dark:text-slate-100">
                {activePr.title}
              </h3>
              <p className="text-[13px] text-neutral-600 dark:text-slate-300 leading-relaxed">
                {activePr.diffSummary}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-[12px] font-mono tabular-nums text-slate-700 dark:text-slate-200">
                <span className="text-emerald-700 dark:text-emerald-400">
                  +{activePr.linesAdded} lines
                </span>
                <span className="text-rose-600 dark:text-rose-400">
                  -{activePr.linesRemoved} lines
                </span>
                <span>{activePr.filesChanged.length} files modified</span>
                <span>Risk: {activePr.riskLevel}</span>
                {typeof activePr.pipelineDurationSec === 'number' && (
                  <span>Pipeline: {Math.floor(activePr.pipelineDurationSec / 60)}m {activePr.pipelineDurationSec % 60}s</span>
                )}
              </div>
            </div>

            <div className="text-right shrink-0">
              <p className="text-[11.5px] text-slate-700 dark:text-slate-200">
                Deployment Readiness
              </p>
              <p className="text-[24px] font-bold font-mono tabular-nums text-[#111827] dark:text-slate-100 leading-tight">
                {report.readinessScore}%
              </p>
              <p
                className={`text-[12px] font-semibold ${
                  report.readinessLabel === 'Blocked'
                    ? 'text-rose-600 dark:text-rose-400'
                    : report.readinessLabel === 'Ready for Production'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                {report.readinessLabel}
              </p>
            </div>
          </div>

          {/* Environment Rollout Gates & CI Pipeline */}
          <motion.div
            variants={WORKBENCH_STAGGER_CONTAINER}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 md:grid-cols-4 gap-3"
          >
            <motion.div
              variants={WORKBENCH_CARD_ITEM}
              className="p-3 rounded-xl liquid-glass-float-subcard"
            >
              <p className="text-[11.5px] text-slate-700 dark:text-slate-200">CI Test Suite</p>
              <p className="text-[13.5px] font-semibold font-mono tabular-nums text-[#111827] dark:text-slate-100 mt-0.5">
                {activePr.ciPipeline.passedChecks}/{activePr.ciPipeline.totalChecks} checks
              </p>
              <p className="text-[11.5px] text-slate-700 dark:text-slate-200 mt-0.5 tabular-nums">
                {activePr.ciPipeline.coveragePercent}% coverage
              </p>
            </motion.div>
            {(
              [
                { id: 'staging', name: 'Staging Gate', state: activePr.environmentGates.staging },
                { id: 'canary10', name: 'Test Rollout (10%)', state: activePr.environmentGates.canary10 },
                { id: 'production', name: 'Production Gate', state: activePr.environmentGates.production },
              ] as const
            ).map((gate) => {
              const meta = GATE_LABEL[gate.state];
              return (
                <motion.div
                  key={gate.id}
                  variants={WORKBENCH_CARD_ITEM}
                  className="p-3 rounded-xl liquid-glass-float-subcard"
                >
                  <p className="text-[11.5px] text-slate-700 dark:text-slate-200">{gate.name}</p>
                  <p className={`text-[13.5px] font-semibold mt-0.5 ${meta.cls}`}>
                    {meta.label}
                  </p>
                  <p className="text-[11px] text-slate-700 dark:text-slate-300 mt-0.5">
                    Requires human gate sign-off
                  </p>
                </motion.div>
              );
            })}
          </motion.div>

          {/* Pipeline Memory: Pre-Production Risk Prediction + History & Infra Blast Radius */}
          {(activePr.predictedRiskReason ||
            (activePr.deploymentHistory && activePr.deploymentHistory.length > 0) ||
            (activePr.infraChanges && activePr.infraChanges.length > 0)) && (
            <div className="space-y-4">
              {activePr.predictedRiskReason && (
                <div className="rounded-xl p-3.5 bg-amber-50/75 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-400/20 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-amber-900 dark:text-amber-200">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-300" />
                      <span>Pre-Production Risk Prediction</span>
                    </span>
                    {activePr.failurePatternMatch && (
                      <span className="font-mono text-[11px] font-medium text-amber-800 dark:text-amber-300">
                        Pattern Match: {activePr.failurePatternMatch}
                      </span>
                    )}
                  </div>
                  <p className="text-[12.5px] text-amber-950/90 dark:text-amber-100/90 leading-relaxed">
                    {activePr.predictedRiskReason}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {activePr.deploymentHistory && activePr.deploymentHistory.length > 0 && (
                  <div className="rounded-xl liquid-glass-float-subcard p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100 inline-flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                        <span>Deployment History &amp; Build Failures</span>
                      </h4>
                      <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {activePr.deploymentHistory.length} recent runs
                      </span>
                    </div>
                    <div className="space-y-2">
                      {activePr.deploymentHistory.map((entry, idx) => (
                        <div
                          key={`${entry.releaseTag}-${idx}`}
                          className="rounded-lg bg-white/65 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08] px-3 py-2 space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                            <span className="font-mono font-semibold text-[#111827] dark:text-slate-100">
                              {entry.releaseTag} · {entry.environment}
                            </span>
                            <span
                              className={`font-semibold ${
                                entry.status === 'Succeeded'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : entry.status === 'Build Failed'
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {entry.status}
                            </span>
                          </div>
                          <p className="text-[12px] text-slate-700 dark:text-slate-200 leading-snug">
                            {entry.summary}
                          </p>
                          <p className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
                            {entry.deployedAt}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activePr.infraChanges && activePr.infraChanges.length > 0 && (
                  <div className="rounded-xl liquid-glass-float-subcard p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100 inline-flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" />
                        <span>Infrastructure Changes &amp; Downstream Effects</span>
                      </h4>
                      <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {activePr.infraChanges.length} detected
                      </span>
                    </div>
                    <div className="space-y-2">
                      {activePr.infraChanges.map((infra, idx) => (
                        <div
                          key={`${infra.component}-${idx}`}
                          className="rounded-lg bg-white/65 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08] px-3 py-2 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11.5px]">
                            <span className="font-mono font-semibold text-indigo-700 dark:text-cyan-300 truncate">
                              {infra.component}
                            </span>
                            <span
                              className={`font-semibold uppercase tracking-wide shrink-0 ${
                                infra.riskLevel === 'high'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : infra.riskLevel === 'medium'
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : 'text-emerald-700 dark:text-emerald-400'
                              }`}
                            >
                              {infra.riskLevel} risk
                            </span>
                          </div>
                          <p className="text-[12px] font-medium text-[#111827] dark:text-slate-100">
                            {infra.change}
                          </p>
                          <p className="text-[12px] text-slate-700 dark:text-slate-200 leading-snug">
                            Downstream effect: {infra.downstreamEffect}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Diff Risk Findings & Review Checklist */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-3">
              <h4 className="text-[13px] font-semibold text-[#111827] dark:text-slate-100">
                Diff Risk Inspection ({activePr.riskFindings.length})
              </h4>
              <div className="space-y-2.5">
                {activePr.riskFindings.map((finding) => (
                  <div
                    key={finding.id}
                    className="p-3 rounded-xl liquid-glass-float-subcard space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11.5px]">
                      <span className="font-mono text-sky-700 dark:text-sky-400 truncate">
                        {finding.filePath}
                      </span>
                      <span
                        className={`font-semibold uppercase tracking-wide shrink-0 ${
                          finding.severity === 'high'
                            ? 'text-rose-600 dark:text-rose-400'
                            : finding.severity === 'medium'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {finding.severity} risk
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[#111827] dark:text-slate-100 font-medium">
                      {finding.summary}
                    </p>
                    <p className="text-[12px] text-slate-700 dark:text-slate-200">
                      Next: {finding.recommendation}
                    </p>
                  </div>
                ))}
              </div>

              {/* Linked Issues, Decisions, Docs */}
              <div className="space-y-2 pt-1">
                <h4 className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100">
                  Auto-Linked Context
                </h4>
                <div className="flex flex-wrap gap-2">
                  {report.linkedIssues.map((issue) => (
                    <button
                      key={issue.id}
                      type="button"
                      onClick={() => onJumpToRef(issue.key)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full liquid-glass-float-pill text-[11.5px] font-mono text-indigo-700 dark:text-indigo-300 hover:scale-[1.02]"
                    >
                      <span>{issue.key}</span>
                      <TicketStatusBadge status={issue.status} compact />
                    </button>
                  ))}
                  {report.linkedDecisions.map((dec) => (
                    <button
                      key={dec.id}
                      type="button"
                      onClick={() => onJumpToRef(dec.code)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full liquid-glass-float-pill text-[11.5px] font-mono text-rose-700 dark:text-rose-300 hover:scale-[1.02]"
                    >
                      <GitBranch className="w-3 h-3" />
                      <span>{dec.code}</span>
                    </button>
                  ))}
                  {report.linkedDocs.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => onJumpToRef(doc.code)}
                      className="px-2.5 py-1 rounded-full liquid-glass-float-pill text-[11.5px] font-mono text-cyan-700 dark:text-cyan-300 hover:scale-[1.02]"
                    >
                      {doc.code}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Interactive Checklist & Suggested Reviewers */}
            <div className="space-y-4">
              <div>
                <h4 className="text-[13px] font-semibold text-[#111827] dark:text-slate-100 mb-2">
                  Pre-Merge & Rollout Verification Checklist
                </h4>
                <div className="space-y-2">
                  {activePr.checklist.map((item) => (
                    <SpringChecklistItem
                      key={item.id}
                      id={`pr-check-${activePr.id}-${item.id}`}
                      checked={item.completed}
                      label={item.label}
                      meta={item.required ? 'Required gate check' : 'Recommended check'}
                      accent="sky"
                      onToggle={() => onTogglePrChecklistItem(activePr.id, item.id)}
                    />
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100 mb-2">
                  Suggested Peer Reviewers (Ownership Unchanged)
                </h4>
                <div className="space-y-2">
                  {report.suggestedReviewers.map((item) => (
                    <div
                      key={item.expert.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl liquid-glass-float-subcard"
                    >
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100 truncate">
                          {item.expert.name} ·{' '}
                          <span className="font-normal text-slate-700 dark:text-slate-200">
                            {item.expert.department}
                          </span>
                        </p>
                        <p className="text-[11.5px] text-slate-700 dark:text-slate-200 truncate">
                          {item.reason}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onInviteReviewer(item.expert, `PR #${activePr.prNumber}`)
                        }
                        aria-label={`Request peer review from ${item.expert.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full liquid-glass-float-pill text-[11.5px] font-medium hover:scale-[1.02] shrink-0 whitespace-nowrap"
                      >
                        <UserPlus className="w-3 h-3" />
                        <span>Request Review</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {report.blockingReasons.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50/75 dark:bg-amber-950/35 text-[12.5px] text-amber-900 dark:text-amber-200 space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Open Gate Requirements</span>
              </p>
              <ul className="list-disc list-inside space-y-0.5">
                {report.blockingReasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Guardrail Confirmation Actions */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[12px] text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{report.guardrailNote}</span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {activePr.status !== 'Hold Flagged' && (
                <button
                  type="button"
                  onClick={() => onFlagPrHold(activePr.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass-float-pill text-rose-700 dark:text-rose-300 text-[12px] font-medium hover:scale-[1.02] whitespace-nowrap"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Flag Deployment Hold</span>
                </button>
              )}
              {activePr.status !== 'Ready to Deploy' && (
                <button
                  type="button"
                  onClick={() => onConfirmDeploymentGate(activePr.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[12.5px] font-medium transition-colors whitespace-nowrap"
                >
                  <Rocket className="w-3.5 h-3.5" />
                  <span>Confirm Deployment Gate</span>
                </button>
              )}
            </div>
          </div>
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* Live DevOps Pipeline Agent Readiness Runner */}
      <motion.section
        aria-label="DevOps Pipeline Agent readiness analyzer"
        variants={WORKBENCH_CARD_ITEM}
        whileHover={FLOAT_CARD_HOVER}
        transition={FLOAT_CARD_SPRING}
        className="rounded-2xl liquid-glass-float-card p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[13.5px] font-semibold text-[#111827] dark:text-slate-100">
              Live Pipeline &amp; Blast-Radius Check
            </h3>
            <p className="text-[12px] text-slate-700 dark:text-slate-200">
              Correlates this pull request with deployment history, linked incidents, and operational runbooks.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunForgePrCheck}
            disabled={forgeLoading}
            aria-label={`Check release readiness for PR #${activePr.prNumber}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0369A1] hover:bg-[#075985] dark:bg-sky-600 dark:hover:bg-sky-500 text-white text-[12.5px] font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {forgeLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>Predict Release Risk (PR #{activePr.prNumber})</span>
          </button>
        </div>

        {forgeError && (
          <p role="alert" className="text-[12.5px] text-rose-600 dark:text-rose-400">
            {forgeError}
          </p>
        )}

        {forgeResult && (
          <div className="pt-2 space-y-2 text-[12.5px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-[#111827] dark:text-slate-100">
                Readiness Result:{' '}
                <span className="font-mono font-semibold text-sky-700 dark:text-sky-400">
                  {forgeResult.readinessLabel} ({forgeResult.readinessScore}%)
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 text-[12px] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Auto-merge off · Requires human sign-off</span>
              </span>
            </div>
            <p className="text-slate-700 dark:text-slate-200">
              Correlated Incidents ({forgeResult.linkedIssues.map((i) => i.key).join(', ') || 'none'}) ·
              Runbooks ({forgeResult.linkedConfluenceDocs.map((d) => d.id.toUpperCase()).join(', ') || 'none'}) ·
              Reviewers ({forgeResult.suggestedReviewers.map((r) => r.displayName).join(', ')})
            </p>
          </div>
        )}
      </motion.section>
    </motion.div>
  );
}
