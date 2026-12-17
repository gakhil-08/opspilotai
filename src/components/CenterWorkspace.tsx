import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowUp,
  BookOpen,
  Box,
  Clock,
  FilePlus2,
  FileText,
  GitBranch,
  LayoutDashboard,
  Loader2,
  Menu,
  Mic,
  PanelRightOpen,
  Paperclip,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  UserPlus,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AtlassianBackendStatus,
  BitbucketPullRequest,
  BusinessSlaRecord,
  ChatMessage,
  ColleagueExpert,
  ContextBridgeHandover,
  DecisionRecord,
  Department,
  JiraIssue,
  KnowledgeDocument,
  TeamFocusMode,
  UserActivityContext,
  UserPresenceStatus,
  UserProfile,
  VideoBriefing,
  WorkspaceThread,
  WorkspaceTrack,
} from '../types/campuspilot';
import {
  analyzeIssueIntelligence,
  computeHandoverReadiness,
} from '../engine/intelligence';
import {
  canAccessIssueIntelligence,
  canExportExecutiveBrief,
} from '../engine/rbac';
import { useVoiceChat } from '../hooks/useVoiceChat';
import {
  arrayBufferToBase64,
  formatDocumentSize,
  getShortDocumentBadge,
  MAX_DOCUMENT_FILE_BYTES,
  resolveSupportedDocumentMime,
  SUPPORTED_DOCUMENT_ACCEPT,
} from '../engine/documentUpload';
import { AvatarIcon } from './AvatarIcon';
import { BotChatIntroOverlay } from './BotChatIntroOverlay';
import { ModuleWorkbenches } from './ModuleWorkbenches';
import { TicketStatusBadge } from './TicketStatusBadge';
import { VideoBriefingPlayer } from './VideoBriefingPlayer';
import { Workspace3DScene } from './Workspace3DScene';
import type { QuickCreateTab } from './WorkspaceModals';
import {
  FLOAT_CARD_HOVER,
  FLOAT_CARD_SPRING,
  SOFT_MODAL_SPRING,
  SOFT_PRESS_TAP,
  SOFT_TAB_SPRING,
  SOFT_VIEW_TRANSITION,
} from './liquidGlassMotion';

export type WorkspaceViewMode = 'conversation' | 'workbench' | 'spatial-3d';

interface CenterWorkspaceProps {
  activeThread: WorkspaceThread;
  viewMode: WorkspaceViewMode;
  onChangeViewMode: (mode: WorkspaceViewMode) => void;
  messages: ChatMessage[];
  isSending: boolean;
  onSendMessage: (text: string) => void;
  onAnalyzeDocument?: (payload: {
    fileName: string;
    mimeType: string;
    fileSizeBytes: number;
    dataBase64: string;
    question?: string;
  }) => void;
  onDismissMessage: (messageId: string) => void;
  issues: JiraIssue[];
  selectedIssueKey: string;
  onSelectIssueKey: (key: string) => void;
  onConfirmResolveIssue: (issueKey: string) => void;
  onOpenKnowledgeCapture: (issueKey: string) => void;
  onOpenCreateModal: (tab: QuickCreateTab) => void;
  experts: ColleagueExpert[];
  onInviteExpert: (expert: ColleagueExpert, topic?: string) => void;
  handovers: ContextBridgeHandover[];
  selectedHandoverId: string;
  onSelectHandoverId: (id: string) => void;
  onToggleHandoverItem: (handoverId: string, itemId: string) => void;
  decisions: DecisionRecord[];
  onSupersedeDecision: (decisionId: string) => void;
  docs: KnowledgeDocument[];
  videos: VideoBriefing[];
  selectedVideoId: string;
  onSelectVideoId: (videoId: string) => void;
  onOpenVideoRecorder: (defaultRef?: string) => void;
  pullRequests: BitbucketPullRequest[];
  selectedPrId: string;
  onSelectPrId: (id: string) => void;
  onTogglePrChecklistItem: (prId: string, itemId: string) => void;
  onConfirmDeploymentGate: (prId: string) => void;
  onFlagPrHold: (prId: string) => void;
  slas: BusinessSlaRecord[];
  teamFocusMode: TeamFocusMode;
  onOpenBusinessBrief?: () => void;
  onAskRovo: (prompt: string) => void;
  onJumpToRef: (ref: string) => void;
  permittedDepartments: Department[];
  rightPanelCollapsed: boolean;
  onExpandRightPanel: () => void;
  onOpenMobileMenu: () => void;
  onJumpToModule: (threadId: string, mode?: 'conversation' | 'workbench') => void;
  userProfile: UserProfile;
  onUpdateUserStatus: (
    status: UserPresenceStatus,
    currentActivity?: UserActivityContext
  ) => void;
  onUpdateUserDepartment?: (dept: Department) => void;
  onReturnToManager?: () => void;
  authToken?: string | null;
  workspaceTrack?: WorkspaceTrack;
  atlassianBackendStatus?: AtlassianBackendStatus | null;
  onOpenIntegrations?: () => void;
}

const SOFTWARE_QUICK_PROMPTS: Record<string, string[]> = {
  hub: [
    'Why did we choose PostgreSQL over MongoDB?',
    'Summarize active blockers in Auth Service v3 handover',
  ],
  'issue-intelligence': [
    'Compare JSM-418 exact duplicates vs similar tickets',
    'What are the next steps for ENG-742 PgBouncer saturation?',
  ],
  'pr-deploy': [
    'Should we promote PR #284 to 10% test rollout or wait on Okta rotation?',
    'Summarize CI checks and risk review for PR #291 PgBouncer retry cap',
  ],
  'teamwork-graph': [
    'Trace PR #284 → JSM-418 → Auth v3 10% Test Rollout dependencies',
    'Who are the key engineering owners across AUTH-V3 and ENG-742?',
  ],
  'expert-connect': [
    'Who should I ask for PostgreSQL performance guidance?',
    'Find an auth engineer who solved Okta SAML redirect loops',
  ],
  'context-bridge': [
    'List remaining milestones and blockers for AUTH-V3',
    'Which runbooks should Rohan verify before Auth v3 cutover?',
  ],
  'decision-memory': [
    'Which decisions are still valid for Auth & Billing?',
    'Why was ADR-021 superseded?',
  ],
  'knowledge-flow': [
    'Show me the previous solution for authentication failure',
    'Surface DB-209 PgBouncer saturation recovery steps',
  ],
  'video-briefings': [
    'Summarize key steps in video briefing LOOM-912 SAML cache walkthrough',
    'List action items from Priya Sen’s AUTH-V3 handover video',
  ],
  department: [
    'Surface related incidents and runbooks for this team',
    'Check recent architecture decisions affecting this department',
  ],
};

const BUSINESS_QUICK_PROMPTS: Record<string, string[]> = {
  hub: [
    'What is blocking SAL-310 enterprise campus renewal SLA?',
    'Summarize Q4 admissions launch risks in MKT-Q4 handover',
  ],
  'teamwork-graph': [
    'Trace Karan Malhotra → SAL-310 → LEG-118 → LEG-005 compliance links',
    'Check Ananya Roy → MKT-204 → MKT-014 campaign readiness chain',
  ],
  'expert-connect': [
    'Who owns enterprise discount guardrails and MSA SLA approvals?',
    'Find an HR partner for leave handover checklists',
  ],
  'context-bridge': [
    'What does Kabir need before launching MKT-Q4?',
    'Summarize pending approvals in Q4 Admissions Launch handover',
  ],
  'decision-memory': [
    'Summarize LEG-005 GDPR DPA compliance freeze criteria',
    'What brand approvals are recorded in MKT-014?',
  ],
  'knowledge-flow': [
    'Summarize enterprise discount guardrails from SAL-KB-09',
    'Retrieve Fall admissions brand guidelines and DPA checklist',
  ],
  'video-briefings': [
    'Summarize Q3 Cloud FinOps budget guardrails from LOOM-884',
    'Check key action items from Finance & Operations review briefing',
  ],
  department: [
    'Summarize SLA timers and active playbooks for this team',
    'Check recent compliance or budget decisions for this department',
  ],
};

