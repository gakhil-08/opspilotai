export type Department =
  | 'Engineering'
  | 'DevOps'
  | 'QA'
  | 'Product'
  | 'HR'
  | 'Marketing'
  | 'Sales'
  | 'Legal'
  | 'Finance'
  | 'Operations'
  | 'Customer Support';

export type TeamCategory = 'software' | 'business';

export type TeamFocusMode = 'all' | 'software' | 'business';

export type WorkspaceTrack = 'software' | 'business' | 'executive';

export type ModuleKind =
  | 'hub'
  | 'issue-intelligence'
  | 'pr-deploy'
  | 'teamwork-graph'
  | 'expert-connect'
  | 'context-bridge'
  | 'decision-memory'
  | 'knowledge-flow'
  | 'video-briefings'
  | 'department';

export type AvatarVariant =
  | 'hub'
  | 'issues'
  | 'prDeploy'
  | 'teamworkGraph'
  | 'experts'
  | 'bridge'
  | 'decisions'
  | 'knowledge'
  | 'video'
  | 'engineering'
  | 'hr'
  | 'marketing'
  | 'sales'
  | 'legal'
  | 'finance';

export interface WorkspaceThread {
  id: string;
  name: string;
  subtitle: string;
  preview: string;
  timestamp: string;
  kind: ModuleKind;
  department?: Department;
  teamCategory?: TeamCategory | 'shared';
  avatarVariant: AvatarVariant;
  unreadCount: number;
  pinned?: boolean;
  activeContextId?: string;
}

export interface JiraIssue {
  id: string;
  key: string;
  title: string;
  description: string;
  product: 'Ops Tracker' | 'Ops Service Desk' | 'Jira' | 'Jira Service Management';
  status: 'Open' | 'Investigating' | 'Resolved' | 'In Review';
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  department: Department;
  reporter: string;
  assignee: string;
  createdAt: string;
  resolvedAt?: string;
  symptoms: string[];
  tags: string[];
  resolutionSummary?: string;
  troubleshootingSteps?: string[];
  rootCause?: string;
  runbookUsed?: string;
  runbookEffectiveness?: string;
  postMortemLearnings?: string[];
  mttrMinutes?: number;
  resolutionSteps?: string[];
  linkedDocIds: string[];
  linkedDecisionIds: string[];
  allowedDepartments: Department[];
}

export interface RelatedIssueMatch {
  issue: JiraIssue;
  matchType: 'exact-duplicate' | 'similar';
  score: number;
  reason: string;
}

export interface TeamworkGraphIssueContext {
  relatedServiceRequests: JiraIssue[];
  connectedJiraIssues: JiraIssue[];
  relevantConfluenceDocs: KnowledgeDocument[];
  associatedDevelopers: Array<{
    name: string;
    role: string;
    expertId?: string;
    signal: string;
  }>;
  relatedRepositories: Array<{
    repository: string;
    prNumbers: number[];
    prIds: string[];
  }>;
}

export interface IssueIntelligenceAnalysis {
  ticket: JiraIssue;
  exactDuplicates: RelatedIssueMatch[];
  similarIssues: RelatedIssueMatch[];
  recurringPattern: string | null;
  recommendedSteps: string[];
  relatedDocs: KnowledgeDocument[];
  recommendedExperts: ExpertMatch[];
  teamworkGraphContext?: TeamworkGraphIssueContext;
  confirmationRequiredNote: string;
}

export interface ColleagueExpert {
  id: string;
  name: string;
  role: string;
  department: Department;
  teamCategory: TeamCategory;
  initials: string;
  accentColor: string;
  availability: 'Available' | 'In Deep Work' | 'In Meeting';
  expertiseAreas: string[];
  resolvedIssueKeys: string[];
  authoredDocIds: string[];
  contributionsSummary: string;
  recentResolutionHighlight: string;
}

export interface ExpertMatch {
  expert: ColleagueExpert;
  relevanceScore: number;
  matchedSignals: string[];
  preservesOriginalOwner: true;
}

export interface HandoverChecklistItem {
  id: string;
  label: string;
  completed: boolean;
  owner: string;
  dueDate: string;
}

export interface ContextBridgeHandover {
  id: string;
  title: string;
  projectKey: string;
  department: Department;
  outgoingOwner: string;
  incomingOwner: string;
  createdAt: string;
  deadline: string;
  status: 'Ready for Review' | 'In Transfer' | 'Completed';
  background: string;
  currentStatus: string;
  completedWork: string[];
  pendingItems: HandoverChecklistItem[];
  blockers: string[];
  linkedIssueKeys: string[];
  linkedDocIds: string[];
  linkedDecisionIds: string[];
  recommendedNextActions: string[];
  allowedDepartments?: Department[];
}

export interface DecisionRecord {
  id: string;
  code: string;
  title: string;
  decisionSummary: string;
  rationale: string;
  approver: string;
  participants: string[];
  decidedAt: string;
  affectedScope: string;
  department: Department;
  status: 'Valid' | 'Superseded';
  supersededByCode?: string;
  supersedeReason?: string;
  supportingSources: Array<{
    label: string;
    sourceType:
      | 'Runbooks'
      | 'Git Repos'
      | 'Ops Tracker'
      | 'Meeting'
      | 'Video Brief'
      | 'Jira'
      | 'Confluence'
      | 'Bitbucket'
      | 'Loom';
    ref: string;
  }>;
  tags: string[];
  allowedDepartments: Department[];
}

