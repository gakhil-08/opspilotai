import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  Calendar,
  Check,
  Clock,
  FileText,
  Filter,
  Home,
  Layers,
  Loader2,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  Moon,
  Paperclip,
  Plug,
  Plus,
  Search,
  Send,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  AtlassianBackendStatus,
  BusinessSlaRecord,
  Department,
  JiraIssue,
  TeamFocusMode,
  UserActivityContext,
  UserPresenceStatus,
  UserProfile,
} from '../types/campuspilot';
import { Workspace3DScene } from './Workspace3DScene';
import { ALL_DEPARTMENTS } from '../data/seedData';
import { SPATIAL_EMPLOYEES } from '../data/spatialDirectory';
import { computeBackdropVideoLighting } from '../engine/workspaceLighting';
import { resolveManagerTaskUrgency } from '../engine/taskUrgency';
import {
  buildManagerProjectPortfolio,
  buildManagerTeammatesDirectory,
  buildRovoProjectAnalysisPrompt,
  type ManagerProjectItem,
  type ManagerTeammateEntry,
} from '../engine/managerProjects';
import {
  ManagerTeamChatDrawer,
  type ManagerChatMessage,
} from './ManagerTeamChatDrawer';
import { ManagerProjectInsights } from './ManagerProjectInsights';
import { CampusPilotBrandMark } from './CampusPilotBrandMark';
import { WorkspaceLockLogoutControl } from './WorkspaceLockLogoutControl';
import {
  FLOAT_CARD_HOVER,
  FLOAT_CARD_LARGE_HOVER,
  FLOAT_CARD_SPRING,
  FLOAT_CARD_TAP,
  SOFT_MODAL_SPRING,
  SOFT_TAB_SPRING,
  SOFT_VIEW_TRANSITION,
} from './liquidGlassMotion';
import { useVoiceChat } from '../hooks/useVoiceChat';

export type ManagerTab = 'dashboard' | 'employees' | 'reports' | 'studio-3d';

interface LeaveBlock {
  id: string;
  employeeName: string;
  employeeRole: string;
  initials: string;
  accent: string;
  kind: 'Paid Leave' | 'Sick Leave' | 'Vacation';
  status: 'Approved' | 'Pending' | 'Declined';
  startCol: number; // 0..15 across Mon 1 .. Tue 16
  spanCols: number;
  tilt?: boolean;
}

interface OnboardingMember {
  id: string;
  name: string;
  role: string;
  department: Department;
  initials: string;
  accent: string;
  completedTasks: number;
  totalTasks: number;
  product: 'Incident Tracker' | 'Runbooks' | 'Video Briefings' | 'Team Channels' | 'Git Repos & CI';
}

interface FutureEvent {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  timeRange: string;
  dateLabel: string;
  attendeeExtra: string;
  featured?: boolean;
  joined?: boolean;
}

interface ManagerWorkspaceProps {
  userProfile: UserProfile;
  darkMode: boolean;
  issues: JiraIssue[];
  slas?: BusinessSlaRecord[];
  teamFocusMode?: TeamFocusMode;
  onChangeTeamFocusMode?: (mode: TeamFocusMode) => void;
  onOpenBusinessBrief?: () => void;
  onToggleDarkMode: () => void;
  onUpdateUserStatus: (
    status: UserPresenceStatus,
    currentActivity?: UserActivityContext
  ) => void;
  onUpdateUserDepartment?: (dept: Department) => void;
  onOpenSettings: () => void;
  onOpenIntegrations?: () => void;
  atlassianBackendStatus?: AtlassianBackendStatus | null;
  authToken?: string | null;
  onOpenRovo: (initialPrompt?: string) => void;
  onSwitchToAtlassianHub: () => void;
  onJumpToModule: (threadId: string, mode?: 'conversation' | 'workbench') => void;
  isLocked?: boolean;
  onLock?: () => void;
  onSignOut: () => void;
}

const CALENDAR_DAYS_WINDOW_A = [
  { dayName: 'Mon', dayNum: 1, weekend: false },
  { dayName: 'Tue', dayNum: 2, weekend: false },
  { dayName: 'Wed', dayNum: 3, weekend: false },
  { dayName: 'Thu', dayNum: 4, weekend: false },
  { dayName: 'Fri', dayNum: 5, weekend: false },
  { dayName: 'Sat', dayNum: 6, weekend: true },
  { dayName: 'Sun', dayNum: 7, weekend: true },
  { dayName: 'Mon', dayNum: 8, weekend: false },
  { dayName: 'Tue', dayNum: 9, weekend: false, active: true },
  { dayName: 'Wed', dayNum: 10, weekend: false },
  { dayName: 'Thu', dayNum: 11, weekend: false },
  { dayName: 'Fri', dayNum: 12, weekend: false },
  { dayName: 'Sat', dayNum: 13, weekend: true },
  { dayName: 'Sun', dayNum: 14, weekend: true },
  { dayName: 'Mon', dayNum: 15, weekend: false },
  { dayName: 'Tue', dayNum: 16, weekend: false },
];

const CALENDAR_DAYS_WINDOW_B = [
  { dayName: 'Wed', dayNum: 17, weekend: false },
  { dayName: 'Thu', dayNum: 18, weekend: false },
  { dayName: 'Fri', dayNum: 19, weekend: false },
  { dayName: 'Sat', dayNum: 20, weekend: true },
  { dayName: 'Sun', dayNum: 21, weekend: true },
  { dayName: 'Mon', dayNum: 22, weekend: false, active: true },
  { dayName: 'Tue', dayNum: 23, weekend: false },
  { dayName: 'Wed', dayNum: 24, weekend: false },
  { dayName: 'Thu', dayNum: 25, weekend: false },
  { dayName: 'Fri', dayNum: 26, weekend: false },
  { dayName: 'Sat', dayNum: 27, weekend: true },
  { dayName: 'Sun', dayNum: 28, weekend: true },
  { dayName: 'Mon', dayNum: 29, weekend: false },
  { dayName: 'Tue', dayNum: 30, weekend: false },
  { dayName: 'Wed', dayNum: 31, weekend: false },
  { dayName: 'Thu', dayNum: 1, weekend: false },
];

const INITIAL_LEAVE_BLOCKS: LeaveBlock[] = [
  {
    id: 'lv-ethan',
    employeeName: 'Ethan Parker',
    employeeRole: 'Software Engineer',
    initials: 'EP',
    accent: '#F59E0B',
    kind: 'Vacation',
    status: 'Approved',
    startCol: 13,
    spanCols: 3,
  },
  {
    id: 'lv-liam',
    employeeName: 'Liam Carter',
    employeeRole: 'UI/UX Designer',
    initials: 'LC',
    accent: '#6366F1',
    kind: 'Paid Leave',
    status: 'Approved',
    startCol: 1,
    spanCols: 4,
  },
  {
    id: 'lv-noah',
    employeeName: 'Noah Mitchell',
    employeeRole: 'Backend Developer',
    initials: 'NM',
    accent: '#0EA5E9',
    kind: 'Sick Leave',
    status: 'Pending',
    startCol: 7,
    spanCols: 4,
    tilt: true,
  },
  {
    id: 'lv-ava',
    employeeName: 'Ava Thompson',
    employeeRole: 'Product Manager',
    initials: 'AT',
    accent: '#10B981',
    kind: 'Vacation',
    status: 'Approved',
    startCol: 0,
    spanCols: 4,
  },
  {
    id: 'lv-mia',
    employeeName: 'Mia Robinson',
    employeeRole: 'QA Engineer',
    initials: 'MR',
    accent: '#8B5CF6',
    kind: 'Paid Leave',
    status: 'Approved',
    startCol: 13,
    spanCols: 3,
  },
];

const INITIAL_ONBOARDING: OnboardingMember[] = [
  {
    id: 'ob-sophia',
    name: 'Sophia Adams',
    role: 'UI/UX Designer',
    department: 'Product',
    initials: 'SA',
    accent: '#EC4899',
    completedTasks: 5,
    totalTasks: 10,
    product: 'Runbooks',
  },
  {
    id: 'ob-lucas',
    name: 'Lucas Morgan',
    role: 'Mobile Developer',
    department: 'Engineering',
    initials: 'LM',
    accent: '#10B981',
    completedTasks: 5,
    totalTasks: 10,
    product: 'Git Repos & CI',
  },
  {
    id: 'ob-mason',
    name: 'Mason Reed',
    role: 'Cloud Architect',
    department: 'DevOps',
    initials: 'MR',
    accent: '#6366F1',
    completedTasks: 5,
    totalTasks: 10,
    product: 'Incident Tracker',
  },
  {
    id: 'ob-justin',
    name: 'Justin Crown',
    role: 'Content Designer',
    department: 'Marketing',
    initials: 'JC',
    accent: '#F59E0B',
    completedTasks: 5,
    totalTasks: 10,
    product: 'Video Briefings',
  },
];

