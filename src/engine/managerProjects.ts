import type { Department, JiraIssue } from '../types/campuspilot';
import type { SpatialEmployeeActivity } from '../data/spatialDirectory';

export interface ManagerLeaveRecord {
  id: string;
  employeeName: string;
  employeeRole: string;
  initials: string;
  accent: string;
  kind: 'Paid Leave' | 'Sick Leave' | 'Vacation';
  status: 'Approved' | 'Pending' | 'Declined';
  startCol: number;
  spanCols: number;
  tilt?: boolean;
}

export interface ManagerOnboardingRecord {
  id: string;
  name: string;
  role: string;
  department: Department;
  initials: string;
  accent: string;
  completedTasks: number;
  totalTasks: number;
  product:
    | 'Incident Tracker'
    | 'Runbooks'
    | 'Video Briefings'
    | 'Team Channels'
    | 'Git Repos & CI'
    | 'Jira'
    | 'Confluence'
    | 'Loom'
    | 'Slack'
    | 'Bitbucket';
}

export type ProjectHealthStatus = 'On Track' | 'At Risk' | 'Delayed';

export interface ManagerProjectItem {
  id: string;
  code: string;
  name: string;
  department: Department;
  leadName: string;
  leadInitials: string;
  leadAccent: string;
  collaborators: string[];
  durationLabel: string;
  dateWindow: string;
  elapsedPercent: number;
  progressPercent: number;
  delayDays: number;
  healthStatus: ProjectHealthStatus;
  linkedIssueKeys: string[];
  openIssueCount: number;
  milestoneSummary: string;
  leaveImpactNote: string | null;
  rovoAnalysisSummary: string;
  rovoConcerns: string[];
  rovoNextAction: string;
}

export interface ManagerTeammateEntry {
  id: string;
  name: string;
  initials: string;
  role: string;
  departmentName: string;
  department: Department;
  accent: string;
  product: string;
  workItemRef: string;
  taskTitle: string;
  activityState: string;
  leaveBadge: string | null;
  onboardingSummary: string | null;
  isNewHire: boolean;
}

function mapDeptNameToDepartment(deptName: string): Department {
  if (deptName.includes('DevOps')) return 'DevOps';
  if (deptName.includes('Support')) return 'Customer Support';
  if (deptName.includes('Marketing')) return 'Marketing';
  if (deptName.includes('HR')) return 'HR';
  return 'Engineering';
}

export function buildManagerTeammatesDirectory(
  spatialEmployees: SpatialEmployeeActivity[],
  onboarding: ManagerOnboardingRecord[],
  leaveBlocks: ManagerLeaveRecord[]
): ManagerTeammateEntry[] {
  const leaveByName = new Map<string, ManagerLeaveRecord>();
  for (const lv of leaveBlocks) {
    leaveByName.set(lv.employeeName.toLowerCase(), lv);
  }

  const onboardingByName = new Map<string, ManagerOnboardingRecord>();
  for (const ob of onboarding) {
    onboardingByName.set(ob.name.toLowerCase(), ob);
  }

  const baseEntries: ManagerTeammateEntry[] = spatialEmployees.map((emp) => {
    const leave = leaveByName.get(emp.name.toLowerCase());
    const ob = onboardingByName.get(emp.name.toLowerCase());
    return {
      id: emp.id,
      name: emp.name,
      initials: emp.initials,
      role: emp.role,
      departmentName: emp.departmentName,
      department: mapDeptNameToDepartment(emp.departmentName),
      accent: emp.avatarHex,
      product: emp.product,
      workItemRef: emp.workItemRef,
      taskTitle: emp.taskTitle,
      activityState: emp.activityState,
      leaveBadge: leave ? `${leave.kind} (${leave.status})` : null,
      onboardingSummary: ob
        ? `${ob.completedTasks}/${ob.totalTasks} onboarding tasks`
        : null,
      isNewHire: Boolean(ob),
    };
  });

  const existingNames = new Set(baseEntries.map((e) => e.name.toLowerCase()));

  for (const ob of onboarding) {
    if (existingNames.has(ob.name.toLowerCase())) continue;
    const leave = leaveByName.get(ob.name.toLowerCase());
    baseEntries.unshift({
      id: ob.id,
      name: ob.name,
      initials: ob.initials,
      role: ob.role,
      departmentName: ob.department,
      department: ob.department,
      accent: ob.accent,
      product: ob.product,
      workItemRef: `ONB-${ob.completedTasks}/${ob.totalTasks}`,
      taskTitle: `Completing ${ob.department} onboarding setup (${ob.completedTasks} of ${ob.totalTasks} tasks done)`,
      activityState: 'Onboarding',
      leaveBadge: leave ? `${leave.kind} (${leave.status})` : null,
      onboardingSummary: `${ob.completedTasks}/${ob.totalTasks} tasks done`,
      isNewHire: true,
    });
  }

  return baseEntries;
}

