import type { AtlassianApiClient } from './jiraConfluenceClient.ts';
import { extractIssueMetadata } from './issueIntelligence.ts';
import { searchExperts } from './expertConnect.ts';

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

export interface RawBitbucketPullRequest {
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
  deploymentHistory?: Array<{
    releaseTag: string;
    deployedAt: string;
    environment: 'staging' | 'canary' | 'production';
    status: 'Succeeded' | 'Build Failed' | 'Rolled Back';
    summary: string;
  }>;
  infraChanges?: Array<{
    component: string;
    change: string;
    downstreamEffect: string;
    riskLevel: PrRiskSeverity;
  }>;
  predictedRiskReason?: string;
  failurePatternMatch?: string;
  pipelineDurationSec?: number;
}

export interface PrDeploymentAnalysisResult {
  pullRequest: RawBitbucketPullRequest;
  readinessScore: number;
  readinessLabel: 'Ready for Canary' | 'Ready for Production' | 'Action Required' | 'Blocked';
  blockingReasons: string[];
  linkedIssues: Array<{
    key: string;
    summary: string;
    status: string;
    priority: string;
  }>;
  linkedConfluenceDocs: Array<{
    id: string;
    title: string;
    spaceKey: string;
  }>;
  suggestedReviewers: Array<{
    displayName: string;
    score: number;
    reason: string;
    ownershipPolicy: 'review-advice-only';
  }>;
  guardrails: {
    autoMerged: false;
    autoDeployed: false;
    confirmationRequired: true;
  };
}