export interface KnowledgeDocument {
  id: string;
  code: string;
  title: string;
  source:
    | 'Runbooks'
    | 'Git Repos'
    | 'Video Brief'
    | 'Ops Tracker'
    | 'Confluence'
    | 'Bitbucket'
    | 'Loom'
    | 'Jira';
  space: string;
  department: Department;
  author: string;
  updatedAt: string;
  freshnessDays: number;
  summary: string;
  content: {
    problemOrObjective: string;
    investigation: string;
    actionsTaken: string;
    outcome: string;
    lessonsLearned: string;
  };
  tags: string[];
  allowedDepartments: Department[];
  sourceUrlLabel: string;
}

export interface KnowledgeFlowResult {
  id: string;
  title: string;
  sourceType:
    | 'Runbooks'
    | 'Ops Tracker'
    | 'Decision Memory'
    | 'Git Repos'
    | 'Video Brief'
    | 'Confluence'
    | 'Jira'
    | 'Bitbucket'
    | 'Loom';
  sourceRef: string;
  summary: string;
  relevanceExplanation: string;
  freshnessLabel: string;
  accessVerifiedLabel: string;
  score: number;
}

export interface KnowledgeCaptureDraft {
  id: string;
  sourceIssueKey: string;
  title: string;
  space: string;
  department: Department;
  author: string;
  problemOrObjective: string;
  investigation: string;
  actionsTaken: string;
  outcome: string;
  importantDecisions: string;
  lessonsLearned: string;
  references: string[];
  status: 'Draft' | 'Published';
}

export interface AutomationRoutine {
  id: string;
  title: string;
  schedule: string;
  triggerType: 'schedule' | 'event';
  enabled: boolean;
  module: ModuleKind;
}

export interface AtlassianIntegration {
  id: string;
  product: string;
  purpose: string;
  category: 'Core' | 'Collaboration' | 'Operations';
  connected: boolean;
  forgeScope: string;
}

export interface VideoChapter {
  id: string;
  timeSec: number;
  label: string;
  transcript: string;
  highlightRef?: string;
}

export interface VideoBriefing {
  id: string;
  code: string;
  title: string;
  speaker: string;
  speakerRole: string;
  speakerInitials: string;
  speakerAccent: string;
  department: Department;
  durationSec: number;
  recordedAt: string;
  source: 'Video Briefing' | 'Workspace Recording' | 'Loom';
  sceneKind:
    | 'sso-debug'
    | 'handover-walkthrough'
    | 'db-benchmark'
    | 'rovo-governance'
    | 'custom-recording';
  linkedIssueKey?: string;
  linkedHandoverId?: string;
  linkedDecisionCode?: string;
  linkedDocCode?: string;
  summary: string;
  chapters: VideoChapter[];
  videoBlobUrl?: string;
  allowedDepartments: Department[];
}

export interface DocumentStructuredField {
  label: string;
  value: string;
  category?: string;
}

export interface DocumentAnalysisResult {
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  documentType: string;
  question: string;
  answer: string;
  summary: string;
  keyPoints: string[];
  structuredData: DocumentStructuredField[];
  transport: 'inlineData' | 'filesApi';
}

export interface ChatMessageCardData {
  type:
    | 'issue-analysis'
    | 'expert-matches'
    | 'handover-summary'
    | 'decision-memory'
    | 'knowledge-results'
    | 'video-briefing'
    | 'action-confirmation'
    | 'document-analysis';
  issueKey?: string;
  expertIds?: string[];
  handoverId?: string;
  decisionCode?: string;
  videoId?: string;
  knowledgeResults?: KnowledgeFlowResult[];
  confirmationNote?: string;
  documentAnalysis?: DocumentAnalysisResult;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  sender: 'user' | 'assistant' | 'system-error';
  senderName?: string;
  text: string;
  timestamp: string;
  dateDivider?: string;
  citations?: Array<{ label: string; ref: string; source: string }>;
  card?: ChatMessageCardData;
  retryPrompt?: string;
}

export type UserPresenceStatus =
  | 'Available'
  | 'Pushing Code'
  | 'In Meeting'
  | 'Deep Work'
  | 'Away';

export type UserActivityContext =
  | 'Pushing Code'
  | 'Triaging Issues'
  | 'Recording Loom'
  | 'Reviewing Docs'
  | 'Idle';

export type Avatar3DAnimationState =
  | 'sleeping'
  | 'jump'
  | 'float'
  | 'nod'
  | 'typing'
  | 'recording';

export type UserAccountRole = 'employee' | 'manager';

export interface UserProfile {
  name: string;
  initials: string;
  role: string;
  accountRole?: UserAccountRole;
  workspaceTrack?: WorkspaceTrack;
  department: Department;
  status: UserPresenceStatus;
  currentActivity: UserActivityContext;
  activeProduct: 'Jira' | 'Loom' | 'Slack' | 'Confluence' | 'Bitbucket' | 'JSM';
  permittedDepartments: Department[];
}

