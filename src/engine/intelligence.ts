import type {
  BitbucketPullRequest,
  ColleagueExpert,
  ContextBridgeHandover,
  DecisionRecord,
  Department,
  ExpertMatch,
  IssueIntelligenceAnalysis,
  JiraIssue,
  KnowledgeCaptureDraft,
  KnowledgeDocument,
  KnowledgeFlowResult,
  RelatedIssueMatch,
  TeamCategory,
  TeamworkGraphIssueContext,
} from '../types/campuspilot';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'after',
  'into',
  'when',
  'what',
  'why',
  'how',
  'are',
  'was',
  'were',
  'have',
  'has',
  'been',
  'cannot',
  'about',
  'over',
  'under',
  'our',
  'your',
  'their',
  'they',
  'issue',
  'ticket',
  'show',
  'find',
  'me',
  'all',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token));
}

export function computeTokenSimilarity(aTokens: string[], bTokens: string[]): number {
  if (aTokens.length === 0 || bTokens.length === 0) return 0;
  const setA = new Set(aTokens);
  const setB = new Set(bTokens);
  let overlap = 0;
  for (const token of setA) {
    if (setB.has(token)) overlap += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : overlap / union;
}

export function formatFreshness(freshnessDays: number): string {
  if (freshnessDays <= 1) return 'Updated today';
  if (freshnessDays <= 7) return `Updated ${freshnessDays}d ago`;
  if (freshnessDays <= 30) return `Updated ${Math.round(freshnessDays / 7)}w ago`;
  return `Updated ${Math.round(freshnessDays / 30)}mo ago — review recommended`;
}

export function hasDepartmentAccess(
  allowedDepartments: Department[],
  permittedDepartments: Department[]
): boolean {
  if (allowedDepartments.length === 0) return true;
  return allowedDepartments.some((dept) => permittedDepartments.includes(dept));
}

/**
 * Separates historical Jira / JSM issues into exact duplicates vs similar issues
 * without mutating ticket ownership or closing tickets automatically.
 */
export function classifyRelatedIssues(
  incoming: JiraIssue,
  historicalIssues: JiraIssue[],
  permittedDepartments: Department[]
): { exactDuplicates: RelatedIssueMatch[]; similarIssues: RelatedIssueMatch[] } {
  const incomingTitleTokens = tokenize(incoming.title);
  const incomingBodyTokens = tokenize(
    `${incoming.title} ${incoming.description} ${incoming.symptoms.join(' ')} ${incoming.tags.join(' ')}`
  );
  const incomingSymptoms = new Set(incoming.symptoms.map((s) => s.toLowerCase().trim()));

  const exactDuplicates: RelatedIssueMatch[] = [];
  const similarIssues: RelatedIssueMatch[] = [];

  for (const candidate of historicalIssues) {
    if (candidate.id === incoming.id || candidate.key === incoming.key) continue;
    if (!hasDepartmentAccess(candidate.allowedDepartments, permittedDepartments)) continue;

    const candTitleTokens = tokenize(candidate.title);
    const candBodyTokens = tokenize(
      `${candidate.title} ${candidate.description} ${candidate.symptoms.join(' ')} ${candidate.tags.join(' ')}`
    );

    const titleSim = computeTokenSimilarity(incomingTitleTokens, candTitleTokens);
    const bodySim = computeTokenSimilarity(incomingBodyTokens, candBodyTokens);

    let sharedSymptoms = 0;
    for (const sym of candidate.symptoms) {
      if (incomingSymptoms.has(sym.toLowerCase().trim())) {
        sharedSymptoms += 1;
      }
    }
    const symptomRatio =
      incomingSymptoms.size > 0 && candidate.symptoms.length > 0
        ? sharedSymptoms / Math.max(incomingSymptoms.size, candidate.symptoms.length)
        : 0;

    const combinedScore = Math.min(
      0.99,
      Number((titleSim * 0.45 + bodySim * 0.35 + symptomRatio * 0.35).toFixed(2))
    );

    if (titleSim >= 0.6 || symptomRatio >= 0.75 || combinedScore >= 0.62) {
      exactDuplicates.push({
        issue: candidate,
        matchType: 'exact-duplicate',
        score: Math.max(combinedScore, 0.78),
        reason:
          sharedSymptoms > 0
            ? `Matches ${sharedSymptoms} exact symptom signatures and title scope`
            : 'Near-identical problem statement and reproduction path',
      });
    } else if (combinedScore >= 0.16 || sharedSymptoms >= 1) {
      similarIssues.push({
        issue: candidate,
        matchType: 'similar',
        score: Math.max(combinedScore, 0.34),
        reason:
          sharedSymptoms > 0
            ? `Shares ${sharedSymptoms} underlying symptom or service component`
            : 'Overlapping domain keywords and remediation context',
      });
    }
  }

  exactDuplicates.sort((a, b) => b.score - a.score);
  similarIssues.sort((a, b) => b.score - a.score);

  return { exactDuplicates, similarIssues };
}

/**
 * ExpertConnect: discovers colleagues with relevant experience while explicitly
 * preserving the original ticket owner (never an automatic task-transfer system).
 */
export function findMatchingExperts(
  query: string,
  experts: ColleagueExpert[],
  options?: { teamCategory?: TeamCategory | 'all'; relatedIssueKeys?: string[] }
): ExpertMatch[] {
  const queryTokens = tokenize(query);
  const relatedKeySet = new Set((options?.relatedIssueKeys ?? []).map((k) => k.toUpperCase()));
  const matches: ExpertMatch[] = [];

  for (const expert of experts) {
    if (options?.teamCategory && options.teamCategory !== 'all') {
      if (expert.teamCategory !== options.teamCategory) continue;
    }

    const signals: string[] = [];
    let score = 0;

    const resolvedOverlap = expert.resolvedIssueKeys.filter((k) =>
      relatedKeySet.has(k.toUpperCase())
    );
    if (resolvedOverlap.length > 0) {
      score += 0.55 + Math.min(0.2, resolvedOverlap.length * 0.08);
      signals.push(`Resolved ${resolvedOverlap.join(', ')}`);
    }

    const expertiseTokens = tokenize(
      `${expert.expertiseAreas.join(' ')} ${expert.contributionsSummary} ${expert.recentResolutionHighlight} ${expert.role} ${expert.department}`
    );

    if (queryTokens.length === 0) {
      score = Math.max(score, 0.5);
      signals.push(`${expert.department} · ${expert.resolvedIssueKeys.length} resolved issues`);
    } else {
      let keywordHits = 0;
      const matchedAreas: string[] = [];
      for (const area of expert.expertiseAreas) {
        const areaTokens = tokenize(area);
        if (areaTokens.some((t) => queryTokens.includes(t))) {
          matchedAreas.push(area);
        }
      }
      for (const token of queryTokens) {
        if (expertiseTokens.includes(token)) keywordHits += 1;
      }
      if (keywordHits > 0) {
        score += Math.min(0.45, (keywordHits / queryTokens.length) * 0.45);
      }
      if (matchedAreas.length > 0) {
        score += 0.2;
        signals.push(`Experience in ${matchedAreas.slice(0, 2).join(', ')}`);
      }
      if (expert.authoredDocIds.length > 0 && keywordHits > 0) {
        signals.push(`Authored ${expert.authoredDocIds.length} runbook(s)`);
      }
    }

    if (score >= 0.18 || queryTokens.length === 0) {
      matches.push({
        expert,
        relevanceScore: Math.min(0.99, Number(score.toFixed(2))),
        matchedSignals:
          signals.length > 0
            ? signals
            : [`${expert.department} contributor (${expert.resolvedIssueKeys.length} tickets)`],
        preservesOriginalOwner: true,
      });
    }
  }

  return matches.sort((a, b) => b.relevanceScore - a.relevanceScore);
}

export function buildIssueTeamworkGraphContext(params: {
  ticket: JiraIssue;
  exactDuplicates: RelatedIssueMatch[];
  similarIssues: RelatedIssueMatch[];
  allIssues: JiraIssue[];
  relatedDocs: KnowledgeDocument[];
  recommendedExperts: ExpertMatch[];
  experts: ColleagueExpert[];
  permittedDepartments: Department[];
  pullRequests?: BitbucketPullRequest[];
}): TeamworkGraphIssueContext {
  const {
    ticket,
    exactDuplicates,
    similarIssues,
    allIssues,
    relatedDocs,
    recommendedExperts,
    experts,
    permittedDepartments,
    pullRequests = [],
  } = params;

  const connectedMap = new Map<string, JiraIssue>();
  for (const match of [...exactDuplicates, ...similarIssues]) {
    if (match.issue.key !== ticket.key) {
      connectedMap.set(match.issue.key, match.issue);
    }
  }

  const candidateIssueKeys = new Set<string>([ticket.key, ...connectedMap.keys()]);
  const relatedDocCodes = new Set<string>(relatedDocs.map((d) => d.code.toUpperCase()));

  const matchedPrs = pullRequests.filter((pr) => {
    const sharesIssue = pr.linkedIssueKeys.some((k) => candidateIssueKeys.has(k));
    const sharesDoc = pr.linkedDocCodes.some((c) => relatedDocCodes.has(c.toUpperCase()));
    return sharesIssue || sharesDoc;
  });

  // Also include any Jira issues explicitly linked by those matched PRs (within permitted departments)
  for (const pr of matchedPrs) {
    for (const linkedKey of pr.linkedIssueKeys) {
      if (linkedKey === ticket.key || connectedMap.has(linkedKey)) continue;
      const found = allIssues.find(
        (issue) =>
          issue.key === linkedKey &&
          hasDepartmentAccess(issue.allowedDepartments, permittedDepartments)
      );
      if (found) {
        connectedMap.set(found.key, found);
      }
    }
  }

  const connectedJiraIssues = Array.from(connectedMap.values());
  const relatedServiceRequests = connectedJiraIssues.filter(
    (issue) =>
      issue.product === 'Jira Service Management' ||
      issue.product === 'Ops Service Desk'
  );

  // Associated developers retrieved from recommended experts, issue assignees, and matched PR authors
  const devMap = new Map<
    string,
    { name: string; role: string; expertId?: string; signal: string }
  >();
  for (const match of recommendedExperts) {
    devMap.set(match.expert.name.toLowerCase(), {
      name: match.expert.name,
      role: match.expert.role,
      expertId: match.expert.id,
      signal: match.matchedSignals[0] ?? `${match.expert.department} expert`,
    });
  }
  for (const issue of [ticket, ...connectedJiraIssues]) {
    const name = issue.assignee?.trim();
    if (!name || devMap.has(name.toLowerCase())) continue;
    const known = experts.find((e) => e.name.toLowerCase() === name.toLowerCase());
    if (known) {
      devMap.set(name.toLowerCase(), {
        name: known.name,
        role: known.role,
        expertId: known.id,
        signal: `Assigned to ${issue.key}`,
      });
    }
  }
  for (const pr of matchedPrs) {
    const author = pr.author?.trim();
    if (!author || devMap.has(author.toLowerCase())) continue;
    const known = experts.find((e) => e.name.toLowerCase() === author.toLowerCase());
    devMap.set(author.toLowerCase(), {
      name: known?.name ?? author,
      role: known?.role ?? 'Pull Request Author',
      expertId: known?.id,
      signal: `Authored PR #${pr.prNumber}`,
    });
  }

  const repoMap = new Map<string, { repository: string; prNumbers: number[]; prIds: string[] }>();
  for (const pr of matchedPrs) {
    const existing = repoMap.get(pr.repository);
    if (existing) {
      if (!existing.prNumbers.includes(pr.prNumber)) existing.prNumbers.push(pr.prNumber);
      if (!existing.prIds.includes(pr.id)) existing.prIds.push(pr.id);
    } else {
      repoMap.set(pr.repository, {
        repository: pr.repository,
        prNumbers: [pr.prNumber],
        prIds: [pr.id],
      });
    }
  }

  return {
    relatedServiceRequests,
    connectedJiraIssues,
    relevantConfluenceDocs: relatedDocs,
    associatedDevelopers: Array.from(devMap.values()),
    relatedRepositories: Array.from(repoMap.values()),
  };
}

export function analyzeIssueIntelligence(
  ticket: JiraIssue,
  allIssues: JiraIssue[],
  docs: KnowledgeDocument[],
  experts: ColleagueExpert[],
  permittedDepartments: Department[],
  pullRequests: BitbucketPullRequest[] = []
): IssueIntelligenceAnalysis {
  const { exactDuplicates, similarIssues } = classifyRelatedIssues(
    ticket,
    allIssues,
    permittedDepartments
  );

  const relatedKeys = [
    ...exactDuplicates.map((m) => m.issue.key),
    ...similarIssues.map((m) => m.issue.key),
  ];

  const ticketTokens = tokenize(
    `${ticket.title} ${ticket.description} ${ticket.symptoms.join(' ')} ${ticket.tags.join(' ')}`
  );

  const relatedDocs = docs
    .filter((doc) => hasDepartmentAccess(doc.allowedDepartments, permittedDepartments))
    .map((doc) => {
      const explicitLink =
        ticket.linkedDocIds.includes(doc.id) ||
        exactDuplicates.some((d) => d.issue.linkedDocIds.includes(doc.id)) ||
        similarIssues.some((s) => s.issue.linkedDocIds.includes(doc.id));
      const docTokens = tokenize(`${doc.title} ${doc.summary} ${doc.tags.join(' ')}`);
      const sim = computeTokenSimilarity(ticketTokens, docTokens);
      return { doc, score: explicitLink ? Math.max(sim, 0.85) : sim };
    })
    .filter((entry) => entry.score >= 0.14)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((entry) => entry.doc);

  const recommendedExperts = findMatchingExperts(
    `${ticket.title} ${ticket.description} ${ticket.tags.join(' ')}`,
    experts,
    { relatedIssueKeys: relatedKeys }
  ).slice(0, 3);

  const teamworkGraphContext = buildIssueTeamworkGraphContext({
    ticket,
    exactDuplicates,
    similarIssues,
    allIssues,
    relatedDocs,
    recommendedExperts,
    experts,
    permittedDepartments,
    pullRequests,
  });

  const resolvedMatches = [...exactDuplicates, ...similarIssues].filter(
    (m) => m.issue.status === 'Resolved' && m.issue.troubleshootingSteps?.length
  );

  const recommendedSteps: string[] = [];
  for (const match of resolvedMatches.slice(0, 2)) {
    for (const step of match.issue.troubleshootingSteps ?? []) {
      if (!recommendedSteps.includes(step)) {
        recommendedSteps.push(step);
      }
    }
  }
  if (recommendedSteps.length === 0) {
    recommendedSteps.push(
      'Check recent setup changes and save reproduction steps before escalating.',
      'Check linked runbooks and ask matched teammates via Expert Connect.'
    );
  }

  const totalMatches = exactDuplicates.length + similarIssues.length;
  const recurringPattern =
    totalMatches >= 2
      ? `Recurring pattern detected (${exactDuplicates.length} exact duplicate, ${similarIssues.length} related historical incidents).`
      : exactDuplicates.length === 1
        ? `Exact historical match found in ${exactDuplicates[0].issue.key}.`
        : null;

  return {
    ticket,
    exactDuplicates,
    similarIssues,
    recurringPattern,
    recommendedSteps: recommendedSteps.slice(0, 4),
    relatedDocs,
    recommendedExperts,
    teamworkGraphContext,
    confirmationRequiredNote: `Human confirmation required: Ops Pilot AI will not close, transition, or reassign ${ticket.key} without explicit owner approval.`,
  };
}

/**
 * KnowledgeFlow: Permission-aware, freshness-scored retrieval across Confluence,
 * Jira, and Decision Memory with explicit source attribution and relevance reasons.
 */
export function searchKnowledgeFlow(
  query: string,
  docs: KnowledgeDocument[],
  decisions: DecisionRecord[],
  issues: JiraIssue[],
  permittedDepartments: Department[]
): KnowledgeFlowResult[] {
  const queryTokens = tokenize(query);
  const results: KnowledgeFlowResult[] = [];

  for (const doc of docs) {
    if (!hasDepartmentAccess(doc.allowedDepartments, permittedDepartments)) continue;
    const tokens = tokenize(
      `${doc.title} ${doc.summary} ${doc.tags.join(' ')} ${doc.content.problemOrObjective} ${doc.content.actionsTaken}`
    );
    const hits = queryTokens.filter((t) => tokens.includes(t));
    const score =
      queryTokens.length === 0
        ? Math.max(0.4, 0.9 - doc.freshnessDays * 0.005)
        : hits.length / queryTokens.length;

    if (queryTokens.length === 0 || hits.length > 0) {
      results.push({
        id: `kf-doc-${doc.id}`,
        title: doc.title,
        sourceType: doc.source,
        sourceRef: `${doc.code} · ${doc.space}`,
        summary: doc.summary,
        relevanceExplanation:
          hits.length > 0
            ? `Matches ${hits.slice(0, 3).join(', ')} in ${doc.space} documentation`
            : `Recently verified ${doc.department} knowledge guide`,
        freshnessLabel: formatFreshness(doc.freshnessDays),
        accessVerifiedLabel: `Access verified (${doc.department})`,
        score: Number((score + (doc.freshnessDays <= 14 ? 0.12 : 0)).toFixed(2)),
      });
    }
  }

  for (const decision of decisions) {
    if (!hasDepartmentAccess(decision.allowedDepartments, permittedDepartments)) continue;
    const tokens = tokenize(
      `${decision.code} ${decision.title} ${decision.decisionSummary} ${decision.rationale} ${decision.tags.join(' ')}`
    );
    const hits = queryTokens.filter((t) => tokens.includes(t));
    const score =
      queryTokens.length === 0 ? 0.65 : hits.length / queryTokens.length;

    if (queryTokens.length === 0 || hits.length > 0) {
      results.push({
        id: `kf-dec-${decision.id}`,
        title: `${decision.code}: ${decision.title}`,
        sourceType: 'Decision Memory',
        sourceRef: `${decision.code} · Approved by ${decision.approver}`,
        summary: `${decision.decisionSummary} Why: ${decision.rationale}`,
        relevanceExplanation:
          hits.length > 0
            ? `Saved ${decision.status.toLowerCase()} decision matching ${hits.slice(0, 3).join(', ')}`
            : `Active decision for ${decision.affectedScope}`,
        freshnessLabel: `Decided ${decision.decidedAt} · ${decision.status}`,
        accessVerifiedLabel: `Access verified (${decision.department})`,
        score: Number((score + (decision.status === 'Valid' ? 0.15 : -0.1)).toFixed(2)),
      });
    }
  }

  for (const issue of issues) {
    if (!hasDepartmentAccess(issue.allowedDepartments, permittedDepartments)) continue;
    if (issue.status !== 'Resolved' || !issue.resolutionSummary) continue;
    const tokens = tokenize(
      `${issue.key} ${issue.title} ${issue.description} ${issue.resolutionSummary} ${issue.tags.join(' ')}`
    );
    const hits = queryTokens.filter((t) => tokens.includes(t));
    const score =
      queryTokens.length === 0 ? 0.55 : hits.length / queryTokens.length;

    if (queryTokens.length === 0 || hits.length > 0) {
      results.push({
        id: `kf-issue-${issue.id}`,
        title: `${issue.key}: ${issue.title}`,
        sourceType: 'Ops Tracker',
        sourceRef: `${issue.key} · ${issue.product}`,
        summary: issue.resolutionSummary,
        relevanceExplanation:
          hits.length > 0
            ? `Resolved historical incident matching ${hits.slice(0, 3).join(', ')}`
            : `Previously resolved ${issue.department} incident`,
        freshnessLabel: issue.resolvedAt ? `Resolved ${issue.resolvedAt}` : `Created ${issue.createdAt}`,
        accessVerifiedLabel: `Access verified (${issue.department})`,
        score: Number(score.toFixed(2)),
      });
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, 8);
}

export function filterDecisions(
  decisions: DecisionRecord[],
  query: string,
  statusFilter: 'All' | 'Valid' | 'Superseded',
  permittedDepartments: Department[]
): DecisionRecord[] {
  const q = query.trim().toLowerCase();
  return decisions.filter((d) => {
    if (!hasDepartmentAccess(d.allowedDepartments, permittedDepartments)) return false;
    if (statusFilter !== 'All' && d.status !== statusFilter) return false;
    if (!q) return true;
    const haystack = `${d.code} ${d.title} ${d.decisionSummary} ${d.rationale} ${d.approver} ${d.affectedScope} ${d.tags.join(' ')}`.toLowerCase();
    return haystack.includes(q);
  });
}

export function supersedeDecision(
  decisions: DecisionRecord[],
  targetId: string,
  newCode: string,
  reason: string
): DecisionRecord[] {
  return decisions.map((d) =>
    d.id === targetId
      ? {
          ...d,
          status: 'Superseded',
          supersededByCode: newCode,
          supersedeReason: reason,
        }
      : d
  );
}

export function computeHandoverReadiness(handover: ContextBridgeHandover): {
  completedCount: number;
  totalCount: number;
  percent: number;
  hasOpenBlockers: boolean;
} {
  const totalCount = handover.pendingItems.length;
  const completedCount = handover.pendingItems.filter((item) => item.completed).length;
  const percent = totalCount === 0 ? 100 : Math.round((completedCount / totalCount) * 100);
  return {
    completedCount,
    totalCount,
    percent,
    hasOpenBlockers: handover.blockers.length > 0,
  };
}

export function buildKnowledgeCaptureDraft(
  issue: JiraIssue,
  author: string,
  extraNotes?: string
): KnowledgeCaptureDraft {
  const stepsText =
    issue.troubleshootingSteps && issue.troubleshootingSteps.length > 0
      ? issue.troubleshootingSteps.map((step, idx) => `${idx + 1}. ${step}`).join('\n')
      : '1. Reproduced issue in staging.\n2. Applied configuration fix and verified employee access.';

  return {
    id: `draft-${issue.key.toLowerCase()}-${Date.now()}`,
    sourceIssueKey: issue.key,
    title: `${issue.title} — Resolution Runbook`,
    space: `${issue.department} Knowledge Base`,
    department: issue.department,
    author,
    problemOrObjective: `${issue.key}: ${issue.description}`,
    investigation: `Identified root cause across ${issue.tags.join(', ')} with symptoms: ${issue.symptoms.join('; ')}.`,
    actionsTaken: extraNotes ? `${stepsText}\n\nAdditional verification: ${extraNotes}` : stepsText,
    outcome:
      issue.resolutionSummary ??
      `Confirmed resolution with reporter (${issue.reporter}) and verified no regressions across related services.`,
    importantDecisions:
      issue.linkedDecisionIds.length > 0
        ? `Aligned with documented decision(s): ${issue.linkedDecisionIds.join(', ')}.`
        : 'Followed standard incident remediation protocol; no architectural change required.',
    lessonsLearned:
      'Add a quick pre-release check to prevent this issue again and link this runbook to future Incident Response Agent matches.',
    references: [issue.key, ...issue.linkedDocIds, ...issue.linkedDecisionIds],
    status: 'Draft',
  };
}