export const DEMO_BITBUCKET_PULL_REQUESTS: RawBitbucketPullRequest[] = [
  {
    id: 'pr-284',
    prNumber: 284,
    title: 'fix(auth-edge): evict stale SAML session keys on Okta password reset webhook',
    repository: 'campus/auth-service-v3',
    sourceBranch: 'fix/jsm-418-saml-cache-eviction',
    targetBranch: 'main',
    author: 'Dev Patel',
    createdAt: 'Today 8:55 AM',
    updatedAt: 'Today 11:20 AM',
    status: 'Open',
    riskLevel: 'Medium',
    linesAdded: 142,
    linesRemoved: 38,
    filesChanged: [
      'src/auth/samlSessionCache.ts',
      'src/webhooks/oktaResetWorker.ts',
      'tests/samlEviction.spec.ts',
    ],
    diffSummary:
      'Adds idempotent Redis DEL saml:sess:<uid> hook inside Okta credential-update consumer with 60s grace TTL and dead-letter retry guard.',
    linkedIssueKeys: ['JSM-418', 'JSM-312', 'AUTH-189'],
    linkedDecisionCodes: ['ADR-042', 'DEC-019'],
    linkedDocCodes: ['KB-104'],
    ciPipeline: {
      suiteName: 'auth-edge-ci · integration + SAML replay',
      passedChecks: 18,
      totalChecks: 18,
      coveragePercent: 99.4,
      status: 'passed',
    },
    environmentGates: {
      staging: 'passed',
      canary10: 'pending',
      production: 'pending',
    },
    riskFindings: [
      {
        id: 'rf-284-1',
        filePath: 'src/webhooks/oktaResetWorker.ts',
        severity: 'medium',
        summary: 'Requires Okta sandbox webhook secret rotation before raising canary above 10% traffic.',
        recommendation: 'Coordinate Operations rotation sign-off in AUTH-V3 before 50% rollout.',
      },
      {
        id: 'rf-284-2',
        filePath: 'src/auth/samlSessionCache.ts',
        severity: 'low',
        summary: 'Touches Redis auth-edge key namespace documented in KB-104.',
        recommendation: 'Request peer review from Meera Nair (prior JSM-312 resolver).',
      },
    ],
    checklist: [
      {
        id: 'chk-284-1',
        label: 'Verify Redis saml:sess:<uid> eviction handles concurrent SSO tabs idempotently',
        completed: true,
        required: true,
      },
      {
        id: 'chk-284-2',
        label: 'Confirm Meera Nair inline review on webhook retry backoff window',
        completed: false,
        required: true,
      },
      {
        id: 'chk-284-3',
        label: 'Confirm JSM-418 support verification checklist with Neha Verma after 10% canary',
        completed: false,
        required: true,
      },
    ],
    pipelineDurationSec: 214,
    failurePatternMatch: 'Matches v3.4.1 deploy rollback when Redis eviction ran without 60s grace TTL',
    predictedRiskReason:
      'Low-to-medium pre-prod risk: identical webhook consumer touched in v3.4.1 caused a 14m session storm until a 60s grace TTL and dead-letter backoff were added.',
    deploymentHistory: [
      {
        releaseTag: 'v3.4.5-rc2',
        deployedAt: 'Today 11:05 AM',
        environment: 'staging',
        status: 'Succeeded',
        summary: 'All 18 SAML replay checks & Redis key eviction probes passed in staging (0 session drops).',
      },
      {
        releaseTag: 'v3.4.1',
        deployedAt: 'Oct 14, 2026',
        environment: 'production',
        status: 'Rolled Back',
        summary: 'Rolled back after unbuffered cache flush evicted active OAuth refresh cookies (see JSM-312).',
      },
    ],
    infraChanges: [
      {
        component: 'auth-edge Redis Cluster',
        change: 'Webhook consumer executes pattern-scoped DEL saml:sess:<uid> with 60s grace TTL',
        downstreamEffect: 'Touches Student Portal edge router & Mobile SSO refresh flow (~18k active sessions/hr).',
        riskLevel: 'medium',
      },
      {
        component: 'Okta Webhook Worker (K8s Deployment)',
        change: 'Adds dead-letter queue retry backoff (max 3 retries)',
        downstreamEffect: 'Prevents worker pod crash-loop during Monday login spikes.',
        riskLevel: 'low',
      },
    ],
  },
  {
    id: 'pr-291',
    prNumber: 291,
    title: 'perf(ledger): route admissions analytics reads to pg-read-replica-02 & tune PgBouncer',
    repository: 'campus/enrollment-ledger-api',
    sourceBranch: 'perf/eng-742-pgbouncer-pooling',
    targetBranch: 'main',
    author: 'Rohan Deshmukh',
    createdAt: 'Yesterday 4:40 PM',
    updatedAt: 'Today 10:15 AM',
    status: 'Ready to Deploy',
    riskLevel: 'Low',
    linesAdded: 86,
    linesRemoved: 24,
    filesChanged: [
      'config/pgbouncer.ini',
      'src/db/readReplicaRouter.ts',
      'migrations/202612_ledger_idx.sql',
    ],
    diffSummary:
      'Enforces PgBouncer transaction pooling on enrollment checkout and routes Finance & admissions reporting queries to pg-read-replica-02 per ADR-042.',
    linkedIssueKeys: ['ENG-742', 'ENG-615'],
    linkedDecisionCodes: ['ADR-042', 'FIN-008'],
    linkedDocCodes: ['DB-209'],
    ciPipeline: {
      suiteName: 'ledger-pg-benchmark · 4.5k req/s burst',
      passedChecks: 24,
      totalChecks: 24,
      coveragePercent: 98.8,
      status: 'passed',
    },
    environmentGates: {
      staging: 'passed',
      canary10: 'passed',
      production: 'pending',
    },
    riskFindings: [
      {
        id: 'rf-291-1',
        filePath: 'migrations/202612_ledger_idx.sql',
        severity: 'low',
        summary: 'Uses CREATE INDEX CONCURRENTLY — zero write locks during enrollment billing window.',
        recommendation: 'Monitor SHOW POOLS wait queue for 15 minutes post-deploy.',
      },
    ],
    checklist: [
      {
        id: 'chk-291-1',
        label: 'Validate p99 checkout latency stays under 120ms in Staging burst suite',
        completed: true,
        required: true,
      },
      {
        id: 'chk-291-2',
        label: 'Confirm ADR-042 transactional ACID invariants hold on tuition write paths',
        completed: true,
        required: true,
      },
      {
        id: 'chk-291-3',
        label: 'Confirm production deploy window with Finance ledger lead (Siddharth Joshi)',
        completed: false,
        required: false,
      },
    ],
    pipelineDurationSec: 348,
    failurePatternMatch: 'Avoids Sep 19 migration outage pattern by using CREATE INDEX CONCURRENTLY',
    predictedRiskReason:
      'Low pre-prod risk: pipeline memory confirmed non-blocking concurrent index creation; watch PgBouncer SHOW POOLS wait queue during peak batch jobs.',
    deploymentHistory: [
      {
        releaseTag: 'ledger-2026.12.04',
        deployedAt: 'Today 10:12 AM',
        environment: 'canary',
        status: 'Succeeded',
        summary: '4.5k req/s burst test passed at 94ms p99; pg-read-replica-02 lag stayed under 12ms.',
      },
      {
        releaseTag: 'ledger-2026.09.19',
        deployedAt: 'Sep 19, 2026',
        environment: 'staging',
        status: 'Build Failed',
        summary: 'Migration gate aborted build after detecting blocking DDL lock on enrollment_entries.',
      },
    ],
    infraChanges: [
      {
        component: 'PgBouncer Transaction Pool (Terraform)',
        change: 'Raises max_client_conn from 800 to 1,400 and enforces transaction pool mode',
        downstreamEffect: 'Relieves connection starvation on Enrollment API & Finance batch reports.',
        riskLevel: 'low',
      },
      {
        component: 'pg-read-replica-02',
        change: 'Routes reporting SELECT queries off primary ledger writer',
        downstreamEffect: 'Cuts primary CPU saturation by 41% during concurrent billing runs.',
        riskLevel: 'low',
      },
    ],
  },
  {
    id: 'pr-295',
    prNumber: 295,
    title: 'feat(compliance): add EU/APAC DPA audit webhook tags for enterprise onboarding',
    repository: 'campus/enterprise-provisioning',
    sourceBranch: 'feat/leg-118-dpa-audit-tags',
    targetBranch: 'main',
    author: 'Aarav Kulkarni',
    createdAt: 'Today 10:05 AM',
    updatedAt: 'Today 11:35 AM',
    status: 'Hold Flagged',
    riskLevel: 'High',
    linesAdded: 214,
    linesRemoved: 19,
    filesChanged: [
      'src/tenant/dpaRetentionPolicy.ts',
      'src/audit/gdprExportHook.ts',
    ],
    diffSummary:
      'Attaches regional data residency tags to new enterprise tenant provisioning events required by Q4 Sales MSA deals.',
    linkedIssueKeys: ['LEG-118', 'SAL-310'],
    linkedDecisionCodes: ['LEG-005', 'DEC-019'],
    linkedDocCodes: ['LEG-DPA-04', 'SAL-KB-09'],
    ciPipeline: {
      suiteName: 'provisioning-compliance-ci',
      passedChecks: 13,
      totalChecks: 15,
      coveragePercent: 91.2,
      status: 'pending',
    },
    environmentGates: {
      staging: 'passed',
      canary10: 'blocked',
      production: 'blocked',
    },
    riskFindings: [
      {
        id: 'rf-295-1',
        filePath: 'src/audit/gdprExportHook.ts',
        severity: 'high',
        summary: '2 compliance unit assertions failing on sub-processor export redaction field.',
        recommendation: 'Resolve LEG-118 Legal & Compliance SLA clause check with Shreya Deshpande before canary.',
      },
    ],
    checklist: [
      {
        id: 'chk-295-1',
        label: 'Pass GDPR sub-processor redaction unit assertions (15/15 CI checks)',
        completed: false,
        required: true,
      },
      {
        id: 'chk-295-2',
        label: 'Obtain Legal DPA Addendum sign-off from Shreya Deshpande (LEG-118)',
        completed: false,
        required: true,
      },
    ],
    pipelineDurationSec: 186,
    failurePatternMatch: 'Repeats Build #412 failure signature (unredacted PII field in audit webhook payload)',
    predictedRiskReason:
      'HIGH pre-production risk predicted: 2 prior builds modifying gdprExportHook.ts failed schema validation and risked exposing EU sub-processor metadata if promoted.',
    deploymentHistory: [
      {
        releaseTag: 'prov-build-419',
        deployedAt: 'Today 11:32 AM',
        environment: 'staging',
        status: 'Build Failed',
        summary: 'CI stopped at step 14/15: gdprExportHook.spec failed sub-processor PII redaction assertion.',
      },
      {
        releaseTag: 'prov-build-412',
        deployedAt: 'Nov 29, 2026',
        environment: 'staging',
        status: 'Build Failed',
        summary: 'Blocked prior EU residency payload change for missing dpaRegion header validation.',
      },
    ],
    infraChanges: [
      {
        component: 'Enterprise Tenant Event Bus (Kafka Topic)',
        change: 'Adds dpaRegion & subProcessorMask schema attributes to tenant.provisioned events',
        downstreamEffect: 'Impacts EU/APAC audit sink, compliance archive pipeline, and enterprise onboarding webhook.',
        riskLevel: 'high',
      },
    ],
  },
];