export type DeploymentStageStatus = 'passed' | 'pending' | 'blocked';
export type PrRiskSeverity = 'high' | 'medium' | 'low';

export interface PrDiffRiskFinding {
  id: string;
  filePath: string;
  severity: PrRiskSeverity;
  summary: string;
  recommendation: string;
}

export interface PrCheckItem {
  id: string;
  label: string;
  completed: boolean;
  required: boolean;
}

export interface PipelineDeploymentHistoryEntry {
  releaseTag: string;
  deployedAt: string;
  environment: 'staging' | 'canary' | 'production';
  status: 'Succeeded' | 'Build Failed' | 'Rolled Back';
  summary: string;
}

export interface InfraDownstreamChange {
  component: string;
  change: string;
  downstreamEffect: string;
  riskLevel: PrRiskSeverity;
}

export interface BitbucketPullRequest {
  id: string;
  prNumber: number;
  title: string;
  repository: string;
  sourceBranch: string;
  targetBranch: string;
  author: string;
  createdAt: string;
  updatedAt: string;
  status: 'Open' | 'Ready to Deploy' | 'Hold Flagged' | 'Merged';
  riskLevel: 'Low' | 'Medium' | 'High';
  linesAdded: number;
  linesRemoved: number;
  filesChanged: string[];
  diffSummary: string;
  linkedIssueKeys: string[];
  linkedDecisionCodes: string[];
  linkedDocCodes: string[];
  ciPipeline: {
    suiteName: string;
    passedChecks: number;
    totalChecks: number;
    coveragePercent: number;
    status: DeploymentStageStatus;
  };
  environmentGates: {
    staging: DeploymentStageStatus;
    canary10: DeploymentStageStatus;
    production: DeploymentStageStatus;
  };
  riskFindings: PrDiffRiskFinding[];
  checklist: PrCheckItem[];
  deploymentHistory?: PipelineDeploymentHistoryEntry[];
  infraChanges?: InfraDownstreamChange[];
  predictedRiskReason?: string;
  failurePatternMatch?: string;
  pipelineDurationSec?: number;
}

export type TeamworkGraphNodeKind =
  | 'person'
  | 'issue'
  | 'pr'
  | 'repository'
  | 'deployment'
  | 'doc'
  | 'decision'
  | 'solution'
  | 'deal-sla';

export type TeamworkGraphFilter = 'all' | 'software' | 'business' | 'blockers';

export interface TeamworkGraphNode {
  id: string;
  ref: string;
  label: string;
  kind: TeamworkGraphNodeKind;
  teamAffinity: 'software' | 'business' | 'shared';
  department: string;
  status: string;
  blocker?: boolean;
  summary: string;
}

export interface TeamworkGraphEdge {
  id: string;
  sourceId: string;
  targetId: string;
  relation:
    | 'resolves'
    | 'implements'
    | 'governed_by'
    | 'blocks_deploy'
    | 'requires_legal_sla'
    | 'authored'
    | 'owns_handover'
    | 'documented_in'
    | 'hosted_in'
    | 'maintained_by'
    | 'resolved_by_past_fix';
  label: string;
}

export interface BusinessSlaRecord {
  id: string;
  code: string;
  title: string;
  department: Department;
  owner: string;
  targetHours: number;
  remainingHours: number;
  status: 'On Track' | 'At Risk' | 'Blocked';
  linkedIssueKey: string;
  linkedDocCode?: string;
  linkedPrNumber?: number;
  allowedDepartments?: Department[];
}

export interface ExecutiveBriefDraft {
  id: string;
  title: string;
  space: string;
  periodLabel: string;
  teamFocus: TeamFocusMode;
  author: string;
  highlights: string;
  slaSummary: string;
  blockersAndRisks: string;
  decisionsAndApprovals: string;
  nextActions: string;
  status: 'Draft' | 'Published';
}

export interface AtlassianBackendStatus {
  mode: 'instant-backend' | 'atlassian-cloud';
  enabledProductIds: string[];
  connectedCount: number;
  totalProducts: number;
  siteHost: string;
  accountDisplayName?: string;
  accountEmailMasked?: string;
  hasCloudCredentials: boolean;
  envConfigured: boolean;
  jiraVerified: boolean;
  confluenceVerified: boolean;
  lastVerifiedAt: string;
  lastLatencyMs: number;
  backendLatencyMs?: number;
  forgeResolversReady?: boolean;
  rovoPrimaryReady?: boolean;
  message?: string;
}

export interface AtlassianBackendQueryResult {
  source: 'instant-backend' | 'atlassian-cloud';
  siteHost: string;
  query: string;
  latencyMs: number;
  issues: Array<{
    key: string;
    summary: string;
    status: string;
    priority: string;
    assignee: string;
    projectKey: string;
    snippet: string;
  }>;
  pages: Array<{
    id: string;
    title: string;
    spaceName: string;
    author: string;
    updatedAt: string;
    excerpt: string;
  }>;
}


