import type { Department, KnowledgeCaptureDraft } from '../types/campuspilot';
import {
  STICKY_NOTE_CATEGORY_META,
  type StickyNoteCategory,
} from './stickyNotes';

export type MeetingTimerTopicType = 'ticket' | 'decision';

export type MeetingTimerStatus = 'running' | 'paused' | 'completed';

export type MeetingTimerUrgency = 'calm' | 'warning' | 'critical' | 'done';

export interface MeetingTimerNote {
  id: string;
  text: string;
  recordedAtClock: string;
}

export interface MeetingAgendaPoint {
  id: string;
  text: string;
  category: StickyNoteCategory;
  completed: boolean;
  sourceStickyNoteId?: string;
}

export interface MeetingTimerSession {
  id: string;
  topicType: MeetingTimerTopicType;
  targetRef: string;
  targetTitle: string;
  department?: string;
  durationSec: number;
  remainingSec: number;
  status: MeetingTimerStatus;
  startedAtMs: number;
  agendaNote?: string;
  checklist: MeetingAgendaPoint[];
  notes: MeetingTimerNote[];
}

export const MEETING_TIMER_PRESETS_MIN = [5, 10, 15, 25, 30] as const;

export function createAgendaPoint(params: {
  text: string;
  category?: StickyNoteCategory;
  completed?: boolean;
  sourceStickyNoteId?: string;
  nowMs?: number;
}): MeetingAgendaPoint {
  const nowMs = params.nowMs ?? Date.now();
  return {
    id: `ag-${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
    text: params.text.trim(),
    category: params.category ?? 'action',
    completed: Boolean(params.completed),
    sourceStickyNoteId: params.sourceStickyNoteId,
  };
}

export function mergeAgendaPoints(
  existing: MeetingAgendaPoint[],
  incoming: Array<{
    text: string;
    category?: StickyNoteCategory;
    sourceStickyNoteId?: string;
  }>,
  nowMs = Date.now()
): MeetingAgendaPoint[] {
  const seen = new Set(existing.map((item) => item.text.trim().toLowerCase()));
  const additions: MeetingAgendaPoint[] = [];

  incoming.forEach((item, idx) => {
    const trimmed = item.text.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    additions.push(
      createAgendaPoint({
        text: trimmed,
        category: item.category ?? 'action',
        sourceStickyNoteId: item.sourceStickyNoteId,
        nowMs: nowMs + idx,
      })
    );
  });

  return [...existing, ...additions];
}

export function createMeetingTimerSession(params: {
  topicType: MeetingTimerTopicType;
  targetRef: string;
  targetTitle: string;
  department?: string;
  durationMinutes: number;
  agendaNote?: string;
  checklist?: MeetingAgendaPoint[];
  nowMs?: number;
}): MeetingTimerSession {
  const clampedMinutes = Math.max(1, Math.min(90, Math.round(params.durationMinutes)));
  const durationSec = clampedMinutes * 60;
  const nowMs = params.nowMs ?? Date.now();
  return {
    id: `mt-${nowMs}`,
    topicType: params.topicType,
    targetRef: params.targetRef.trim(),
    targetTitle: params.targetTitle.trim(),
    department: params.department,
    durationSec,
    remainingSec: durationSec,
    status: 'running',
    startedAtMs: nowMs,
    agendaNote: params.agendaNote?.trim() || undefined,
    checklist: (params.checklist ?? []).map((item) => ({
      ...item,
      text: item.text.trim(),
    })),
    notes: [],
  };
}

export function formatTimerClock(totalSeconds: number): string {
  const safeSec = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function computeTimerProgress(
  durationSec: number,
  remainingSec: number
): {
  elapsedSec: number;
  progressRatio: number;
  remainingRatio: number;
  urgency: MeetingTimerUrgency;
} {
  const safeDuration = Math.max(1, durationSec);
  const safeRemaining = Math.max(0, Math.min(safeDuration, remainingSec));
  const elapsedSec = safeDuration - safeRemaining;
  const remainingRatio = safeRemaining / safeDuration;
  const progressRatio = elapsedSec / safeDuration;

  let urgency: MeetingTimerUrgency = 'calm';
  if (safeRemaining === 0) {
    urgency = 'done';
  } else if (safeRemaining <= 20 || remainingRatio <= 0.1) {
    urgency = 'critical';
  } else if (safeRemaining <= 60 || remainingRatio <= 0.25) {
    urgency = 'warning';
  }

  return {
    elapsedSec,
    progressRatio,
    remainingRatio,
    urgency,
  };
}

export function computeAgendaCompletion(checklist: MeetingAgendaPoint[]): {
  completed: number;
  total: number;
  percent: number;
} {
  const total = checklist.length;
  if (total === 0) {
    return { completed: 0, total: 0, percent: 0 };
  }
  const completed = checklist.filter((item) => item.completed).length;
  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
  };
}

export function toggleAgendaPointInSession(
  session: MeetingTimerSession,
  pointId: string
): MeetingTimerSession {
  return {
    ...session,
    checklist: session.checklist.map((item) =>
      item.id === pointId ? { ...item, completed: !item.completed } : item
    ),
  };
}

export function addAgendaPointToSession(
  session: MeetingTimerSession,
  params: {
    text: string;
    category?: StickyNoteCategory;
    sourceStickyNoteId?: string;
    nowMs?: number;
  }
): MeetingTimerSession {
  const trimmed = params.text.trim();
  if (!trimmed) return session;
  return {
    ...session,
    checklist: mergeAgendaPoints(
      session.checklist,
      [
        {
          text: trimmed,
          category: params.category ?? 'action',
          sourceStickyNoteId: params.sourceStickyNoteId,
        },
      ],
      params.nowMs
    ),
  };
}

export function removeAgendaPointFromSession(
  session: MeetingTimerSession,
  pointId: string
): MeetingTimerSession {
  return {
    ...session,
    checklist: session.checklist.filter((item) => item.id !== pointId),
  };
}

export function tickTimerSession(
  session: MeetingTimerSession,
  deltaSec = 1
): MeetingTimerSession {
  if (session.status !== 'running') return session;
  const nextRemaining = Math.max(0, session.remainingSec - Math.max(0, deltaSec));
  return {
    ...session,
    remainingSec: nextRemaining,
    status: nextRemaining === 0 ? 'completed' : 'running',
  };
}

export function extendTimerSession(
  session: MeetingTimerSession,
  extraMinutes: number
): MeetingTimerSession {
  const extraSec = Math.max(60, Math.round(extraMinutes * 60));
  return {
    ...session,
    durationSec: session.durationSec + extraSec,
    remainingSec: session.remainingSec + extraSec,
    status: session.status === 'completed' ? 'running' : session.status,
  };
}

export function resetTimerSession(session: MeetingTimerSession): MeetingTimerSession {
  return {
    ...session,
    remainingSec: session.durationSec,
    status: 'paused',
  };
}

export function buildTimerSummaryMessage(
  session: MeetingTimerSession,
  facilitatorName: string
): string {
  const { elapsedSec } = computeTimerProgress(session.durationSec, session.remainingSec);
  const elapsedMin = Math.max(1, Math.round(elapsedSec / 60));
  const topicLabel =
    session.topicType === 'ticket' ? 'Incident / Work Item' : 'Decision ADR';
  const lines = [
    `Time-boxed ${topicLabel} discussion completed (${elapsedMin} min logged by ${facilitatorName}) for ${session.targetRef}: "${session.targetTitle}".`,
  ];
  if (session.agendaNote) {
    lines.push(`Focus: ${session.agendaNote}`);
  }
  if (session.checklist.length > 0) {
    const stats = computeAgendaCompletion(session.checklist);
    lines.push(
      `Agenda completion: ${stats.completed}/${stats.total} points completed (${stats.percent}%).`
    );
    const doneItems = session.checklist.filter((item) => item.completed);
    const openItems = session.checklist.filter((item) => !item.completed);
    if (doneItems.length > 0) {
      lines.push(
        `Completed points:\n${doneItems
          .map(
            (item) =>
              `✓ [${STICKY_NOTE_CATEGORY_META[item.category].label}] ${item.text}`
          )
          .join('\n')}`
      );
    }
    if (openItems.length > 0) {
      lines.push(
        `Open follow-ups:\n${openItems
          .map(
            (item) =>
              `○ [${STICKY_NOTE_CATEGORY_META[item.category].label}] ${item.text}`
          )
          .join('\n')}`
      );
    }
  }
  if (session.notes.length > 0) {
    lines.push(
      `Captured notes:\n${session.notes
        .map((n) => `• [${n.recordedAtClock}] ${n.text}`)
        .join('\n')}`
    );
  }
  return lines.join('\n');
}

export function buildMeetingMarkdownBrief(
  session: MeetingTimerSession,
  facilitatorName: string,
  generatedAtIso = new Date().toISOString()
): string {
  const { elapsedSec } = computeTimerProgress(session.durationSec, session.remainingSec);
  const elapsedMin = Math.max(1, Math.round(elapsedSec / 60));
  const stats = computeAgendaCompletion(session.checklist);
  const doneItems = session.checklist.filter((item) => item.completed);
  const openItems = session.checklist.filter((item) => !item.completed);
  const topicLabel =
    session.topicType === 'ticket' ? 'Incident / Work Item' : 'Decision Record (ADR)';

  const lines: string[] = [
    `# Meeting Brief — ${session.targetRef}: ${session.targetTitle}`,
    '',
    `- **Subject Type**: ${topicLabel}`,
    `- **Reference**: \`${session.targetRef}\``,
    `- **Department**: ${session.department ?? 'Cross-Functional'}`,
    `- **Facilitator**: ${facilitatorName}`,
    `- **Time-Box**: ${elapsedMin} min logged (of ${Math.round(session.durationSec / 60)} min planned)`,
    `- **Generated**: ${generatedAtIso}`,
  ];

  if (session.agendaNote) {
    lines.push(`- **Discussion Goal**: ${session.agendaNote}`);
  }

  lines.push('');
  lines.push(
    `## Agenda Completion (${stats.completed}/${stats.total} · ${stats.percent}%)`
  );
  lines.push('');

  if (session.checklist.length === 0) {
    lines.push('_No pre-meeting agenda points were attached._');
  } else {
    if (doneItems.length > 0) {
      lines.push('### Completed Points');
      doneItems.forEach((item) => {
        lines.push(
          `- [x] **[${STICKY_NOTE_CATEGORY_META[item.category].label}]** ${item.text}`
        );
      });
      lines.push('');
    }
    if (openItems.length > 0) {
      lines.push('### Open Follow-Ups (Carried Over)');
      openItems.forEach((item) => {
        lines.push(
          `- [ ] **[${STICKY_NOTE_CATEGORY_META[item.category].label}]** ${item.text}`
        );
      });
      lines.push('');
    }
  }

  lines.push('## Live Discussion Notes');
  lines.push('');
  if (session.notes.length === 0) {
    lines.push('_No timestamped notes recorded._');
  } else {
    session.notes.forEach((note) => {
      lines.push(`- \`${note.recordedAtClock}\` ${note.text}`);
    });
  }

  lines.push('');
  return lines.join('\n');
}