const INITIAL_EVENTS: FutureEvent[] = [
  {
    id: 'ev-summit',
    title: 'Tech Innovations Summit',
    subtitle: 'Cutting-edge AI trends',
    badge: 'In 15 min',
    timeRange: '14:00 - 15:00',
    dateLabel: 'December 5',
    attendeeExtra: '8+',
    featured: true,
    joined: false,
  },
  {
    id: 'ev-meetup',
    title: 'Software Dev Meetup',
    subtitle: 'A practical session focused on modern development workflows',
    timeRange: '14:00 - 15:00',
    dateLabel: 'December 5',
    attendeeExtra: '12+',
    joined: false,
  },
  {
    id: 'ev-cyber',
    title: 'Cybersecurity Workshop',
    subtitle: 'Dive into essential security strategies, threat detection & SAML audits',
    timeRange: '10:30 - 11:30',
    dateLabel: 'December 9',
    attendeeExtra: '6+',
    joined: false,
  },
];

export function ManagerWorkspace({
  userProfile,
  darkMode,
  issues,
  slas = [],
  teamFocusMode = 'all',
  onChangeTeamFocusMode,
  onOpenBusinessBrief,
  onToggleDarkMode,
  onUpdateUserStatus,
  onUpdateUserDepartment,
  onOpenSettings,
  onOpenIntegrations,
  atlassianBackendStatus,
  authToken,
  onOpenRovo,
  onSwitchToAtlassianHub,
  onJumpToModule,
  isLocked = false,
  onLock,
  onSignOut,
}: ManagerWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<ManagerTab>('dashboard');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [calendarWindow, setCalendarWindow] = useState<'early' | 'late'>('early');
  const [leaveFilter, setLeaveFilter] = useState<'All' | 'Approved' | 'Pending'>('All');
  const [leaveBlocks, setLeaveBlocks] = useState<LeaveBlock[]>(INITIAL_LEAVE_BLOCKS);
  const [selectedLeaveId, setSelectedLeaveId] = useState<string | null>(null);
  const [onboarding, setOnboarding] = useState<OnboardingMember[]>(INITIAL_ONBOARDING);
  const [events, setEvents] = useState<FutureEvent[]>(INITIAL_EVENTS);
  const [showAllEvents, setShowAllEvents] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  // Teammates Info Popover (left of + Add Employee)
  const [teammatesInfoOpen, setTeammatesInfoOpen] = useState(false);
  const [teammateSearch, setTeammateSearch] = useState('');
  const [teammateDeptFilter, setTeammateDeptFilter] = useState<string>('All');

  // Manager Sidebar Team Chatbox State
  const [chatOpen, setChatOpen] = useState(false);
  const [activeChatTeammateId, setActiveChatTeammateId] = useState('emp-priya');
  const [chatDraft, setChatDraft] = useState('');
  const [chatConcernTag, setChatConcernTag] = useState<
    'Delay' | 'Blocker' | 'Leave Coverage' | 'General'
  >('Delay');
  const [unreadByTeammate, setUnreadByTeammate] = useState<Record<string, number>>({
    'emp-priya': 1,
    'emp-rohan': 1,
  });
  const [chatThreads, setChatThreads] = useState<
    Record<string, ManagerChatMessage[]>
  >({
    'emp-priya': [
      {
        id: 'mchat-1',
        sender: 'teammate',
        senderName: 'Priya Sen',
        text: 'Handover cb-101 is ready for Dev Patel, though JSM-418 and Okta sandbox secret rotation are delaying the 50% test rollout by ~4 days.',
        timestamp: '10:42 AM',
        concernTag: 'Delay',
      },
    ],
    'emp-rohan': [
      {
        id: 'mchat-2',
        sender: 'teammate',
        senderName: 'Rohan Deshmukh',
        text: 'ENG-742 PgBouncer pooling test is running on read replica 02. Let me know if Ethan’s Dec 15 leave needs backup coverage.',
        timestamp: '11:08 AM',
        concernTag: 'Leave Coverage',
      },
    ],
    'emp-neha': [
      {
        id: 'mchat-3',
        sender: 'teammate',
        senderName: 'Neha Verma',
        text: 'Support saw 3 more student portal reset loops this morning tied to JSM-418. Ready to verify once PR #284 deploys.',
        timestamp: '11:24 AM',
        concernTag: 'Blocker',
      },
    ],
    'emp-ananya': [
      {
        id: 'mchat-4',
        sender: 'teammate',
        senderName: 'Ananya Rao',
        text: 'MKT-204 creative assets are locked ahead of schedule—just waiting on DevOps to confirm the Dec 18 freeze window.',
        timestamp: 'Yesterday',
        concernTag: 'General',
      },
    ],
  });

  // Project Progress & Rovo AI Concern Analysis State
  const [selectedProjectId, setSelectedProjectId] = useState('proj-auth-v3');
  const [rovoProjectAnalysis, setRovoProjectAnalysis] = useState<
    Record<string, string>
  >({});
  const [analyzingProjectId, setAnalyzingProjectId] = useState<string | null>(
    null
  );

  // Add Employee Modal State
  const [addEmployeeOpen, setAddEmployeeOpen] = useState(false);
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpRole, setNewEmpRole] = useState('');
  const [newEmpDept, setNewEmpDept] = useState<Department>('Engineering');
  const [newEmpError, setNewEmpError] = useState('');

  // Manager AI Assistant State
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [aiAttachedLabel, setAiAttachedLabel] = useState<string | null>(null);

  const voice = useVoiceChat({
    onFinalTranscript: (transcript) => {
      setAiPrompt((prev) => `${prev ? `${prev} ` : ''}${transcript}`.slice(0, 300));
    },
  });

  const firstName = useMemo(() => {
    const raw = userProfile.name.trim().split(/\s+/)[0];
    if (!raw || raw.toLowerCase() === 'hey') return 'Emily';
    return raw;
  }, [userProfile.name]);

  const calendarDays =
    calendarWindow === 'early' ? CALENDAR_DAYS_WINDOW_A : CALENDAR_DAYS_WINDOW_B;

  const pendingCount = useMemo(
    () => leaveBlocks.filter((l) => l.status === 'Pending').length,
    [leaveBlocks]
  );

  const teammates = useMemo(
    () =>
      buildManagerTeammatesDirectory(
        SPATIAL_EMPLOYEES,
        onboarding,
        leaveBlocks
      ),
    [onboarding, leaveBlocks]
  );

  const filteredTeammatesPopover = useMemo(() => {
    const q = teammateSearch.trim().toLowerCase();
    return teammates.filter((t) => {
      if (
        teammateDeptFilter !== 'All' &&
        t.department !== teammateDeptFilter &&
        !t.departmentName.includes(teammateDeptFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.role.toLowerCase().includes(q) ||
        t.departmentName.toLowerCase().includes(q) ||
        t.workItemRef.toLowerCase().includes(q)
      );
    });
  }, [teammates, teammateSearch, teammateDeptFilter]);

  const projects = useMemo(
    () => buildManagerProjectPortfolio(issues, leaveBlocks, onboarding),
    [issues, leaveBlocks, onboarding]
  );

  const managerUrgency = useMemo(
    () =>
      resolveManagerTaskUrgency({
        projects,
        selectedProjectId,
      }),
    [projects, selectedProjectId]
  );

  const totalUnreadChats = useMemo(
    () =>
      Object.values(unreadByTeammate).reduce((sum, count) => sum + count, 0),
    [unreadByTeammate]
  );

  const visibleLeaves = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leaveBlocks.filter((lv) => {
      if (leaveFilter !== 'All' && lv.status !== leaveFilter) return false;
      if (!q) return true;
      return (
        lv.employeeName.toLowerCase().includes(q) ||
        lv.employeeRole.toLowerCase().includes(q) ||
        lv.kind.toLowerCase().includes(q)
      );
    });
  }, [leaveBlocks, leaveFilter, searchQuery]);

  const visibleOnboarding = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return onboarding;
    return onboarding.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.department.toLowerCase().includes(q)
    );
  }, [onboarding, searchQuery]);

  const handleUpdateLeaveStatus = (id: string, status: 'Approved' | 'Declined') => {
    setLeaveBlocks((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status, tilt: false } : item))
    );
    setSelectedLeaveId(null);
  };

  const handleAdvanceOnboarding = (id: string) => {
    setOnboarding((prev) =>
      prev.map((member) => {
        if (member.id !== id) return member;
        const nextTasks =
          member.completedTasks >= member.totalTasks ? 5 : member.completedTasks + 1;
        return { ...member, completedTasks: nextTasks };
      })
    );
  };

  const handleToggleEventRsvp = (id: string) => {
    setEvents((prev) =>
      prev.map((ev) => (ev.id === id ? { ...ev, joined: !ev.joined } : ev))
    );
  };

  const handleCreateEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmpName.trim() || !newEmpRole.trim()) {
      setNewEmpError('Enter employee full name and role title.');
      return;
    }
    const initials = newEmpName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
    const colors = ['#6366F1', '#10B981', '#0EA5E9', '#F59E0B', '#EC4899'];
    const accent = colors[onboarding.length % colors.length];

    const newOb: OnboardingMember = {
      id: `ob-${Date.now()}`,
      name: newEmpName.trim(),
      role: newEmpRole.trim(),
      department: newEmpDept,
      initials: initials || 'NE',
      accent,
      completedTasks: 1,
      totalTasks: 10,
      product: 'Incident Tracker',
    };

    const newLeave: LeaveBlock = {
      id: `lv-${Date.now()}`,
      employeeName: newEmpName.trim(),
      employeeRole: newEmpRole.trim(),
      initials: initials || 'NE',
      accent,
      kind: 'Paid Leave',
      status: 'Pending',
      startCol: 9,
      spanCols: 2,
    };

    setOnboarding((prev) => [newOb, ...prev]);
    setLeaveBlocks((prev) => [...prev, newLeave]);
    setNewEmpName('');
    setNewEmpRole('');
    setNewEmpError('');
    setAddEmployeeOpen(false);
  };

  const handleAskManagerAi = async (customPrompt?: string) => {
    const query = (customPrompt ?? aiPrompt).trim();
    if (!query || aiLoading) return;
    setAiLoading(true);
    setAiResponse(null);
    if (!customPrompt) setAiPrompt('');

    const contextSummary = [
      `Planned Absences: ${leaveBlocks
        .map((l) => `${l.employeeName} (${l.employeeRole}): ${l.kind} [${l.status}]`)
        .join(' | ')}`,
      `Onboarding Pipeline: ${onboarding
        .map((o) => `${o.name} (${o.role}, ${o.department}): ${o.completedTasks}/${o.totalTasks} tasks done`)
        .join(' | ')}`,
      `Active Jira Issues: ${issues
        .slice(0, 4)
        .map((i) => `${i.key} (${i.status}, ${i.priority}): ${i.title}`)
        .join(' | ')}`,
      aiAttachedLabel ? `Attached Context File: ${aiAttachedLabel}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: query,
          threadName: 'Manager Executive Assistant',
          moduleKind: 'hub',
          contextSummary,
          history: [],
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Assistant service unavailable.');
      setAiResponse(data.reply ?? 'Summary ready.');
    } catch (err) {
      setAiResponse(
        err instanceof Error
          ? err.message
          : 'Unable to reach Ops Pilot assistant right now.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleOpenChatForTeammate = (
    teammateIdOrName: string,
    prefillDraft?: string,
    tag?: 'Delay' | 'Blocker' | 'Leave Coverage' | 'General'
  ) => {
    const target =
      teammates.find((t) => t.id === teammateIdOrName) ??
      teammates.find(
        (t) => t.name.toLowerCase() === teammateIdOrName.toLowerCase()
      ) ??
      teammates[0];
    if (target) {
      setActiveChatTeammateId(target.id);
      setUnreadByTeammate((prev) => ({ ...prev, [target.id]: 0 }));
    }
    if (prefillDraft !== undefined) {
      setChatDraft(prefillDraft);
    }
    if (tag) {
      setChatConcernTag(tag);
    }
    setTeammatesInfoOpen(false);
    setNotificationsOpen(false);
    setChatOpen(true);
  };

  const handleSelectChatTeammate = (teammateId: string) => {
    setActiveChatTeammateId(teammateId);
    setUnreadByTeammate((prev) => ({ ...prev, [teammateId]: 0 }));
  };

  const handleSendChatMessage = (
    teammateId: string,
    text: string,
    tag: 'Delay' | 'Blocker' | 'Leave Coverage' | 'General'
  ) => {
    const nowLabel = new Date().toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
    const nextMsg: ManagerChatMessage = {
      id: `mchat-${Date.now()}`,
      sender: 'manager',
      senderName: firstName,
      text,
      timestamp: nowLabel,
      concernTag: tag,
    };
    setChatThreads((prev) => ({
      ...prev,
      [teammateId]: [...(prev[teammateId] ?? []), nextMsg],
    }));
    setChatDraft('');
  };

  const handleAnalyzeProjectWithRovo = async (project: ManagerProjectItem) => {
    if (analyzingProjectId) return;
    setAnalyzingProjectId(project.id);
    const prompt = buildRovoProjectAnalysisPrompt(project, projects);
    const contextSummary = [
      `Project: ${project.code} — ${project.name} (${project.department})`,
      `Duration: ${project.durationLabel} (${project.dateWindow}) | Progress: ${project.progressPercent}% vs Elapsed: ${project.elapsedPercent}% | Delay: ${project.delayDays} days`,
      `Planned Absences: ${leaveBlocks
        .map((l) => `${l.employeeName} (${l.kind} - ${l.status})`)
        .join(' | ')}`,
      `Jira Issues: ${issues
        .map((i) => `${i.key} (${i.status}, ${i.priority}): ${i.title}`)
        .join(' | ')}`,
    ].join('\n');

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: prompt,
          threadName: `Ops Pilot Project Analysis · ${project.code}`,
          moduleKind: 'hub',
          contextSummary,
          history: [],
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Ops Pilot AI service unavailable.');
      if (data.reply) {
        setRovoProjectAnalysis((prev) => ({
          ...prev,
          [project.id]: data.reply ?? project.rovoAnalysisSummary,
        }));
      }
    } catch (err) {
      setRovoProjectAnalysis((prev) => ({
        ...prev,
        [project.id]:
          err instanceof Error
            ? `${project.rovoAnalysisSummary} (Live Ops Pilot refresh note: ${err.message})`
            : project.rovoAnalysisSummary,
      }));
    } finally {
      setAnalyzingProjectId(null);
    }
  };

  const handleRovoChatFollowUp = async (
    teammate: ManagerTeammateEntry,
    recentText: string
  ) => {
    setChatDraft(
      `Hi ${teammate.name.split(' ')[0]}, checking in on ${teammate.workItemRef} (${teammate.product}) — can you share an update on timeline or blockers?`
    );
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: `Draft a crisp 1-sentence manager check-in message to ${teammate.name} (${teammate.role}) about ${teammate.workItemRef}: "${recentText}"`,
          threadName: 'Manager Team Concern Draft',
          moduleKind: 'hub',
          contextSummary: `Teammate: ${teammate.name} | Task: ${teammate.taskTitle} | Leave: ${teammate.leaveBadge ?? 'None'}`,
          history: [],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { reply?: string };
        if (data.reply) {
          setChatDraft(data.reply);
        }
      }
    } catch {
      // Keep fallback draft already placed in composer
    }
  };

  const backdropLighting = useMemo(
    () =>
      computeBackdropVideoLighting({
        darkMode,
        department: userProfile.department,
        status: userProfile.status,
        surface: 'manager',
      }),
    [darkMode, userProfile.department, userProfile.status]
  );

  return (
    <div
      style={
        {
          '--float-pulse-duration': `${managerUrgency.pulseDurationSec}s`,
          '--float-pulse-glow': managerUrgency.pulseGlowLight,
          '--float-pulse-glow-dark': managerUrgency.pulseGlowDark,
        } as React.CSSProperties
      }
      className="relative h-screen w-screen overflow-hidden bg-[#2E3B4E] dark:bg-[#05070C] text-[#111827] dark:text-slate-100 p-2.5 sm:p-5 lg:p-7 flex items-center justify-center"
    >
      {/* Animated Hackathon Meadow Backdrop Tuned for Clear Visibility Behind Manager Liquid Glass */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden z-0"
      >
        <video
          src="/assets/aistudio/background_forge_b535cce0.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          style={{ filter: backdropLighting.filter }}
          className="w-full h-full object-cover scale-[1.02] transition-[filter,opacity] duration-700"
        />
        <div
          className={`absolute inset-0 transition-colors duration-700 ${backdropLighting.scrimClass}`}
        />
      </div>

      {/* Main Rounded Crystal-Clear Apple Liquid Glass Window Shell */}
      <div className="relative z-10 w-full h-full max-w-[1440px] rounded-[26px] liquid-glass-clear overflow-hidden flex">
        {/* Left Narrow Vertical Icon Rail */}
        <aside
          aria-label="Manager workspace navigation"
          className="w-[66px] sm:w-[74px] shrink-0 border-r border-white/50 dark:border-white/[0.08] bg-white/18 dark:bg-white/[0.02] flex flex-col items-center justify-between py-4 select-none"
        >
          {/* Top Brand Glyph */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('dashboard');
              setChatOpen(false);
              setTeammatesInfoOpen(false);
              setAddEmployeeOpen(false);
              setSearchOpen(false);
              setNotificationsOpen(false);
            }}
            aria-label="Ops Pilot Manager Landing Page"
            title="Back to Manager Home"
            className="rounded-xl flex items-center justify-center transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/50"
          >
            <CampusPilotBrandMark size="md" />
          </button>

          {/* Middle Floating Rail Capsule */}
          <nav
            aria-label="Primary manager sections"
            className="flex flex-col items-center gap-2 py-2.5 px-1.5 rounded-full liquid-glass-pill"
          >
            {(
              [
                { id: 'dashboard', label: 'Dashboard', icon: Home },
                { id: 'studio-3d', label: '3D Studio', icon: Monitor },
                { id: 'employees', label: 'Team & Onboarding', icon: Users },
                { id: 'reports', label: 'Reports', icon: BarChart3 },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-label={item.label}
                  title={item.label}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 ${
                    active
                      ? 'bg-[#2563EB] text-white shadow-[0_6px_16px_rgba(37,99,235,0.35)]'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/[0.08]'
                  }`}
                >
                  <Icon className="w-[17px] h-[17px]" />
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setChatOpen((prev) => !prev)}
              aria-label="Open Team Concern Chatbox"
              title="Team Concern Chatbox"
              className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 ${
                chatOpen
                  ? 'bg-[#2563EB] text-white shadow-[0_6px_16px_rgba(37,99,235,0.35)]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/[0.08]'
              }`}
            >
              <MessageSquare className="w-[17px] h-[17px]" />
              {totalUnreadChats > 0 && !chatOpen && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {totalUnreadChats}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onOpenRovo()}
              aria-label="Open Ops Pilot AI"
              title="Ops Pilot AI Assistant"
              className="w-9 h-9 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/[0.08] transition-colors"
            >
              <Sparkles className="w-[17px] h-[17px] text-[#2563EB] dark:text-[#60A5FA]" />
            </button>
            <button
              type="button"
              onClick={onSwitchToAtlassianHub}
              aria-label="Open Ops Pilot Team Hub"
              title="Team Hub & AI Agents"
              className="w-9 h-9 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/[0.08] transition-colors"
            >
              <Layers className="w-[17px] h-[17px]" />
            </button>
          </nav>

          {/* Bottom Controls: Theme, Settings, Lock & Swipe-to-Logout */}
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Switch to light frosted UI' : 'Switch to dark frosted UI'}
              title={darkMode ? 'Light liquid glass' : 'Dark liquid glass'}
              className="w-9 h-9 rounded-full liquid-glass-pill flex items-center justify-center text-slate-600 dark:text-slate-300 hover:scale-105"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {onOpenIntegrations && (
              <button
                type="button"
                onClick={onOpenIntegrations}
                aria-label="Quick Connect DevOps Stack & Backend"
                title={
                  atlassianBackendStatus?.mode === 'atlassian-cloud'
                    ? 'Cloud Bridge Connected'
                    : 'Quick Connect DevOps Stack & Backend'
                }
                className="relative w-9 h-9 rounded-full liquid-glass-pill flex items-center justify-center text-slate-600 dark:text-slate-300 hover:scale-105"
              >
                <Plug className="w-4 h-4" />
                <span
                  className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${
                    atlassianBackendStatus?.mode === 'atlassian-cloud'
                      ? 'bg-blue-500'
                      : 'bg-emerald-500'
                  }`}
                />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Manager settings"
              title="Settings & Permissions"
              className="w-9 h-9 rounded-full liquid-glass-pill flex items-center justify-center text-slate-600 dark:text-slate-300 hover:scale-105"
            >
              <Settings className="w-4 h-4" />
            </button>
            <WorkspaceLockLogoutControl
              variant="rail"
              isLocked={isLocked}
              onLock={() => onLock?.()}
              onLogout={onSignOut}
            />
          </div>
        </aside>

        {/* Right Main Stage */}
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          {/* Top Liquid Glass Header Bar */}
          <header className="px-4 sm:px-6 pt-3.5 pb-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 flex-wrap">
              <div
                role="tablist"
                aria-label="Manager views"
                className="inline-flex items-center gap-1 p-1 rounded-full liquid-glass-pill"
              >
                {(
                  [
                    { id: 'dashboard', label: 'Dashboard', icon: Home },
                    { id: 'employees', label: 'Employees', icon: Users },
                    { id: 'reports', label: 'Reports', icon: FileText },
                    { id: 'studio-3d', label: '3D Studio', icon: Monitor },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors duration-200 whitespace-nowrap ${
                        active
                          ? 'text-[#0F172A] dark:text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="manager-top-tab-pill"
                          transition={SOFT_TAB_SPRING}
                          className="absolute inset-0 rounded-full bg-white dark:bg-white/[0.16] shadow-xs"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{tab.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {onChangeTeamFocusMode && (
                <div
                  role="tablist"
                  aria-label="Team category focus"
                  className="hidden xl:inline-flex items-center gap-0.5 p-1 rounded-full liquid-glass-pill"
                >
                  {(
                    [
                      { id: 'all', label: 'All Teams' },
                      { id: 'software', label: 'Software' },
                      { id: 'business', label: 'Business' },
                    ] as const
                  ).map((mode) => {
                    const active = teamFocusMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onChangeTeamFocusMode(mode.id)}
                        className={`relative px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'text-[#2563EB] dark:text-[#60A5FA]'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="manager-team-focus-pill"
                            transition={SOFT_TAB_SPRING}
                            className="absolute inset-0 rounded-full bg-white dark:bg-white/[0.16] shadow-xs"
                          />
                        )}
                        <span className="relative z-10">{mode.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Liquid Glass Search Toggle & Expanding Input */}
              {searchOpen ? (
                <div className="inline-flex items-center gap-1.5 px-3 h-9 rounded-full liquid-glass-pill">
                  <Search className="w-3.5 h-3.5 text-slate-700 shrink-0" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter team or leaves..."
                    autoFocus
                    className="w-40 sm:w-52 bg-transparent text-[12.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    aria-label="Close search"
                    className="text-slate-700 hover:text-slate-700 dark:hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Search employees and planned absences"
                  className="w-9 h-9 rounded-full liquid-glass-pill flex items-center justify-center text-slate-600 dark:text-slate-300 hover:scale-105"
                >
                  <Search className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Interactive Teammates Cluster (Left of + Add Employee) + Add Employee + Manager Chip + Notification Bell */}
            <div className="flex items-center gap-2.5 shrink-0 relative">
              <button
                type="button"
                onClick={() => {
                  setTeammatesInfoOpen((prev) => !prev);
                  setNotificationsOpen(false);
                }}
                aria-expanded={teammatesInfoOpen}
                aria-label="View teammates information"
                title="View active teammates & current tasks"
                className={`inline-flex items-center -space-x-2 px-2 py-1 rounded-full liquid-glass-pill transition-transform hover:scale-[1.03] ${
                  teammatesInfoOpen ? 'ring-2 ring-[#2563EB]/45' : ''
                }`}
              >
                {teammates.slice(0, 3).map((m) => (
                  <span
                    key={m.id}
                    style={{ backgroundColor: m.accent }}
                    className="w-7 h-7 rounded-full ring-2 ring-white dark:ring-[#121622] text-white text-[10px] font-semibold flex items-center justify-center"
                  >
                    {m.initials}
                  </span>
                ))}
                <span className="w-7 h-7 rounded-full ring-2 ring-white dark:ring-[#121622] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {teammates.length}
                </span>
              </button>

              {/* Anchored Teammates Info Liquid Glass Popover */}
              <AnimatePresence>
                {teammatesInfoOpen && (
                  <motion.div
                    role="dialog"
                    aria-label="Active Teammates Info"
                    initial={{ opacity: 0, y: -8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.98 }}
                    transition={FLOAT_CARD_SPRING}
                    className="absolute right-0 sm:right-28 top-12 w-[calc(100vw-2rem)] sm:w-[440px] max-h-[72vh] rounded-[22px] liquid-glass p-4 z-40 flex flex-col gap-3 shadow-2xl"
                  >
                    <div className="flex items-center justify-between gap-2 shrink-0">
                      <div>
                        <h3 className="font-display text-[15.5px] font-semibold leading-tight">
                          Teammates Directory & Status
                        </h3>
                        <p className="text-[11.5px] text-slate-700 dark:text-slate-200 tabular-nums">
                          {teammates.length} active teammates · Click Message to open sidebar chat
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTeammatesInfoOpen(false)}
                        aria-label="Close teammates info"
                        className="w-8 h-8 rounded-full liquid-glass-pill flex items-center justify-center text-slate-700 hover:text-slate-900 dark:hover:text-white shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex-1 flex items-center gap-1.5 px-2.5 h-8 rounded-xl liquid-glass-input">
                        <Search className="w-3.5 h-3.5 text-slate-700 shrink-0" />
                        <input
                          type="search"
                          value={teammateSearch}
                          onChange={(e) => setTeammateSearch(e.target.value)}
                          placeholder="Search name, role, task..."
                          aria-label="Filter teammates list"
                          className="w-full bg-transparent text-[12px] placeholder:text-slate-600 focus:outline-none"
                        />
                      </div>
                      <select
                        value={teammateDeptFilter}
                        onChange={(e) => setTeammateDeptFilter(e.target.value)}
                        aria-label="Filter teammates by department"
                        className="h-8 px-2.5 rounded-xl liquid-glass-input text-[11.5px] focus:outline-none"
                      >
                        <option value="All">All Teams</option>
                        <option value="Engineering">Engineering</option>
                        <option value="DevOps">DevOps</option>
                        <option value="Customer Support">Support</option>
                        <option value="Sales">Sales</option>
                        <option value="Legal">Legal</option>
                        <option value="Marketing">Marketing</option>
                        <option value="HR">HR & Finance</option>
                        <option value="Product">Product</option>
                      </select>
                    </div>

                    <div className="flex-1 overflow-y-auto workspace-scroll space-y-2 pr-0.5">
                      {filteredTeammatesPopover.map((mate) => (
                        <div
                          key={mate.id}
                          className="rounded-[16px] liquid-glass-manager-subcard p-3 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                style={{ backgroundColor: mate.accent }}
                                className="w-9 h-9 rounded-full text-white text-[11.5px] font-semibold flex items-center justify-center shrink-0"
                              >
                                {mate.initials}
                              </span>
                              <div className="min-w-0">
                                <p className="text-[13px] font-semibold leading-tight truncate">
                                  {mate.name}
                                </p>
                                <p className="text-[11px] text-slate-700 dark:text-slate-200 truncate">
                                  {mate.role} · {mate.departmentName}
                                </p>
                              </div>
                            </div>
                            <span className="text-[11px] font-medium text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap shrink-0">
                              {mate.activityState}
                            </span>
                          </div>

                          <p className="text-[11.5px] text-slate-700 dark:text-slate-200 leading-snug">
                            <span className="font-mono font-semibold text-[11px]">
                              {mate.product} · {mate.workItemRef}
                            </span>{' '}
                            — {mate.taskTitle}
                          </p>

                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="text-[11px] text-slate-700 dark:text-slate-200 truncate">
                              {mate.leaveBadge ??
                                mate.onboardingSummary ??
                                'Available for sprint collaboration'}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenChatForTeammate(mate.id)
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#2563EB] text-white text-[11px] font-medium hover:bg-blue-700 whitespace-nowrap"
                              >
                                <MessageSquare className="w-3 h-3" />
                                <span>Message</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTeammatesInfoOpen(false);
                                  setActiveTab('studio-3d');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full liquid-glass-pill text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
                              >
                                <MapPin className="w-3 h-3" />
                                <span>3D</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                      {filteredTeammatesPopover.length === 0 && (
                        <p className="text-[12px] text-center text-slate-700 py-6">
                          No teammates match that filter.
                        </p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {onOpenBusinessBrief && (
                <button
                  type="button"
                  onClick={onOpenBusinessBrief}
                  className="hidden md:inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full liquid-glass-pill text-[12.5px] font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:scale-[1.02] whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Export Brief</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setAddEmployeeOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full liquid-glass-pill text-[12.5px] font-semibold text-[#0F172A] dark:text-white hover:scale-[1.02] whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Employee</span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                title={`${firstName} · Engineering Manager`}
                className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#2563EB] to-[#38BDF8] text-white text-[12px] font-semibold ring-2 ring-white/80 dark:ring-white/20 shadow-sm flex items-center justify-center"
              >
                {userProfile.initials}
              </button>

              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                aria-label="Manager notifications"
                className="relative w-9 h-9 rounded-full liquid-glass-pill flex items-center justify-center text-slate-700 dark:text-slate-200 hover:scale-105"
              >
                <Bell className="w-4 h-4" />
                {pendingCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#2563EB] text-white text-[9.5px] font-bold flex items-center justify-center tabular-nums">
                    {pendingCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notificationsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={SOFT_MODAL_SPRING}
                    className="absolute right-0 top-11 w-72 rounded-2xl liquid-glass p-3.5 z-40 space-y-2.5 shadow-2xl"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px] font-semibold">Manager Alerts</span>
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen(false)}
                        className="text-slate-700 hover:text-slate-700 dark:hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {leaveBlocks
                      .filter((l) => l.status === 'Pending')
                      .map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl liquid-glass-card p-2.5 text-[12px] space-y-1.5"
                        >
                          <p className="font-medium">
                            {item.employeeName} requested {item.kind}
                          </p>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleUpdateLeaveStatus(item.id, 'Approved')}
                              className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-medium"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateLeaveStatus(item.id, 'Declined')}
                              className="px-2.5 py-1 rounded-full bg-slate-200 dark:bg-white/10 text-[11px] font-medium"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    {pendingCount === 0 && (
                      <p className="text-[12px] text-slate-700 dark:text-slate-200">
                        All leave requests are reviewed.
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </header>

          {/* Main Tab Content With Smooth Framer Motion View Switch Transitions */}
          <AnimatePresence mode="wait" initial={false}>
          {activeTab === 'studio-3d' ? (
            <motion.div
              key="mgr-studio-3d"
              initial={{ opacity: 0, scale: 0.992 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.992 }}
              transition={SOFT_VIEW_TRANSITION}
              className="relative flex-1 min-h-0 m-3 mt-0 rounded-[20px] overflow-hidden border border-white/50 dark:border-white/[0.1]"
            >
              <Workspace3DScene
                activeModuleKind="hub"
                userProfile={userProfile}
                onUpdateUserStatus={onUpdateUserStatus}
                onUpdateUserDepartment={onUpdateUserDepartment}
                onJumpToModule={(threadId, mode) => {
                  onJumpToModule(threadId, mode);
                  onSwitchToAtlassianHub();
                }}
                onAskRovo={(prompt) => onOpenRovo(prompt)}
                onClose3D={() => setActiveTab('dashboard')}
              />
            </motion.div>
          ) : activeTab === 'employees' ? (
            <motion.div
              key="mgr-employees"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={SOFT_VIEW_TRANSITION}
              className="flex-1 overflow-y-auto workspace-scroll px-4 sm:px-6 pb-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[22px] font-semibold tracking-tight">
                    People Directory & Leave Roster
                  </h2>
                  <p className="text-[13px] text-slate-600 dark:text-slate-200">
                    Manage active workspace members, onboarding tasks, and time-off approvals.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAddEmployeeOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2563EB] text-white text-[12.5px] font-medium shadow-sm hover:bg-blue-700"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>New Team Member</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {visibleOnboarding.map((member) => {
                  const pct = Math.round((member.completedTasks / member.totalTasks) * 100);
                  return (
                    <motion.div
                      key={member.id}
                      whileHover={FLOAT_CARD_HOVER}
                      transition={FLOAT_CARD_SPRING}
                      className="rounded-[20px] liquid-glass-manager-card p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            style={{ backgroundColor: member.accent }}
                            className="w-10 h-10 rounded-full text-white text-[12.5px] font-semibold flex items-center justify-center shrink-0"
                          >
                            {member.initials}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold truncate">{member.name}</p>
                            <p className="text-[12px] text-slate-700 dark:text-slate-200 truncate">
                              {member.role} · {member.department}
                            </p>
                          </div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full liquid-glass-pill text-[11px] font-mono">
                          {member.product}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="text-slate-700 dark:text-slate-200">
                            Onboarding checklist
                          </span>
                          <span className="font-mono tabular-nums font-semibold">
                            {member.completedTasks}/{member.totalTasks} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#38BDF8] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => handleAdvanceOnboarding(member.id)}
                          className="px-3 py-1 rounded-full liquid-glass-pill text-[11.5px] font-medium hover:text-[#2563EB]"
                        >
                          + Complete next task
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('studio-3d')}
                          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                        >
                          <span>Locate in 3D</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          ) : activeTab === 'reports' ? (
            <motion.div
              key="mgr-reports"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={SOFT_VIEW_TRANSITION}
              className="flex-1 overflow-y-auto workspace-scroll px-4 sm:px-6 pb-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[22px] font-semibold tracking-tight">
                    Executive Delivery & Absence Reports
                  </h2>
                  <p className="text-[13px] text-slate-600 dark:text-slate-200">
                    Real-time incident throughput, runbook freshness, and engineering availability coverage.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('dashboard');
                    void handleAskManagerAi(
                      'Generate a concise weekly staffing & sprint health digest for engineering leadership.'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2563EB] text-white text-[12.5px] font-medium shadow-sm hover:bg-blue-700"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Synthesize with AI</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <motion.div
                  whileHover={FLOAT_CARD_HOVER}
                  transition={FLOAT_CARD_SPRING}
                  className="rounded-[20px] liquid-glass-manager-card p-5 space-y-1"
                >
                  <p className="text-[12px] text-slate-700 dark:text-slate-200">
                    Sprint Coverage Index
                  </p>
                  <p className="font-display text-[30px] font-bold tabular-nums">92.4%</p>
                  <p className="text-[12px] text-emerald-600 dark:text-emerald-400">
                    {leaveBlocks.filter((l) => l.status === 'Approved').length} approved leaves factored in
                  </p>
                </motion.div>
                <motion.div
                  whileHover={FLOAT_CARD_HOVER}
                  transition={FLOAT_CARD_SPRING}
                  className="rounded-[20px] liquid-glass-manager-card p-5 space-y-1"
                >
                  <p className="text-[12px] text-slate-700 dark:text-slate-200">
                    Open Priority Tickets
                  </p>
                  <p className="font-display text-[30px] font-bold tabular-nums">
                    {issues.filter((i) => i.status !== 'Resolved').length}
                  </p>
                  <p className="text-[12px] text-slate-700 dark:text-slate-200">
                    Across Engineering, Service Desk & Operations
                  </p>
                </motion.div>
                <motion.div
                  whileHover={FLOAT_CARD_HOVER}
                  transition={FLOAT_CARD_SPRING}
                  className="rounded-[20px] liquid-glass-manager-card p-5 space-y-1"
                >
                  <p className="text-[12px] text-slate-700 dark:text-slate-200">
                    Onboarding Completion
                  </p>
                  <p className="font-display text-[30px] font-bold tabular-nums">
                    {Math.round(
                      (onboarding.reduce((acc, m) => acc + m.completedTasks, 0) /
                        Math.max(
                          1,
                          onboarding.reduce((acc, m) => acc + m.totalTasks, 0)
                        )) *
                        100
                    )}
                    %
                  </p>
                  <p className="text-[12px] text-sky-600 dark:text-sky-400">
                    {onboarding.length} new hires active
                  </p>
                </motion.div>
              </div>

              {slas.length > 0 && (
                <div className="rounded-[20px] liquid-glass-manager-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-[17px] font-semibold">
                      Business Team SLAs (Sales · Legal · Marketing · HR · Finance)
                    </h3>
                    {onOpenBusinessBrief && (
                      <button
                        type="button"
                        onClick={onOpenBusinessBrief}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#2563EB] text-white text-[12px] font-medium hover:bg-blue-700 whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Export Executive Brief to Runbooks</span>
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {slas.map((sla) => (
                      <div
                        key={sla.id}
                        className="rounded-[16px] liquid-glass-manager-subcard p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between text-[11.5px]">
                          <span className="font-mono font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                            {sla.code} · {sla.department}
                          </span>
                          <span className="font-mono tabular-nums font-semibold">
                            {sla.remainingHours}h / {sla.targetHours}h
                          </span>
                        </div>
                        <p className="text-[12.5px] font-semibold truncate">{sla.title}</p>
                        <p className="text-[11.5px] text-slate-700 dark:text-slate-200">
                          Owner: {sla.owner} · {sla.status}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          ) : (
            /* Primary Image 2 Manager Dashboard View */
            <motion.div
              key="mgr-dashboard"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={SOFT_VIEW_TRANSITION}
              className="flex-1 overflow-y-auto workspace-scroll px-4 sm:px-6 pb-5 space-y-4"
            >
              {/* ROW 1: Planned Absences Hero Calendar Timeline */}
              <motion.section
                aria-label="Planned Absences"
                whileHover={FLOAT_CARD_LARGE_HOVER}
                transition={FLOAT_CARD_SPRING}
                className="rounded-[22px] liquid-glass-manager-card p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-[21px] sm:text-[23px] font-semibold tracking-tight text-[#0F172A] dark:text-white">
                    Planned Absences
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCalendarWindow((prev) => (prev === 'early' ? 'late' : 'early'))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass-pill text-[12px] font-medium text-slate-700 dark:text-slate-200 tabular-nums"
                    >
                      <Calendar className="w-3.5 h-3.5 text-slate-700" />
                      <span>
                        {calendarWindow === 'early'
                          ? 'December 15, 2025'
                          : 'December 31, 2025'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setLeaveFilter((prev) =>
                          prev === 'All'
                            ? 'Pending'
                            : prev === 'Pending'
                              ? 'Approved'
                              : 'All'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass-pill text-[12px] font-medium text-slate-700 dark:text-slate-200"
                    >
                      <Filter className="w-3.5 h-3.5 text-slate-700" />
                      <span>
                        {leaveFilter === 'All' ? 'Filter' : `Filter: ${leaveFilter}`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('employees')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full liquid-glass-pill text-[12px] font-medium text-slate-700 dark:text-slate-200"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-700" />
                      <span>View all</span>
                    </button>
                  </div>
                </div>

                {/* Calendar Timeline Matrix */}
                <div className="overflow-x-auto workspace-scroll pb-1">
                  <div className="min-w-[860px] relative">
                    {/* Header Columns */}
                    <div className="grid grid-cols-[190px_repeat(16,minmax(0,1fr))] items-center gap-1.5 pb-2.5">
                      <span className="text-[12px] font-medium text-slate-700 dark:text-slate-200 pl-1">
                        Employees
                      </span>
                      {calendarDays.map((day, idx) => (
                        <div
                          key={`${day.dayName}-${day.dayNum}-${idx}`}
                          className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10.5px] leading-tight tabular-nums transition-colors ${
                            day.active
                              ? 'bg-[#2563EB] text-white shadow-[0_6px_16px_rgba(37,99,235,0.4)] font-semibold'
                              : 'bg-white/60 dark:bg-white/[0.04] text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <span>{day.dayName}</span>
                          <span className="font-semibold text-[11px]">{day.dayNum}</span>
                        </div>
                      ))}
                    </div>

                    {/* Vertical Blue Dashed Today Cursor on Tue 9 (index 8) */}
                    <div
                      aria-hidden="true"
                      style={{
                        left: 'calc(190px + (100% - 190px) * (8.5 / 16))',
                      }}
                      className="pointer-events-none absolute top-11 bottom-1 border-l-2 border-dashed border-[#2563EB]/75 z-10"
                    />

                    {/* Employee Rows */}
                    <div className="space-y-2">
                      {visibleLeaves.map((leave) => {
                        const isSelected = selectedLeaveId === leave.id;
                        const pillTheme =
                          leave.kind === 'Paid Leave'
                            ? 'bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] text-white shadow-[0_10px_22px_rgba(99,102,241,0.3)]'
                            : leave.kind === 'Vacation'
                              ? 'bg-gradient-to-r from-[#34D399] to-[#10B981] text-white shadow-[0_10px_22px_rgba(16,185,129,0.28)]'
                              : 'bg-gradient-to-r from-[#E0F2FE]/95 to-[#BFDBFE]/90 dark:from-sky-500/30 dark:to-blue-600/35 text-[#1E3A8A] dark:text-sky-100 border border-white/80 dark:border-sky-300/35 shadow-[0_14px_28px_rgba(59,130,246,0.22)]';

                        return (
                          <div
                            key={leave.id}
                            className="grid grid-cols-[190px_repeat(16,minmax(0,1fr))] items-center gap-1.5 relative"
                          >
                            {/* Employee Pill Card */}
                            <div className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-2xl bg-white/80 dark:bg-white/[0.06] border border-white/80 dark:border-white/[0.08] shadow-xs min-w-0">
                              <span
                                style={{ backgroundColor: leave.accent }}
                                className="w-7 h-7 rounded-full text-white text-[10.5px] font-semibold flex items-center justify-center shrink-0"
                              >
                                {leave.initials}
                              </span>
                              <div className="min-w-0">
                                <p className="text-[12.5px] font-semibold leading-tight truncate">
                                  {leave.employeeName}
                                </p>
                                <p className="text-[10.5px] text-slate-700 dark:text-slate-200 truncate">
                                  {leave.employeeRole}
                                </p>
                              </div>
                            </div>

                            {/* 16 Day Cells Track */}
                            {calendarDays.map((day, colIdx) => (
                              <div
                                key={`${leave.id}-c-${colIdx}`}
                                className={`h-9 rounded-xl ${
                                  day.weekend
                                    ? 'hatch-weekend'
                                    : 'bg-white/45 dark:bg-white/[0.03]'
                                }`}
                              />
                            ))}

                            {/* Positioned Liquid Glass Absence Span */}
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedLeaveId(isSelected ? null : leave.id)
                              }
                              style={{
                                left: `calc(190px + (100% - 190px) * (${leave.startCol} / 16) + 4px)`,
                                width: `calc((100% - 190px) * (${leave.spanCols} / 16) - 8px)`,
                              }}
                              className={`absolute top-0.5 h-8 px-2.5 rounded-xl flex items-center justify-between gap-1.5 text-[11.5px] font-medium transition-transform duration-200 hover:scale-[1.02] z-20 ${
                                leave.tilt ? '-rotate-2 scale-[1.03]' : ''
                              } ${pillTheme}`}
                            >
                              <span className="truncate">{leave.kind}</span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold whitespace-nowrap ${
                                  leave.kind === 'Sick Leave'
                                    ? 'bg-white/85 dark:bg-slate-900/70 text-slate-700 dark:text-sky-200'
                                    : 'bg-white/90 text-slate-700'
                                }`}
                              >
                                {leave.status === 'Pending'
                                  ? '• Pending'
                                  : leave.status === 'Approved'
                                    ? '• Approved'
                                    : '• Declined'}
                              </span>
                            </button>

                            {/* Quick Approve / Decline Popover for Selected Leave */}
                            <AnimatePresence>
                              {isSelected && (
                                <motion.div
                                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  exit={{ opacity: 0, y: -4, scale: 0.96 }}
                                  transition={SOFT_MODAL_SPRING}
                                  style={{
                                    left: `calc(190px + (100% - 190px) * (${Math.min(11, leave.startCol)} / 16))`,
                                  }}
                                  className="absolute top-10 z-30 rounded-2xl liquid-glass p-2.5 flex items-center gap-2 shadow-xl"
                                >
                                  <span className="text-[11.5px] font-medium whitespace-nowrap">
                                    {leave.employeeName}:
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateLeaveStatus(leave.id, 'Approved')
                                    }
                                    className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-semibold whitespace-nowrap"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateLeaveStatus(leave.id, 'Declined')
                                    }
                                    className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-semibold whitespace-nowrap"
                                  >
                                    Decline
                                  </button>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </motion.section>

              {/* ROW 2: Project Progress, Duration, Delays & Rovo AI Concern Analysis */}
              <ManagerProjectInsights
                projects={projects}
                selectedProjectId={selectedProjectId}
                rovoAnalysisByProject={rovoProjectAnalysis}
                rovoAnalyzingProjectId={analyzingProjectId}
                onSelectProject={setSelectedProjectId}
                onAnalyzeProjectWithRovo={(project) =>
                  void handleAnalyzeProjectWithRovo(project)
                }
                onMessageLeadInChat={(leadName, project) =>
                  handleOpenChatForTeammate(
                    leadName,
                    `Checking in on ${project.code} (${project.name}) — Ops Pilot flagged ${project.delayDays > 0 ? `+${project.delayDays}d delay` : 'open coordination items'}. How can we unblock this today?`,
                    project.delayDays > 0 ? 'Delay' : 'General'
                  )
                }
                onJumpToModule={onJumpToModule}
              />

              {/* ROW 3: 3-Column Bento (Future Events | Onboarding | AI Assistant) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Card 1: Future Events */}
                <motion.section
                  aria-label="Future Events"
                  whileHover={FLOAT_CARD_HOVER}
                  transition={FLOAT_CARD_SPRING}
                  className="lg:col-span-4 rounded-[22px] liquid-glass-manager-card p-4 sm:p-5 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-[17.5px] font-semibold tracking-tight">
                      Future Events
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowAllEvents((prev) => !prev)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full liquid-glass-pill text-[11.5px] font-medium text-slate-600 dark:text-slate-300"
                    >
                      <ArrowUpRight className="w-3 h-3" />
                      <span>{showAllEvents ? 'Compact' : 'View all'}</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {(showAllEvents ? events : events.slice(0, 3)).map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => handleToggleEventRsvp(ev.id)}
                        className={`w-full text-left rounded-[18px] p-3.5 transition-all duration-200 hover:-translate-y-0.5 ${
                          ev.featured
                            ? 'bg-gradient-to-br from-[#FDE047] via-[#FACC15] to-[#F59E0B] text-[#111827] shadow-[0_12px_26px_rgba(245,158,11,0.28)]'
                            : 'liquid-glass-manager-subcard'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold leading-snug truncate">
                              {ev.title}
                            </p>
                            <p
                              className={`text-[11.5px] mt-0.5 line-clamp-2 ${
                                ev.featured
                                  ? 'text-[#111827]/75'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {ev.subtitle}
                            </p>
                          </div>
                          {ev.badge && (
                            <span className="px-2 py-0.5 rounded-full bg-white/90 text-[#111827] text-[10px] font-semibold whitespace-nowrap shrink-0">
                              • {ev.joined ? 'RSVP’d' : ev.badge}
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full tabular-nums ${
                                ev.featured
                                  ? 'bg-white/45 text-[#111827]'
                                  : 'liquid-glass-pill text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              <Clock className="w-3 h-3" />
                              <span>{ev.timeRange}</span>
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${
                                ev.featured
                                  ? 'bg-white/45 text-[#111827]'
                                  : 'liquid-glass-pill text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              <Calendar className="w-3 h-3" />
                              <span>{ev.dateLabel}</span>
                            </span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums ${
                              ev.featured
                                ? 'bg-white/85 text-[#111827]'
                                : 'bg-white/60 dark:bg-white/[0.1] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {ev.attendeeExtra}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </motion.section>

                {/* Card 2: Onboarding (2x2 Grid) */}
                <motion.section
                  aria-label="Onboarding"
                  whileHover={FLOAT_CARD_HOVER}
                  transition={FLOAT_CARD_SPRING}
                  className="lg:col-span-4 rounded-[22px] liquid-glass-manager-card p-4 sm:p-5 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-[17.5px] font-semibold tracking-tight">
                      Onboarding
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('employees')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full liquid-glass-pill text-[11.5px] font-medium text-slate-600 dark:text-slate-300"
                    >
                      <ArrowUpRight className="w-3 h-3" />
                      <span>View all</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 flex-1">
                    {visibleOnboarding.slice(0, 4).map((member) => (
                      <motion.button
                        key={member.id}
                        type="button"
                        whileHover={FLOAT_CARD_HOVER}
                        whileTap={FLOAT_CARD_TAP}
                        transition={FLOAT_CARD_SPRING}
                        onClick={() => handleAdvanceOnboarding(member.id)}
                        title="Click to advance onboarding checklist task"
                        className="rounded-[18px] liquid-glass-manager-subcard p-3 flex flex-col items-center justify-center text-center gap-2"
                      >
                        <span
                          style={{ backgroundColor: member.accent }}
                          className="w-11 h-11 rounded-full text-white text-[13px] font-semibold flex items-center justify-center shadow-sm"
                        >
                          {member.initials}
                        </span>
                        <div className="min-w-0 w-full">
                          <p className="text-[13px] font-semibold leading-tight truncate">
                            {member.name}
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                            {member.role}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/75 dark:bg-white/[0.08] text-[10.5px] font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                          <Check className="w-3 h-3 text-[#2563EB]" />
                          <span>
                            {member.completedTasks}/{member.totalTasks} tasks done
                          </span>
                        </span>
                      </motion.button>
                    ))}
                  </div>
                </motion.section>

                {/* Card 3: Manager AI Assistant With Liquid Glass Orb */}
                <motion.section
                  aria-label="Manager AI Assistant"
                  whileHover={FLOAT_CARD_HOVER}
                  transition={FLOAT_CARD_SPRING}
                  className="lg:col-span-4 rounded-[22px] liquid-glass-manager-card p-4 sm:p-5 flex flex-col justify-between gap-3"
                >
                  <div className="flex flex-col items-center text-center pt-1 gap-2.5">
                    <div className="liquid-orb w-20 h-20 sm:w-22 sm:h-22" aria-hidden="true" />
                    <div>
                      <p className="font-display text-[17px] font-medium text-slate-600 dark:text-slate-300 leading-tight">
                        Welcome, {firstName}
                      </p>
                      <h3 className="font-display text-[19px] font-semibold tracking-tight text-[#0F172A] dark:text-white leading-snug">
                        What can I help with today?
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setAddEmployeeOpen(true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full liquid-glass-pill text-[11.5px] font-medium text-slate-700 dark:text-slate-200 hover:scale-[1.03]"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-[#2563EB]" />
                        <span>Create a profile</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleAskManagerAi(
                            'Summarize today’s team leave requests, onboarding completion, and open priority incident tickets.'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full liquid-glass-pill text-[11.5px] font-medium text-slate-700 dark:text-slate-200 hover:scale-[1.03]"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
                        <span>Get reports</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('employees')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full liquid-glass-pill text-[11.5px] font-medium text-slate-700 dark:text-slate-200 hover:scale-[1.03]"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-[#2563EB]" />
                        <span>Manage teammates</span>
                      </button>
                    </div>
                  </div>

                  <AnimatePresence>
                    {aiResponse && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        transition={SOFT_VIEW_TRANSITION}
                        className="rounded-xl liquid-glass-input p-2.5 text-[12px] text-slate-700 dark:text-slate-200 max-h-28 overflow-y-auto workspace-scroll leading-relaxed"
                      >
                        {aiResponse}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Liquid Glass Prompt Box */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleAskManagerAi();
                    }}
                    className="rounded-2xl liquid-glass-input p-2.5 space-y-2"
                  >
                    <div className="flex items-start gap-2">
                      <textarea
                        rows={2}
                        maxLength={300}
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void handleAskManagerAi();
                          }
                        }}
                        placeholder="Ask me anything"
                        aria-label="Ask Manager AI Assistant"
                        className="flex-1 resize-none bg-transparent text-[12.5px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-600 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={aiLoading || !aiPrompt.trim()}
                        aria-label="Send prompt"
                        className="w-8 h-8 rounded-full bg-[#2563EB] hover:bg-blue-700 text-white flex items-center justify-center disabled:opacity-40 shrink-0"
                      >
                        {aiLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/60 dark:border-white/[0.06]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            setAiAttachedLabel((prev) =>
                              prev ? null : 'Q4-Staffing-Plan.csv'
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium transition-colors ${
                            aiAttachedLabel
                              ? 'bg-[#2563EB]/15 text-[#2563EB]'
                              : 'liquid-glass-pill text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <Paperclip className="w-3 h-3" />
                          <span>{aiAttachedLabel ?? 'Attach file'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenRovo(aiPrompt || undefined)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-full liquid-glass-pill text-[11px] font-medium text-slate-600 dark:text-slate-300"
                        >
                          <Sparkles className="w-3 h-3 text-[#2563EB]" />
                          <span>Create</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => voice.toggleListening()}
                          aria-label={voice.isListening ? 'Stop voice dictation' : 'Start voice dictation'}
                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                            voice.isListening
                              ? 'bg-rose-600 text-white'
                              : 'liquid-glass-pill text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {voice.isListening ? (
                            <MicOff className="w-3 h-3" />
                          ) : (
                            <Mic className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                      <span className="text-[11px] text-slate-700 tabular-nums font-mono">
                        {aiPrompt.length}/300
                      </span>
                    </div>
                  </form>
                </motion.section>
              </div>
            </motion.div>
          )}
          </AnimatePresence>
        </div>

        {/* Docked Sidebar Team Concern Chatbox */}
        <ManagerTeamChatDrawer
          open={chatOpen}
          teammates={teammates}
          activeTeammateId={activeChatTeammateId}
          threads={chatThreads}
          unreadByTeammate={unreadByTeammate}
          draftMessage={chatDraft}
          concernTag={chatConcernTag}
          onClose={() => setChatOpen(false)}
          onSelectTeammate={handleSelectChatTeammate}
          onChangeDraft={setChatDraft}
          onChangeConcernTag={setChatConcernTag}
          onSendMessage={handleSendChatMessage}
          onAskRovoFollowUp={(mate, recentText) =>
            void handleRovoChatFollowUp(mate, recentText)
          }
        />
      </div>

      {/* Add Employee Liquid Glass Modal */}
      <AnimatePresence>
        {addEmployeeOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-employee-modal-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setAddEmployeeOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={SOFT_MODAL_SPRING}
              className="w-full max-w-md rounded-[24px] liquid-glass p-6 space-y-4 shadow-2xl"
            >
            <div className="flex items-center justify-between">
              <h2 id="add-employee-modal-title" className="font-display text-[17px] font-semibold">
                Add Employee to Roster
              </h2>
              <button
                type="button"
                onClick={() => setAddEmployeeOpen(false)}
                aria-label="Close Add Employee dialog"
                className="w-8 h-8 rounded-full liquid-glass-pill flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateEmployee} className="space-y-3">
              {newEmpError && (
                <p role="alert" className="text-[12px] text-rose-600 dark:text-rose-400">
                  {newEmpError}
                </p>
              )}
              <div>
                <label htmlFor="mgr-emp-name" className="block text-[12px] font-medium mb-1">
                  Full Name
                </label>
                <input
                  id="mgr-emp-name"
                  type="text"
                  value={newEmpName}
                  onChange={(e) => setNewEmpName(e.target.value)}
                  placeholder="e.g. Elena Vasquez"
                  className="w-full h-10 px-3 rounded-xl liquid-glass-input text-[13px] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
                />
              </div>
              <div>
                <label htmlFor="mgr-emp-role" className="block text-[12px] font-medium mb-1">
                  Role Title
                </label>
                <input
                  id="mgr-emp-role"
                  type="text"
                  value={newEmpRole}
                  onChange={(e) => setNewEmpRole(e.target.value)}
                  placeholder="e.g. Staff Security Engineer"
                  className="w-full h-10 px-3 rounded-xl liquid-glass-input text-[13px] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
                />
              </div>
              <div>
                <label htmlFor="mgr-emp-dept" className="block text-[12px] font-medium mb-1">
                  Department
                </label>
                <select
                  id="mgr-emp-dept"
                  value={newEmpDept}
                  onChange={(e) => setNewEmpDept(e.target.value as Department)}
                  className="w-full h-10 px-3 rounded-xl liquid-glass-input text-[13px] focus:outline-none"
                >
                  {ALL_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddEmployeeOpen(false)}
                  className="px-4 py-2 rounded-full liquid-glass-pill text-[12.5px] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full bg-[#2563EB] hover:bg-blue-700 text-white text-[12.5px] font-semibold"
                >
                  Add & Start Onboarding
                </button>
              </div>
            </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
