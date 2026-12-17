import { motion } from 'motion/react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Sparkles,
  Timer,
} from 'lucide-react';
import type { ManagerProjectItem } from '../engine/managerProjects';
import {
  FLOAT_CARD_HOVER,
  FLOAT_CARD_LARGE_HOVER,
  FLOAT_CARD_SPRING,
  FLOAT_CARD_TAP,
} from './liquidGlassMotion';

interface ManagerProjectInsightsProps {
  projects: ManagerProjectItem[];
  selectedProjectId: string;
  rovoAnalysisByProject: Record<string, string>;
  rovoAnalyzingProjectId: string | null;
  onSelectProject: (projectId: string) => void;
  onAnalyzeProjectWithRovo: (project: ManagerProjectItem) => void;
  onMessageLeadInChat: (leadName: string, project: ManagerProjectItem) => void;
  onJumpToModule: (threadId: string, mode?: 'conversation' | 'workbench') => void;
}

export function ManagerProjectInsights({
  projects,
  selectedProjectId,
  rovoAnalysisByProject,
  rovoAnalyzingProjectId,
  onSelectProject,
  onAnalyzeProjectWithRovo,
  onMessageLeadInChat,
  onJumpToModule,
}: ManagerProjectInsightsProps) {
  const selectedProject =
    projects.find((p) => p.id === selectedProjectId) ?? projects[0];

  const delayedCount = projects.filter((p) => p.healthStatus === 'Delayed').length;
  const atRiskCount = projects.filter((p) => p.healthStatus === 'At Risk').length;
  const onTrackCount = projects.filter((p) => p.healthStatus === 'On Track').length;

  const isAnalyzing = rovoAnalyzingProjectId === selectedProject?.id;
  const liveRovoAnalysis =
    selectedProject && rovoAnalysisByProject[selectedProject.id];

  const statusTone = (status: ManagerProjectItem['healthStatus']) => {
    if (status === 'Delayed') {
      return {
        text: 'text-rose-700 dark:text-rose-300',
        bar: 'from-rose-500 to-amber-500',
        surface: 'bg-rose-500/12 dark:bg-rose-500/18',
      };
    }
    if (status === 'At Risk') {
      return {
        text: 'text-amber-700 dark:text-amber-300',
        bar: 'from-amber-500 to-orange-400',
        surface: 'bg-amber-500/12 dark:bg-amber-500/18',
      };
    }
    return {
      text: 'text-emerald-700 dark:text-emerald-300',
      bar: 'from-emerald-500 to-teal-400',
      surface: 'bg-emerald-500/12 dark:bg-emerald-500/18',
    };
  };

  if (!selectedProject) return null;
  const selectedTone = statusTone(selectedProject.healthStatus);

  return (
    <motion.section
      aria-label="Project Progress and Ops Pilot AI Concern Analysis"
      whileHover={FLOAT_CARD_LARGE_HOVER}
      transition={FLOAT_CARD_SPRING}
      className="rounded-[22px] liquid-glass-manager-card p-4 sm:p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-[19px] sm:text-[21px] font-semibold tracking-tight text-[#0F172A] dark:text-white">
            Project Progress & Ops Pilot AI Concern Analysis
          </h2>
          <p className="text-[12px] text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
            {projects.length} active initiatives · {delayedCount} delayed ·{' '}
            {atRiskCount} at risk · {onTrackCount} on track
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => onJumpToModule('thread-bridge', 'workbench')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass-pill text-[11.5px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
          >
            <CalendarClock className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Open Handovers</span>
          </button>
          <motion.button
            type="button"
            whileTap={FLOAT_CARD_TAP}
            onClick={() => onAnalyzeProjectWithRovo(selectedProject)}
            disabled={isAnalyzing}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#2563EB] hover:bg-blue-700 text-white text-[12px] font-semibold shadow-sm whitespace-nowrap disabled:opacity-60"
          >
            {isAnalyzing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {isAnalyzing ? 'Analyzing with Ops Pilot...' : 'Analyze with Ops Pilot AI'}
            </span>
          </motion.button>
        </div>
      </div>

      {/* Main Split Grid: Project Portfolio Cards (left 5 cols) + Rovo AI Concern Breakdown (right 7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Portfolio List */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
          {projects.map((proj) => {
            const active = proj.id === selectedProject.id;
            const tone = statusTone(proj.healthStatus);
            return (
              <motion.button
                key={proj.id}
                type="button"
                whileHover={FLOAT_CARD_HOVER}
                whileTap={FLOAT_CARD_TAP}
                transition={FLOAT_CARD_SPRING}
                onClick={() => onSelectProject(proj.id)}
                className={`w-full text-left rounded-[18px] p-3.5 space-y-2 transition-colors ${
                  active
                    ? 'bg-white/85 dark:bg-white/[0.12] ring-1 ring-[#2563EB]/45 shadow-[0_12px_28px_-8px_rgba(37,99,235,0.22)]'
                    : 'liquid-glass-manager-subcard'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold leading-snug truncate text-[#0F172A] dark:text-white">
                      {proj.name}
                    </p>
                    <p className="text-[11px] text-slate-700 dark:text-slate-200 truncate mt-0.5 tabular-nums">
                      {proj.code} · {proj.durationLabel} · {proj.dateWindow}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold whitespace-nowrap shrink-0 tabular-nums ${tone.text}`}
                  >
                    {proj.delayDays > 0
                      ? `${proj.healthStatus} (+${proj.delayDays}d)`
                      : 'On Track'}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] tabular-nums">
                    <span className="text-slate-600 dark:text-slate-300 truncate">
                      Lead: {proj.leadName}
                    </span>
                    <span className="font-mono font-semibold text-[#0F172A] dark:text-white">
                      {proj.progressPercent}% done · {proj.elapsedPercent}% time
                    </span>
                  </div>
                  <div className="relative h-2 rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${tone.bar}`}
                      style={{ width: `${proj.progressPercent}%` }}
                    />
                    <span
                      title={`Timeline elapsed: ${proj.elapsedPercent}%`}
                      style={{ left: `${proj.elapsedPercent}%` }}
                      className="absolute top-0 bottom-0 w-0.5 bg-slate-900/50 dark:bg-white/70"
                    />
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Selected Project Details & Rovo AI Concern Analysis */}
        <div className="lg:col-span-7 rounded-[20px] liquid-glass-manager-subcard p-4 sm:p-5 flex flex-col justify-between gap-3.5">
          <div className="space-y-3">
            {/* Project Top Summary */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-[11.5px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                    {selectedProject.code}
                  </span>
                  <span aria-hidden="true" className="text-slate-700">
                    ·
                  </span>
                  <span className="text-[12px] text-slate-600 dark:text-slate-300">
                    {selectedProject.department}
                  </span>
                  <span aria-hidden="true" className="text-slate-700">
                    ·
                  </span>
                  <span className="text-[12px] text-slate-600 dark:text-slate-300 tabular-nums">
                    Duration: {selectedProject.durationLabel} (
                    {selectedProject.dateWindow})
                  </span>
                </div>
                <h3 className="font-display text-[17px] sm:text-[18px] font-semibold text-[#0F172A] dark:text-white">
                  {selectedProject.name}
                </h3>
              </div>

              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11.5px] font-semibold tabular-nums whitespace-nowrap ${selectedTone.surface} ${selectedTone.text}`}
              >
                {selectedProject.delayDays > 0 ? (
                  <AlertTriangle className="w-3.5 h-3.5" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {selectedProject.delayDays > 0
                    ? `${selectedProject.healthStatus} · +${selectedProject.delayDays} days behind`
                    : 'On Schedule · 0 days delay'}
                </span>
              </div>
            </div>

            {/* Key Schedule & Ownership Telemetry Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              <div className="rounded-xl bg-white/55 dark:bg-white/[0.04] px-3 py-2">
                <p className="text-[10.5px] text-slate-700 dark:text-slate-200">
                  Duration
                </p>
                <p className="text-[13px] font-semibold tabular-nums mt-0.5">
                  {selectedProject.durationLabel}
                </p>
              </div>
              <div className="rounded-xl bg-white/55 dark:bg-white/[0.04] px-3 py-2">
                <p className="text-[10.5px] text-slate-700 dark:text-slate-200">
                  Progress vs Time
                </p>
                <p className="text-[13px] font-semibold tabular-nums mt-0.5">
                  {selectedProject.progressPercent}% /{' '}
                  {selectedProject.elapsedPercent}%
                </p>
              </div>
              <div className="rounded-xl bg-white/55 dark:bg-white/[0.04] px-3 py-2">
                <p className="text-[10.5px] text-slate-700 dark:text-slate-200">
                  Schedule Variance
                </p>
                <p
                  className={`text-[13px] font-semibold tabular-nums mt-0.5 ${selectedTone.text}`}
                >
                  {selectedProject.delayDays > 0
                    ? `+${selectedProject.delayDays} days delay`
                    : 'On Track'}
                </p>
              </div>
              <div className="rounded-xl bg-white/55 dark:bg-white/[0.04] px-3 py-2">
                <p className="text-[10.5px] text-slate-700 dark:text-slate-200">
                  Linked Tickets
                </p>
                <p className="text-[12.5px] font-mono font-semibold truncate mt-0.5">
                  {selectedProject.linkedIssueKeys.join(', ')}
                </p>
              </div>
            </div>

            {/* Rovo AI Concern Analysis Panel */}
            <div className="rounded-2xl bg-white/65 dark:bg-white/[0.05] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" />
                  <span className="text-[12.5px] font-semibold text-[#0F172A] dark:text-white">
                    Ops Pilot AI Progress & Concern Analysis
                  </span>
                </div>
                <span className="text-[11px] text-slate-700 dark:text-slate-200 flex items-center gap-1">
                  <Timer className="w-3 h-3" />
                  <span>{liveRovoAnalysis ? 'Live Ops Pilot Synthesis' : 'Continuous Audit'}</span>
                </span>
              </div>

              <p className="text-[12.5px] text-slate-700 dark:text-slate-200 leading-relaxed">
                {liveRovoAnalysis ?? selectedProject.rovoAnalysisSummary}
              </p>

              <ul className="space-y-1.5 text-[12px] text-slate-600 dark:text-slate-300">
                {selectedProject.rovoConcerns.map((concern) => (
                  <li key={concern} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                    />
                    <span>{concern}</span>
                  </li>
                ))}
              </ul>

              {selectedProject.leaveImpactNote && (
                <p className="text-[11.5px] text-amber-800 dark:text-amber-300 bg-amber-500/10 rounded-xl px-3 py-2">
                  Leave & Coverage Impact: {selectedProject.leaveImpactNote}
                </p>
              )}
            </div>
          </div>

          {/* Bottom Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-200/60 dark:border-white/[0.08]">
            <p className="text-[11.5px] text-slate-600 dark:text-slate-300 flex-1 min-w-[200px]">
              Recommended: {selectedProject.rovoNextAction}
            </p>
            <motion.button
              type="button"
              whileTap={FLOAT_CARD_TAP}
              onClick={() =>
                onMessageLeadInChat(selectedProject.leadName, selectedProject)
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full liquid-glass-pill text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap shrink-0 hover:scale-[1.02]"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Discuss with {selectedProject.leadName.split(' ')[0]}</span>
            </motion.button>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