const EXECUTIVE_QUICK_PROMPTS: Record<string, string[]> = {
  ...SOFTWARE_QUICK_PROMPTS,
  hub: [
    'Trace how PR #295 impacts LEG-118 and SAL-310 enterprise renewal',
    'Summarize active blockers across AUTH-V3 and MKT-Q4',
  ],
  'pr-deploy': [
    'Should we promote PR #284 to 10% test rollout or wait on Okta rotation?',
    'Explain why PR #295 has a Legal compliance hold from LEG-118',
  ],
  'teamwork-graph': [
    'Trace how PR #295 impacts LEG-118 and SAL-310 enterprise renewal',
    'Who are the key cross-team owners across AUTH-V3 and SAL-310?',
  ],
  'context-bridge': [
    'List remaining milestones and blockers for AUTH-V3',
    'What does Kabir need before launching MKT-Q4?',
  ],
};

interface AtlassianProductUsage {
  name: string;
  role: string;
}

function getAtlassianProductsForThread(
  thread: WorkspaceThread,
  workspaceTrack: WorkspaceTrack
): AtlassianProductUsage[] {
  if (thread.kind === 'pr-deploy') {
    return [
      { name: 'Git Repos & CI', role: 'Pull requests & build history' },
      { name: 'Incident Tracker', role: 'Linked bug & regression fixes' },
      { name: 'Runbooks', role: 'Deployment checklists & post-mortems' },
      { name: 'Service Graph', role: 'Repo, service & owner links' },
      { name: 'Ops Pilot AI', role: 'Pre-production risk prediction' },
    ];
  }
  if (thread.kind === 'issue-intelligence') {
    return [
      { name: 'Service Desk', role: 'Production incident intake' },
      { name: 'Incident Tracker', role: 'Past root causes & resolutions' },
      { name: 'Runbooks', role: 'Verified fix playbooks' },
      { name: 'Git Repos & CI', role: 'Related repositories & PRs' },
      { name: 'Service Graph', role: 'Cross-service blast radius' },
      { name: 'Ops Pilot AI', role: 'Incident memory & fix recall' },
    ];
  }
  if (thread.kind === 'teamwork-graph') {
    return workspaceTrack === 'business'
      ? [
          { name: 'Service Desk', role: 'Compliance requests' },
          { name: 'Ops Tracker', role: 'Deal & legal tasks' },
          { name: 'Runbooks', role: 'Playbooks & decisions' },
          { name: 'Service Graph', role: 'Links teammates & deadlines' },
          { name: 'Ops Pilot AI', role: 'Work chain summary' },
        ]
      : [
          { name: 'Service Desk', role: 'Service requests' },
          { name: 'Incident Tracker', role: 'Open tasks & blockers' },
          { name: 'Runbooks', role: 'Guides & decisions' },
          { name: 'Git Repos & CI', role: 'Repositories & PRs' },
          { name: 'Service Graph', role: 'Incident → Runbook → Repo → Fix' },
          { name: 'Ops Pilot AI', role: 'Work chain summary' },
        ];
  }
  if (thread.kind === 'expert-connect') {
    return [
      { name: 'Incident Tracker', role: 'Past solved incidents' },
      { name: 'Runbooks', role: 'Authored engineering guides' },
      { name: 'Ops Pilot AI', role: 'Teammate finder' },
    ];
  }
  if (thread.kind === 'context-bridge') {
    return [
      { name: 'Ops Tracker', role: 'Open handover tasks' },
      { name: 'Runbooks', role: 'Handover notes' },
      { name: 'Video Briefings', role: 'Walkthrough videos' },
      { name: 'Ops Pilot AI', role: 'Handover summary' },
    ];
  }
  if (thread.kind === 'decision-memory') {
    return [
      { name: 'Runbooks', role: 'Saved decision pages' },
      { name: 'Ops Tracker', role: 'Related work items' },
      { name: 'Ops Pilot AI', role: 'Decision search' },
    ];
  }
  if (thread.kind === 'knowledge-flow') {
    return [
      { name: 'Runbooks', role: 'Engineering guides & post-mortems' },
      { name: 'Incident Tracker', role: 'Linked incident history' },
      { name: 'Ops Pilot AI', role: 'Knowledge search' },
    ];
  }
  if (thread.kind === 'video-briefings') {
    return [
      { name: 'Video Briefings', role: 'Incident & PR walkthroughs' },
      { name: 'Runbooks', role: 'Linked written guides' },
      { name: 'Ops Tracker', role: 'Related tickets' },
      { name: 'Ops Pilot AI', role: 'Video summary' },
    ];
  }
  if (thread.kind === 'department') {
    if (thread.department === 'Engineering') {
      return [
        { name: 'Git Repos & CI', role: 'Code, PRs & build checks' },
        { name: 'Incident Tracker', role: 'Engineering tasks' },
        { name: 'Service Health', role: 'Service reliability & SLOs' },
        { name: 'Runbooks', role: 'Team guides' },
        { name: 'Ops Pilot AI', role: 'Unified engineering agent' },
      ];
    }
    if (thread.department === 'Sales') {
      return [
        { name: 'Ops Tracker', role: 'Deal tasks & approvals' },
        { name: 'Runbooks', role: 'Sales playbooks' },
        { name: 'Video Briefings', role: 'Account briefings' },
        { name: 'Ops Pilot AI', role: 'Deal helper' },
      ];
    }
    if (thread.department === 'Legal') {
      return [
        { name: 'Ops Tracker', role: 'Compliance checks' },
        { name: 'Runbooks', role: 'Privacy & contract guides' },
        { name: 'Ops Pilot AI', role: 'Policy check' },
      ];
    }
    return [
      { name: 'Ops Tracker', role: 'Team tasks & deadlines' },
      { name: 'Runbooks', role: 'Team playbooks & guides' },
      { name: 'Video Briefings', role: 'Team briefings' },
      { name: 'Ops Pilot AI', role: 'Team helper' },
    ];
  }
  if (workspaceTrack === 'business') {
    return [
      { name: 'Service Desk', role: 'Compliance & support requests' },
      { name: 'Ops Tracker', role: 'Tasks & deadlines' },
      { name: 'Runbooks', role: 'Playbooks & decisions' },
      { name: 'Video Briefings', role: 'Team briefings' },
      { name: 'Service Graph', role: 'Cross-team links' },
      { name: 'Ops Pilot AI', role: 'Workspace AI helper' },
    ];
  }
  return [
    { name: 'Service Desk', role: 'Production incidents' },
    { name: 'Incident Tracker', role: 'Root causes & post-mortems' },
    { name: 'Runbooks', role: 'Recovery guides & ADRs' },
    { name: 'Git Repos & CI', role: 'PRs & deployment history' },
    { name: 'Service Graph', role: 'Cross-service dependencies' },
    { name: 'Ops Pilot AI', role: 'Unified Incident + DevOps AI' },
  ];
}

