import type {
  ContextBridgeHandover,
  JiraIssue,
  WorkspaceThread,
} from '../types/campuspilot';
import type { ManagerProjectItem } from './managerProjects';

export type TaskUrgencyLevel = 'critical' | 'high' | 'medium' | 'low';

export interface TaskUrgencyPulseConfig {
  level: TaskUrgencyLevel;
  pulseDurationSec: number;
  pulseGlowLight: string;
  pulseGlowDark: string;
  label: string;
}

export const URGENCY_PULSE_PRESETS: Record<
  TaskUrgencyLevel,
  TaskUrgencyPulseConfig
> = {
  critical: {
    level: 'critical',
    pulseDurationSec: 2.0,
    pulseGlowLight: 'rgba(244, 63, 94, 0.24)',
    pulseGlowDark: 'rgba(251, 113, 133, 0.26)',
    label: 'Critical urgency',
  },
  high: {
    level: 'high',
    pulseDurationSec: 3.0,
    pulseGlowLight: 'rgba(245, 158, 11, 0.2)',
    pulseGlowDark: 'rgba(251, 191, 36, 0.22)',
    label: 'High urgency',
  },
  medium: {
    level: 'medium',
    pulseDurationSec: 4.4,
    pulseGlowLight: 'rgba(56, 189, 248, 0.16)',
    pulseGlowDark: 'rgba(56, 189, 248, 0.18)',
    label: 'Normal cadence',
  },
  low: {
    level: 'low',
    pulseDurationSec: 6.2,
    pulseGlowLight: 'rgba(16, 185, 129, 0.14)',
    pulseGlowDark: 'rgba(52, 211, 153, 0.16)',
    label: 'Calm / on track',
  },
};

export function resolveWorkspaceTaskUrgency(params: {
  activeThread: WorkspaceThread;
  issues: JiraIssue[];
  selectedIssueKey: string;
  handovers?: ContextBridgeHandover[];
  selectedHandoverId?: string;
}): TaskUrgencyPulseConfig {
  const { activeThread, issues, selectedIssueKey, handovers = [], selectedHandoverId } =
    params;

  // Check active handover blockers when focused on ContextBridge
  if (activeThread.kind === 'context-bridge') {
    const activeHandover =
      handovers.find((h) => h.id === (selectedHandoverId ?? activeThread.activeContextId)) ??
      handovers[0];
    if (activeHandover) {
      if (activeHandover.blockers.length > 0) {
        return URGENCY_PULSE_PRESETS.high;
      }
      if (activeHandover.status === 'Completed') {
        return URGENCY_PULSE_PRESETS.low;
      }
      return URGENCY_PULSE_PRESETS.medium;
    }
  }

  // Match active Jira issue by thread activeContextId or selectedIssueKey
  const candidateIssue =
    issues.find(
      (i) => i.key.toUpperCase() === (activeThread.activeContextId ?? '').toUpperCase()
    ) ??
    issues.find((i) => i.key.toUpperCase() === selectedIssueKey.toUpperCase()) ??
    issues.find((i) => i.department === activeThread.department && i.status !== 'Resolved') ??
    issues[0];

  if (!candidateIssue) {
    return URGENCY_PULSE_PRESETS.medium;
  }

  if (candidateIssue.status === 'Resolved') {
    return URGENCY_PULSE_PRESETS.low;
  }

  if (candidateIssue.priority === 'Critical') {
    return URGENCY_PULSE_PRESETS.critical;
  }
  if (
    candidateIssue.priority === 'High' ||
    candidateIssue.status === 'Investigating'
  ) {
    return URGENCY_PULSE_PRESETS.high;
  }
  if (candidateIssue.priority === 'Medium') {
    return URGENCY_PULSE_PRESETS.medium;
  }
  return URGENCY_PULSE_PRESETS.low;
}

export function resolveManagerTaskUrgency(params: {
  projects: ManagerProjectItem[];
  selectedProjectId?: string;
}): TaskUrgencyPulseConfig {
  const { projects, selectedProjectId } = params;
  const activeProject =
    projects.find((p) => p.id === selectedProjectId) ?? projects[0];

  if (!activeProject) {
    return URGENCY_PULSE_PRESETS.medium;
  }

  if (activeProject.healthStatus === 'Delayed' || activeProject.delayDays >= 3) {
    return URGENCY_PULSE_PRESETS.critical;
  }
  if (activeProject.healthStatus === 'At Risk' || activeProject.delayDays > 0) {
    return URGENCY_PULSE_PRESETS.high;
  }
  if (activeProject.openIssueCount > 0) {
    return URGENCY_PULSE_PRESETS.medium;
  }
  return URGENCY_PULSE_PRESETS.low;
}
