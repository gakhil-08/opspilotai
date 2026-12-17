import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  DEFAULT_USER_PROFILE,
  INITIAL_BUSINESS_SLAS,
  INITIAL_DECISIONS,
  INITIAL_DOCS,
  INITIAL_EXPERTS,
  INITIAL_HANDOVERS,
  INITIAL_INTEGRATIONS,
  INITIAL_ISSUES,
  INITIAL_MESSAGES,
  INITIAL_PULL_REQUESTS,
  INITIAL_ROUTINES,
  INITIAL_THREADS,
  INITIAL_VIDEOS,
} from './data/seedData';
import {
  analyzeIssueIntelligence,
  buildKnowledgeCaptureDraft,
  searchKnowledgeFlow,
} from './engine/intelligence';
import {
  buildExecutiveBusinessBriefDraft,
  filterThreadsByTeamMode,
  formatExecutiveBriefMarkdown,
} from './engine/hackathonWorkflows';
import { rankExpertsForTopicWithDetails } from './engine/expertConnect';
import type {
  AtlassianBackendQueryResult,
  AtlassianBackendStatus,
  AtlassianIntegration,
  AutomationRoutine,
  BitbucketPullRequest,
  BusinessSlaRecord,
  ChatMessage,
  ColleagueExpert,
  ContextBridgeHandover,
  DecisionRecord,
  Department,
  DocumentAnalysisResult,
  ExecutiveBriefDraft,
  JiraIssue,
  KnowledgeCaptureDraft,
  KnowledgeDocument,
  TeamFocusMode,
  UserActivityContext,
  UserPresenceStatus,
  UserProfile,
  VideoBriefing,
  WorkspaceThread,
  WorkspaceTrack,
} from './types/campuspilot';
import {
  canAccessBusinessSlas,
  canAccessIssueIntelligence,
  canAccessPullRequests,
  canExportExecutiveBrief,
  canSwitchTeamFocus,
  clampPermittedDepartmentsForTrack,
  filterDecisionsForAccess,
  filterDocsForAccess,
  filterExpertsForAccess,
  filterHandoversForAccess,
  filterIssuesForAccess,
  filterPullRequestsForAccess,
  filterRoutinesForAccess,
  filterSlasForAccess,
  filterThreadsForAccess,
  filterVideosForAccess,
  getDefaultDepartmentForTrack,
  getDefaultFocusModeForTrack,
  getDepartmentsForTrack,
  isDepartmentInTrack,
  resolveWorkspaceTrack,
} from './engine/rbac';
import { LeftSidebar } from './components/LeftSidebar';
import {
  CenterWorkspace,
  type WorkspaceViewMode,
} from './components/CenterWorkspace';
import { RightContextPanel } from './components/RightContextPanel';
import { FloatingRovoDrawer } from './components/FloatingRovoDrawer';
import {
  LoginPage,
  type LoginCredentialsPayload,
} from './components/LoginPage';
import { VideoRecorderModal } from './components/VideoRecorderModal';
import {
  IntegrationsModal,
  KnowledgeCaptureModal,
  QuickCreateModal,
  type MeetingTimerPrefill,
  type QuickCreateTab,
  SettingsModal,
} from './components/WorkspaceModals';
import { BusinessBriefModal } from './components/BusinessBriefModal';
import { ManagerWorkspace } from './components/ManagerWorkspace';
import {
  MeetingTimerWidget,
  type MeetingWrapUpOptions,
} from './components/MeetingTimerWidget';
import { StickyNotesDrawer } from './components/StickyNotesDrawer';
import { PrivacyLockOverlay } from './components/PrivacyLockOverlay';
import { WorkspaceLoadingScreen } from './components/WorkspaceLoadingScreen';
import { APPLE_EASE } from './components/liquidGlassMotion';
import {
  inferAccountRole,
  inferWorkspaceTrack,
} from './engine/authValidation';
import {
  addAgendaPointToSession,
  buildConfluenceCaptureFromMeeting,
  buildMeetingMarkdownBrief,
  buildTimerSummaryMessage,
  createMeetingTimerSession,
  extendTimerSession,
  formatTimerClock,
  removeAgendaPointFromSession,
  resetTimerSession,
  tickTimerSession,
  toggleAgendaPointInSession,
  type MeetingAgendaPoint,
  type MeetingTimerSession,
  type MeetingTimerTopicType,
} from './engine/meetingTimer';
import {
  archiveStickyNotesByIds,
  createFollowUpStickyNotes,
  createStickyNote,
  loadStickyNotesFromStorage,
  saveStickyNotesToStorage,
  type StickyNote,
  type StickyNoteCategory,
  type StickyNoteLinkedType,
} from './engine/stickyNotes';
import { computeBackdropVideoLighting } from './engine/workspaceLighting';
import { resolveWorkspaceTaskUrgency } from './engine/taskUrgency';

