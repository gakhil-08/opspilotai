import type {
  BitbucketPullRequest,
  BusinessSlaRecord,
  ColleagueExpert,
  ContextBridgeHandover,
  DecisionRecord,
  Department,
  ExecutiveBriefDraft,
  JiraIssue,
  KnowledgeDocument,
  TeamFocusMode,
  TeamworkGraphEdge,
  TeamworkGraphFilter,
  TeamworkGraphNode,
  WorkspaceThread,
} from '../types/campuspilot';
import { hasDepartmentAccess } from './intelligence';
import { rankExpertsForTopicWithDetails } from './expertConnect';

export interface PrReadinessReport {
  pr: BitbucketPullRequest;
  readinessScore: number;
  readinessLabel: 'Ready for Canary' | 'Ready for Production' | 'Action Required' | 'Blocked';
  openRequiredCount: number;
  blockingReasons: string[];
  linkedIssues: JiraIssue[];
  linkedDecisions: DecisionRecord[];
  linkedDocs: KnowledgeDocument[];
  suggestedReviewers: Array<{
    expert: ColleagueExpert;
    score: number;
    reason: string;
    preservesOriginalOwner: true;
  }>;
  guardrailNote: string;
}

export function evaluatePullRequestReadiness(
  pr: BitbucketPullRequest,
  issues: JiraIssue[],
  decisions: DecisionRecord[],
  docs: KnowledgeDocument[],
  experts: ColleagueExpert[],
  permittedDepartments: Department[]
): PrReadinessReport {
  const linkedIssues = issues.filter(
    (issue) =>
      pr.linkedIssueKeys.includes(issue.key) &&
      hasDepartmentAccess(issue.allowedDepartments, permittedDepartments)
  );
  const linkedDecisions = decisions.filter(
    (dec) =>
      pr.linkedDecisionCodes.includes(dec.code) &&
      hasDepartmentAccess(dec.allowedDepartments, permittedDepartments)
  );
  const linkedDocs = docs.filter(
    (doc) =>
      pr.linkedDocCodes.includes(doc.code) &&
      hasDepartmentAccess(doc.allowedDepartments, permittedDepartments)
  );

  const ranked = rankExpertsForTopicWithDetails(
    `${pr.title} ${pr.diffSummary} ${pr.linkedIssueKeys.join(' ')} ${pr.linkedDecisionCodes.join(' ')}`,
    issues,
    docs,
    {
      knownExperts: experts,
      permittedDepartments,
      limit: 3,
    }
  );

  const suggestedReviewers = ranked
    .filter((entry) => entry.expert.name !== pr.author)
    .slice(0, 2)
    .map((entry) => ({
      expert: entry.expert,
      score: entry.breakdown.weightedScore,
      reason:
        entry.breakdown.matchedTokens.length > 0
          ? `Matched ${entry.breakdown.matchedTokens.slice(0, 3).join(', ')} (${entry.breakdown.resolvedTickets.length} solved tickets)`
          : `${entry.expert.department} domain expert`,
      preservesOriginalOwner: true as const,
    }));

  const blockingReasons: string[] = [];
  if (pr.ciPipeline.passedChecks < pr.ciPipeline.totalChecks) {
    blockingReasons.push(
      `CI checks incomplete (${pr.ciPipeline.passedChecks}/${pr.ciPipeline.totalChecks} passing).`
    );
  }
  if (pr.status === 'Hold Flagged' || pr.environmentGates.canary10 === 'blocked') {
    blockingReasons.push(
      'Deployment hold flagged pending high-risk findings or Legal compliance verification.'
    );
  }
  const openRequired = pr.checklist.filter((item) => item.required && !item.completed);
  if (openRequired.length > 0) {
    blockingReasons.push(
      `${openRequired.length} required peer review checklist item(s) pending completion.`
    );
  }

  const ciRatio =
    pr.ciPipeline.totalChecks > 0
      ? pr.ciPipeline.passedChecks / pr.ciPipeline.totalChecks
      : 1;
  const reqTotal = pr.checklist.filter((c) => c.required).length;
  const reqDone = pr.checklist.filter((c) => c.required && c.completed).length;
  const checklistRatio = reqTotal > 0 ? reqDone / reqTotal : 1;
  const riskPenalty =
    pr.riskLevel === 'High' ? 18 : pr.riskLevel === 'Medium' ? 6 : 0;

  const readinessScore = Math.max(
    0,
    Math.min(100, Math.round(ciRatio * 55 + checklistRatio * 45 - riskPenalty))
  );

  let readinessLabel: PrReadinessReport['readinessLabel'] = 'Action Required';
  if (pr.status === 'Hold Flagged' || pr.environmentGates.canary10 === 'blocked') {
    readinessLabel = 'Blocked';
  } else if (
    pr.ciPipeline.status === 'passed' &&
    openRequired.length === 0 &&
    (pr.environmentGates.canary10 === 'passed' || pr.status === 'Ready to Deploy')
  ) {
    readinessLabel = 'Ready for Production';
  } else if (pr.ciPipeline.status === 'passed') {
    readinessLabel = 'Ready for Canary';
  }

  return {
    pr,
    readinessScore,
    readinessLabel,
    openRequiredCount: openRequired.length,
    blockingReasons,
    linkedIssues,
    linkedDecisions,
    linkedDocs,
    suggestedReviewers,
    guardrailNote:
      'Git merges and production rollout gates require explicit engineer confirmation. Peer reviewer suggestions never reassign ownership.',
  };
}

