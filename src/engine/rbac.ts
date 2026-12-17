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
  TeamFocusMode,
  UserAccountRole,
  VideoBriefing,
  WorkspaceThread,
  WorkspaceTrack,
} from '../types/campuspilot.ts';
import type { AutomationRoutine } from '../types/campuspilot.ts';
import type { StickyNote } from './stickyNotes.ts';

export const SOFTWARE_DEPARTMENTS: readonly Department[] = [
  'Engineering',
  'DevOps',
  'QA',
  'Product',
  'Customer Support',
];

export const BUSINESS_DEPARTMENTS: readonly Department[] = [
  'Sales',
  'Legal',
  'HR',
  'Marketing',
  'Finance',
  'Operations',
];

export const ALL_TRACK_DEPARTMENTS: readonly Department[] = [
  ...SOFTWARE_DEPARTMENTS,
  ...BUSINESS_DEPARTMENTS,
];

const SOFTWARE_DEPT_SET = new Set<Department>(SOFTWARE_DEPARTMENTS);
const BUSINESS_DEPT_SET = new Set<Department>(BUSINESS_DEPARTMENTS);

const SOFTWARE_ALLOWED_MODULES = new Set<ModuleKind>([
  'hub',
  'issue-intelligence',
  'pr-deploy',
  'teamwork-graph',
  'expert-connect',
  'context-bridge',
  'decision-memory',
  'knowledge-flow',
  'video-briefings',
  'department',
]);

const BUSINESS_ALLOWED_MODULES = new Set<ModuleKind>([
  'hub',
  'teamwork-graph',
  'expert-connect',
  'context-bridge',
  'decision-memory',
  'knowledge-flow',
  'video-briefings',
  'department',
]);

export function resolveWorkspaceTrack(
  accountRole?: UserAccountRole,
  requestedTrack?: WorkspaceTrack
): WorkspaceTrack {
  if (accountRole === 'manager') return 'executive';
  if (requestedTrack === 'business') return 'business';
  return 'software';
}

export function getDepartmentsForTrack(track: WorkspaceTrack): Department[] {
  if (track === 'executive') return [...ALL_TRACK_DEPARTMENTS];
  if (track === 'business') return [...BUSINESS_DEPARTMENTS];
  return [...SOFTWARE_DEPARTMENTS];
}

export function getDefaultDepartmentForTrack(track: WorkspaceTrack): Department {
  if (track === 'business') return 'Sales';
  if (track === 'executive') return 'Product';
  return 'Engineering';
}

export function getDefaultFocusModeForTrack(track: WorkspaceTrack): TeamFocusMode {
  if (track === 'software') return 'software';
  if (track === 'business') return 'business';
  return 'all';
}

export function clampPermittedDepartmentsForTrack(
  departments: readonly Department[] | undefined,
  track: WorkspaceTrack
): Department[] {
  const trackAllowed = getDepartmentsForTrack(track);
  if (!departments || departments.length === 0) {
    return trackAllowed;
  }
  const trackSet = new Set<Department>(trackAllowed);
  const filtered = departments.filter((dept) => trackSet.has(dept));
  return filtered.length > 0 ? Array.from(new Set(filtered)) : trackAllowed;
}

export function isDepartmentInTrack(
  department: Department,
  track: WorkspaceTrack
): boolean {
  if (track === 'executive') return true;
  if (track === 'software') return SOFTWARE_DEPT_SET.has(department);
  return BUSINESS_DEPT_SET.has(department);
}

export function isModuleAllowedForTrack(
  kind: ModuleKind,
  track: WorkspaceTrack
): boolean {
  if (track === 'executive') return true;
  if (track === 'software') return SOFTWARE_ALLOWED_MODULES.has(kind);
  return BUSINESS_ALLOWED_MODULES.has(kind);
}

export function canSwitchTeamFocus(track: WorkspaceTrack): boolean {
  return track === 'executive';
}

export function canAccessManagerDashboard(track: WorkspaceTrack): boolean {
  return track === 'executive';
}

export function canAccessPullRequests(track: WorkspaceTrack): boolean {
  return track === 'software' || track === 'executive';
}

export function canAccessIssueIntelligence(track: WorkspaceTrack): boolean {
  return track === 'software' || track === 'executive';
}

export function canAccessBusinessSlas(track: WorkspaceTrack): boolean {
  return track === 'business' || track === 'executive';
}

export function canExportExecutiveBrief(track: WorkspaceTrack): boolean {
  return track === 'business' || track === 'executive';
}

export function getWorkspaceTrackLabel(track: WorkspaceTrack): string {
  if (track === 'executive') return 'Manager Oversight';
  if (track === 'business') return 'Business Teams';
  return 'Software Employees';
}

export function getWorkspacePrivacyNotice(track: WorkspaceTrack): string {
  if (track === 'executive') {
    return 'Manager view across your permitted Software and Business teams.';
  }
  if (track === 'business') {
    return 'Business Team access: Sales, Legal, HR, Marketing, Finance & deadlines. Software code and pull requests stay private.';
  }
  return 'Software Employee access: Engineering, DevOps, QA, Product & Support. Sales, Legal, HR & Finance records stay private.';
}

