import type {
  Avatar3DAnimationState,
  Department,
  UserProfile,
} from '../types/campuspilot';

export type SpatialProductKind =
  | 'Jira'
  | 'Loom'
  | 'Slack'
  | 'Confluence'
  | 'Bitbucket'
  | 'JSM';

export interface SpatialDepartmentZone {
  id: string;
  name: string;
  department: Department;
  threadId: string;
  color: number;
  hex: string;
  angleRad: number;
  radius: number;
}

export interface SpatialEmployeeActivity {
  id: string;
  name: string;
  initials: string;
  role: string;
  departmentId: string;
  departmentName: string;
  threadId: string;
  product: SpatialProductKind;
  workItemRef: string;
  taskTitle: string;
  activityState: 'Active' | 'Recording' | 'Deep Work' | 'Collaborating' | 'Away';
  avatarColor: number;
  avatarHex: string;
  /** Offset angle relative to department zone center */
  slotIndex: number;
}

/**
 * Maps UserProfile status and activity fields deterministically to 3D avatar animation states.
 */
export function mapUserProfileToAvatarAnimation(
  profile: Pick<UserProfile, 'status' | 'currentActivity'>
): Avatar3DAnimationState {
  if (profile.status === 'Away') {
    return 'sleeping';
  }
  if (profile.status === 'Pushing Code' || profile.currentActivity === 'Pushing Code') {
    return 'jump';
  }
  if (profile.currentActivity === 'Recording Loom') {
    return 'recording';
  }
  if (profile.status === 'In Meeting') {
    return 'nod';
  }
  if (profile.status === 'Deep Work' || profile.currentActivity === 'Reviewing Docs') {
    return 'typing';
  }
  return 'float';
}

export function mapEmployeeActivityToAnimationState(
  emp: SpatialEmployeeActivity
): Avatar3DAnimationState {
  if (emp.activityState === 'Away') return 'sleeping';
  if (emp.activityState === 'Recording') return 'recording';
  if (emp.activityState === 'Deep Work') return 'typing';
  if (emp.activityState === 'Collaborating') return 'nod';
  return 'float';
}

export interface AvatarHighlightVisualState {
  highlighted: boolean;
  dimmed: boolean;
  targetScale: number;
  emissiveIntensity: number;
  ringVisible: boolean;
}

export function getEmployeesForDepartment(
  departmentId: string
): SpatialEmployeeActivity[] {
  return SPATIAL_EMPLOYEES.filter((emp) => emp.departmentId === departmentId);
}

export function resolveAvatarHighlightState(params: {
  employeeId: string;
  employeeDepartmentId: string;
  employeeProduct: SpatialProductKind;
  highlightedDepartmentId: string | null;
  productFilter: SpatialProductKind | 'All';
  focusedEmployeeId: string | null;
  animState: Avatar3DAnimationState;
}): AvatarHighlightVisualState {
  const {
    employeeId,
    employeeDepartmentId,
    employeeProduct,
    highlightedDepartmentId,
    productFilter,
    focusedEmployeeId,
    animState,
  } = params;

  const isFocused = focusedEmployeeId === employeeId;
  const matchesDept =
    highlightedDepartmentId !== null &&
    employeeDepartmentId === highlightedDepartmentId;
  const matchesTool =
    productFilter === 'All' || employeeProduct === productFilter;

  if (highlightedDepartmentId !== null) {
    const highlighted = matchesDept;
    const dimmed = !matchesDept;
    const targetScale = isFocused ? 1.24 : highlighted ? 1.16 : 0.84;
    const baseEmissive = isFocused ? 1.35 : highlighted ? 1.18 : 0.14;
    return {
      highlighted,
      dimmed,
      targetScale,
      emissiveIntensity: animState === 'sleeping' && dimmed ? 0.1 : baseEmissive,
      ringVisible: highlighted || isFocused,
    };
  }

  const targetScale = isFocused ? 1.24 : matchesTool ? 1.0 : 0.86;
  const baseEmissive = isFocused ? 1.25 : matchesTool ? 0.72 : 0.14;
  return {
    highlighted: isFocused || (productFilter !== 'All' && matchesTool),
    dimmed: productFilter !== 'All' && !matchesTool,
    targetScale,
    emissiveIntensity: animState === 'sleeping' ? 0.14 : baseEmissive,
    ringVisible: isFocused,
  };
}