export function filterThreadsByTeamMode(
  threads: WorkspaceThread[],
  teamMode: TeamFocusMode
): WorkspaceThread[] {
  if (teamMode === 'all') return threads;
  return threads.filter((thread) => {
    const category =
      thread.teamCategory ??
      (thread.kind === 'department'
        ? thread.department === 'Engineering' ||
          thread.department === 'DevOps' ||
          thread.department === 'QA' ||
          thread.department === 'Product'
          ? 'software'
          : 'business'
        : thread.kind === 'issue-intelligence' || thread.kind === 'pr-deploy'
          ? 'software'
          : 'shared');
    return category === teamMode || category === 'shared';
  });
}

export function buildTeamworkGraph(params: {
  experts: ColleagueExpert[];
  issues: JiraIssue[];
  pullRequests: BitbucketPullRequest[];
  docs: KnowledgeDocument[];
  decisions: DecisionRecord[];
  slas: BusinessSlaRecord[];
  filter?: TeamworkGraphFilter;
  searchQuery?: string;
}): {
  nodes: TeamworkGraphNode[];
  edges: TeamworkGraphEdge[];
} {
  const {
    experts,
    issues,
    pullRequests,
    docs,
    decisions,
    slas,
    filter = 'all',
    searchQuery = '',
  } = params;

  const nodes: TeamworkGraphNode[] = [];
  const addedIds = new Set<string>();
  const addNode = (node: TeamworkGraphNode) => {
    if (addedIds.has(node.id)) return;
    addedIds.add(node.id);
    nodes.push(node);
  };

  // Curated key People
  const featuredExpertIds = ['exp-meera', 'exp-rohan', 'exp-shreya', 'exp-karan', 'exp-ananya'];
  for (const exp of experts) {
    if (featuredExpertIds.includes(exp.id)) {
      addNode({
        id: exp.id,
        ref: exp.name,
        label: exp.name,
        kind: 'person',
        teamAffinity: exp.teamCategory,
        department: exp.department,
        status: exp.availability,
        summary: `${exp.role} — ${exp.recentResolutionHighlight}`,
      });
    }
  }

  // Pull Requests & Bitbucket Repositories
  const repoIdByName = new Map<string, string>();
  for (const pr of pullRequests) {
    const repoSlug = pr.repository.split('/')[1] ?? pr.repository;
    const repoId = `repo-${pr.repository.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    repoIdByName.set(pr.repository, repoId);

    addNode({
      id: repoId,
      ref: repoSlug,
      label: pr.repository,
      kind: 'repository',
      teamAffinity: 'software',
      department: 'Engineering',
      status: `${pr.filesChanged.length} files · PR #${pr.prNumber}`,
      blocker: pr.status === 'Hold Flagged',
      summary: `Git repository hosting PR #${pr.prNumber}: ${pr.title}`,
    });

    addNode({
      id: pr.id,
      ref: `PR #${pr.prNumber}`,
      label: `PR #${pr.prNumber} (${repoSlug})`,
      kind: 'pr',
      teamAffinity: 'software',
      department: 'Engineering',
      status: pr.status,
      blocker: pr.status === 'Hold Flagged',
      summary: pr.title,
    });
  }

  // Deployment Canary node (only when software PRs are permitted)
  if (pullRequests.length > 0 && filter !== 'business') {
    const pr284 = pullRequests.find((p) => p.prNumber === 284);
    addNode({
      id: 'deploy-auth-canary',
      ref: '10% Test Rollout',
      label: 'Auth v3 10% Rollout',
      kind: 'deployment',
      teamAffinity: 'software',
      department: 'DevOps',
      status: pr284?.environmentGates.canary10 === 'passed' ? 'Passed' : 'Gate Pending',
      blocker: pr284?.environmentGates.canary10 !== 'passed',
      summary: '10% staged rollout waiting on PR #284 checklist & Okta security key update.',
    });
  }

  // Key Jira / JSM issues
  const keyIssues = ['JSM-418', 'ENG-742', 'LEG-118', 'MKT-204'];
  for (const key of keyIssues) {
    const issue = issues.find((i) => i.key === key);
    if (issue) {
      const isBusiness =
        issue.department === 'Legal' ||
        issue.department === 'Sales' ||
        issue.department === 'Marketing' ||
        issue.department === 'HR' ||
        issue.department === 'Finance';
      addNode({
        id: `issue-${issue.key.toLowerCase()}`,
        ref: issue.key,
        label: `${issue.key} · ${issue.status}`,
        kind: 'issue',
        teamAffinity: isBusiness ? 'business' : 'software',
        department: issue.department,
        status: issue.status,
        blocker: issue.status !== 'Resolved' && (issue.priority === 'Critical' || issue.priority === 'High'),
        summary: issue.title,
      });
    }
  }

  // Previous Solutions retrieved from resolved historical Jira / JSM issues
  for (const solKey of ['JSM-312', 'AUTH-189']) {
    const resolvedIssue = issues.find(
      (i) => i.key === solKey && i.status === 'Resolved'
    );
    if (resolvedIssue) {
      addNode({
        id: `sol-${resolvedIssue.key.toLowerCase()}`,
        ref: `${resolvedIssue.key} Fix`,
        label: `${resolvedIssue.key} · Prior Fix`,
        kind: 'solution',
        teamAffinity: 'software',
        department: resolvedIssue.department,
        status: 'Previous Solution',
        summary:
          resolvedIssue.resolutionSummary ??
          `${resolvedIssue.title} (Resolved by ${resolvedIssue.assignee})`,
      });
    }
  }

  // Key Decisions
  for (const decCode of ['ADR-042', 'LEG-005', 'MKT-014']) {
    const dec = decisions.find((d) => d.code === decCode);
    if (dec) {
      addNode({
        id: `dec-${dec.code.toLowerCase()}`,
        ref: dec.code,
        label: `${dec.code} (${dec.status})`,
        kind: 'decision',
        teamAffinity: dec.code === 'ADR-042' ? 'shared' : 'business',
        department: dec.department,
        status: dec.status,
        summary: dec.title,
      });
    }
  }

  // Key Confluence Docs
  for (const docCode of ['KB-104', 'DB-209', 'SAL-KB-09', 'LEG-DPA-04']) {
    const doc = docs.find((d) => d.code === docCode);
    if (doc) {
      const isBusiness = doc.department === 'Sales' || doc.department === 'Legal' || doc.department === 'Marketing';
      addNode({
        id: `doc-${doc.code.toLowerCase()}`,
        ref: doc.code,
        label: `${doc.code} Playbook`,
        kind: 'doc',
        teamAffinity: isBusiness ? 'business' : 'software',
        department: doc.department,
        status: 'Verified',
        summary: doc.title,
      });
    }
  }

  // Business Deal / Compliance SLA
  const salSla = slas.find((s) => s.code === 'SAL-310') ?? slas[0];
  if (salSla) {
    addNode({
      id: 'sla-sal-310',
      ref: salSla.code,
      label: `${salSla.code} · ${salSla.remainingHours}h SLA`,
      kind: 'deal-sla',
      teamAffinity: 'business',
      department: salSla.department,
      status: salSla.status,
      blocker: salSla.status !== 'On Track',
      summary: salSla.title,
    });
  }

  const allEdges: TeamworkGraphEdge[] = [
    // Software SSO Chain: Issue -> Documentation -> Repository -> Developer -> Previous Solution
    { id: 'ge-19', sourceId: 'issue-jsm-418', targetId: 'doc-kb-104', relation: 'documented_in', label: 'documented in' },
    { id: 'ge-20', sourceId: 'doc-kb-104', targetId: 'repo-campus-auth-service-v3', relation: 'hosted_in', label: 'links repo' },
    { id: 'ge-21', sourceId: 'repo-campus-auth-service-v3', targetId: 'exp-meera', relation: 'maintained_by', label: 'maintained by' },
    { id: 'ge-22', sourceId: 'exp-meera', targetId: 'sol-jsm-312', relation: 'resolved_by_past_fix', label: 'resolved fix' },
    { id: 'ge-23', sourceId: 'exp-meera', targetId: 'sol-auth-189', relation: 'resolved_by_past_fix', label: 'resolved fix' },
    { id: 'ge-24', sourceId: 'pr-284', targetId: 'repo-campus-auth-service-v3', relation: 'hosted_in', label: 'in repository' },
    { id: 'ge-1', sourceId: 'exp-meera', targetId: 'doc-kb-104', relation: 'authored', label: 'authored' },
    { id: 'ge-3', sourceId: 'pr-284', targetId: 'issue-jsm-418', relation: 'resolves', label: 'fixes incident' },
    { id: 'ge-4', sourceId: 'pr-284', targetId: 'deploy-auth-canary', relation: 'blocks_deploy', label: 'gates canary' },

    // Software Database Chain: Issue -> Documentation -> Repository -> Developer -> Previous Solution / ADR
    { id: 'ge-25', sourceId: 'issue-eng-742', targetId: 'doc-db-209', relation: 'documented_in', label: 'documented in' },
    { id: 'ge-26', sourceId: 'doc-db-209', targetId: 'repo-campus-enrollment-ledger-api', relation: 'hosted_in', label: 'links repo' },
    { id: 'ge-27', sourceId: 'repo-campus-enrollment-ledger-api', targetId: 'exp-rohan', relation: 'maintained_by', label: 'maintained by' },
    { id: 'ge-28', sourceId: 'pr-291', targetId: 'repo-campus-enrollment-ledger-api', relation: 'hosted_in', label: 'in repository' },
    { id: 'ge-5', sourceId: 'exp-rohan', targetId: 'pr-291', relation: 'implements', label: 'authored' },
    { id: 'ge-6', sourceId: 'pr-291', targetId: 'issue-eng-742', relation: 'resolves', label: 'fixes pool' },
    { id: 'ge-7', sourceId: 'exp-rohan', targetId: 'dec-adr-042', relation: 'governed_by', label: 'authored ADR' },
    { id: 'ge-8', sourceId: 'pr-291', targetId: 'dec-adr-042', relation: 'governed_by', label: 'enforces' },

    // Cross-Team Compliance & Sales SLA Chain
    { id: 'ge-29', sourceId: 'issue-leg-118', targetId: 'doc-leg-dpa-04', relation: 'documented_in', label: 'documented in' },
    { id: 'ge-30', sourceId: 'doc-leg-dpa-04', targetId: 'repo-campus-enterprise-provisioning', relation: 'hosted_in', label: 'audits repo' },
    { id: 'ge-31', sourceId: 'pr-295', targetId: 'repo-campus-enterprise-provisioning', relation: 'hosted_in', label: 'in repository' },
    { id: 'ge-9', sourceId: 'pr-295', targetId: 'issue-leg-118', relation: 'requires_legal_sla', label: 'needs DPA check' },
    { id: 'ge-10', sourceId: 'issue-leg-118', targetId: 'sla-sal-310', relation: 'blocks_deploy', label: 'unblocks Q4 MSA' },
    { id: 'ge-11', sourceId: 'exp-shreya', targetId: 'issue-leg-118', relation: 'owns_handover', label: 'Legal owner' },
    { id: 'ge-12', sourceId: 'exp-karan', targetId: 'sla-sal-310', relation: 'owns_handover', label: 'Deal Desk lead' },
    { id: 'ge-13', sourceId: 'dec-leg-005', targetId: 'pr-295', relation: 'governed_by', label: 'governs tags' },
    { id: 'ge-18', sourceId: 'dec-leg-005', targetId: 'issue-leg-118', relation: 'governed_by', label: 'governs DPA SLA' },
    { id: 'ge-14', sourceId: 'exp-shreya', targetId: 'doc-leg-dpa-04', relation: 'authored', label: 'authored' },
    { id: 'ge-15', sourceId: 'exp-karan', targetId: 'doc-sal-kb-09', relation: 'authored', label: 'authored' },
    { id: 'ge-16', sourceId: 'exp-ananya', targetId: 'issue-mkt-204', relation: 'owns_handover', label: 'campaign lead' },
    { id: 'ge-17', sourceId: 'dec-mkt-014', targetId: 'issue-mkt-204', relation: 'governed_by', label: 'brand standard' },
  ];

  const q = searchQuery.trim().toLowerCase();
  const filteredNodes = nodes.filter((node) => {
    if (filter === 'software' && node.teamAffinity !== 'software' && node.teamAffinity !== 'shared') {
      return false;
    }
    if (filter === 'business' && node.teamAffinity !== 'business' && node.teamAffinity !== 'shared') {
      return false;
    }
    if (filter === 'blockers' && !node.blocker) {
      return false;
    }
    if (!q) return true;
    return (
      node.label.toLowerCase().includes(q) ||
      node.ref.toLowerCase().includes(q) ||
      node.department.toLowerCase().includes(q) ||
      node.summary.toLowerCase().includes(q)
    );
  });

  const visibleIds = new Set(filteredNodes.map((n) => n.id));
  const filteredEdges = allEdges.filter(
    (edge) => visibleIds.has(edge.sourceId) && visibleIds.has(edge.targetId)
  );

  return { nodes: filteredNodes, edges: filteredEdges };
}