function formatCurrentTime(): string {
  const now = new Date();
  return now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function buildWelcomeRovoMessage(track: WorkspaceTrack): ChatMessage {
  if (track === 'business') {
    return {
      id: 'rovo-welcome',
      threadId: 'rovo-drawer',
      sender: 'assistant',
      senderName: 'Ops Pilot AI',
      text: 'Unified Ops Pilot AI ready across SLA playbooks, Decision Log records, Shift Handover packages, Runbook Search, and Video Briefings. Pick a quick action above or ask a question within your team access.',
      timestamp: 'Now',
      citations: [
        { label: 'Active Deal SLA', ref: 'SAL-310', source: 'Tracker' },
        { label: 'FinOps Briefing', ref: 'LOOM-884', source: 'Video' },
      ],
    };
  }
  if (track === 'executive') {
    return {
      id: 'rovo-welcome',
      threadId: 'rovo-drawer',
      sender: 'assistant',
      senderName: 'Ops Pilot AI',
      text: 'Unified Ops Pilot AI combining Incident Response memory (past root causes, resolution steps, effective runbooks) and DevOps Pipeline telemetry (deployments, build failures, infra risk predictions), plus Service Graph and Video Briefings.',
      timestamp: 'Now',
      citations: [
        { label: 'Active Incident', ref: 'JSM-418', source: 'Service Desk' },
        { label: 'Enterprise SLA', ref: 'SAL-310', source: 'Tracker' },
      ],
    };
  }
  return {
    id: 'rovo-welcome',
    threadId: 'rovo-drawer',
    sender: 'assistant',
    senderName: 'Ops Pilot AI',
    text: 'Unified Ops Pilot AI ready — combining your Incident Response Agent (past incidents, root causes, runbook memory) and DevOps Pipeline Agent (deployment history, build failures, downstream risk prediction) in one single assistant.',
    timestamp: 'Now',
    citations: [
      { label: 'Active Incident', ref: 'JSM-418', source: 'Service Desk' },
      { label: 'SAML Walkthrough', ref: 'LOOM-912', source: 'Video' },
    ],
  };
}

export default function App() {
  const [appStage, setAppStage] = useState<'login' | 'loading' | 'workspace'>('login');
  const [loadingRole, setLoadingRole] = useState<'employee' | 'manager'>('employee');
  const [isLocked, setIsLocked] = useState(false);
  const [signedInEmail, setSignedInEmail] = useState('');
  // Session token stays strictly in React memory (never persisted to localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [threads, setThreads] = useState<WorkspaceThread[]>(INITIAL_THREADS);
  const [activeThreadId, setActiveThreadId] = useState<string>('thread-hub');
  const [viewMode, setViewMode] = useState<WorkspaceViewMode>('conversation');
  const [messagesByThread, setMessagesByThread] =
    useState<Record<string, ChatMessage[]>>(INITIAL_MESSAGES);
  const [isSending, setIsSending] = useState(false);

  const [issues, setIssues] = useState<JiraIssue[]>(INITIAL_ISSUES);
  const [selectedIssueKey, setSelectedIssueKey] = useState<string>('JSM-418');
  const [experts] = useState<ColleagueExpert[]>(INITIAL_EXPERTS);
  const [handovers, setHandovers] = useState<ContextBridgeHandover[]>(INITIAL_HANDOVERS);
  const [selectedHandoverId, setSelectedHandoverId] = useState<string>('cb-101');
  const [decisions, setDecisions] = useState<DecisionRecord[]>(INITIAL_DECISIONS);
  const [docs, setDocs] = useState<KnowledgeDocument[]>(INITIAL_DOCS);
  const [videos, setVideos] = useState<VideoBriefing[]>(INITIAL_VIDEOS);
  const [selectedVideoId, setSelectedVideoId] = useState<string>('vid-loom-912');
  const [pullRequests, setPullRequests] = useState<BitbucketPullRequest[]>(INITIAL_PULL_REQUESTS);
  const [selectedPrId, setSelectedPrId] = useState<string>('pr-284');
  const [slas] = useState<BusinessSlaRecord[]>(INITIAL_BUSINESS_SLAS);
  const [teamFocusMode, setTeamFocusMode] = useState<TeamFocusMode>('software');
  const [routines, setRoutines] = useState<AutomationRoutine[]>(INITIAL_ROUTINES);
  const [integrations, setIntegrations] =
    useState<AtlassianIntegration[]>(INITIAL_INTEGRATIONS);
  const [atlassianBackendStatus, setAtlassianBackendStatus] =
    useState<AtlassianBackendStatus | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [managerHubMode, setManagerHubMode] = useState<'manager-ui' | 'atlassian-hub'>(
    'manager-ui'
  );

  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Floating Atlassian Rovo AI Assistant Drawer state
  const [rovoDrawerOpen, setRovoDrawerOpen] = useState(false);
  const [rovoSending, setRovoSending] = useState(false);
  const [rovoMessages, setRovoMessages] = useState<ChatMessage[]>(() => [
    buildWelcomeRovoMessage(
      resolveWorkspaceTrack(DEFAULT_USER_PROFILE.accountRole, DEFAULT_USER_PROFILE.workspaceTrack)
    ),
  ]);

  // Modals
  const [integrationsOpen, setIntegrationsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [videoRecorderOpen, setVideoRecorderOpen] = useState(false);
  const [videoRecorderDefaultRef, setVideoRecorderDefaultRef] = useState<string>('JSM-418');
  const [quickCreateTab, setQuickCreateTab] = useState<QuickCreateTab | null>(null);
  const [meetingTimerPrefill, setMeetingTimerPrefill] =
    useState<MeetingTimerPrefill | null>(null);
  const [captureDraft, setCaptureDraft] = useState<KnowledgeCaptureDraft | null>(null);
  const [businessBriefDraft, setBusinessBriefDraft] =
    useState<ExecutiveBriefDraft | null>(null);
  const [meetingTimer, setMeetingTimer] = useState<MeetingTimerSession | null>(null);
  const [stickyNotesOpen, setStickyNotesOpen] = useState(false);
  const [stickyNotes, setStickyNotes] = useState<StickyNote[]>(() =>
    loadStickyNotesFromStorage()
  );

  useEffect(() => {
    saveStickyNotesToStorage(stickyNotes);
  }, [stickyNotes]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    if (!meetingTimer || meetingTimer.status !== 'running') return;
    const intervalId = window.setInterval(() => {
      setMeetingTimer((prev) => (prev ? tickTimerSession(prev, 1) : null));
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [meetingTimer?.id, meetingTimer?.status]);

  const workspaceTrack = useMemo(
    () => resolveWorkspaceTrack(userProfile.accountRole, userProfile.workspaceTrack),
    [userProfile.accountRole, userProfile.workspaceTrack]
  );

  const scopedDepartments = useMemo(
    () => clampPermittedDepartmentsForTrack(userProfile.permittedDepartments, workspaceTrack),
    [userProfile.permittedDepartments, workspaceTrack]
  );

  const scopedThreads = useMemo(
    () => filterThreadsForAccess(threads, workspaceTrack, scopedDepartments),
    [threads, workspaceTrack, scopedDepartments]
  );

  const scopedIssues = useMemo(
    () => filterIssuesForAccess(issues, workspaceTrack, scopedDepartments),
    [issues, workspaceTrack, scopedDepartments]
  );

  const scopedDocs = useMemo(
    () => filterDocsForAccess(docs, workspaceTrack, scopedDepartments),
    [docs, workspaceTrack, scopedDepartments]
  );

  const scopedDecisions = useMemo(
    () => filterDecisionsForAccess(decisions, workspaceTrack, scopedDepartments),
    [decisions, workspaceTrack, scopedDepartments]
  );

  const scopedHandovers = useMemo(
    () => filterHandoversForAccess(handovers, workspaceTrack, scopedDepartments),
    [handovers, workspaceTrack, scopedDepartments]
  );

  const scopedVideos = useMemo(
    () => filterVideosForAccess(videos, workspaceTrack, scopedDepartments),
    [videos, workspaceTrack, scopedDepartments]
  );

  const scopedExperts = useMemo(
    () => filterExpertsForAccess(experts, workspaceTrack, scopedDepartments),
    [experts, workspaceTrack, scopedDepartments]
  );

  const scopedPullRequests = useMemo(
    () => filterPullRequestsForAccess(pullRequests, workspaceTrack),
    [pullRequests, workspaceTrack]
  );

  const scopedSlas = useMemo(
    () => filterSlasForAccess(slas, workspaceTrack, scopedDepartments),
    [slas, workspaceTrack, scopedDepartments]
  );

  const scopedRoutines = useMemo(
    () => filterRoutinesForAccess(routines, workspaceTrack),
    [routines, workspaceTrack]
  );

  // Clamp selected entity IDs and focus mode whenever track/departments change
  useEffect(() => {
    const lockedFocus = getDefaultFocusModeForTrack(workspaceTrack);
    if (!canSwitchTeamFocus(workspaceTrack) && teamFocusMode !== lockedFocus) {
      setTeamFocusMode(lockedFocus);
    }
    if (
      scopedThreads.length > 0 &&
      !scopedThreads.some((t) => t.id === activeThreadId)
    ) {
      setActiveThreadId(scopedThreads[0].id);
      setViewMode('conversation');
    }
    if (
      scopedIssues.length > 0 &&
      !scopedIssues.some((i) => i.key === selectedIssueKey)
    ) {
      setSelectedIssueKey(scopedIssues[0].key);
    }
    if (
      scopedHandovers.length > 0 &&
      !scopedHandovers.some((h) => h.id === selectedHandoverId)
    ) {
      setSelectedHandoverId(scopedHandovers[0].id);
    }
    if (
      scopedVideos.length > 0 &&
      !scopedVideos.some((v) => v.id === selectedVideoId)
    ) {
      setSelectedVideoId(scopedVideos[0].id);
    }
    if (
      scopedPullRequests.length > 0 &&
      !scopedPullRequests.some((p) => p.id === selectedPrId)
    ) {
      setSelectedPrId(scopedPullRequests[0].id);
    }
  }, [
    workspaceTrack,
    teamFocusMode,
    scopedThreads,
    activeThreadId,
    scopedIssues,
    selectedIssueKey,
    scopedHandovers,
    selectedHandoverId,
    scopedVideos,
    selectedVideoId,
    scopedPullRequests,
    selectedPrId,
  ]);

  const activeThread = useMemo(
    () => scopedThreads.find((t) => t.id === activeThreadId) ?? scopedThreads[0] ?? threads[0],
    [scopedThreads, activeThreadId, threads]
  );

  const activeMessages = messagesByThread[activeThread.id] ?? [];
  const connectedAppsCount = useMemo(
    () => integrations.filter((i) => i.connected).length,
    [integrations]
  );

  const workspaceUrgency = useMemo(
    () =>
      resolveWorkspaceTaskUrgency({
        activeThread,
        issues: scopedIssues,
        selectedIssueKey,
        handovers: scopedHandovers,
        selectedHandoverId,
      }),
    [activeThread, scopedIssues, selectedIssueKey, scopedHandovers, selectedHandoverId]
  );

  const appendMessage = (threadId: string, message: ChatMessage, previewOverride?: string) => {
    setMessagesByThread((prev) => ({
      ...prev,
      [threadId]: [...(prev[threadId] ?? []), message],
    }));
    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              preview: previewOverride ?? message.text,
              timestamp: formatCurrentTime(),
              unreadCount: threadId === activeThreadId ? 0 : t.unreadCount + 1,
            }
          : t
      )
    );
  };

  const handleSelectThread = (threadId: string) => {
    if (!scopedThreads.some((t) => t.id === threadId)) return;
    setActiveThreadId(threadId);
    setViewMode('conversation');
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, unreadCount: 0 } : t))
    );
  };

  const handleJumpToModule = (
    threadId: string,
    mode: 'conversation' | 'workbench' = 'workbench'
  ) => {
    if (!scopedThreads.some((t) => t.id === threadId)) {
      setActiveThreadId(scopedThreads[0]?.id ?? 'thread-hub');
      setViewMode('conversation');
      return;
    }
    setActiveThreadId(threadId);
    setViewMode(mode);
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, unreadCount: 0 } : t))
    );
  };

  const buildGroundedContextSummary = (queryText: string) => {
    const matchedKnowledge = searchKnowledgeFlow(
      queryText,
      scopedDocs,
      scopedDecisions,
      scopedIssues,
      scopedDepartments
    );
    const topRankedExperts = rankExpertsForTopicWithDetails(
      queryText,
      scopedIssues,
      scopedDocs,
      {
        knownExperts: scopedExperts,
        permittedDepartments: scopedDepartments,
        limit: 4,
      }
    );
    const activeVid =
      scopedVideos.find((v) => v.id === selectedVideoId) ?? scopedVideos[0];

    const graphSummary =
      workspaceTrack === 'business'
        ? 'Service Graph Business Chain: Karan Malhotra -> SAL-310 (Q4 Enterprise MSA SLA) -> LEG-118 (Shreya Deshpande) -> LEG-005 (GDPR DPA Freeze); Ananya Roy -> MKT-204 -> MKT-014.'
        : workspaceTrack === 'software'
          ? 'Service Graph Software Chain: Meera Nair -> PR #284 (SAML edge handler) -> JSM-418 -> Auth v3 Canary 10%; Rohan Deshmukh -> PR #291 -> ENG-742 -> ADR-042.'
          : 'Service Graph Key Dependency Chain: PR #295 (gdpr audit tags) -> LEG-118 (Shreya Deshpande) -> SAL-310 (Karan Malhotra Q4 Enterprise MSA SLA); PR #284 -> JSM-418 -> Auth v3 Canary 10%.';

    return [
      `Workspace Access Track: ${workspaceTrack} (Permitted departments: ${scopedDepartments.join(', ')})`,
      `Active Incident & Issue Tickets: ${scopedIssues
        .map((i) => `${i.key} (${i.status}, ${i.priority}, owner: ${i.assignee}): ${i.title}`)
        .join(' | ')}`,
      `Relevant Permitted Sources:\n${matchedKnowledge
        .slice(0, 5)
        .map((r) => `- [${r.sourceRef}] ${r.title}: ${r.summary} (${r.freshnessLabel})`)
        .join('\n')}`,
      `Active Handovers: ${scopedHandovers
        .map(
          (h) =>
            `${h.projectKey} (${h.outgoingOwner} -> ${h.incomingOwner}, blockers: ${
              h.blockers.join('; ') || 'none'
            })`
        )
        .join(' | ')}`,
      `Top Ranked Experts for Query: ${
        topRankedExperts.length > 0
          ? topRankedExperts
              .map(
                (r) =>
                  `${r.expert.name} (score ${r.breakdown.weightedScore}, resolved: ${r.breakdown.resolvedTickets.length}, docs: ${r.breakdown.authoredDocs.length})`
              )
              .join(' | ')
          : scopedExperts
              .map((e) => `${e.name} (${e.role}, solved: ${e.resolvedIssueKeys.join(', ')})`)
              .join(' | ')
      }`,
      `Indexed Video Briefings: ${scopedVideos
        .map(
          (v) =>
            `${v.code} (${v.speaker}, linked: ${v.linkedIssueKey ?? v.linkedDecisionCode ?? v.department}): ${v.title} — ${v.summary}`
        )
        .join(' | ')}`,
      canAccessPullRequests(workspaceTrack) && scopedPullRequests.length > 0
        ? `Git Pull Requests & Pipeline Gates: ${scopedPullRequests
            .map(
              (pr) =>
                `PR #${pr.prNumber} (${pr.repository}, ${pr.status}, risk: ${pr.riskLevel}, CI ${pr.ciPipeline.passedChecks}/${pr.ciPipeline.totalChecks}, canary10: ${pr.environmentGates.canary10}): ${pr.title} [links: ${pr.linkedIssueKeys.join(', ')}]`
            )
            .join(' | ')}`
        : '',
      canAccessBusinessSlas(workspaceTrack) && scopedSlas.length > 0
        ? `Business Team SLAs (Sales · Legal · Marketing · HR · Finance): ${scopedSlas
            .map(
              (s) =>
                `${s.code} (${s.department}, owner ${s.owner}, ${s.status}, ${s.remainingHours}h/${s.targetHours}h left): ${s.title}`
            )
            .join(' | ')}`
        : '',
      graphSummary,
      activeVid
        ? `Currently Focused Video (${activeVid.code}): ${activeVid.chapters
            .map((c) => `[${c.timeSec}s ${c.label}] ${c.transcript}`)
            .join(' ')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleSendMessage = async (text: string) => {
    const nowLabel = formatCurrentTime();
    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      threadId: activeThread.id,
      sender: 'user',
      text,
      timestamp: `Today ${nowLabel}`,
    };

    appendMessage(activeThread.id, userMsg, text);
    setIsSending(true);

    const contextSummary = buildGroundedContextSummary(text);

    const recentHistory = (messagesByThread[activeThread.id] ?? [])
      .filter((m) => m.sender === 'user' || m.sender === 'assistant')
      .slice(-6)
      .map((m) => ({
        role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
        text: m.text,
      }));

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: text,
          threadName: activeThread.name,
          moduleKind: activeThread.kind,
          contextSummary,
          history: recentHistory,
        }),
      });

      const data = (await response.json()) as {
        reply?: string;
        citations?: Array<{ label: string; ref: string; source: string }>;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || 'Assistant service returned an error.');
      }

      const assistantMsg: ChatMessage = {
        id: `msg-a-${Date.now()}`,
        threadId: activeThread.id,
        sender: 'assistant',
        senderName:
          activeThread.name === 'Ops Pilot Hub' || activeThread.name === 'Campus Pilot Hub'
            ? 'Ops Pilot'
            : activeThread.name,
        text: data.reply ?? 'No reply returned.',
        timestamp: `Today ${formatCurrentTime()}`,
        citations: data.citations ?? [],
      };
      appendMessage(activeThread.id, assistantMsg);
    } catch (error) {
      const errorMsg: ChatMessage = {
        id: `msg-err-${Date.now()}`,
        threadId: activeThread.id,
        sender: 'system-error',
        text:
          error instanceof Error
            ? error.message
            : 'Unable to reach Ops Pilot assistant service. Please retry.',
        timestamp: `Today ${formatCurrentTime()}`,
        retryPrompt: text,
      };
      appendMessage(activeThread.id, errorMsg, 'Reply failed — tap to retry');
    } finally {
      setIsSending(false);
    }
  };

  const handleAnalyzeDocument = async (payload: {
    fileName: string;
    mimeType: string;
    fileSizeBytes: number;
    dataBase64: string;
    question?: string;
  }) => {
    const cleanQuestion = payload.question?.trim();
    const userDisplayText = cleanQuestion
      ? `Attached ${payload.fileName} — ${cleanQuestion}`
      : `Uploaded ${payload.fileName} for summary and structured data extraction.`;

    const nowLabel = formatCurrentTime();
    const userMsg: ChatMessage = {
      id: `msg-doc-u-${Date.now()}`,
      threadId: activeThread.id,
      sender: 'user',
      text: userDisplayText,
      timestamp: `Today ${nowLabel}`,
    };

    appendMessage(activeThread.id, userMsg, userDisplayText);
    setIsSending(true);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const response = await fetch('/api/analyze-document', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          fileName: payload.fileName,
          mimeType: payload.mimeType,
          dataBase64: payload.dataBase64,
          question: cleanQuestion,
          threadName: activeThread.name,
          moduleKind: activeThread.kind,
        }),
      });

      const data = (await response.json()) as Partial<DocumentAnalysisResult> & {
        error?: string;
      };

      if (!response.ok || !data.answer) {
        throw new Error(data.error || 'Document analysis service returned an error.');
      }

      const analysisResult: DocumentAnalysisResult = {
        fileName: data.fileName ?? payload.fileName,
        mimeType: data.mimeType ?? payload.mimeType,
        fileSizeBytes: data.fileSizeBytes ?? payload.fileSizeBytes,
        documentType: data.documentType ?? 'Uploaded Document',
        question: data.question ?? (cleanQuestion || 'Summarize key points and structured data'),
        answer: data.answer,
        summary: data.summary ?? '',
        keyPoints: Array.isArray(data.keyPoints) ? data.keyPoints : [],
        structuredData: Array.isArray(data.structuredData) ? data.structuredData : [],
        transport: data.transport === 'filesApi' ? 'filesApi' : 'inlineData',
      };

      const assistantMsg: ChatMessage = {
        id: `msg-doc-a-${Date.now()}`,
        threadId: activeThread.id,
        sender: 'assistant',
        senderName: `${activeThread.name} · File Analyst`,
        text: analysisResult.answer,
        timestamp: `Today ${formatCurrentTime()}`,
        card: {
          type: 'document-analysis',
          documentAnalysis: analysisResult,
        },
      };
      appendMessage(
        activeThread.id,
        assistantMsg,
        `Analyzed ${analysisResult.fileName}`
      );
    } catch (error) {
      const errorMsg: ChatMessage = {
        id: `msg-doc-err-${Date.now()}`,
        threadId: activeThread.id,
        sender: 'system-error',
        text:
          error instanceof Error
            ? error.message
            : 'Unable to analyze the uploaded document. Please try again.',
        timestamp: `Today ${formatCurrentTime()}`,
      };
      appendMessage(activeThread.id, errorMsg, 'File analysis failed');
    } finally {
      setIsSending(false);
    }
  };

  const handleSendRovoPrompt = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    setRovoDrawerOpen(true);
    const nowLabel = formatCurrentTime();
    const userMsg: ChatMessage = {
      id: `rovo-u-${Date.now()}`,
      threadId: 'rovo-drawer',
      sender: 'user',
      text: trimmed,
      timestamp: `Today ${nowLabel}`,
    };
    setRovoMessages((prev) => [...prev, userMsg]);
    setRovoSending(true);

    const contextSummary = buildGroundedContextSummary(trimmed);
    const recentHistory = rovoMessages
      .filter((m) => m.sender === 'user' || m.sender === 'assistant')
      .slice(-6)
      .map((m) => ({
        role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
        text: m.text,
      }));

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: trimmed,
          threadName: `Ops Pilot AI (${activeThread.name})`,
          moduleKind: activeThread.kind,
          contextSummary,
          history: recentHistory,
        }),
      });
      const data = (await response.json()) as {
        reply?: string;
        citations?: Array<{ label: string; ref: string; source: string }>;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || 'Ops Pilot AI service returned an error.');
      }
      const replyMsg: ChatMessage = {
        id: `rovo-a-${Date.now()}`,
        threadId: 'rovo-drawer',
        sender: 'assistant',
        senderName: 'Ops Pilot AI',
        text: data.reply ?? 'No reply returned.',
        timestamp: `Today ${formatCurrentTime()}`,
        citations: data.citations ?? [],
      };
      setRovoMessages((prev) => [...prev, replyMsg]);
    } catch (error) {
      const errMsg: ChatMessage = {
        id: `rovo-err-${Date.now()}`,
        threadId: 'rovo-drawer',
        sender: 'system-error',
        text:
          error instanceof Error
            ? error.message
            : 'Unable to reach Ops Pilot AI service. Please retry.',
        timestamp: `Today ${formatCurrentTime()}`,
        retryPrompt: trimmed,
      };
      setRovoMessages((prev) => [...prev, errMsg]);
    } finally {
      setRovoSending(false);
    }
  };

  const handleDismissRovoMessage = (messageId: string) => {
    setRovoMessages((prev) => prev.filter((m) => m.id !== messageId));
  };

  const handleJumpToRef = (rawRef: string) => {
    const cleaned = rawRef.trim();
    const upper = cleaned.toUpperCase();

    const prMatch = upper.match(/^PR\s*#?-?(\d+)$/);
    if (prMatch && canAccessPullRequests(workspaceTrack)) {
      const prNum = Number(prMatch[1]);
      const matchedPr = scopedPullRequests.find((p) => p.prNumber === prNum);
      if (matchedPr) {
        setSelectedPrId(matchedPr.id);
        handleJumpToModule('thread-pr-deploy', 'workbench');
        setRovoDrawerOpen(false);
        return;
      }
    }

    if (upper === 'SAL-310' && scopedThreads.some((t) => t.id === 'thread-sales')) {
      handleSelectThread('thread-sales');
      setRovoDrawerOpen(false);
      return;
    }

    if (upper === 'LEG-118' && scopedThreads.some((t) => t.id === 'thread-legal')) {
      handleSelectThread('thread-legal');
      setRovoDrawerOpen(false);
      return;
    }

    const matchedIssue = scopedIssues.find((i) => i.key.toUpperCase() === upper);
    if (matchedIssue) {
      setSelectedIssueKey(matchedIssue.key);
      if (canAccessIssueIntelligence(workspaceTrack)) {
        handleJumpToModule('thread-issues', 'workbench');
      } else {
        const deptThread = scopedThreads.find(
          (t) => t.kind === 'department' && t.department === matchedIssue.department
        );
        handleSelectThread(deptThread?.id ?? scopedThreads[0]?.id ?? 'thread-hub');
      }
      setRovoDrawerOpen(false);
      return;
    }

    const matchedVideo = scopedVideos.find(
      (v) => v.code.toUpperCase() === upper || v.id === cleaned
    );
    if (matchedVideo) {
      setSelectedVideoId(matchedVideo.id);
      handleJumpToModule('thread-video', 'workbench');
      setRovoDrawerOpen(false);
      return;
    }

    const matchedDecision = scopedDecisions.find((d) => d.code.toUpperCase() === upper);
    if (matchedDecision) {
      handleJumpToModule('thread-decisions', 'workbench');
      setRovoDrawerOpen(false);
      return;
    }

    const matchedHandover = scopedHandovers.find(
      (h) => h.projectKey.toUpperCase() === upper || h.id === cleaned
    );
    if (matchedHandover) {
      setSelectedHandoverId(matchedHandover.id);
      handleJumpToModule('thread-bridge', 'workbench');
      setRovoDrawerOpen(false);
      return;
    }

    const matchedDoc = scopedDocs.find((d) => d.code.toUpperCase() === upper);
    if (matchedDoc) {
      handleJumpToModule('thread-knowledge', 'workbench');
      setRovoDrawerOpen(false);
      return;
    }

    const matchedExpert = scopedExperts.find(
      (e) => e.name.toLowerCase() === cleaned.toLowerCase()
    );
    if (matchedExpert) {
      handleJumpToModule('thread-experts', 'workbench');
      setRovoDrawerOpen(false);
    }
  };

  const handleSaveRecordedVideo = (newVideo: VideoBriefing) => {
    setVideos((prev) => [newVideo, ...prev]);
    setSelectedVideoId(newVideo.id);
    const msg: ChatMessage = {
      id: `msg-vid-new-${Date.now()}`,
      threadId: 'thread-video',
      sender: 'assistant',
      senderName: 'Video Briefings',
      text: `Saved and indexed new video briefing ${newVideo.code}: "${newVideo.title}" (${newVideo.durationSec}s). Linked to ${
        newVideo.linkedIssueKey ?? newVideo.linkedDecisionCode ?? newVideo.department
      }.`,
      timestamp: `Today ${formatCurrentTime()}`,
      citations: [{ label: 'Recorded Video', ref: newVideo.code, source: 'Video' }],
      card: {
        type: 'video-briefing',
        videoId: newVideo.id,
      },
    };
    appendMessage('thread-video', msg, `${newVideo.code}: ${newVideo.title}`);
    setActiveThreadId('thread-video');
    setViewMode('workbench');
  };

  const handleDismissMessage = (messageId: string) => {
    setMessagesByThread((prev) => ({
      ...prev,
      [activeThread.id]: (prev[activeThread.id] ?? []).filter((m) => m.id !== messageId),
    }));
  };

  const handleInviteExpert = (expert: ColleagueExpert, topic?: string) => {
    const targetThreadId = activeThread.id;
    const msg: ChatMessage = {
      id: `msg-exp-invite-${Date.now()}`,
      threadId: targetThreadId,
      sender: 'assistant',
      senderName: 'Expert Connect',
      text: `Invited ${expert.name} (${expert.role}, ${expert.department}) into this chat${
        topic ? ` with background on ${topic}` : ''
      }. Ticket ownership stays with the original person — ${expert.name} is joining only to share helpful advice.`,
      timestamp: `Today ${formatCurrentTime()}`,
      citations: expert.resolvedIssueKeys.slice(0, 2).map((key) => ({
        label: 'Past Fix',
        ref: key,
        source: 'Tracker',
      })),
    };
    appendMessage(targetThreadId, msg, `Invited ${expert.name} via Expert Connect`);
    setViewMode('conversation');
  };

  const handleConfirmResolveIssue = (issueKey: string) => {
    setIssues((prev) =>
      prev.map((issue) =>
        issue.key === issueKey
          ? {
              ...issue,
              status: 'Resolved',
              resolvedAt: `Today ${formatCurrentTime()}`,
              resolutionSummary:
                issue.resolutionSummary ??
                'Verified fix using Incident Response Agent steps and confirmed by incident owner.',
            }
          : issue
      )
    );
    const msg: ChatMessage = {
      id: `msg-resolve-${Date.now()}`,
      threadId: activeThread.id,
      sender: 'assistant',
      senderName: 'Incident Agent',
      text: `Confirmed by ${userProfile.name}: ${issueKey} has been marked Resolved. Ready to save a post-mortem runbook?`,
      timestamp: `Today ${formatCurrentTime()}`,
      citations: [{ label: 'Updated Ticket', ref: issueKey, source: 'Tracker' }],
    };
    appendMessage(activeThread.id, msg, `${issueKey} confirmed Resolved`);
  };

  const handleOpenKnowledgeCapture = (issueKey: string) => {
    const issue =
      scopedIssues.find((i) => i.key === issueKey) ?? scopedIssues[0] ?? issues[0];
    setCaptureDraft(buildKnowledgeCaptureDraft(issue, userProfile.name));
  };

  const handlePublishKnowledgeCapture = (published: KnowledgeCaptureDraft) => {
    const newCode = `KB-${105 + docs.length}`;
    const newDoc: KnowledgeDocument = {
      id: `doc-${Date.now()}`,
      code: newCode,
      title: published.title,
      source: 'Runbooks',
      space: published.space,
      department: published.department,
      author: published.author,
      updatedAt: 'Today',
      freshnessDays: 0,
      summary: published.outcome,
      content: {
        problemOrObjective: published.problemOrObjective,
        investigation: published.investigation,
        actionsTaken: published.actionsTaken,
        outcome: published.outcome,
        lessonsLearned: published.lessonsLearned,
      },
      tags: ['knowledge-capture', published.sourceIssueKey.toLowerCase(), published.department.toLowerCase()],
      allowedDepartments: scopedDepartments,
      sourceUrlLabel: `runbooks.opspilot.internal/spaces/${published.department.toUpperCase()}/pages/${newCode}`,
    };

    setDocs((prev) => [newDoc, ...prev]);
    setCaptureDraft(null);

    const msg: ChatMessage = {
      id: `msg-pub-${Date.now()}`,
      threadId: activeThread.id,
      sender: 'assistant',
      senderName: 'Runbook Search',
      text: `Saved "${newDoc.title}" as ${newCode} in ${newDoc.space}. It is now indexed for Incident Response & DevOps Pipeline memory.`,
      timestamp: `Today ${formatCurrentTime()}`,
      citations: [
        { label: 'Saved Runbook', ref: newCode, source: 'Runbooks' },
        { label: 'Source Ticket', ref: published.sourceIssueKey, source: 'Tracker' },
      ],
    };
    appendMessage(activeThread.id, msg, `Saved ${newCode} to Runbooks`);
  };

  const handleCreateTicket = (payload: {
    title: string;
    description: string;
    department: Department;
    symptoms: string[];
  }) => {
    if (!canAccessIssueIntelligence(workspaceTrack)) return;
    const safeDepartment = isDepartmentInTrack(payload.department, workspaceTrack)
      ? payload.department
      : getDefaultDepartmentForTrack(workspaceTrack);
    const nextNum = 419 + issues.length;
    const key = `JSM-${nextNum}`;
    const newIssue: JiraIssue = {
      id: `issue-${Date.now()}`,
      key,
      title: payload.title,
      description: payload.description,
      product: 'Ops Service Desk',
      status: 'Open',
      priority: 'High',
      department: safeDepartment,
      reporter: userProfile.name,
      assignee: userProfile.name,
      createdAt: `Today ${formatCurrentTime()}`,
      symptoms: payload.symptoms,
      tags: payload.title
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 3)
        .slice(0, 5),
      linkedDocIds: [],
      linkedDecisionIds: [],
      allowedDepartments: scopedDepartments,
    };

    const nextIssues = [newIssue, ...issues];
    setIssues(nextIssues);
    setSelectedIssueKey(key);

    const analysis = analyzeIssueIntelligence(
      newIssue,
      nextIssues,
      scopedDocs,
      scopedExperts,
      scopedDepartments
    );

    const msg: ChatMessage = {
      id: `msg-new-tkt-${Date.now()}`,
      threadId: 'thread-issues',
      sender: 'assistant',
      senderName: 'Incident Agent',
      text: `Checked new incident ${key}: found ${analysis.exactDuplicates.length} exact match(es) and ${analysis.similarIssues.length} similar past incident(s). Ownership stays with ${newIssue.assignee} pending engineer review.`,
      timestamp: `Today ${formatCurrentTime()}`,
      card: {
        type: 'issue-analysis',
        issueKey: key,
      },
    };

    appendMessage('thread-issues', msg, `${key}: ${analysis.exactDuplicates.length} match, ${analysis.similarIssues.length} similar`);
    setActiveThreadId('thread-issues');
    setViewMode('workbench');
  };

  const handleCreateHandover = (payload: {
    title: string;
    projectKey: string;
    department: Department;
    incomingOwner: string;
    deadline: string;
    background: string;
  }) => {
    const safeDepartment = isDepartmentInTrack(payload.department, workspaceTrack)
      ? payload.department
      : getDefaultDepartmentForTrack(workspaceTrack);
    const newHandover: ContextBridgeHandover = {
      id: `cb-${Date.now()}`,
      title: payload.title,
      projectKey: payload.projectKey,
      department: safeDepartment,
      outgoingOwner: userProfile.name,
      incomingOwner: payload.incomingOwner,
      createdAt: `Today ${formatCurrentTime()}`,
      deadline: payload.deadline,
      status: 'Ready for Review',
      background: payload.background,
      currentStatus: 'Handover package is ready for the incoming owner to review.',
      completedWork: ['Collected active incident tickets, runbook guides, and valid ADR decision records.'],
      pendingItems: [
        {
          id: `hi-new-1-${Date.now()}`,
          label: `Complete walkthrough session with ${payload.incomingOwner}`,
          completed: false,
          owner: payload.incomingOwner,
          dueDate: payload.deadline,
        },
        {
          id: `hi-new-2-${Date.now()}`,
          label: 'Confirm repository and Runbooks space access',
          completed: false,
          owner: payload.incomingOwner,
          dueDate: payload.deadline,
        },
      ],
      blockers: [],
      linkedIssueKeys: selectedIssueKey ? [selectedIssueKey] : [],
      linkedDocIds: [scopedDocs[0]?.id].filter(Boolean),
      linkedDecisionIds: [scopedDecisions[0]?.code].filter(Boolean),
      recommendedNextActions: [
        `Schedule a 20-minute Shift Handover call with ${payload.incomingOwner}.`,
      ],
      allowedDepartments: scopedDepartments,
    };

    setHandovers((prev) => [newHandover, ...prev]);
    setSelectedHandoverId(newHandover.id);

    const msg: ChatMessage = {
      id: `msg-ho-${Date.now()}`,
      threadId: 'thread-bridge',
      sender: 'assistant',
      senderName: 'Shift Handover',
      text: `Created handover package ${newHandover.projectKey} (${newHandover.outgoingOwner} → ${newHandover.incomingOwner}) with deadline ${newHandover.deadline}.`,
      timestamp: `Today ${formatCurrentTime()}`,
      card: {
        type: 'handover-summary',
        handoverId: newHandover.id,
      },
    };
    appendMessage('thread-bridge', msg, `${newHandover.projectKey}: Handover created for ${newHandover.incomingOwner}`);
    setActiveThreadId('thread-bridge');
    setViewMode('workbench');
  };

  const handleCreateDecision = (payload: {
    title: string;
    decisionSummary: string;
    rationale: string;
    approver: string;
    department: Department;
    affectedScope: string;
  }) => {
    const safeDepartment = isDepartmentInTrack(payload.department, workspaceTrack)
      ? payload.department
      : getDefaultDepartmentForTrack(workspaceTrack);
    const code = `ADR-${43 + decisions.length}`;
    const newDecision: DecisionRecord = {
      id: `dec-${Date.now()}`,
      code,
      title: payload.title,
      decisionSummary: payload.decisionSummary,
      rationale: payload.rationale,
      approver: payload.approver,
      participants: [userProfile.name],
      decidedAt: 'Today',
      affectedScope: payload.affectedScope,
      department: safeDepartment,
      status: 'Valid',
      supportingSources: [
        { label: 'Ops Pilot Decision Log', sourceType: 'Runbooks', ref: code },
      ],
      tags: payload.title
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 3)
        .slice(0, 5),
      allowedDepartments: scopedDepartments,
    };

    setDecisions((prev) => [newDecision, ...prev]);

    const msg: ChatMessage = {
      id: `msg-dec-${Date.now()}`,
      threadId: 'thread-decisions',
      sender: 'assistant',
      senderName: 'Decision Log',
      text: `Saved ${code}: "${newDecision.title}" (approved by ${newDecision.approver}). Now searchable across Runbooks & Ops Pilot AI.`,
      timestamp: `Today ${formatCurrentTime()}`,
      card: {
        type: 'decision-memory',
        decisionCode: code,
      },
    };
    appendMessage('thread-decisions', msg, `${code}: ${newDecision.title}`);
    setActiveThreadId('thread-decisions');
    setViewMode('workbench');
  };

  const handleToggleHandoverItem = (handoverId: string, itemId: string) => {
    setHandovers((prev) =>
      prev.map((ho) =>
        ho.id === handoverId
          ? {
              ...ho,
              pendingItems: ho.pendingItems.map((item) =>
                item.id === itemId ? { ...item, completed: !item.completed } : item
              ),
            }
          : ho
      )
    );
  };

  const handleSupersedeDecision = (decisionId: string) => {
    setDecisions((prev) =>
      prev.map((d) =>
        d.id === decisionId
          ? {
              ...d,
              status: 'Superseded',
              supersededByCode: 'NEW-REVIEW',
              supersedeReason: `Marked superseded by ${userProfile.name} on Today ${formatCurrentTime()}.`,
            }
          : d
      )
    );
  };

  const handleTogglePrChecklistItem = (prId: string, itemId: string) => {
    setPullRequests((prev) =>
      prev.map((pr) =>
        pr.id === prId
          ? {
              ...pr,
              checklist: pr.checklist.map((item) =>
                item.id === itemId ? { ...item, completed: !item.completed } : item
              ),
            }
          : pr
      )
    );
  };

  const handleConfirmDeploymentGate = (prId: string) => {
    if (!canAccessPullRequests(workspaceTrack)) return;
    const targetPr = scopedPullRequests.find((p) => p.id === prId);
    if (!targetPr) return;
    setPullRequests((prev) =>
      prev.map((pr) =>
        pr.id === prId
          ? {
              ...pr,
              status: 'Ready to Deploy',
              environmentGates: {
                ...pr.environmentGates,
                canary10: 'passed',
                production: 'passed',
              },
            }
          : pr
      )
    );
    const msg: ChatMessage = {
      id: `msg-pr-deploy-${Date.now()}`,
      threadId: 'thread-pr-deploy',
      sender: 'assistant',
      senderName: 'DevOps Pipeline Agent',
      text: `Confirmed by ${userProfile.name}: PR #${targetPr.prNumber} (${targetPr.repository}) passed staged & live release checks.`,
      timestamp: `Today ${formatCurrentTime()}`,
      citations: [{ label: 'Pipeline PR', ref: `PR #${targetPr.prNumber}`, source: 'Git & CI' }],
    };
    appendMessage('thread-pr-deploy', msg, `PR #${targetPr.prNumber} confirmed for deploy`);
  };

  const handleFlagPrHold = (prId: string) => {
    if (!canAccessPullRequests(workspaceTrack)) return;
    const targetPr = scopedPullRequests.find((p) => p.id === prId);
    if (!targetPr) return;
    setPullRequests((prev) =>
      prev.map((pr) =>
        pr.id === prId
          ? {
              ...pr,
              status: 'Hold Flagged',
              environmentGates: {
                ...pr.environmentGates,
                canary10: 'blocked',
              },
            }
          : pr
      )
    );
    const msg: ChatMessage = {
      id: `msg-pr-hold-${Date.now()}`,
      threadId: 'thread-pr-deploy',
      sender: 'assistant',
      senderName: 'DevOps Pipeline Agent',
      text: `Release hold placed by ${userProfile.name} on PR #${targetPr.prNumber} pending checklist and downstream risk verification.`,
      timestamp: `Today ${formatCurrentTime()}`,
      citations: [{ label: 'Pipeline PR', ref: `PR #${targetPr.prNumber}`, source: 'Git & CI' }],
    };
    appendMessage('thread-pr-deploy', msg, `Hold flagged on PR #${targetPr.prNumber}`);
  };

  const handleChangeTeamFocusMode = (mode: TeamFocusMode) => {
    const nextMode = canSwitchTeamFocus(workspaceTrack)
      ? mode
      : getDefaultFocusModeForTrack(workspaceTrack);
    setTeamFocusMode(nextMode);
    const scoped = filterThreadsByTeamMode(scopedThreads, nextMode);
    if (!scoped.some((t) => t.id === activeThreadId) && scoped[0]) {
      setActiveThreadId(scoped[0].id);
      setViewMode('conversation');
    }
  };

  const handleOpenBusinessBrief = () => {
    if (!canExportExecutiveBrief(workspaceTrack)) return;
    setBusinessBriefDraft(
      buildExecutiveBusinessBriefDraft({
        authorName: userProfile.name,
        teamFocus:
          workspaceTrack === 'business' ? 'business' : teamFocusMode,
        slas: scopedSlas,
        issues: scopedIssues,
        handovers: scopedHandovers,
        decisions: scopedDecisions,
        pullRequests: scopedPullRequests,
      })
    );
  };

  const handleDownloadBusinessBrief = (draft: ExecutiveBriefDraft) => {
    const md = formatExecutiveBriefMarkdown(draft);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `executive-brief-${draft.teamFocus}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handlePublishBusinessBrief = (published: ExecutiveBriefDraft) => {
    const newCode = `EXEC-${210 + docs.length}`;
    const newDoc: KnowledgeDocument = {
      id: `doc-brief-${Date.now()}`,
      code: newCode,
      title: published.title,
      source: 'Runbooks',
      space: published.space,
      department: published.teamFocus === 'software' ? 'Engineering' : 'Sales',
      author: published.author,
      updatedAt: 'Today',
      freshnessDays: 0,
      summary: published.highlights.split('\n')[0] ?? published.title,
      content: {
        problemOrObjective: `${published.periodLabel} (${published.teamFocus.toUpperCase()} teams)`,
        investigation: published.slaSummary,
        actionsTaken: published.blockersAndRisks,
        outcome: published.decisionsAndApprovals,
        lessonsLearned: published.nextActions,
      },
      tags: ['executive-brief', published.teamFocus, 'sla', 'runbooks'],
      allowedDepartments: userProfile.permittedDepartments,
      sourceUrlLabel: `runbooks.opspilot.internal/spaces/EXEC/pages/${newCode}`,
    };
    setDocs((prev) => [newDoc, ...prev]);
    setBusinessBriefDraft(null);
    const targetThreadId = isManagerView ? 'thread-hub' : activeThread.id;
    const msg: ChatMessage = {
      id: `msg-brief-pub-${Date.now()}`,
      threadId: targetThreadId,
      sender: 'assistant',
      senderName: 'Ops Pilot Runbooks',
      text: `Saved Leadership Summary "${newDoc.title}" as ${newCode} in ${newDoc.space}.`,
      timestamp: `Today ${formatCurrentTime()}`,
      citations: [{ label: 'Leadership Summary', ref: newCode, source: 'Runbooks' }],
    };
    appendMessage(targetThreadId, msg, `Saved ${newCode} summary to Runbooks`);
  };

  const handleToggleRoutine = (routineId: string) => {
    setRoutines((prev) =>
      prev.map((r) => (r.id === routineId ? { ...r, enabled: !r.enabled } : r))
    );
  };

  const handleAddRoutine = (title: string, schedule: string) => {
    const newRoutine: AutomationRoutine = {
      id: `rt-${Date.now()}`,
      title,
      schedule,
      triggerType: schedule.toLowerCase().includes('every') ? 'schedule' : 'event',
      enabled: true,
      module: activeThread.kind,
    };
    setRoutines((prev) => [newRoutine, ...prev]);
  };

  const applyBackendStatus = (status: AtlassianBackendStatus) => {
    setAtlassianBackendStatus(status);
    if (Array.isArray(status.enabledProductIds)) {
      const enabledSet = new Set(status.enabledProductIds);
      setIntegrations((prev) =>
        prev.map((item) => ({
          ...item,
          connected: enabledSet.has(item.id),
        }))
      );
    }
  };

  const buildAuthHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    return headers;
  };

  const handleRefreshBackendStatus = async () => {
    if (!authToken) return;
    const response = await fetch('/api/atlassian/status', {
      method: 'GET',
      headers: buildAuthHeaders(),
    });
    const data = (await response.json()) as AtlassianBackendStatus & { error?: string };
    if (!response.ok) {
      throw new Error(data.error || 'Unable to verify backend stack status.');
    }
    applyBackendStatus(data);
  };

  useEffect(() => {
    if (!authToken) {
      setAtlassianBackendStatus(null);
      return;
    }
    let cancelled = false;
    void fetch('/api/atlassian/status', {
      method: 'GET',
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as AtlassianBackendStatus;
      })
      .then((data) => {
        if (!cancelled && data) {
          applyBackendStatus(data);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [authToken]);

  const handleToggleIntegration = (id: string) => {
    const currentItem = integrations.find((item) => item.id === id);
    const nextConnected = currentItem ? !currentItem.connected : true;
    setIntegrations((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, connected: !item.connected } : item
      )
    );
    if (!authToken) return;
    void fetch('/api/atlassian/toggle', {
      method: 'POST',
      headers: buildAuthHeaders(),
      body: JSON.stringify({ productId: id, connected: nextConnected }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as AtlassianBackendStatus;
      })
      .then((data) => {
        if (data) applyBackendStatus(data);
      })
      .catch(() => undefined);
  };

  const handleQueryBackend = async (
    query: string
  ): Promise<AtlassianBackendQueryResult> => {
    if (!authToken) {
      throw new Error('Sign in to query the workspace backend.');
    }
    const response = await fetch('/api/atlassian/query', {
      method: 'POST',
      headers: buildAuthHeaders(),
      body: JSON.stringify({ query, limit: 8 }),
    });
    const data = (await response.json()) as AtlassianBackendQueryResult & { error?: string };
    if (!response.ok) {
      throw new Error(data.error || 'Backend stack query failed.');
    }
    return data;
  };

  const handleToggleDepartmentPermission = (dept: Department) => {
    setUserProfile((prev) => {
      const track = resolveWorkspaceTrack(prev.accountRole, prev.workspaceTrack);
      if (!isDepartmentInTrack(dept, track)) {
        return prev;
      }
      const clamped = clampPermittedDepartmentsForTrack(prev.permittedDepartments, track);
      const exists = clamped.includes(dept);
      if (exists && clamped.length <= 1) {
        return prev;
      }
      const nextPermitted = exists
        ? clamped.filter((d) => d !== dept)
        : [...clamped, dept];
      return {
        ...prev,
        permittedDepartments: nextPermitted,
      };
    });
  };

  const handleUpdateUserPresence = (
    status: UserPresenceStatus,
    currentActivity?: UserActivityContext
  ) => {
    setUserProfile((prev) => ({
      ...prev,
      status,
      currentActivity: currentActivity ?? prev.currentActivity,
    }));
  };

  const handleUpdateUserDepartment = (dept: Department) => {
    setUserProfile((prev) => {
      const track = resolveWorkspaceTrack(prev.accountRole, prev.workspaceTrack);
      if (!isDepartmentInTrack(dept, track)) {
        return prev;
      }
      const clamped = clampPermittedDepartmentsForTrack(prev.permittedDepartments, track);
      return {
        ...prev,
        department: dept,
        permittedDepartments: clamped.includes(dept) ? clamped : [...clamped, dept],
      };
    });
  };

  const handleCreateStickyNote = (payload: {
    text: string;
    category: StickyNoteCategory;
    linkedType: StickyNoteLinkedType;
    linkedRef?: string;
    linkedTitle?: string;
  }) => {
    const next = createStickyNote({
      ...payload,
      createdAt: `Today ${formatCurrentTime()}`,
    });
    setStickyNotes((prev) => [next, ...prev]);
  };

  const handleTogglePinStickyNote = (noteId: string) => {
    setStickyNotes((prev) =>
      prev.map((note) =>
        note.id === noteId ? { ...note, pinned: !note.pinned } : note
      )
    );
  };

  const handleToggleArchiveStickyNote = (noteId: string) => {
    const nowLabel = `Today ${formatCurrentTime()}`;
    setStickyNotes((prev) =>
      prev.map((note) =>
        note.id === noteId
          ? {
              ...note,
              archived: !note.archived,
              pinned: note.archived ? note.pinned : false,
              archivedAt: note.archived ? undefined : nowLabel,
            }
          : note
      )
    );
  };

  const handleDeleteStickyNote = (noteId: string) => {
    setStickyNotes((prev) => prev.filter((note) => note.id !== noteId));
  };

  const handleSendStickyNoteToTimer = (note: StickyNote) => {
    if (meetingTimer) {
      setMeetingTimer((prev) =>
        prev
          ? addAgendaPointToSession(prev, {
              text: note.text,
              category: note.category,
              sourceStickyNoteId: note.id,
            })
          : null
      );
      return;
    }

    setMeetingTimerPrefill({
      topicType: note.linkedType === 'decision' ? 'decision' : 'ticket',
      targetRef: note.linkedRef,
      initialPoint: {
        text: note.text,
        category: note.category,
        sourceStickyNoteId: note.id,
      },
    });
    setStickyNotesOpen(false);
    setQuickCreateTab('meeting-timer');
  };

  const handleLaunchMeetingTimer = (payload: {
    topicType: MeetingTimerTopicType;
    targetRef: string;
    targetTitle: string;
    department?: string;
    durationMinutes: number;
    agendaNote?: string;
    checklist?: MeetingAgendaPoint[];
  }) => {
    const session = createMeetingTimerSession(payload);
    setMeetingTimer(session);
  };

  const handleToggleMeetingTimer = () => {
    setMeetingTimer((prev) => {
      if (!prev) return null;
      if (prev.status === 'running') {
        return { ...prev, status: 'paused' };
      }
      if (prev.status === 'completed') {
        return { ...prev, remainingSec: prev.durationSec, status: 'running' };
      }
      return { ...prev, status: 'running' };
    });
  };

  const handleResetMeetingTimer = () => {
    setMeetingTimer((prev) => (prev ? resetTimerSession(prev) : null));
  };

  const handleExtendMeetingTimer = (minutes: number) => {
    setMeetingTimer((prev) => (prev ? extendTimerSession(prev, minutes) : null));
  };

  const handleAddMeetingTimerNote = (noteText: string) => {
    setMeetingTimer((prev) => {
      if (!prev) return null;
      const elapsedClock = formatTimerClock(prev.durationSec - prev.remainingSec);
      return {
        ...prev,
        notes: [
          ...prev.notes,
          {
            id: `mtn-${Date.now()}`,
            text: noteText,
            recordedAtClock: elapsedClock,
          },
        ],
      };
    });
  };

  const handleToggleMeetingAgendaPoint = (pointId: string) => {
    setMeetingTimer((prev) =>
      prev ? toggleAgendaPointInSession(prev, pointId) : null
    );
  };

  const handleAddMeetingAgendaPoint = (
    text: string,
    category: StickyNoteCategory
  ) => {
    setMeetingTimer((prev) =>
      prev ? addAgendaPointToSession(prev, { text, category }) : null
    );
  };

  const handleRemoveMeetingAgendaPoint = (pointId: string) => {
    setMeetingTimer((prev) =>
      prev ? removeAgendaPointFromSession(prev, pointId) : null
    );
  };

  const handleDownloadMeetingMarkdown = () => {
    if (!meetingTimer) return;
    const markdown = buildMeetingMarkdownBrief(meetingTimer, userProfile.name);
    const safeSlug = meetingTimer.targetRef
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '');
    const filename = `meeting-brief-${safeSlug || 'session'}.md`;
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCompleteMeetingWrapUp = (options: MeetingWrapUpOptions) => {
    if (!meetingTimer) return;
    const nowLabel = `Today ${formatCurrentTime()}`;
    const completedLinkedIds = meetingTimer.checklist
      .filter((item) => item.completed && item.sourceStickyNoteId)
      .map((item) => item.sourceStickyNoteId!);
    const uncheckedPoints = meetingTimer.checklist.filter((item) => !item.completed);

    let archivedCount = 0;
    let followUpCreatedCount = 0;

    if (
      (options.archiveCompletedStickyNotes && completedLinkedIds.length > 0) ||
      (options.createFollowUpStickyNotes && uncheckedPoints.length > 0)
    ) {
      let updatedNotes = stickyNotes;
      if (options.archiveCompletedStickyNotes && completedLinkedIds.length > 0) {
        archivedCount = completedLinkedIds.length;
        updatedNotes = archiveStickyNotesByIds(
          updatedNotes,
          completedLinkedIds,
          nowLabel
        );
      }
      if (options.createFollowUpStickyNotes && uncheckedPoints.length > 0) {
        const result = createFollowUpStickyNotes(updatedNotes, uncheckedPoints, {
          linkedType: meetingTimer.topicType,
          linkedRef: meetingTimer.targetRef,
          linkedTitle: meetingTimer.targetTitle,
          createdAt: nowLabel,
        });
        updatedNotes = result.nextNotes;
        followUpCreatedCount = result.createdCount;
      }
      setStickyNotes(updatedNotes);
    }

    const baseSummary = buildTimerSummaryMessage(meetingTimer, userProfile.name);
    const boardNotes: string[] = [];
    if (archivedCount > 0) {
      boardNotes.push(
        `Archived ${archivedCount} completed sticky note${archivedCount === 1 ? '' : 's'}.`
      );
    }
    if (followUpCreatedCount > 0) {
      boardNotes.push(
        `Saved ${followUpCreatedCount} unchecked point${followUpCreatedCount === 1 ? '' : 's'} as follow-up sticky note${followUpCreatedCount === 1 ? '' : 's'}.`
      );
    }
    const summaryText =
      boardNotes.length > 0 ? `${baseSummary}\n${boardNotes.join(' ')}` : baseSummary;

    const targetThreadId =
      meetingTimer.topicType === 'decision' ? 'thread-decisions' : activeThread.id;
    const msg: ChatMessage = {
      id: `msg-timer-${Date.now()}`,
      threadId: targetThreadId,
      sender: 'assistant',
      senderName: 'Meeting Timer · Ops Pilot',
      text: summaryText,
      timestamp: nowLabel,
      citations: [
        {
          label:
            meetingTimer.topicType === 'ticket' ? 'Timed Ticket' : 'Timed Decision',
          ref: meetingTimer.targetRef,
          source: meetingTimer.topicType === 'ticket' ? 'Tracker' : 'Runbooks',
        },
      ],
    };
    appendMessage(
      targetThreadId,
      msg,
      `Meeting notes saved for ${meetingTimer.targetRef}`
    );

    if (options.mode === 'chat-and-confluence') {
      const confluenceDraft = buildConfluenceCaptureFromMeeting(
        meetingTimer,
        userProfile.name,
        userProfile.department
      );
      setCaptureDraft(confluenceDraft);
    }

    if (isManagerView && options.mode === 'chat') {
      setManagerHubMode('atlassian-hub');
    }
    setActiveThreadId(targetThreadId);
    setViewMode('conversation');
    setMeetingTimer(null);
  };

  const triggerLoginToLoading = (role: 'employee' | 'manager') => {
    setLoadingRole(role);
    setAppStage('loading');
  };

  const triggerWorkspaceToLogin = () => {
    const tokenToRevoke = authToken;
    setAuthToken(null);
    setSignedInEmail('');
    setAuthError(null);
    setIsLocked(false);
    setAppStage('login');
    if (tokenToRevoke) {
      void fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenToRevoke}` },
      }).catch(() => undefined);
    }
  };

  const handleGoToWorkspaceLanding = () => {
    setActiveThreadId('thread-hub');
    setViewMode('conversation');
    setMobileMenuOpen(false);
    if (userProfile.accountRole === 'manager') {
      setManagerHubMode('manager-ui');
    }
  };

  const handleAuthenticate = async (payload: LoginCredentialsPayload) => {
    setSignedInEmail(payload.email);
    setAuthError(null);
    setIsAuthenticating(true);

    const resolvedTrack = inferWorkspaceTrack(payload.email, payload.workspaceTrack);
    const resolvedRole =
      resolvedTrack === 'executive'
        ? 'manager'
        : inferAccountRole(payload.email, payload.role);

    try {
      const response = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: payload.email,
          password: payload.password,
          name: payload.name,
          role: resolvedRole,
          workspaceTrack: resolvedTrack,
          provider: payload.provider ?? 'password',
        }),
      });
      const data = (await response.json()) as {
        token?: string;
        profile?: {
          name: string;
          initials: string;
          role: string;
          accountRole: 'employee' | 'manager';
          workspaceTrack: WorkspaceTrack;
          department: Department;
          permittedDepartments: Department[];
        };
        error?: string;
      };

      if (!response.ok || !data.token || !data.profile) {
        setAuthError(data.error || 'Authentication failed. Verify your credentials.');
        return;
      }

      const authProfile = data.profile;
      const trackDepartments = getDepartmentsForTrack(authProfile.workspaceTrack);
      const nextPermitted = clampPermittedDepartmentsForTrack(
        authProfile.permittedDepartments,
        authProfile.workspaceTrack
      );
      const nextDept = trackDepartments.includes(authProfile.department)
        ? authProfile.department
        : getDefaultDepartmentForTrack(authProfile.workspaceTrack);

      const defaultPresence =
        authProfile.workspaceTrack === 'executive'
          ? { status: 'In Meeting' as const, activity: 'Reviewing Docs' as const }
          : authProfile.workspaceTrack === 'business'
            ? { status: 'Available' as const, activity: 'Reviewing Docs' as const }
            : { status: 'Pushing Code' as const, activity: 'Pushing Code' as const };

      setAuthToken(data.token);
      setUserProfile((prev) => ({
        ...prev,
        name: authProfile.name,
        initials: authProfile.initials,
        role: authProfile.role,
        accountRole: authProfile.accountRole,
        workspaceTrack: authProfile.workspaceTrack,
        department: nextDept,
        permittedDepartments: nextPermitted,
        status: defaultPresence.status,
        currentActivity: defaultPresence.activity,
      }));
      setTeamFocusMode(getDefaultFocusModeForTrack(authProfile.workspaceTrack));
      setRovoMessages([buildWelcomeRovoMessage(authProfile.workspaceTrack)]);
      setActiveThreadId('thread-hub');
      setViewMode('conversation');

      if (authProfile.accountRole === 'manager') {
        setManagerHubMode('manager-ui');
        setDarkMode(false);
        triggerLoginToLoading('manager');
      } else {
        triggerLoginToLoading('employee');
      }
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : 'Unable to reach workspace authentication service.'
      );
    } finally {
      setIsAuthenticating(false);
    }
  };

  const hubBackdropLighting = useMemo(
    () =>
      computeBackdropVideoLighting({
        darkMode,
        department: userProfile.department,
        status: userProfile.status,
        surface: 'manager',
      }),
    [darkMode, userProfile.department, userProfile.status]
  );

  const isManagerView =
    userProfile.accountRole === 'manager' && managerHubMode === 'manager-ui';

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {appStage === 'login' && (
          <motion.div
            key="stage-login"
            initial={{ opacity: 0, scale: 1.015 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.03, filter: 'blur(6px)' }}
            transition={{ duration: 0.34, ease: APPLE_EASE }}
            className="relative min-h-screen w-screen bg-black"
          >
            <LoginPage
              defaultEmail={signedInEmail}
              onAuthenticate={handleAuthenticate}
              authError={authError}
              isAuthenticating={isAuthenticating}
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode((prev) => !prev)}
            />
          </motion.div>
        )}

        {appStage === 'loading' && (
          <WorkspaceLoadingScreen
            key="stage-loading"
            role={loadingRole}
            workspaceTrack={workspaceTrack}
            userName={userProfile.name}
            onComplete={() => setAppStage('workspace')}
          />
        )}

        {appStage === 'workspace' && (
          <motion.div
            key="stage-workspace"
            initial={{ opacity: 0, scale: 0.985, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.985 }}
            transition={{ duration: 0.44, ease: APPLE_EASE }}
            aria-hidden={isLocked}
            className="relative h-screen w-screen overflow-hidden bg-[#2E3B4E] dark:bg-[#050609] text-[#111827] dark:text-slate-100 flex"
          >
      {isManagerView ? (
        <div key="role-manager" className="relative z-10 flex-1 min-w-0 h-full animate-view-switch">
          <ManagerWorkspace
            userProfile={userProfile}
            darkMode={darkMode}
            issues={scopedIssues}
            slas={scopedSlas}
            teamFocusMode={teamFocusMode}
            onChangeTeamFocusMode={handleChangeTeamFocusMode}
            onOpenBusinessBrief={
              canExportExecutiveBrief(workspaceTrack)
                ? handleOpenBusinessBrief
                : undefined
            }
            onToggleDarkMode={() => setDarkMode((prev) => !prev)}
            onUpdateUserStatus={handleUpdateUserPresence}
            onUpdateUserDepartment={handleUpdateUserDepartment}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenIntegrations={() => setIntegrationsOpen(true)}
            atlassianBackendStatus={atlassianBackendStatus}
            authToken={authToken}
            onOpenRovo={(prompt) => {
              if (prompt) {
                void handleSendRovoPrompt(prompt);
              } else {
                setRovoDrawerOpen(true);
              }
            }}
            onSwitchToAtlassianHub={() => setManagerHubMode('atlassian-hub')}
            onJumpToModule={(threadId, mode) => {
              setManagerHubMode('atlassian-hub');
              handleJumpToModule(threadId, mode);
            }}
            isLocked={isLocked}
            onLock={() => setIsLocked(true)}
            onSignOut={triggerWorkspaceToLogin}
          />
        </div>
      ) : (
        <div
          key="role-hub"
          style={
            {
              '--float-pulse-duration': `${workspaceUrgency.pulseDurationSec}s`,
              '--float-pulse-glow': workspaceUrgency.pulseGlowLight,
              '--float-pulse-glow-dark': workspaceUrgency.pulseGlowDark,
            } as React.CSSProperties
          }
          className="relative z-10 flex flex-1 min-w-0 h-full animate-view-switch"
        >
          {/* Animated Video Wallpaper Adjusted to Theme & Active Department Lighting */}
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
              style={{ filter: hubBackdropLighting.filter }}
              className="w-full h-full object-cover scale-[1.02] transition-[filter,opacity] duration-700"
            />
            <div
              className={`absolute inset-0 transition-colors duration-700 ${hubBackdropLighting.scrimClass}`}
            />
          </div>

          <div className="relative z-10 flex flex-1 min-w-0 h-full p-2.5 sm:p-4 lg:p-6 gap-3.5 max-w-[1560px] mx-auto">
            {/* Left Sidebar: Modules, Teams, Search, Unreads, Atlassian Apps, Employee Profile */}
            <LeftSidebar
              threads={scopedThreads}
              activeThreadId={activeThread.id}
              onSelectThread={handleSelectThread}
              onGoHome={handleGoToWorkspaceLanding}
              teamFocusMode={teamFocusMode}
              onChangeTeamFocusMode={handleChangeTeamFocusMode}
              onOpenBusinessBrief={
                canExportExecutiveBrief(workspaceTrack)
                  ? handleOpenBusinessBrief
                  : undefined
              }
              onOpenNewAction={() =>
                setQuickCreateTab(
                  canAccessIssueIntelligence(workspaceTrack) ? 'ticket' : 'handover'
                )
              }
              onOpenIntegrations={() => setIntegrationsOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpen3D={() =>
                setViewMode((prev) =>
                  prev === 'spatial-3d' ? 'conversation' : 'spatial-3d'
                )
              }
              spatial3DActive={viewMode === 'spatial-3d'}
              connectedAppsCount={connectedAppsCount}
              atlassianBackendStatus={atlassianBackendStatus}
              userProfile={userProfile}
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode((prev) => !prev)}
              isLocked={isLocked}
              onLock={() => setIsLocked(true)}
              onSignOut={triggerWorkspaceToLogin}
              onReturnToManager={
                userProfile.accountRole === 'manager'
                  ? () => setManagerHubMode('manager-ui')
                  : undefined
              }
              mobileOpen={mobileMenuOpen}
              onCloseMobile={() => setMobileMenuOpen(false)}
            />

            {/* Center Workspace: Conversations, Module Workbenches & 3D Spatial Orbit */}
            <CenterWorkspace
              activeThread={activeThread}
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              messages={activeMessages}
              isSending={isSending}
              onSendMessage={handleSendMessage}
              onAnalyzeDocument={handleAnalyzeDocument}
              onDismissMessage={handleDismissMessage}
              issues={scopedIssues}
              selectedIssueKey={selectedIssueKey}
              onSelectIssueKey={setSelectedIssueKey}
              onConfirmResolveIssue={handleConfirmResolveIssue}
              onOpenKnowledgeCapture={handleOpenKnowledgeCapture}
              onOpenCreateModal={(tab) => setQuickCreateTab(tab)}
              experts={scopedExperts}
              onInviteExpert={handleInviteExpert}
              handovers={scopedHandovers}
              selectedHandoverId={selectedHandoverId}
              onSelectHandoverId={setSelectedHandoverId}
              onToggleHandoverItem={handleToggleHandoverItem}
              decisions={scopedDecisions}
              onSupersedeDecision={handleSupersedeDecision}
              docs={scopedDocs}
              videos={scopedVideos}
              selectedVideoId={selectedVideoId}
              onSelectVideoId={setSelectedVideoId}
              onOpenVideoRecorder={(defaultRef) => {
                setVideoRecorderDefaultRef(defaultRef ?? selectedIssueKey);
                setVideoRecorderOpen(true);
              }}
              pullRequests={scopedPullRequests}
              selectedPrId={selectedPrId}
              onSelectPrId={setSelectedPrId}
              onTogglePrChecklistItem={handleTogglePrChecklistItem}
              onConfirmDeploymentGate={handleConfirmDeploymentGate}
              onFlagPrHold={handleFlagPrHold}
              slas={scopedSlas}
              teamFocusMode={teamFocusMode}
              onOpenBusinessBrief={
                canExportExecutiveBrief(workspaceTrack)
                  ? handleOpenBusinessBrief
                  : undefined
              }
              onAskRovo={handleSendRovoPrompt}
              onJumpToRef={handleJumpToRef}
              permittedDepartments={scopedDepartments}
              rightPanelCollapsed={rightPanelCollapsed}
              onExpandRightPanel={() => setRightPanelCollapsed(false)}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              onJumpToModule={handleJumpToModule}
              userProfile={userProfile}
              onUpdateUserStatus={handleUpdateUserPresence}
              onUpdateUserDepartment={handleUpdateUserDepartment}
              onReturnToManager={
                userProfile.accountRole === 'manager'
                  ? () => setManagerHubMode('manager-ui')
                  : undefined
              }
              authToken={authToken}
              workspaceTrack={workspaceTrack}
              atlassianBackendStatus={atlassianBackendStatus}
              onOpenIntegrations={() => setIntegrationsOpen(true)}
            />

            {/* Right Context Panel: Live Context Screen, Related Atlassian Objects & Routines */}
            <AnimatePresence initial={false}>
              {!rightPanelCollapsed && (
                <RightContextPanel
                  key="right-context-panel"
                  activeThread={activeThread}
                  workspaceTrack={workspaceTrack}
                  issues={scopedIssues}
                  docs={scopedDocs}
                  decisions={scopedDecisions}
                  experts={scopedExperts}
                  handovers={scopedHandovers}
                  videos={scopedVideos}
                  pullRequests={scopedPullRequests}
                  selectedPrId={selectedPrId}
                  slas={scopedSlas}
                  routines={scopedRoutines}
                  onToggleRoutine={handleToggleRoutine}
                  onAddRoutine={handleAddRoutine}
                  onCollapse={() => setRightPanelCollapsed(true)}
                  onOpenSettings={() => setSettingsOpen(true)}
                  onInspectIssue={(key) => {
                    setSelectedIssueKey(key);
                    if (canAccessIssueIntelligence(workspaceTrack)) {
                      handleJumpToModule('thread-issues', 'workbench');
                    } else {
                      handleJumpToRef(key);
                    }
                  }}
                  onInspectPr={
                    canAccessPullRequests(workspaceTrack)
                      ? (prId) => {
                          setSelectedPrId(prId);
                          handleJumpToModule('thread-pr-deploy', 'workbench');
                        }
                      : undefined
                  }
                  onInspectDecision={() => {
                    handleJumpToModule('thread-decisions', 'workbench');
                  }}
                  onInspectHandover={(id) => {
                    setSelectedHandoverId(id);
                    handleJumpToModule('thread-bridge', 'workbench');
                  }}
                  onInspectVideo={(videoId) => {
                    setSelectedVideoId(videoId);
                    handleJumpToModule('thread-video', 'workbench');
                  }}
                  onOpenVideoRecorder={(defaultRef) => {
                    setVideoRecorderDefaultRef(defaultRef ?? selectedIssueKey);
                    setVideoRecorderOpen(true);
                  }}
                  onOpenBusinessBrief={
                    canExportExecutiveBrief(workspaceTrack)
                      ? handleOpenBusinessBrief
                      : undefined
                  }
                  onInviteExpert={(expert) => handleInviteExpert(expert)}
                  onOpenKnowledgeCapture={handleOpenKnowledgeCapture}
                />
              )}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Global Floating Atlassian Rovo AI Assistant */}
      <FloatingRovoDrawer
        open={rovoDrawerOpen}
        onOpenChange={setRovoDrawerOpen}
        contextLabel={activeThread.name}
        activeIssueKey={selectedIssueKey}
        activeVideoCode={scopedVideos.find((v) => v.id === selectedVideoId)?.code}
        messages={rovoMessages}
        isSending={rovoSending}
        workspaceTrack={workspaceTrack}
        onSendPrompt={handleSendRovoPrompt}
        onDismissMessage={handleDismissRovoMessage}
        onJumpToCitation={handleJumpToRef}
      />

      {/* Docked Pre-Meeting Sticky Notes Edge Drawer */}
      <StickyNotesDrawer
        open={stickyNotesOpen}
        onOpenChange={setStickyNotesOpen}
        notes={stickyNotes}
        issues={scopedIssues}
        decisions={scopedDecisions}
        hasActiveTimer={meetingTimer !== null}
        onCreateNote={handleCreateStickyNote}
        onTogglePin={handleTogglePinStickyNote}
        onToggleArchive={handleToggleArchiveStickyNote}
        onDeleteNote={handleDeleteStickyNote}
        onJumpToRef={(ref) => {
          if (isManagerView) {
            setManagerHubMode('atlassian-hub');
          }
          handleJumpToRef(ref);
        }}
        onSendNoteToTimer={handleSendStickyNoteToTimer}
      />

      {/* Global Floating Meeting Timer Widget */}
      <MeetingTimerWidget
        session={meetingTimer}
        onTogglePlayPause={handleToggleMeetingTimer}
        onReset={handleResetMeetingTimer}
        onExtendMinutes={handleExtendMeetingTimer}
        onAddNote={handleAddMeetingTimerNote}
        onToggleAgendaPoint={handleToggleMeetingAgendaPoint}
        onAddAgendaPoint={handleAddMeetingAgendaPoint}
        onRemoveAgendaPoint={handleRemoveMeetingAgendaPoint}
        onJumpToRef={(ref) => {
          if (isManagerView) {
            setManagerHubMode('atlassian-hub');
          }
          handleJumpToRef(ref);
        }}
        onCompleteWrapUp={handleCompleteMeetingWrapUp}
        onDownloadMarkdown={handleDownloadMeetingMarkdown}
        onClose={() => setMeetingTimer(null)}
      />

      {/* Modals */}
      <VideoRecorderModal
        open={videoRecorderOpen}
        speakerName={userProfile.name}
        speakerInitials={userProfile.initials}
        speakerRole={userProfile.role}
        defaultIssueKey={videoRecorderDefaultRef}
        defaultHandoverId={activeThread.kind === 'context-bridge' ? selectedHandoverId : undefined}
        onSaveVideo={handleSaveRecordedVideo}
        onClose={() => setVideoRecorderOpen(false)}
      />

      <IntegrationsModal
        open={integrationsOpen}
        integrations={integrations}
        authToken={authToken}
        onToggleIntegration={handleToggleIntegration}
        onRefreshBackendStatus={handleRefreshBackendStatus}
        onQueryBackend={handleQueryBackend}
        onClose={() => setIntegrationsOpen(false)}
      />

      <KnowledgeCaptureModal
        draft={captureDraft}
        onPublish={handlePublishKnowledgeCapture}
        onClose={() => setCaptureDraft(null)}
      />

      <BusinessBriefModal
        draft={businessBriefDraft}
        onPublish={handlePublishBusinessBrief}
        onDownloadMarkdown={handleDownloadBusinessBrief}
        onClose={() => setBusinessBriefDraft(null)}
      />

      <QuickCreateModal
        open={quickCreateTab !== null}
        initialTab={quickCreateTab ?? 'handover'}
        issues={scopedIssues}
        decisions={scopedDecisions}
        stickyNotes={stickyNotes}
        defaultIssueKey={selectedIssueKey}
        timerPrefill={meetingTimerPrefill}
        workspaceTrack={workspaceTrack}
        authToken={authToken}
        onClose={() => {
          setQuickCreateTab(null);
          setMeetingTimerPrefill(null);
        }}
        onCreateTicket={handleCreateTicket}
        onCreateHandover={handleCreateHandover}
        onCreateDecision={handleCreateDecision}
        onLaunchMeetingTimer={handleLaunchMeetingTimer}
      />

      <SettingsModal
        open={settingsOpen}
        userProfile={userProfile}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        onToggleDepartmentPermission={handleToggleDepartmentPermission}
        onUpdateUserPresence={handleUpdateUserPresence}
        onUpdateUserDepartment={handleUpdateUserDepartment}
        onClose={() => setSettingsOpen(false)}
      />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Background Privacy Lock Shield (workspace remains active underneath) */}
      <AnimatePresence>
        {appStage === 'workspace' && isLocked && (
          <PrivacyLockOverlay
            key="privacy-lock-overlay"
            userProfile={userProfile}
            onUnlock={() => setIsLocked(false)}
          />
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