export interface DepartmentHeatMetric {
  departmentId: string;
  departmentName: string;
  totalMembers: number;
  activeTasksCount: number;
  rawLoadScore: number;
  heatScore: number;
  heatPercent: number;
  intensityLabel: 'Peak' | 'High' | 'Moderate' | 'Low';
  thermalHex: string;
  angleRad: number;
  radius: number;
}

const ANIMATION_ACTIVITY_WEIGHTS: Record<Avatar3DAnimationState, number> = {
  sleeping: 0,
  float: 0.85,
  nod: 0.9,
  typing: 1.0,
  recording: 1.1,
  jump: 1.25,
};

export function computeDepartmentHeatmapMetrics(
  userProfile?: Pick<UserProfile, 'name' | 'status' | 'currentActivity'>
): DepartmentHeatMetric[] {
  const rawEntries = SPATIAL_DEPARTMENTS.map((dept) => {
    const members = SPATIAL_EMPLOYEES.filter((e) => e.departmentId === dept.id);
    let activeTasksCount = 0;
    let rawLoadScore = 0;

    for (const member of members) {
      const isCurrentUser =
        Boolean(userProfile) &&
        (member.id === 'emp-aarav' || member.name === userProfile?.name);
      const animState =
        isCurrentUser && userProfile
          ? mapUserProfileToAvatarAnimation(userProfile)
          : mapEmployeeActivityToAnimationState(member);
      const weight = ANIMATION_ACTIVITY_WEIGHTS[animState];
      if (weight > 0) {
        activeTasksCount += 1;
        rawLoadScore += weight;
      }
    }

    return {
      dept,
      totalMembers: members.length,
      activeTasksCount,
      rawLoadScore: Number(rawLoadScore.toFixed(2)),
    };
  });

  const maxLoad = Math.max(
    2.6,
    ...rawEntries.map((entry) => entry.rawLoadScore)
  );

  return rawEntries.map((entry) => {
    const heatScore = Math.max(
      0,
      Math.min(1, Number((entry.rawLoadScore / maxLoad).toFixed(2)))
    );
    const heatPercent = Math.round(heatScore * 100);

    let intensityLabel: DepartmentHeatMetric['intensityLabel'] = 'Low';
    let thermalHex = '#38BDF8';
    if (heatScore >= 0.8) {
      intensityLabel = 'Peak';
      thermalHex = '#FF6B1A';
    } else if (heatScore >= 0.58) {
      intensityLabel = 'High';
      thermalHex = '#F59E0B';
    } else if (heatScore >= 0.35) {
      intensityLabel = 'Moderate';
      thermalHex = '#22D3EE';
    }

    return {
      departmentId: entry.dept.id,
      departmentName: entry.dept.name,
      totalMembers: entry.totalMembers,
      activeTasksCount: entry.activeTasksCount,
      rawLoadScore: entry.rawLoadScore,
      heatScore,
      heatPercent,
      intensityLabel,
      thermalHex,
      angleRad: entry.dept.angleRad,
      radius: entry.dept.radius,
    };
  });
}

export const PRODUCT_META: Record<
  SpatialProductKind,
  { label: string; color: number; hex: string }
> = {
  Jira: { label: 'Incident Tracker', color: 0x2684ff, hex: '#2684FF' },
  Loom: { label: 'Video Briefings', color: 0x625df5, hex: '#625DF5' },
  Slack: { label: 'Team Channels', color: 0xe01e5a, hex: '#E01E5A' },
  Confluence: { label: 'Runbooks & Post-Mortems', color: 0x06b6d4, hex: '#06B6D4' },
  Bitbucket: { label: 'Git Repos & CI', color: 0x0065ff, hex: '#0065FF' },
  JSM: { label: 'Ops Service Desk', color: 0x10b981, hex: '#10B981' },
};