export function CenterWorkspace({
  activeThread,
  viewMode,
  onChangeViewMode,
  messages,
  isSending,
  onSendMessage,
  onAnalyzeDocument,
  onDismissMessage,
  issues,
  selectedIssueKey,
  onSelectIssueKey,
  onConfirmResolveIssue,
  onOpenKnowledgeCapture,
  onOpenCreateModal,
  experts,
  onInviteExpert,
  handovers,
  selectedHandoverId,
  onSelectHandoverId,
  onToggleHandoverItem,
  decisions,
  onSupersedeDecision,
  docs,
  videos,
  selectedVideoId,
  onSelectVideoId,
  onOpenVideoRecorder,
  pullRequests,
  selectedPrId,
  onSelectPrId,
  onTogglePrChecklistItem,
  onConfirmDeploymentGate,
  onFlagPrHold,
  slas,
  teamFocusMode,
  onOpenBusinessBrief,
  onAskRovo,
  onJumpToRef,
  permittedDepartments,
  rightPanelCollapsed,
  onExpandRightPanel,
  onOpenMobileMenu,
  onJumpToModule,
  userProfile,
  onUpdateUserStatus,
  onUpdateUserDepartment,
  onReturnToManager,
  authToken,
  workspaceTrack = 'software',
  atlassianBackendStatus,
  onOpenIntegrations,
}: CenterWorkspaceProps) {
  const [draftInput, setDraftInput] = useState('');
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [attachedDoc, setAttachedDoc] = useState<{
    fileName: string;
    mimeType: string;
    fileSizeBytes: number;
    dataBase64: string;
  } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const mainContainerRef = useRef<HTMLElement | null>(null);
  const headerAvatarRef = useRef<HTMLDivElement | null>(null);
  const [headerDockPulse, setHeaderDockPulse] = useState(0);
  const prevCountRef = useRef<number>(messages.length);
  const prevThreadRef = useRef<string>(activeThread.id);

  const {
    isListening,
    interimText,
    audioLevel,
    speakingMessageId,
    voiceNotice,
    clearVoiceNotice,
    toggleListening,
    stopListening,
    speakText,
    stopSpeaking,
  } = useVoiceChat({
    onFinalTranscript: (transcript) => {
      const cleaned = transcript.trim();
      if (cleaned) {
        onSendMessage(cleaned);
      }
    },
  });

  const supportsWorkbench =
    activeThread.kind !== 'hub' && activeThread.kind !== 'department';

  useEffect(() => {
    const threadChanged = prevThreadRef.current !== activeThread.id;
    const messageAdded = messages.length > prevCountRef.current;
    prevThreadRef.current = activeThread.id;
    prevCountRef.current = messages.length;

    if (threadChanged) {
      stopSpeaking();
      stopListening();
    }

    if (viewMode === 'conversation' && !threadChanged && messageAdded) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [
    messages,
    activeThread.id,
    viewMode,
    stopSpeaking,
    stopListening,
  ]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileError(null);

    const resolvedMime = resolveSupportedDocumentMime(file.name, file.type);
    if (!resolvedMime) {
      setFileError(
        'Unsupported file type. Please upload a PDF (.pdf), Word (.docx), Excel (.xlsx), or PowerPoint (.pptx) file.'
      );
      return;
    }

    if (file.size === 0) {
      setFileError('The selected file is empty.');
      return;
    }

    if (file.size > MAX_DOCUMENT_FILE_BYTES) {
      setFileError('File is larger than 40 MB. Please choose a file under 40 MB.');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const dataBase64 = arrayBufferToBase64(buffer);
      setAttachedDoc({
        fileName: file.name,
        mimeType: resolvedMime,
        fileSizeBytes: file.size,
        dataBase64,
      });
    } catch {
      setFileError('Could not read the selected file. Please try again.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSending) return;
    const trimmed = draftInput.trim();
    if (attachedDoc && onAnalyzeDocument) {
      setDraftInput('');
      setQuickMenuOpen(false);
      onAnalyzeDocument({
        fileName: attachedDoc.fileName,
        mimeType: attachedDoc.mimeType,
        fileSizeBytes: attachedDoc.fileSizeBytes,
        dataBase64: attachedDoc.dataBase64,
        question: trimmed || undefined,
      });
      return;
    }
    if (!trimmed) return;
    setDraftInput('');
    setQuickMenuOpen(false);
    onSendMessage(trimmed);
  };

  const renderMessageCard = (msg: ChatMessage) => {
    if (!msg.card) return null;

    if (msg.card.type === 'issue-analysis') {
      const targetIssue =
        issues.find((i) => i.key === msg.card?.issueKey) ?? issues[0];
      if (!targetIssue) return null;
      const analysis = analyzeIssueIntelligence(
        targetIssue,
        issues,
        docs,
        experts,
        permittedDepartments,
        pullRequests
      );

      const tgContext = analysis.teamworkGraphContext;

      return (
        <motion.div
          whileHover={FLOAT_CARD_HOVER}
          transition={FLOAT_CARD_SPRING}
          className="mt-3 rounded-2xl liquid-glass-float-card p-4 space-y-3.5 max-w-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-slate-700 dark:text-slate-200">
              <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                {targetIssue.key}
              </span>
              <span aria-hidden="true">·</span>
              <TicketStatusBadge status={targetIssue.status} />
              <span aria-hidden="true">·</span>
              <span>Owner: {targetIssue.assignee}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                onSelectIssueKey(targetIssue.key);
                onJumpToModule('thread-issues', 'workbench');
              }}
              aria-label={`Open Incident Response Agent workbench for ${targetIssue.key}`}
              className="text-[12px] font-medium text-indigo-700 dark:text-indigo-300 hover:underline whitespace-nowrap"
            >
              Open Incident Agent Workbench
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px]">
            <div className="space-y-1">
              <p className="font-semibold text-[#111827] dark:text-slate-100">
                Exact Duplicates ({analysis.exactDuplicates.length})
              </p>
              {analysis.exactDuplicates.length > 0 ? (
                analysis.exactDuplicates.map((dup) => (
                  <p key={dup.issue.id} className="text-neutral-600 dark:text-slate-300">
                    <span className="font-mono font-medium text-rose-600 dark:text-rose-400">
                      {dup.issue.key}
                    </span>{' '}
                    ({Math.round(dup.score * 100)}%) — {dup.issue.title}
                  </p>
                ))
              ) : (
                <p className="text-slate-700 dark:text-slate-200">None detected</p>
              )}
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-[#111827] dark:text-slate-100">
                Similar Issues ({analysis.similarIssues.length})
              </p>
              {analysis.similarIssues.length > 0 ? (
                analysis.similarIssues.slice(0, 2).map((sim) => (
                  <p key={sim.issue.id} className="text-neutral-600 dark:text-slate-300">
                    <span className="font-mono font-medium text-indigo-600 dark:text-indigo-400">
                      {sim.issue.key}
                    </span>{' '}
                    — {sim.issue.title}
                  </p>
                ))
              ) : (
                <p className="text-slate-700 dark:text-slate-200">None detected</p>
              )}
            </div>
          </div>

          <div className="pt-2.5 space-y-1.5">
            <p className="text-[12px] font-semibold text-[#111827] dark:text-slate-100">
              Helpful Steps from Past Fixes
            </p>
            <ol className="list-decimal list-inside text-[12.5px] text-neutral-600 dark:text-slate-300 space-y-1">
              {analysis.recommendedSteps.slice(0, 3).map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          {tgContext && (
            <div className="pt-2.5 rounded-xl liquid-glass-float-subcard p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-semibold text-[#111827] dark:text-slate-100">
                  Service Dependency Context
                </p>
                <button
                  type="button"
                  onClick={() => onJumpToModule('thread-teamwork-graph', 'workbench')}
                  className="text-[11px] font-medium text-indigo-700 dark:text-cyan-300 hover:underline"
                >
                  Inspect Graph →
                </button>
              </div>
              <ul className="text-[12px] text-slate-700 dark:text-slate-200 space-y-1 list-disc list-inside">
                <li>
                  <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">
                    {tgContext.relatedServiceRequests.length}
                  </strong>{' '}
                  related service {tgContext.relatedServiceRequests.length === 1 ? 'request' : 'requests'}
                  {tgContext.relatedServiceRequests.length > 0 && (
                    <span className="font-mono text-[11px] text-indigo-700 dark:text-cyan-300 ml-1.5">
                      ({tgContext.relatedServiceRequests.map((i) => i.key).join(', ')})
                    </span>
                  )}
                </li>
                <li>
                  <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">
                    {tgContext.connectedJiraIssues.length}
                  </strong>{' '}
                  connected incident {tgContext.connectedJiraIssues.length === 1 ? 'issue' : 'issues'}
                  {tgContext.connectedJiraIssues.length > 0 && (
                    <span className="font-mono text-[11px] text-indigo-700 dark:text-cyan-300 ml-1.5">
                      ({tgContext.connectedJiraIssues.map((i) => i.key).join(', ')})
                    </span>
                  )}
                </li>
                <li>
                  <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">
                    {tgContext.relevantConfluenceDocs.length}
                  </strong>{' '}
                  relevant runbook {tgContext.relevantConfluenceDocs.length === 1 ? 'document' : 'documents'}
                  {tgContext.relevantConfluenceDocs.length > 0 && (
                    <span className="font-mono text-[11px] text-teal-700 dark:text-teal-300 ml-1.5">
                      ({tgContext.relevantConfluenceDocs.map((d) => d.code).join(', ')})
                    </span>
                  )}
                </li>
                <li>
                  <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">
                    {tgContext.associatedDevelopers.length}
                  </strong>{' '}
                  associated {tgContext.associatedDevelopers.length === 1 ? 'developer' : 'developers'}
                  {tgContext.associatedDevelopers.length > 0 && (
                    <span className="text-[11px] text-slate-600 dark:text-slate-300 ml-1.5">
                      ({tgContext.associatedDevelopers.map((d) => d.name).join(', ')})
                    </span>
                  )}
                </li>
                <li>
                  <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">
                    {tgContext.relatedRepositories.length}
                  </strong>{' '}
                  related Git {tgContext.relatedRepositories.length === 1 ? 'repository' : 'repositories'}
                  {tgContext.relatedRepositories.length > 0 && (
                    <span className="font-mono text-[11px] text-sky-700 dark:text-sky-300 ml-1.5">
                      ({tgContext.relatedRepositories.map((r) => r.repository).join(', ')})
                    </span>
                  )}
                </li>
              </ul>
            </div>
          )}

          <div className="pt-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-700 dark:text-slate-200">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Employee approval is required before closing incidents or changing owners.</span>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {analysis.recommendedExperts[0] && (
                <button
                  type="button"
                  onClick={() =>
                    onInviteExpert(analysis.recommendedExperts[0].expert, targetIssue.key)
                  }
                  aria-label={`Invite ${analysis.recommendedExperts[0].expert.name} for help on ${targetIssue.key}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full liquid-glass-float-pill text-[12px] font-medium text-[#111827] dark:text-slate-100 hover:scale-[1.02] whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Invite {analysis.recommendedExperts[0].expert.name}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenKnowledgeCapture(targetIssue.key)}
                aria-label={`Save post-mortem for ${targetIssue.key} to Runbooks`}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#111318] dark:bg-[#FF6B1A] dark:hover:bg-[#FF7B33] text-white text-[12px] font-medium hover:opacity-95 whitespace-nowrap"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>Save Runbook</span>
              </button>
            </div>
          </div>
        </motion.div>
      );
    }

    if (msg.card.type === 'expert-matches') {
      const cardExperts = (msg.card.expertIds ?? [])
        .map((id) => experts.find((e) => e.id === id))
        .filter((e): e is ColleagueExpert => Boolean(e));

      return (
        <motion.div
          whileHover={FLOAT_CARD_HOVER}
          transition={FLOAT_CARD_SPRING}
          className="mt-3 rounded-2xl liquid-glass-float-card p-2 space-y-1.5 max-w-2xl"
        >
          {cardExperts.map((expert) => (
            <div
              key={expert.id}
              className="p-3.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-8 h-8 rounded-full text-white text-[11.5px] font-semibold flex items-center justify-center shrink-0"
                  style={{ backgroundColor: expert.accentColor }}
                >
                  {expert.initials}
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#111827] dark:text-slate-100">
                    {expert.name}{' '}
                    <span className="font-normal text-slate-700 dark:text-slate-200">
                      · {expert.role}
                    </span>
                  </p>
                  <p className="text-[12px] text-slate-700 dark:text-slate-200 truncate">
                    Resolved: <span className="font-mono">{expert.resolvedIssueKeys.join(', ')}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onInviteExpert(expert)}
                className="px-3 py-1.5 rounded-full liquid-glass-float-pill text-[12px] font-medium text-[#111827] dark:text-slate-100 hover:scale-[1.02] whitespace-nowrap"
              >
                Invite for Advice
              </button>
            </div>
          ))}
        </motion.div>
      );
    }

    if (msg.card.type === 'handover-summary') {
      const handover =
        handovers.find((h) => h.id === msg.card?.handoverId) ?? handovers[0];
      const stats = computeHandoverReadiness(handover);

      return (
        <motion.div
          whileHover={FLOAT_CARD_HOVER}
          transition={FLOAT_CARD_SPRING}
          className="mt-3 rounded-2xl liquid-glass-float-card p-4 space-y-2.5 max-w-2xl"
        >
          <div className="flex items-center justify-between gap-2 text-[12px]">
            <span className="font-mono font-semibold text-orange-600 dark:text-orange-400">
              {handover.projectKey} · Due {handover.deadline}
            </span>
            <span className="font-mono tabular-nums text-neutral-600 dark:text-slate-300">
              {stats.completedCount}/{stats.totalCount} complete ({stats.percent}%)
            </span>
          </div>
          <p className="text-[14px] font-semibold text-[#111827] dark:text-slate-100">
            {handover.title}
          </p>
          <p className="text-[12.5px] text-neutral-600 dark:text-slate-300">
            {handover.outgoingOwner} → {handover.incomingOwner}
          </p>
          {handover.blockers.length > 0 && (
            <p className="text-[12px] text-amber-700 dark:text-amber-300">
              Active blocker: {handover.blockers[0]}
            </p>
          )}
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={() => {
                onSelectHandoverId(handover.id);
                onJumpToModule('thread-bridge', 'workbench');
              }}
              className="text-[12px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Open Full Handover Checklist
            </button>
          </div>
        </motion.div>
      );
    }

    if (msg.card.type === 'decision-memory') {
      const decision =
        decisions.find((d) => d.code === msg.card?.decisionCode) ?? decisions[0];

      return (
        <motion.div
          whileHover={FLOAT_CARD_HOVER}
          transition={FLOAT_CARD_SPRING}
          className="mt-3 rounded-2xl liquid-glass-float-card p-4 space-y-2 max-w-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="inline-flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5 text-rose-500" />
              <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                {decision.code}
              </span>
              <span className="text-slate-700">·</span>
              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                {decision.status}
              </span>
              <span className="text-slate-700">·</span>
              <span className="text-slate-700 dark:text-slate-200">{decision.decidedAt}</span>
            </span>
            <button
              type="button"
              onClick={() => onJumpToModule('thread-decisions', 'workbench')}
              aria-label={`Open decision record ${decision.code}`}
              className="text-[12px] font-medium text-indigo-700 dark:text-indigo-300 hover:underline whitespace-nowrap"
            >
              Open Decision Log
            </button>
          </div>
          <p className="text-[14px] font-semibold text-[#111827] dark:text-slate-100">
            {decision.title}
          </p>
          <p className="text-[12.5px] text-neutral-600 dark:text-slate-300 leading-relaxed">
            {decision.rationale}
          </p>
          <p className="text-[11.5px] text-slate-700 dark:text-slate-200">
            Approved by {decision.approver} · Sources:{' '}
            <span className="font-mono">
              {decision.supportingSources.map((s) => s.ref).join(', ')}
            </span>
          </p>
        </motion.div>
      );
    }

    if (msg.card.type === 'video-briefing') {
      const targetVideo =
        videos.find((v) => v.id === msg.card?.videoId) ?? videos[0];
      if (!targetVideo) return null;
      return (
        <div className="mt-3 max-w-2xl w-full">
          <VideoBriefingPlayer
            video={targetVideo}
            onAskRovo={onAskRovo}
            onJumpToRef={onJumpToRef}
          />
        </div>
      );
    }

    if (msg.card.type === 'document-analysis' && msg.card.documentAnalysis) {
      const docInfo = msg.card.documentAnalysis;
      const badge = getShortDocumentBadge(docInfo.fileName, docInfo.mimeType);
      return (
        <motion.div
          whileHover={FLOAT_CARD_HOVER}
          transition={FLOAT_CARD_SPRING}
          className="mt-3 rounded-2xl liquid-glass-float-card p-4 space-y-3.5 max-w-2xl w-full"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded-md bg-[#111318] dark:bg-[#FF6B1A] text-white font-mono text-[10.5px] font-semibold shrink-0">
                {badge}
              </span>
              <span className="text-[13px] font-semibold text-[#111827] dark:text-slate-100 truncate">
                {docInfo.fileName}
              </span>
              <span className="text-[11.5px] text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                ({formatDocumentSize(docInfo.fileSizeBytes)})
              </span>
            </div>
            <span className="text-[11.5px] font-medium text-indigo-700 dark:text-cyan-300 whitespace-nowrap">
              {docInfo.documentType} · Grounded in file
            </span>
          </div>

          {docInfo.summary && (
            <div className="space-y-1">
              <p className="text-[12px] font-semibold text-[#111827] dark:text-slate-100">
                Document Summary
              </p>
              <p className="text-[12.5px] text-neutral-700 dark:text-slate-200 leading-relaxed">
                {docInfo.summary}
              </p>
            </div>
          )}

          {docInfo.keyPoints.length > 0 && (
            <div className="space-y-1">
              <p className="text-[12px] font-semibold text-[#111827] dark:text-slate-100">
                Key Points ({docInfo.keyPoints.length})
              </p>
              <ul className="list-disc list-inside text-[12.5px] text-neutral-700 dark:text-slate-200 space-y-1">
                {docInfo.keyPoints.map((pt, idx) => (
                  <li key={idx}>{pt}</li>
                ))}
              </ul>
            </div>
          )}

          {docInfo.structuredData.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <p className="text-[12px] font-semibold text-[#111827] dark:text-slate-100">
                Extracted Data ({docInfo.structuredData.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {docInfo.structuredData.map((field, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-white/75 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.1] px-3 py-2"
                  >
                    <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      {field.label}
                      {field.category ? ` · ${field.category}` : ''}
                    </p>
                    <p className="text-[12.5px] font-medium text-[#111827] dark:text-slate-100 mt-0.5 break-words">
                      {field.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      );
    }

    return null;
  };

  const promptMap =
    workspaceTrack === 'business'
      ? BUSINESS_QUICK_PROMPTS
      : workspaceTrack === 'executive'
        ? EXECUTIVE_QUICK_PROMPTS
        : SOFTWARE_QUICK_PROMPTS;

  const quickPrompts =
    activeThread.department === 'Sales'
      ? [
          'What is blocking SAL-310 enterprise campus renewal SLA?',
          'Summarize enterprise discount guardrails from SAL-KB-09',
        ]
      : activeThread.department === 'Legal'
        ? [
            'Check GDPR privacy vendor criteria in LEG-DPA-04 for LEG-118',
            'Review LEG-005 audit retention compliance controls',
          ]
        : promptMap[activeThread.kind] ?? promptMap.hub;

  const atlassianProductsUsed = getAtlassianProductsForThread(
    activeThread,
    workspaceTrack
  );

  const isBusinessSurface =
    canExportExecutiveBrief(workspaceTrack) &&
    (teamFocusMode === 'business' ||
      activeThread.department === 'Sales' ||
      activeThread.department === 'Legal' ||
      activeThread.department === 'Marketing' ||
      activeThread.department === 'Finance' ||
      activeThread.department === 'HR');

  return (
    <main
      ref={mainContainerRef}
      className="relative flex-1 min-w-0 liquid-glass-float rounded-[26px] border-0 flex flex-col h-full overflow-hidden"
    >
      {/* Preview: Maximize -> Animate -> Minimize bot intro when opening a chat */}
      <BotChatIntroOverlay
        triggerKey={`${activeThread.id}:${viewMode}`}
        enabled={viewMode === 'conversation'}
        variant={activeThread.avatarVariant}
        botName={activeThread.name}
        botSubtitle={activeThread.subtitle}
        containerRef={mainContainerRef}
        headerAvatarRef={headerAvatarRef}
        onDockComplete={() => setHeaderDockPulse((n) => n + 1)}
      />

      {/* Center Top Bar */}
      <header className="relative z-10 h-14 px-4 sm:px-5 bg-white/20 dark:bg-white/[0.02] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation sidebar"
            className="lg:hidden w-8 h-8 rounded-full liquid-glass-float-pill flex items-center justify-center text-neutral-600 dark:text-slate-300 shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>
          <motion.div
            ref={headerAvatarRef}
            key={`header-bot-dock-${headerDockPulse}`}
            initial={headerDockPulse > 0 ? { scale: 0.86 } : false}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 240, damping: 18 }}
            className="inline-flex items-center justify-center shrink-0"
          >
            <AvatarIcon variant={activeThread.avatarVariant} size="sm" animateFloat />
          </motion.div>
          <h1 className="font-display text-[15px] font-semibold text-[#111827] dark:text-slate-100 truncate">
            {activeThread.name}
          </h1>
          <span
            aria-hidden="true"
            className="hidden sm:inline text-slate-700 dark:text-slate-300"
          >
            ·
          </span>
          <span className="hidden sm:inline text-[12.5px] text-neutral-600 dark:text-slate-200 truncate">
            {activeThread.subtitle}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isBusinessSurface && onOpenBusinessBrief && (
            <button
              type="button"
              onClick={onOpenBusinessBrief}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full liquid-glass-float-pill text-[12px] font-medium text-[#EA580C] dark:text-[#FFA066] hover:scale-[1.02] whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>Export Brief</span>
            </button>
          )}
          {onReturnToManager && (
            <button
              type="button"
              onClick={onReturnToManager}
              aria-label="Open MySpace"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full liquid-glass-float-pill text-[12px] font-medium text-[#2563EB] dark:text-[#60A5FA] hover:scale-[1.02] whitespace-nowrap"
            >
              <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
              <span>MySpace</span>
            </button>
          )}
          <div
            role="tablist"
            aria-label="Workspace display mode"
            className="inline-flex items-center p-0.5 rounded-full liquid-glass-float-pill"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'conversation'}
              onClick={() => onChangeViewMode('conversation')}
              className={`relative px-2.5 sm:px-3 py-1 text-[12px] font-medium rounded-full transition-colors duration-200 whitespace-nowrap shrink-0 ${
                viewMode === 'conversation'
                  ? 'text-[#111827] dark:text-slate-100'
                  : 'text-slate-700 dark:text-slate-200 hover:text-[#111827] dark:hover:text-slate-200'
              }`}
            >
              {viewMode === 'conversation' && (
                <motion.span
                  layoutId="center-viewmode-pill"
                  transition={SOFT_TAB_SPRING}
                  className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2536] shadow-xs"
                />
              )}
              <span className="relative z-10">Conversation</span>
            </button>
            {supportsWorkbench && (
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'workbench'}
                onClick={() => onChangeViewMode('workbench')}
                className={`relative px-2.5 sm:px-3 py-1 text-[12px] font-medium rounded-full transition-colors duration-200 whitespace-nowrap shrink-0 ${
                  viewMode === 'workbench'
                    ? 'text-[#111827] dark:text-slate-100'
                    : 'text-slate-700 dark:text-slate-200 hover:text-[#111827] dark:hover:text-slate-200'
                }`}
              >
                {viewMode === 'workbench' && (
                  <motion.span
                    layoutId="center-viewmode-pill"
                    transition={SOFT_TAB_SPRING}
                    className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2536] shadow-xs"
                  />
                )}
                <span className="relative z-10">Workbench</span>
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'spatial-3d'}
              onClick={() => {
                stopListening();
                stopSpeaking();
                onChangeViewMode('spatial-3d');
              }}
              className={`relative inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 text-[12px] font-medium rounded-full transition-colors duration-200 whitespace-nowrap shrink-0 ${
                viewMode === 'spatial-3d'
                  ? 'text-white'
                  : 'text-slate-700 dark:text-slate-200 hover:text-[#111827] dark:hover:text-slate-200'
              }`}
            >
              {viewMode === 'spatial-3d' && (
                <motion.span
                  layoutId="center-viewmode-pill"
                  transition={SOFT_TAB_SPRING}
                  className="absolute inset-0 rounded-full bg-[#FF6B1A] shadow-xs"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1">
                <Box className="w-3.5 h-3.5 shrink-0" />
                <span>3D Space</span>
              </span>
            </button>
          </div>

          {rightPanelCollapsed && (
            <button
              type="button"
              onClick={onExpandRightPanel}
              aria-label="Expand right context panel"
              title="Show context panel"
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1 rounded-full liquid-glass-float-pill text-[12px] font-medium text-neutral-700 dark:text-slate-200 hover:scale-[1.02] whitespace-nowrap shrink-0"
            >
              <PanelRightOpen className="w-3.5 h-3.5" />
              <span>Context</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area: 3D Space OR Module Workbench OR Conversation with smooth view & chat transitions */}
      <AnimatePresence mode="wait" initial={false}>
        {viewMode === 'spatial-3d' ? (
          <motion.div
            key="view-spatial-3d"
            initial={{ opacity: 0, scale: 0.992 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.992 }}
            transition={SOFT_VIEW_TRANSITION}
            className="relative z-10 flex-1 min-h-0 flex flex-col"
          >
            <Workspace3DScene
              activeModuleKind={activeThread.kind}
              activeThreadDepartment={activeThread.department}
              userProfile={userProfile}
              onUpdateUserStatus={onUpdateUserStatus}
              onUpdateUserDepartment={onUpdateUserDepartment}
              onJumpToModule={onJumpToModule}
              onAskRovo={onAskRovo}
              onClose3D={() => onChangeViewMode('conversation')}
            />
          </motion.div>
        ) : supportsWorkbench && viewMode === 'workbench' ? (
          <motion.div
            key={`view-wb-${activeThread.kind}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={SOFT_VIEW_TRANSITION}
            className="workbench-surface relative z-10 flex-1 min-h-0 flex flex-col"
          >
            <ModuleWorkbenches
              kind={activeThread.kind}
              issues={issues}
              selectedIssueKey={selectedIssueKey}
              onSelectIssueKey={onSelectIssueKey}
              onConfirmResolveIssue={onConfirmResolveIssue}
              onOpenKnowledgeCapture={onOpenKnowledgeCapture}
              onOpenCreateModal={onOpenCreateModal}
              experts={experts}
              onInviteExpert={onInviteExpert}
              handovers={handovers}
              selectedHandoverId={selectedHandoverId}
              onSelectHandoverId={onSelectHandoverId}
              onToggleHandoverItem={onToggleHandoverItem}
              decisions={decisions}
              onSupersedeDecision={onSupersedeDecision}
              docs={docs}
              videos={videos}
              selectedVideoId={selectedVideoId}
              onSelectVideoId={onSelectVideoId}
              onOpenVideoRecorder={onOpenVideoRecorder}
              pullRequests={pullRequests}
              selectedPrId={selectedPrId}
              onSelectPrId={onSelectPrId}
              onTogglePrChecklistItem={onTogglePrChecklistItem}
              onConfirmDeploymentGate={onConfirmDeploymentGate}
              onFlagPrHold={onFlagPrHold}
              slas={slas}
              teamFocusMode={teamFocusMode}
              workspaceTrack={workspaceTrack}
              authToken={authToken}
              onAskRovo={onAskRovo}
              onJumpToRef={onJumpToRef}
              onOpenDocumentAnalyzer={() => {
                onChangeViewMode('conversation');
                window.setTimeout(() => fileInputRef.current?.click(), 160);
              }}
              permittedDepartments={permittedDepartments}
            />
          </motion.div>
        ) : (
          <motion.div
            key={`view-conv-${activeThread.id}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={SOFT_VIEW_TRANSITION}
            className="relative z-10 flex-1 min-h-0 flex flex-col"
          >
            <div
              data-testid="message-list"
              className="relative z-10 flex-1 overflow-y-auto workspace-scroll px-5 sm:px-8 py-5 space-y-5"
            >
              {/* Connected DevOps & Team Stack Strip */}
              <section
                aria-label="Connected tools used in this chat"
                className="rounded-2xl liquid-glass-float-subcard px-4 py-3 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[12px] font-semibold text-[#111827] dark:text-slate-100">
                    Connected DevOps & Team Stack in {activeThread.name}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 font-mono">
                      Active stack · {atlassianProductsUsed.map((t) => t.name).join(' | ')}
                    </span>
                    {onOpenIntegrations && (
                      <button
                        type="button"
                        onClick={onOpenIntegrations}
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/85 dark:bg-white/[0.1] border border-slate-200/90 dark:border-white/[0.14] text-[11px] font-semibold text-[#EA580C] dark:text-[#FF853D] hover:bg-white dark:hover:bg-white/[0.16] transition-colors"
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            atlassianBackendStatus?.mode === 'atlassian-cloud'
                              ? 'bg-blue-500'
                              : 'bg-emerald-500'
                          }`}
                        />
                        <span>
                          {atlassianBackendStatus?.mode === 'atlassian-cloud'
                            ? 'Cloud Live'
                            : 'Quick Connect / Backend'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {atlassianProductsUsed.map((tool) => (
                    <div
                      key={tool.name}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white/75 dark:bg-white/[0.08] border border-slate-200/80 dark:border-white/[0.12] px-2.5 py-1 text-[11.5px]"
                    >
                      <span className="font-semibold text-[#111827] dark:text-slate-100">
                        {tool.name}
                      </span>
                      <span aria-hidden="true" className="text-slate-500 dark:text-slate-400">
                        ·
                      </span>
                      <span className="text-slate-700 dark:text-slate-200">
                        {tool.role}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto py-12">
                  <AvatarIcon variant={activeThread.avatarVariant} size="lg" animateFloat />
                  <h2 className="font-display mt-4 text-[17.5px] font-semibold text-[#111827] dark:text-slate-100">
                    {activeThread.name}
                  </h2>
                  <p className="mt-1.5 text-[13.5px] text-slate-700 dark:text-slate-200 leading-relaxed">
                    No lost context. Ask Ops Pilot AI across incident memory, deployment history, runbooks, and architecture decisions.
                  </p>
                </div>
              ) : (
                messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={SOFT_VIEW_TRANSITION}
                    className="space-y-3"
                  >
                    {msg.dateDivider && (
                      <div className="text-center">
                        <span className="text-[11.5px] font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                          {msg.dateDivider}
                        </span>
                      </div>
                    )}

                  {msg.sender === 'user' && (
                    <div className="flex justify-end">
                      <div className="max-w-[78%] sm:max-w-[68%] rounded-2xl rounded-br-sm bg-[#111318] dark:bg-[#FF6B1A] text-white px-4 py-2.5 text-[14px] leading-relaxed shadow-xs">
                        {msg.text}
                      </div>
                    </div>
                  )}

                  {msg.sender === 'assistant' && (
                    <div className="flex flex-col items-start">
                      <div className="max-w-[88%] space-y-2">
                        <div className="flex items-center gap-2 text-[12px] text-slate-700 dark:text-slate-200">
                          <AvatarIcon
                            variant={activeThread.avatarVariant}
                            size="sm"
                            animateFloat
                            className="!w-6 !h-6"
                          />
                          <span className="font-semibold text-[#111827] dark:text-slate-200">
                            {msg.senderName ?? 'Ops Pilot AI'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{msg.timestamp}</span>
                          <button
                            type="button"
                            onClick={() =>
                              speakingMessageId === msg.id
                                ? stopSpeaking()
                                : speakText(msg.text, msg.id)
                            }
                            aria-label={
                              speakingMessageId === msg.id
                                ? 'Stop voice playback'
                                : 'Listen to message'
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-cyan-300 hover:bg-neutral-100/80 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap"
                          >
                            {speakingMessageId === msg.id ? (
                              <>
                                <Square className="w-2.5 h-2.5 fill-current" />
                                <span>Stop</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3 h-3" />
                                <span>Listen</span>
                              </>
                            )}
                          </button>
                        </div>
                        <p className="text-[14px] text-[#1F2937] dark:text-slate-200 leading-relaxed whitespace-pre-line">
                          {msg.text}
                        </p>
                        {msg.citations && msg.citations.length > 0 && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-700 dark:text-slate-200 pt-0.5">
                            {msg.citations.map((cit, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => onJumpToRef(cit.ref)}
                                className="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-cyan-400 transition-colors"
                              >
                                <BookOpen className="w-3 h-3 text-indigo-500 shrink-0" />
                                <span className="font-mono text-[#111827] dark:text-slate-200 font-medium underline-offset-2 hover:underline">
                                  {cit.ref}
                                </span>
                                <span>({cit.source})</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {renderMessageCard(msg)}
                    </div>
                  )}

                  {msg.sender === 'system-error' && (
                    <div
                      role="alert"
                      className="rounded-2xl bg-rose-50/80 dark:bg-rose-950/45 shadow-sm px-4 py-3 flex items-start justify-between gap-3 max-w-xl"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-rose-900 dark:text-rose-200">
                            Ops Pilot AI could not respond
                          </p>
                          <p className="text-[12.5px] text-rose-800/90 dark:text-rose-300/90 mt-0.5 leading-relaxed">
                            {msg.text}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {msg.retryPrompt && (
                          <button
                            type="button"
                            onClick={() => onSendMessage(msg.retryPrompt!)}
                            aria-label="Retry message"
                            title="Retry"
                            className="p-1.5 rounded-md text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDismissMessage(msg.id)}
                          aria-label="Dismiss error alert"
                          title="Dismiss"
                          className="p-1.5 rounded-md text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              ))
            )}

            {isSending && (
              <div className="flex items-center gap-2 text-[13px] text-slate-700 dark:text-slate-200">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-cyan-400" />
                <span>Checking incident memory, deployment history, and runbooks…</span>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Quick Prompt Row + Ops Pilot Voice Bar + Bottom Pill Composer Bar */}
          <div className="relative z-10 px-5 sm:px-8 pb-4 pt-2.5 bg-white/18 dark:bg-white/[0.02] shrink-0">
            <AnimatePresence>
              {voiceNotice && (
                <motion.div
                  role="status"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={SOFT_VIEW_TRANSITION}
                  className="mb-2 rounded-xl bg-amber-50/85 dark:bg-amber-950/45 shadow-xs px-3 py-1.5 text-[12px] text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2"
                >
                  <span>{voiceNotice}</span>
                  <button
                    type="button"
                    onClick={clearVoiceNotice}
                    aria-label="Dismiss voice notice"
                    className="p-0.5 rounded hover:bg-amber-200/50 dark:hover:bg-amber-900/50"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {isListening && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.985 }}
                  transition={SOFT_VIEW_TRANSITION}
                  className="mb-2 rounded-2xl bg-orange-50/85 dark:bg-[#FF6B1A]/15 shadow-sm px-3 py-2 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex items-center gap-0.5 h-4 shrink-0" aria-hidden="true">
                      {[0.45, 0.9, 1, 0.75, 0.5].map((scale, idx) => (
                        <span
                          key={idx}
                          className="w-1 rounded-full bg-[#EA580C] dark:bg-[#FF6B1A] animate-voice-bar"
                          style={{
                            height: `${Math.max(4, Math.round(15 * (0.28 + audioLevel * 0.72) * scale))}px`,
                            animationDelay: `${idx * 85}ms`,
                          }}
                        />
                      ))}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-orange-950 dark:text-[#FFA066]">
                        <span>Ops Pilot Voice listening</span>
                        <span className="font-mono text-[10.5px] font-normal text-orange-700/80 dark:text-[#FF853D]/80">
                          Ops Pilot AI
                        </span>
                      </div>
                      {interimText && (
                        <p className="text-[12px] text-orange-900/90 dark:text-slate-200 truncate">
                          {interimText}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={stopListening}
                      aria-label="Stop Ops Pilot Voice dictation"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11.5px] font-medium whitespace-nowrap"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Stop</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <input
              ref={fileInputRef}
              type="file"
              accept={SUPPORTED_DOCUMENT_ACCEPT}
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload PDF, Word, Excel, or PowerPoint file"
            />

            <AnimatePresence>
              {fileError && (
                <motion.div
                  role="alert"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={SOFT_VIEW_TRANSITION}
                  className="mb-2 rounded-xl bg-rose-50/90 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-1.5 text-[12px] text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2"
                >
                  <span>{fileError}</span>
                  <button
                    type="button"
                    onClick={() => setFileError(null)}
                    aria-label="Dismiss file upload error"
                    className="p-0.5 rounded hover:bg-rose-200/50 dark:hover:bg-rose-900/50"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {attachedDoc && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={SOFT_VIEW_TRANSITION}
                  className="mb-2 rounded-2xl liquid-glass-float-subcard px-3.5 py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded-md bg-[#111318] dark:bg-[#FF6B1A] text-white font-mono text-[10.5px] font-semibold shrink-0">
                      {getShortDocumentBadge(attachedDoc.fileName, attachedDoc.mimeType)}
                    </span>
                    <span className="text-[12.5px] font-semibold text-[#111827] dark:text-slate-100 truncate max-w-[220px]">
                      {attachedDoc.fileName}
                    </span>
                    <span className="text-[11.5px] text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                      {formatDocumentSize(attachedDoc.fileSizeBytes)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onAnalyzeDocument && (
                      <button
                        type="button"
                        disabled={isSending}
                        onClick={() =>
                          onAnalyzeDocument({
                            fileName: attachedDoc.fileName,
                            mimeType: attachedDoc.mimeType,
                            fileSizeBytes: attachedDoc.fileSizeBytes,
                            dataBase64: attachedDoc.dataBase64,
                          })
                        }
                        aria-label={`Summarize and extract structured data from ${attachedDoc.fileName}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#111318] dark:bg-[#FF6B1A] text-white text-[11.5px] font-medium hover:opacity-90 disabled:opacity-45 whitespace-nowrap"
                      >
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span>Summarize & Extract</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setAttachedDoc(null)}
                      aria-label={`Remove attached file ${attachedDoc.fileName}`}
                      title="Remove attached file"
                      className="w-6 h-6 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-neutral-200/70 dark:hover:bg-white/[0.1]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pb-2 text-[12px] text-slate-700 dark:text-slate-200">
              {quickPrompts.slice(0, 2).map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSendMessage(prompt)}
                  disabled={isSending}
                  className="hover:text-[#EA580C] dark:hover:text-[#FF853D] transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <div className="relative">
              <AnimatePresence>
                {quickMenuOpen && (
                  <motion.div
                    role="menu"
                    aria-label="Quick workflow actions"
                    initial={{ opacity: 0, y: 10, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.96 }}
                    transition={SOFT_MODAL_SPRING}
                    className="absolute bottom-14 left-0 w-72 rounded-2xl liquid-glass-float shadow-xl py-1.5 z-20"
                  >
                    {canAccessIssueIntelligence(workspaceTrack) && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setQuickMenuOpen(false);
                          onOpenCreateModal('ticket');
                        }}
                        className="w-full text-left px-3.5 py-2 text-[13px] text-[#111827] dark:text-slate-100 hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06] transition-colors"
                      >
                        Analyze new incident / ticket
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setQuickMenuOpen(false);
                        onOpenCreateModal('handover');
                      }}
                      className="w-full text-left px-3.5 py-2 text-[13px] text-[#111827] dark:text-slate-100 hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06] transition-colors"
                    >
                      Create shift handover
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setQuickMenuOpen(false);
                        onOpenCreateModal('decision');
                      }}
                      className="w-full text-left px-3.5 py-2 text-[13px] text-[#111827] dark:text-slate-100 hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06] transition-colors"
                    >
                      Log an architecture decision
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setQuickMenuOpen(false);
                        onOpenCreateModal('meeting-timer');
                      }}
                      className="w-full text-left px-3.5 py-2 text-[13px] font-medium text-[#EA580C] dark:text-[#FFA066] hover:bg-orange-50/75 dark:hover:bg-[#FF6B1A]/15 transition-colors flex items-center gap-2"
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>Start Meeting Timer</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setQuickMenuOpen(false);
                        onOpenKnowledgeCapture(selectedIssueKey);
                      }}
                      className="w-full text-left px-3.5 py-2 text-[13px] text-[#111827] dark:text-slate-100 hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06] transition-colors"
                    >
                      Save Runbook / Post-Mortem
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setQuickMenuOpen(false);
                        onOpenVideoRecorder(selectedIssueKey);
                      }}
                      className="w-full text-left px-3.5 py-2 text-[13px] text-[#111827] dark:text-slate-100 hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06] transition-colors"
                    >
                      Record Video Briefing
                    </button>
                    {onAnalyzeDocument && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setQuickMenuOpen(false);
                          fileInputRef.current?.click();
                        }}
                        className="w-full text-left px-3.5 py-2 text-[13px] font-medium text-indigo-700 dark:text-cyan-300 hover:bg-[#F3F4F6] dark:hover:bg-white/[0.06] transition-colors flex items-center gap-2"
                      >
                        <Paperclip className="w-3.5 h-3.5 shrink-0" />
                        <span>Analyze doc or file (.pdf, .docx, .xlsx, .pptx)</span>
                      </button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-1.5 rounded-full liquid-glass-float-pill px-2.5 py-1.5 focus-within:ring-2 focus-within:ring-[#FF6B1A]/25 transition-all"
              >
                <motion.button
                  type="button"
                  whileTap={SOFT_PRESS_TAP}
                  onClick={() => setQuickMenuOpen((prev) => !prev)}
                  aria-label="Open quick Ops Pilot actions"
                  aria-expanded={quickMenuOpen}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-white/[0.08] transition-colors shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </motion.button>
                {onAnalyzeDocument && (
                  <motion.button
                    type="button"
                    whileTap={SOFT_PRESS_TAP}
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Upload PDF, Word, Excel, or PowerPoint file to analyze"
                    title="Analyze doc or file (.pdf, .docx, .xlsx, .pptx)"
                    className={`h-8 px-2.5 rounded-full inline-flex items-center gap-1 text-[12px] font-medium transition-colors shrink-0 whitespace-nowrap ${
                      attachedDoc
                        ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    <Paperclip className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">File</span>
                  </motion.button>
                )}
                <input
                  type="text"
                  value={draftInput}
                  onChange={(e) => setDraftInput(e.target.value)}
                  placeholder={
                    attachedDoc
                      ? `Ask about ${attachedDoc.fileName} (or press Send to summarize)...`
                      : `Message ${activeThread.name}`
                  }
                  aria-label={
                    attachedDoc
                      ? `Ask a question about ${attachedDoc.fileName}`
                      : `Message ${activeThread.name}`
                  }
                  className="flex-1 min-w-0 bg-transparent text-[14px] text-[#111827] dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-600 focus:outline-none px-1"
                />
                <motion.button
                  type="button"
                  whileTap={SOFT_PRESS_TAP}
                  onClick={() => {
                    stopSpeaking();
                    toggleListening();
                  }}
                  aria-pressed={isListening}
                  aria-label={
                    isListening
                      ? `Stop Ops Pilot Voice dictation for ${activeThread.name}`
                      : `Start Ops Pilot Voice dictation for ${activeThread.name}`
                  }
                  title={
                    isListening
                      ? 'Stop Ops Pilot Voice'
                      : 'Ops Pilot Voice dictation'
                  }
                  className={`h-8 px-2.5 rounded-full inline-flex items-center gap-1 text-[12px] font-medium transition-colors shrink-0 whitespace-nowrap ${
                    isListening
                      ? 'bg-rose-600 text-white hover:bg-rose-700'
                      : 'text-[#EA580C] dark:text-[#FFA066] bg-orange-50/90 dark:bg-[#FF6B1A]/15 hover:bg-orange-100 dark:hover:bg-[#FF6B1A]/25'
                  }`}
                >
                  {isListening ? (
                    <>
                      <Square className="w-3 h-3 fill-current shrink-0" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 shrink-0" />
                      <span>Voice</span>
                    </>
                  )}
                </motion.button>
                <motion.button
                  type="submit"
                  whileTap={SOFT_PRESS_TAP}
                  disabled={isSending || (!draftInput.trim() && !attachedDoc)}
                  aria-label={attachedDoc ? 'Analyze attached file' : 'Send message'}
                  className="w-8 h-8 rounded-full bg-[#111318] dark:bg-[#FF6B1A] text-white flex items-center justify-center hover:opacity-90 disabled:opacity-35 transition-opacity shrink-0"
                >
                  <ArrowUp className="w-4 h-4" />
                </motion.button>
              </form>
            </div>
          </div>
        </motion.div>
      )}
      </AnimatePresence>
    </main>
  );
}