export function findShortestGraphPath(
  nodes: TeamworkGraphNode[],
  edges: TeamworkGraphEdge[],
  sourceId: string,
  targetId: string
): { nodeIds: string[]; edgeLabels: string[] } | null {
  if (!sourceId || !targetId) return null;
  const allowed = new Set(nodes.map((n) => n.id));
  if (!allowed.has(sourceId) || !allowed.has(targetId)) return null;
  if (sourceId === targetId) return { nodeIds: [sourceId], edgeLabels: [] };

  const runBfs = (directedOnly: boolean): { nodeIds: string[]; edgeLabels: string[] } | null => {
    const adj = new Map<string, Array<{ nextId: string; label: string }>>();
    for (const edge of edges) {
      if (!allowed.has(edge.sourceId) || !allowed.has(edge.targetId)) continue;
      const fwd = adj.get(edge.sourceId) ?? [];
      fwd.push({ nextId: edge.targetId, label: edge.label });
      adj.set(edge.sourceId, fwd);

      if (!directedOnly) {
        const rev = adj.get(edge.targetId) ?? [];
        rev.push({ nextId: edge.sourceId, label: edge.label });
        adj.set(edge.targetId, rev);
      }
    }

    const queue: Array<{ id: string; nodeIds: string[]; edgeLabels: string[] }> = [
      { id: sourceId, nodeIds: [sourceId], edgeLabels: [] },
    ];
    const visited = new Set([sourceId]);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const neighbor of adj.get(curr.id) ?? []) {
        if (visited.has(neighbor.nextId)) continue;
        const nextNodeIds = [...curr.nodeIds, neighbor.nextId];
        const nextEdgeLabels = [...curr.edgeLabels, neighbor.label];
        if (neighbor.nextId === targetId) {
          return { nodeIds: nextNodeIds, edgeLabels: nextEdgeLabels };
        }
        visited.add(neighbor.nextId);
        queue.push({ id: neighbor.nextId, nodeIds: nextNodeIds, edgeLabels: nextEdgeLabels });
      }
    }

    return null;
  };

  return runBfs(true) ?? runBfs(false);
}