export const SPATIAL_DEPARTMENTS: SpatialDepartmentZone[] = [
  {
    id: 'dept-eng',
    name: 'Engineering',
    department: 'Engineering',
    threadId: 'thread-eng',
    color: 0x6366f1,
    hex: '#6366F1',
    angleRad: -Math.PI * 0.55,
    radius: 6.3,
  },
  {
    id: 'dept-devops',
    name: 'DevOps & SRE',
    department: 'DevOps',
    threadId: 'thread-eng',
    color: 0x06b6d4,
    hex: '#06B6D4',
    angleRad: -Math.PI * 0.15,
    radius: 6.4,
  },
  {
    id: 'dept-support',
    name: 'Customer Support',
    department: 'Customer Support',
    threadId: 'thread-issues',
    color: 0x3b82f6,
    hex: '#3B82F6',
    angleRad: Math.PI * 0.25,
    radius: 6.3,
  },
  {
    id: 'dept-marketing',
    name: 'Marketing',
    department: 'Marketing',
    threadId: 'thread-marketing',
    color: 0x14b8a6,
    hex: '#14B8A6',
    angleRad: Math.PI * 0.65,
    radius: 6.4,
  },
  {
    id: 'dept-ops',
    name: 'HR & Finance',
    department: 'HR',
    threadId: 'thread-hr',
    color: 0xf97316,
    hex: '#F97316',
    angleRad: Math.PI * 1.05,
    radius: 6.3,
  },
];