export function buildConfluenceCaptureFromMeeting(
  session: MeetingTimerSession,
  facilitatorName: string,
  fallbackDepartment: Department
): KnowledgeCaptureDraft {
  const { elapsedSec } = computeTimerProgress(session.durationSec, session.remainingSec);
  const elapsedMin = Math.max(1, Math.round(elapsedSec / 60));
  const stats = computeAgendaCompletion(session.checklist);
  const doneItems = session.checklist.filter((item) => item.completed);
  const openItems = session.checklist.filter((item) => !item.completed);
  const decisionPoints = session.checklist.filter(
    (item) => item.category === 'decision'
  );
  const blockerPoints = session.checklist.filter(
    (item) => item.category === 'blocker'
  );

  const resolvedDept = (session.department as Department) || fallbackDepartment;

  return {
    id: `kc-mt-${Date.now()}`,
    sourceIssueKey: session.targetRef,
    title: `Meeting Outcomes (${session.targetRef}): ${session.targetTitle}`,
    space:
      session.topicType === 'decision'
        ? 'Architecture & Decisions'
        : `${resolvedDept} Runbooks`,
    department: resolvedDept,
    author: facilitatorName,
    problemOrObjective:
      session.agendaNote ||
      `Time-boxed ${elapsedMin}-minute review for ${session.targetRef}: ${session.targetTitle}.`,
    investigation:
      session.notes.length > 0
        ? session.notes.map((n) => `[${n.recordedAtClock}] ${n.text}`).join('\n')
        : blockerPoints.length > 0
          ? blockerPoints.map((b) => `• Blocker: ${b.text}`).join('\n')
          : `Reviewed active status and dependencies for ${session.targetRef} during the ${elapsedMin}-minute session.`,
    actionsTaken:
      doneItems.length > 0
        ? doneItems
            .map(
              (item) =>
                `✓ [${STICKY_NOTE_CATEGORY_META[item.category].label}] ${item.text}`
            )
            .join('\n')
        : 'Time-boxed alignment completed; see notes for captured actions.',
    outcome:
      stats.total > 0
        ? `Completed ${stats.completed} of ${stats.total} pre-meeting agenda points (${stats.percent}%).${
            openItems.length > 0
              ? ` ${openItems.length} remaining item${openItems.length === 1 ? '' : 's'} converted to follow-up tracking.`
              : ' All agenda points resolved.'
          }`
        : `Completed ${elapsedMin}-minute discussion on ${session.targetRef}.`,
    importantDecisions:
      decisionPoints.length > 0
        ? decisionPoints
            .map((d) => `${d.completed ? '✓' : '○'} ${d.text}`)
            .join('\n')
        : 'No new formal ADR supersession recorded; aligned on existing ownership and scope.',
    lessonsLearned:
      openItems.length > 0
        ? `Carry-over follow-ups:\n${openItems
            .map(
              (item) =>
                `• [${STICKY_NOTE_CATEGORY_META[item.category].label}] ${item.text}`
            )
            .join('\n')}`
        : 'Pre-meeting sticky note checklist kept the time-boxed discussion focused and complete.',
    references: [session.targetRef],
    status: 'Draft',
  };
}