export async function analyzePrDeploymentReadiness(
  client: AtlassianApiClient,
  options: {
    prId?: string;
    pullRequests?: RawBitbucketPullRequest[];
  } = {}
): Promise<PrDeploymentAnalysisResult> {
  const catalog = options.pullRequests?.length
    ? options.pullRequests
    : DEMO_BITBUCKET_PULL_REQUESTS;

  const normalizedQuery = (options.prId ?? '').trim().toLowerCase();
  const pr =
    catalog.find(
      (item) =>
        item.id.toLowerCase() === normalizedQuery ||
        `pr-${item.prNumber}` === normalizedQuery ||
        `pr #${item.prNumber}` === normalizedQuery ||
        String(item.prNumber) === normalizedQuery
    ) ?? catalog[0];

  const allJira = await client.searchJiraIssues('ORDER BY updated DESC', 50);
  const allDocs = await client.searchConfluenceContent('type = page', 30);

  const linkedIssues = pr.linkedIssueKeys
    .map((key) => allJira.find((issue) => issue.key.toUpperCase() === key.toUpperCase()))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .map((raw) => {
      const meta = extractIssueMetadata(raw);
      return {
        key: meta.key,
        summary: meta.summary,
        status: meta.status,
        priority: meta.priority,
      };
    });

  const linkedConfluenceDocs = pr.linkedDocCodes
    .map((code) =>
      allDocs.find(
        (doc) =>
          doc.id.toLowerCase() === code.toLowerCase() ||
          doc.title.toLowerCase().includes(code.toLowerCase())
      )
    )
    .filter((doc): doc is NonNullable<typeof doc> => Boolean(doc))
    .map((doc) => ({
      id: doc.id,
      title: doc.title,
      spaceKey: doc.space?.key ?? 'CONF',
    }));

  const expertSearch = await searchExperts(client, {
    topic: `${pr.title} ${pr.diffSummary} ${pr.linkedIssueKeys.join(' ')}`,
    limit: 3,
  });

  const suggestedReviewers = expertSearch.experts.map((expert) => ({
    displayName: expert.displayName,
    score: expert.score,
    reason: expert.contextSummary,
    ownershipPolicy: 'review-advice-only' as const,
  }));

  const blockingReasons: string[] = [];
  if (pr.ciPipeline.passedChecks < pr.ciPipeline.totalChecks) {
    blockingReasons.push(
      `CI suite incomplete (${pr.ciPipeline.passedChecks}/${pr.ciPipeline.totalChecks} checks passing).`
    );
  }
  if (pr.environmentGates.canary10 === 'blocked' || pr.environmentGates.production === 'blocked') {
    blockingReasons.push('Deployment gate held pending high-risk findings & compliance sign-off.');
  }
  const openRequiredCount = pr.checklist.filter((c) => c.required && !c.completed).length;
  if (openRequiredCount > 0) {
    blockingReasons.push(
      `${openRequiredCount} required peer review / verification checklist item(s) still open.`
    );
  }

  const ciRatio =
    pr.ciPipeline.totalChecks > 0
      ? pr.ciPipeline.passedChecks / pr.ciPipeline.totalChecks
      : 1;
  const requiredItems = pr.checklist.filter((c) => c.required);
  const completedRequired = requiredItems.filter((c) => c.completed).length;
  const checkRatio =
    requiredItems.length > 0 ? completedRequired / requiredItems.length : 1;
  const riskPenalty =
    pr.riskLevel === 'High' ? 18 : pr.riskLevel === 'Medium' ? 6 : 0;

  const readinessScore = Math.max(
    0,
    Math.min(100, Math.round(ciRatio * 55 + checkRatio * 45 - riskPenalty))
  );

  let readinessLabel: PrDeploymentAnalysisResult['readinessLabel'] = 'Action Required';
  if (pr.environmentGates.canary10 === 'blocked' || pr.status === 'Hold Flagged') {
    readinessLabel = 'Blocked';
  } else if (
    pr.ciPipeline.status === 'passed' &&
    openRequiredCount === 0 &&
    pr.environmentGates.canary10 === 'passed'
  ) {
    readinessLabel = 'Ready for Production';
  } else if (pr.ciPipeline.status === 'passed') {
    readinessLabel = 'Ready for Canary';
  }

  return {
    pullRequest: pr,
    readinessScore,
    readinessLabel,
    blockingReasons,
    linkedIssues,
    linkedConfluenceDocs,
    suggestedReviewers,
    guardrails: {
      autoMerged: false,
      autoDeployed: false,
      confirmationRequired: true,
    },
  };
}