export function buildExecutiveBusinessBriefDraft(params: {
  authorName: string;
  teamFocus: TeamFocusMode;
  slas: BusinessSlaRecord[];
  issues: JiraIssue[];
  handovers: ContextBridgeHandover[];
  decisions: DecisionRecord[];
  pullRequests: BitbucketPullRequest[];
}): ExecutiveBriefDraft {
  const { authorName, teamFocus, slas, issues, handovers, decisions, pullRequests } = params;

  const atRiskSlas = slas.filter((s) => s.status !== 'On Track');
  const openTickets = issues.filter((i) => i.status !== 'Resolved');
  const blockedPrs = pullRequests.filter((p) => p.status === 'Hold Flagged');
  const validDecisions = decisions.filter((d) => d.status === 'Valid');

  return {
    id: `brief-${Date.now()}`,
    title:
      teamFocus === 'software'
        ? 'Weekly Engineering & Release Readiness Executive Brief'
        : teamFocus === 'business'
          ? 'Weekly Business Operations & Compliance Executive Brief (Sales · Legal · HR · Finance · Marketing)'
          : 'Unified Software & Business Operations Executive Brief',
    space: 'Executive Briefs & Runbooks',
    periodLabel: 'Week of Dec 07, 2026',
    teamFocus,
    author: authorName,
    highlights: [
      `${validDecisions.length} approved Architecture Decision records guiding teams (${validDecisions.slice(0, 3).map((d) => d.code).join(', ')}).`,
      `${slas.filter((s) => s.status === 'On Track').length}/${slas.length} operational SLA deadlines on track across Engineering & Operations.`,
      pullRequests.length > 0
        ? `${pullRequests.filter((p) => p.status === 'Ready to Deploy').length} Git PRs ready for release and ${openTickets.length} active incident/tracker items governed by approval rules.`
        : `${openTickets.length} active compliance & launch items tracked with human approval rules.`,
    ].join('\n'),
    slaSummary: slas
      .map(
        (sla) =>
          `• ${sla.code} (${sla.department} · ${sla.owner}): ${sla.status} — ${sla.remainingHours}h of ${sla.targetHours}h left (${sla.title})`
      )
      .join('\n'),
    blockersAndRisks: [
      ...atRiskSlas.map(
        (s) =>
          `• ${s.code} (${s.status}): ${s.title} — owner ${s.owner}${
            pullRequests.length > 0 && s.linkedPrNumber
              ? ` (linked to PR #${s.linkedPrNumber})`
              : ''
          }`
      ),
      ...blockedPrs.map(
        (pr) => `• PR #${pr.prNumber} (${pr.repository}): ${pr.riskFindings[0]?.summary ?? pr.status}`
      ),
      ...handovers
        .flatMap((h) => h.blockers.map((b) => `• ${h.projectKey} handover: ${b}`)),
    ].join('\n') || 'No active blockers reported.',
    decisionsAndApprovals: validDecisions
      .slice(0, 4)
      .map((d) => `• ${d.code} — ${d.title} (Approved by ${d.approver})`)
      .join('\n'),
    nextActions:
      pullRequests.length > 0
        ? [
            '1. Complete privacy export checks in PR #295 and confirm LEG-118 sign-off with Shreya Deshpande to unblock SAL-310.',
            '2. Finish Meera Nair review on PR #284 and confirm 10% test rollout for JSM-418.',
            '3. Keep the 2-week pre-launch DevOps and Support coordination window for Fall Admissions (MKT-204).',
          ].join('\n')
        : [
            '1. Confirm LEG-118 privacy addendum check with Shreya Deshpande to unblock SAL-310.',
            '2. Finalize Fall Admissions launch checklist and Support FAQ alignment (MKT-204).',
            '3. Track planned Continuum handover deadlines and Q4 Finance renewals.',
          ].join('\n'),
    status: 'Draft',
  };
}

export function formatExecutiveBriefMarkdown(draft: ExecutiveBriefDraft): string {
  return [
    `# ${draft.title}`,
    '',
    `- **Period:** ${draft.periodLabel}`,
    `- **Target Runbook Space:** ${draft.space}`,
    `- **Prepared By:** ${draft.author}`,
    `- **Team Scope:** ${draft.teamFocus.toUpperCase()}`,
    '',
    '## Executive Highlights',
    draft.highlights,
    '',
    '## Department SLA & Operational Health',
    draft.slaSummary,
    '',
    '## Active Blockers & Cross-Team Risks',
    draft.blockersAndRisks,
    '',
    '## Valid Decisions & Governance',
    draft.decisionsAndApprovals,
    '',
    '## Confirmed Next Actions',
    draft.nextActions,
    '',
  ].join('\n');
}