function hasIntersection(
  allowedDepartments: readonly Department[] | undefined,
  permittedDepartments: readonly Department[]
): boolean {
  if (!allowedDepartments || allowedDepartments.length === 0) return true;
  return allowedDepartments.some((dept) => permittedDepartments.includes(dept));
}

export function filterThreadsForAccess(
  threads: WorkspaceThread[],
  track: WorkspaceTrack,
  permittedDepartments: Department[]
): WorkspaceThread[] {
  const permittedSet = new Set(clampPermittedDepartmentsForTrack(permittedDepartments, track));
  return threads.filter((thread) => {
    if (!isModuleAllowedForTrack(thread.kind, track)) return false;

    if (thread.kind === 'department' && thread.department) {
      if (!isDepartmentInTrack(thread.department, track)) return false;
      return permittedSet.has(thread.department);
    }

    if (track === 'software' && thread.teamCategory === 'business') return false;
    if (track === 'business' && thread.teamCategory === 'software') return false;
    return true;
  });
}

export function filterIssuesForAccess(
  issues: JiraIssue[],
  track: WorkspaceTrack,
  permittedDepartments: Department[]
): JiraIssue[] {
  const scoped = clampPermittedDepartmentsForTrack(permittedDepartments, track);
  return issues.filter(
    (issue) =>
      isDepartmentInTrack(issue.department, track) &&
      hasIntersection(issue.allowedDepartments, scoped)
  );
}

export function filterDocsForAccess(
  docs: KnowledgeDocument[],
  track: WorkspaceTrack,
  permittedDepartments: Department[]
): KnowledgeDocument[] {
  const scoped = clampPermittedDepartmentsForTrack(permittedDepartments, track);
  return docs.filter(
    (doc) =>
      isDepartmentInTrack(doc.department, track) &&
      hasIntersection(doc.allowedDepartments, scoped)
  );
}

export function filterDecisionsForAccess(
  decisions: DecisionRecord[],
  track: WorkspaceTrack,
  permittedDepartments: Department[]
): DecisionRecord[] {
  const scoped = clampPermittedDepartmentsForTrack(permittedDepartments, track);
  return decisions.filter((decision) => {
    if (decision.code === 'DEC-019') return true;
    return (
      isDepartmentInTrack(decision.department, track) &&
      hasIntersection(decision.allowedDepartments, scoped)
    );
  });
}

export function filterHandoversForAccess(
  handovers: ContextBridgeHandover[],
  track: WorkspaceTrack,
  permittedDepartments: Department[]
): ContextBridgeHandover[] {
  const scoped = clampPermittedDepartmentsForTrack(permittedDepartments, track);
  return handovers.filter(
    (handover) =>
      isDepartmentInTrack(handover.department, track) &&
      hasIntersection(handover.allowedDepartments ?? [handover.department], scoped)
  );
}

export function filterVideosForAccess(
  videos: VideoBriefing[],
  track: WorkspaceTrack,
  permittedDepartments: Department[]
): VideoBriefing[] {
  const scoped = clampPermittedDepartmentsForTrack(permittedDepartments, track);
  return videos.filter((video) => {
    if (video.code === 'LOOM-884') return true;
    return (
      isDepartmentInTrack(video.department, track) &&
      hasIntersection(video.allowedDepartments, scoped)
    );
  });
}

export function filterExpertsForAccess(
  experts: ColleagueExpert[],
  track: WorkspaceTrack,
  permittedDepartments: Department[]
): ColleagueExpert[] {
  const scopedSet = new Set(clampPermittedDepartmentsForTrack(permittedDepartments, track));
  return experts.filter((expert) => {
    if (track === 'software' && expert.teamCategory !== 'software') return false;
    if (track === 'business' && expert.teamCategory !== 'business') return false;
    return scopedSet.has(expert.department);
  });
}

export function filterSlasForAccess(
  slas: BusinessSlaRecord[],
  track: WorkspaceTrack,
  permittedDepartments: Department[]
): BusinessSlaRecord[] {
  if (!canAccessBusinessSlas(track)) return [];
  const scoped = clampPermittedDepartmentsForTrack(permittedDepartments, track);
  return slas.filter(
    (sla) =>
      isDepartmentInTrack(sla.department, track) &&
      hasIntersection(sla.allowedDepartments ?? [sla.department], scoped)
  );
}

export function filterPullRequestsForAccess(
  pullRequests: BitbucketPullRequest[],
  track: WorkspaceTrack
): BitbucketPullRequest[] {
  if (!canAccessPullRequests(track)) return [];
  return pullRequests;
}

export function filterRoutinesForAccess(
  routines: AutomationRoutine[],
  track: WorkspaceTrack
): AutomationRoutine[] {
  return routines.filter((routine) => {
    if (routine.module === 'department' && track === 'software') return false;
    return isModuleAllowedForTrack(routine.module, track);
  });
}

export function filterStickyNotesForAccess(
  notes: StickyNote[],
  track: WorkspaceTrack,
  allowedIssueKeys: Set<string>,
  allowedDecisionCodes: Set<string>
): StickyNote[] {
  return notes.filter((note) => {
    if (!note.linkedRef) return true;
    if (note.linkedType === 'ticket') {
      return allowedIssueKeys.has(note.linkedRef.toUpperCase());
    }
    if (note.linkedType === 'decision') {
      return allowedDecisionCodes.has(note.linkedRef.toUpperCase());
    }
    return track === 'executive';
  });
}