export function buildManagerProjectPortfolio(
  issues: JiraIssue[],
  leaveBlocks: ManagerLeaveRecord[],
  onboarding: ManagerOnboardingRecord[]
): ManagerProjectItem[] {
  const issueByKey = new Map(issues.map((i) => [i.key.toUpperCase(), i]));
  const pendingLeaves = leaveBlocks.filter((l) => l.status === 'Pending');
  const approvedLeaves = leaveBlocks.filter((l) => l.status === 'Approved');

  const noahLeave = leaveBlocks.find((l) =>
    l.employeeName.toLowerCase().includes('noah')
  );
  const ethanLeave = leaveBlocks.find((l) =>
    l.employeeName.toLowerCase().includes('ethan')
  );

  const jsm418Open = issueByKey.get('JSM-418')?.status !== 'Resolved';
  const eng742Open = issueByKey.get('ENG-742')?.status !== 'Resolved';
  const mkt204Open = issueByKey.get('MKT-204')?.status !== 'Resolved';

  const authDelayDays = (jsm418Open ? 3 : 1) + (noahLeave?.status === 'Declined' ? 0 : 1);
  const authHealth: ProjectHealthStatus =
    authDelayDays >= 3 ? 'Delayed' : authDelayDays > 0 ? 'At Risk' : 'On Track';

  const engDelayDays = eng742Open ? 2 : 0;
  const engHealth: ProjectHealthStatus = engDelayDays > 0 ? 'At Risk' : 'On Track';

  const onboardingCompleted = onboarding.reduce(
    (sum, item) => sum + item.completedTasks,
    0
  );
  const onboardingTotal = Math.max(
    1,
    onboarding.reduce((sum, item) => sum + item.totalTasks, 0)
  );
  const onboardingPct = Math.round((onboardingCompleted / onboardingTotal) * 100);

  return [
    {
      id: 'proj-auth-v3',
      code: 'AUTH-V3',
      name: 'Auth Service v3 & Student Portal SSO',
      department: 'Engineering',
      leadName: 'Priya Sen',
      leadInitials: 'PS',
      leadAccent: '#7C3AED',
      collaborators: ['Dev Patel', 'Meera Nair', 'Aarav Kulkarni'],
      durationLabel: '6 weeks',
      dateWindow: 'Nov 3 – Dec 15, 2026',
      elapsedPercent: 82,
      progressPercent: jsm418Open ? 68 : 84,
      delayDays: authDelayDays,
      healthStatus: authHealth,
      linkedIssueKeys: ['JSM-418', 'AUTH-189', 'JSM-312'],
      openIssueCount: jsm418Open ? 1 : 0,
      milestoneSummary: '3 of 5 Continuum handover steps verified',
      leaveImpactNote:
        noahLeave && noahLeave.status !== 'Declined'
          ? `Priya Sen medical leave started Dec 8; Noah Mitchell (${noahLeave.kind} · ${noahLeave.status}) reduces backend rollout support.`
          : 'Priya Sen medical leave handover active with Dev Patel covering main rollout.',
      rovoAnalysisSummary:
        authDelayDays >= 3
          ? `Ops Pilot AI spotted a +${authDelayDays}-day delay against the Dec 15 target: JSM-418 login cache fix in PR #284 and pending Okta security key update are behind the 82% schedule.`
          : 'Login session fix merged; staged rollout is running smoothly.',
      rovoConcerns: [
        jsm418Open
          ? 'Open High incident JSM-418 pauses the 50% canary rollout.'
          : 'JSM-418 resolved; monitoring post-merge status.',
        '2 Shift Handover checklist items (PostgreSQL load test & Runbook post-mortem) still pending.',
        noahLeave && noahLeave.status === 'Pending'
          ? 'Pending Sick Leave for Noah Mitchell overlaps Dec 9–12 backend load-test window.'
          : 'Operations security key update still awaited from IT Security.',
      ],
      rovoNextAction:
        'Message Priya Sen or Dev Patel to lock PR #284 merge window and pair Rohan Deshmukh for Dec 12 auth load test.',
    },
    {
      id: 'proj-pg-pool',
      code: 'ENG-742',
      name: 'Enrollment Pool & PostgreSQL Stability',
      department: 'DevOps',
      leadName: 'Rohan Deshmukh',
      leadInitials: 'RD',
      leadAccent: '#0891B2',
      collaborators: ['Aarav Kulkarni', 'Ravi Kumar'],
      durationLabel: '4 weeks',
      dateWindow: 'Nov 17 – Dec 15, 2026',
      elapsedPercent: 80,
      progressPercent: eng742Open ? 74 : 92,
      delayDays: engDelayDays,
      healthStatus: engHealth,
      linkedIssueKeys: ['ENG-742', 'ADR-042'],
      openIssueCount: eng742Open ? 1 : 0,
      milestoneSummary: 'PgBouncer transaction pool tuned; read replica validation in review',
      leaveImpactNote:
        ethanLeave && ethanLeave.status === 'Approved'
          ? `Ethan Parker approved ${ethanLeave.kind} starts Dec 15 during final burst test.`
          : null,
      rovoAnalysisSummary:
        engDelayDays > 0
          ? `Ops Pilot AI flags a +${engDelayDays}-day variance risk on ENG-742: read-heavy enrollment batch queries continue contending for PgBouncer slots pending replica routing verification.`
          : 'Replica routing verified; connection pool utilization remains below 62%.',
      rovoConcerns: [
        'ENG-742 (Critical · In Review) shows intermittent p99 spikes under concurrent admissions batch runs.',
        'Ethan Parker vacation begins Dec 15, narrowing on-call database triage bench.',
      ],
      rovoNextAction:
        'Confirm read-replica query flag rollout with Rohan Deshmukh before Ethan Parker’s Dec 15 leave.',
    },
    {
      id: 'proj-admissions-q4',
      code: 'MKT-Q4',
      name: 'Fall Campus Admissions Launch',
      department: 'Marketing',
      leadName: 'Ananya Rao',
      leadInitials: 'AR',
      leadAccent: '#EC4899',
      collaborators: ['Kabir Shah', 'Neha Verma'],
      durationLabel: '5 weeks',
      dateWindow: 'Nov 10 – Dec 18, 2026',
      elapsedPercent: 72,
      progressPercent: mkt204Open ? 82 : 95,
      delayDays: 0,
      healthStatus: 'On Track',
      linkedIssueKeys: ['MKT-204'],
      openIssueCount: mkt204Open ? 1 : 0,
      milestoneSummary: 'Creative kit & Finance PO cleared; Uptime Monitor freeze check remaining',
      leaveImpactNote: null,
      rovoAnalysisSummary:
        'Ops Pilot AI shows delivery pacing 10 points ahead of elapsed schedule (82% complete vs 72% elapsed), with one cross-team dependency on DevOps uptime window confirmation.',
      rovoConcerns: [
        mkt204Open
          ? 'MKT-204 requires Uptime Monitor deployment-freeze sign-off from DevOps before email blast.'
          : 'All MKT-204 launch checklist gates cleared.',
        'Coordinate Support FAQ macro update with Neha Verma prior to Dec 18 go-live.',
      ],
      rovoNextAction:
        'Check in with Ananya Rao in chat to lock DevOps maintenance freeze dates.',
    },
    {
      id: 'proj-finops-onboard',
      code: 'FIN-088',
      name: 'Cloud FinOps & Q4 Onboarding Readiness',
      department: 'HR',
      leadName: 'Kavita Menon',
      leadInitials: 'KM',
      leadAccent: '#10B981',
      collaborators: ['Siddharth Joshi', 'Sophia Adams', 'Lucas Morgan'],
      durationLabel: '8 weeks',
      dateWindow: 'Oct 20 – Dec 15, 2026',
      elapsedPercent: 86,
      progressPercent: Math.max(62, Math.min(96, onboardingPct + 28)),
      delayDays: pendingLeaves.length > 1 ? 1 : 0,
      healthStatus: pendingLeaves.length > 1 ? 'At Risk' : 'On Track',
      linkedIssueKeys: ['FIN-088', 'HR-041'],
      openIssueCount: pendingLeaves.length,
      milestoneSummary: `${onboarding.length} active hires at ${onboardingPct}% onboarding completion · ${approvedLeaves.length} approved leaves covered`,
      leaveImpactNote:
        pendingLeaves.length > 0
          ? `${pendingLeaves.length} pending absence request(s) require manager sign-off for coverage ledger.`
          : 'All planned absence coverage schedules signed off.',
      rovoAnalysisSummary:
        pendingLeaves.length > 0
          ? `Ops Pilot AI tracks onboarding at ${onboardingPct}% across ${onboarding.length} new hires; ${pendingLeaves.length} unreviewed leave request(s) slightly delay Q4 capacity lock.`
          : 'Cloud reserved-instance approvals and Q4 onboarding checklists are tracking cleanly for Dec 15.',
      rovoConcerns: [
        `Onboarding cohort completion currently at ${onboardingPct}% (${onboardingCompleted}/${onboardingTotal} tasks).`,
        pendingLeaves.length > 0
          ? `${pendingLeaves.length} pending leave item(s) waiting in Planned Absences queue.`
          : 'Zero pending leave bottlenecks in HR & Finance.',
      ],
      rovoNextAction:
        'Review pending Planned Absences or message Kavita Menon to accelerate remaining onboarding tasks.',
    },
  ];
}

export function buildRovoProjectAnalysisPrompt(
  project: ManagerProjectItem,
  allProjects: ManagerProjectItem[]
): string {
  const delayedCount = allProjects.filter((p) => p.delayDays > 0).length;
  return [
    `Analyze progress, schedule delay (${project.delayDays} days), and delivery concerns for project ${project.code} (${project.name}).`,
    `Duration: ${project.durationLabel} (${project.dateWindow}). Progress: ${project.progressPercent}% complete vs ${project.elapsedPercent}% timeline elapsed.`,
    `Lead: ${project.leadName}. Collaborators: ${project.collaborators.join(', ')}.`,
    `Linked Incident & Engineering items: ${project.linkedIssueKeys.join(', ')}.`,
    project.leaveImpactNote ? `Leave/Staffing impact: ${project.leaveImpactNote}` : '',
    `Current concerns: ${project.rovoConcerns.join(' ')}`,
    `Portfolio context: ${delayedCount} of ${allProjects.length} active org projects show schedule risk/delay.`,
    'Provide a crisp 2-3 sentence executive diagnosis covering root delay cause, team impact, and one concrete manager next step.',
  ]
    .filter(Boolean)
    .join(' ');
}