export const SPATIAL_EMPLOYEES: SpatialEmployeeActivity[] = [
  {
    id: 'emp-ravi',
    name: 'Ravi Kumar',
    initials: 'RK',
    role: 'Platform Backend Engineer',
    departmentId: 'dept-eng',
    departmentName: 'Engineering',
    threadId: 'thread-eng',
    product: 'Jira',
    workItemRef: 'ENG-742',
    taskTitle: 'Triaging enrollment surge connection pooling & sprint queue',
    activityState: 'Active',
    avatarColor: 0x986438,
    avatarHex: '#986438',
    slotIndex: 0,
  },
  {
    id: 'emp-priya',
    name: 'Priya Sen',
    initials: 'PS',
    role: 'Senior Backend Engineer',
    departmentId: 'dept-eng',
    departmentName: 'Engineering',
    threadId: 'thread-issues',
    product: 'Jira',
    workItemRef: 'AUTH-V3',
    taskTitle: 'Updating Auth Service v3 rollout subtasks before handover',
    activityState: 'Deep Work',
    avatarColor: 0x8a59f2,
    avatarHex: '#8A59F2',
    slotIndex: 1,
  },
  {
    id: 'emp-aarav',
    name: 'Aarav Kulkarni',
    initials: 'AK',
    role: 'Staff Engineering Lead',
    departmentId: 'dept-eng',
    departmentName: 'Engineering',
    threadId: 'thread-eng',
    product: 'Bitbucket',
    workItemRef: 'PR #284',
    taskTitle: 'Reviewing Redis SAML eviction diff and ADR-042 compliance',
    activityState: 'Active',
    avatarColor: 0x4980f4,
    avatarHex: '#4980F4',
    slotIndex: 2,
  },
  {
    id: 'emp-rohan',
    name: 'Rohan Deshmukh',
    initials: 'RD',
    role: 'Staff Database Engineer',
    departmentId: 'dept-devops',
    departmentName: 'DevOps & SRE',
    threadId: 'thread-video',
    product: 'Loom',
    workItemRef: 'LOOM-961',
    taskTitle: 'Recording PgBouncer transaction pooling benchmark walkthrough',
    activityState: 'Recording',
    avatarColor: 0x71c5ae,
    avatarHex: '#71C5AE',
    slotIndex: 0,
  },
  {
    id: 'emp-meera',
    name: 'Meera Nair',
    initials: 'MN',
    role: 'Principal Auth Architect',
    departmentId: 'dept-devops',
    departmentName: 'DevOps & SRE',
    threadId: 'thread-experts',
    product: 'Slack',
    workItemRef: '#inc-saml-auth',
    taskTitle: 'Sharing Okta SAML webhook flush advice in incident channel',
    activityState: 'Collaborating',
    avatarColor: 0xe44340,
    avatarHex: '#E44340',
    slotIndex: 1,
  },
  {
    id: 'emp-neha',
    name: 'Neha Verma',
    initials: 'NV',
    role: 'Support Operations Lead',
    departmentId: 'dept-support',
    departmentName: 'Customer Support',
    threadId: 'thread-issues',
    product: 'JSM',
    workItemRef: 'JSM-418',
    taskTitle: 'Verifying student portal login loop tickets against JSM-312',
    activityState: 'Active',
    avatarColor: 0x70ce7a,
    avatarHex: '#70CE7A',
    slotIndex: 0,
  },
  {
    id: 'emp-dev',
    name: 'Dev Patel',
    initials: 'DP',
    role: 'Incoming Auth Owner',
    departmentId: 'dept-support',
    departmentName: 'Customer Support',
    threadId: 'thread-bridge',
    product: 'Slack',
    workItemRef: '#auth-handover',
    taskTitle: 'Coordinating Auth v3 test rollout readiness & support escalation alerts',
    activityState: 'Collaborating',
    avatarColor: 0xec7932,
    avatarHex: '#EC7932',
    slotIndex: 1,
  },
  {
    id: 'emp-ananya',
    name: 'Ananya Rao',
    initials: 'AR',
    role: 'Director of Campaigns',
    departmentId: 'dept-marketing',
    departmentName: 'Marketing',
    threadId: 'thread-video',
    product: 'Loom',
    workItemRef: 'MKT-Q4',
    taskTitle: 'Briefing Fall admissions campaign metrics & brand kit walkthrough',
    activityState: 'Recording',
    avatarColor: 0xe94a9d,
    avatarHex: '#E94A9D',
    slotIndex: 0,
  },
  {
    id: 'emp-kabir',
    name: 'Kabir Shah',
    initials: 'KS',
    role: 'Growth & Launch Lead',
    departmentId: 'dept-marketing',
    departmentName: 'Marketing',
    threadId: 'thread-marketing',
    product: 'Slack',
    workItemRef: '#mkt-q4-launch',
    taskTitle: 'Aligning localized webinar registration copy with brand team',
    activityState: 'Collaborating',
    avatarColor: 0x70ce7a,
    avatarHex: '#70CE7A',
    slotIndex: 1,
  },
  {
    id: 'emp-kavita',
    name: 'Kavita Menon',
    initials: 'KM',
    role: 'People Operations Partner',
    departmentId: 'dept-ops',
    departmentName: 'HR & Finance',
    threadId: 'thread-hr',
    product: 'Confluence',
    workItemRef: 'HR-041',
    taskTitle: 'Updating cross-department leave handover protocol in Runbooks',
    activityState: 'Deep Work',
    avatarColor: 0xe94a9d,
    avatarHex: '#E94A9D',
    slotIndex: 0,
  },
  {
    id: 'emp-siddharth',
    name: 'Siddharth Joshi',
    initials: 'SJ',
    role: 'Finance Operations Lead',
    departmentId: 'dept-ops',
    departmentName: 'HR & Finance',
    threadId: 'thread-finance',
    product: 'Jira',
    workItemRef: 'FIN-088',
    taskTitle: 'Tracking annual Kubernetes & AWS cloud reservation approvals',
    activityState: 'Active',
    avatarColor: 0xe9a03c,
    avatarHex: '#E9A03C',
    slotIndex: 1,
  },
];
