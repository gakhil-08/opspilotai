import {
  extractPlainTextFromAdf,
  type AtlassianApiClient,
  type RawConfluencePage,
  type RawJiraIssue,
} from './jiraConfluenceClient.ts';
import { extractIssueMetadata, tokenizeText } from './issueIntelligence.ts';

export interface ExpertSearchQuery {
  topic: string;
  projectKey?: string;
  maxJiraIssues?: number;
  maxConfluencePages?: number;
  limit?: number;
}

export interface ExpertJiraEvidence {
  key: string;
  summary: string;
  projectKey: string;
  status: string;
  contributionRole: 'Resolved Assignee' | 'Active Assignee' | 'Commenter / Investigator';
  topicRelevance: number;
}

export interface ExpertConfluenceEvidence {
  id: string;
  title: string;
  spaceKey: string;
  updatedAt: string;
  contributionRole: 'Author' | 'Maintainer';
  webUrl: string;
}

export interface RankedExpertResult {
  accountId: string;
  displayName: string;
  score: number;
  interactionBreakdown: {
    resolvedJiraCount: number;
    investigatedJiraCount: number;
    projectJiraInteractions: number;
    confluencePagesAuthored: number;
    confluencePagesMaintained: number;
    totalInteractions: number;
  };
  projectsWorkedOn: string[];
  matchedTopics: string[];
  relevantJiraIssues: ExpertJiraEvidence[];
  relevantConfluencePages: ExpertConfluenceEvidence[];
  contextSummary: string;
  ownershipPolicy: 'knowledge-sharing-only';
}

export interface ForgeExpertConnectResult {
  query: {
    topic: string;
    projectKey: string | null;
  };
  scannedJiraCount: number;
  scannedConfluenceCount: number;
  experts: RankedExpertResult[];
  policyNote: string;
}

interface CandidateAccumulator {
  accountId: string;
  displayName: string;
  score: number;
  resolvedJiraCount: number;
  investigatedJiraCount: number;
  projectJiraInteractions: number;
  confluencePagesAuthored: number;
  confluencePagesMaintained: number;
  projects: Set<string>;
  matchedTopics: Set<string>;
  jiraEvidence: Map<string, ExpertJiraEvidence>;
  confluenceEvidence: Map<string, ExpertConfluenceEvidence>;
}

function getOrCreateCandidate(
  map: Map<string, CandidateAccumulator>,
  accountId: string,
  displayName: string
): CandidateAccumulator {
  const existing = map.get(accountId);
  if (existing) return existing;
  const created: CandidateAccumulator = {
    accountId,
    displayName,
    score: 0,
    resolvedJiraCount: 0,
    investigatedJiraCount: 0,
    projectJiraInteractions: 0,
    confluencePagesAuthored: 0,
    confluencePagesMaintained: 0,
    projects: new Set<string>(),
    matchedTopics: new Set<string>(),
    jiraEvidence: new Map<string, ExpertJiraEvidence>(),
    confluenceEvidence: new Map<string, ExpertConfluenceEvidence>(),
  };
  map.set(accountId, created);
  return created;
}

function computeTopicHitRatio(topicTokens: string[], text: string): {
  ratio: number;
  hits: string[];
} {
  if (topicTokens.length === 0) return { ratio: 0.5, hits: [] };
  const docTokens = new Set(tokenizeText(text));
  const hits = topicTokens.filter((t) => docTokens.has(t));
  return {
    ratio: hits.length / topicTokens.length,
    hits,
  };
}

function sanitizeQueryClause(value: string): string {
  return value.replace(/["\\]/g, ' ').trim();
}

/**
 * Core Forge ExpertConnect utility:
 * 1. Scans accessible Jira ticket histories (`asUser().requestJira`) for project
 *    and topic interactions (resolved assignees, active assignees, and commenters).
 * 2. Scans accessible Confluence pages (`asUser().requestConfluence`) for authorship
 *    and maintenance history on the same technical/business topic.
 * 3. Ranks colleagues by weighted interaction frequency + topic relevance and returns
 *    transparent supporting context while preserving original ticket ownership.
 */
export async function searchExperts(
  client: AtlassianApiClient,
  query: ExpertSearchQuery
): Promise<ForgeExpertConnectResult> {
  const topic = query.topic.trim();
  const projectKey = query.projectKey?.trim().toUpperCase() || null;
  const maxJiraIssues = query.maxJiraIssues ?? 60;
  const maxConfluencePages = query.maxConfluencePages ?? 30;
  const limit = query.limit ?? 8;

  const topicTokens = tokenizeText(topic);

  // Build user-permission-scoped JQL & CQL queries
  const jqlClauses: string[] = [];
  if (projectKey) {
    jqlClauses.push(`project = "${sanitizeQueryClause(projectKey)}"`);
  }
  if (topic) {
    jqlClauses.push(`text ~ "${sanitizeQueryClause(topic)}"`);
  }
  const jql =
    jqlClauses.length > 0
      ? `${jqlClauses.join(' AND ')} ORDER BY updated DESC`
      : 'ORDER BY updated DESC';

  const cqlClauses: string[] = ['type = "page"'];
  if (topic) {
    cqlClauses.push(`text ~ "${sanitizeQueryClause(topic)}"`);
  }
  const cql = `${cqlClauses.join(' AND ')} ORDER BY lastmodified DESC`;

  const [rawIssues, rawPages]: [RawJiraIssue[], RawConfluencePage[]] = await Promise.all([
    client.searchJiraIssues(jql, maxJiraIssues),
    client.searchConfluenceContent(cql, maxConfluencePages),
  ]);

  const candidates = new Map<string, CandidateAccumulator>();

  // 1. Score Jira ticket interaction frequency & resolution ownership
  for (const rawIssue of rawIssues) {
    const meta = extractIssueMetadata(rawIssue);
    const searchable = `${meta.summary} ${meta.descriptionText} ${meta.labels.join(' ')} ${meta.components.join(' ')} ${meta.projectKey}`;
    const { ratio: topicRatio, hits } = computeTopicHitRatio(topicTokens, searchable);
    const matchesProject = Boolean(projectKey && meta.projectKey.toUpperCase() === projectKey);

    // Skip unrelated items when a specific topic or project was requested
    if (topicTokens.length > 0 && topicRatio === 0 && !matchesProject) {
      continue;
    }

    const relevanceMultiplier = Math.max(0.35, topicRatio + (matchesProject ? 0.35 : 0));

    if (meta.assigneeAccountId && meta.assigneeName) {
      const candidate = getOrCreateCandidate(
        candidates,
        meta.assigneeAccountId,
        meta.assigneeName
      );
      candidate.projects.add(meta.projectKey);
      for (const hit of hits) candidate.matchedTopics.add(hit);
      if (matchesProject) candidate.projectJiraInteractions += 1;

      if (meta.isResolved) {
        candidate.resolvedJiraCount += 1;
        candidate.score += 3.2 * relevanceMultiplier;
      } else {
        candidate.investigatedJiraCount += 1;
        candidate.score += 1.6 * relevanceMultiplier;
      }

      candidate.jiraEvidence.set(meta.key, {
        key: meta.key,
        summary: meta.summary,
        projectKey: meta.projectKey,
        status: meta.status,
        contributionRole: meta.isResolved ? 'Resolved Assignee' : 'Active Assignee',
        topicRelevance: Number(topicRatio.toFixed(2)),
      });
    }

    for (const commenter of meta.commentAuthors) {
      if (commenter.accountId === meta.assigneeAccountId) continue;
      const candidate = getOrCreateCandidate(
        candidates,
        commenter.accountId,
        commenter.displayName
      );
      candidate.projects.add(meta.projectKey);
      for (const hit of hits) candidate.matchedTopics.add(hit);
      if (matchesProject) candidate.projectJiraInteractions += 1;
      candidate.investigatedJiraCount += 1;
      candidate.score += 1.25 * relevanceMultiplier;

      if (!candidate.jiraEvidence.has(meta.key)) {
        candidate.jiraEvidence.set(meta.key, {
          key: meta.key,
          summary: meta.summary,
          projectKey: meta.projectKey,
          status: meta.status,
          contributionRole: 'Commenter / Investigator',
          topicRelevance: Number(topicRatio.toFixed(2)),
        });
      }
    }
  }

  // 2. Score Confluence page authorship & maintenance frequency
  for (const page of rawPages) {
    const bodyText = extractPlainTextFromAdf(page.body?.storage?.value ?? '');
    const searchable = `${page.title} ${page.excerpt ?? ''} ${bodyText} ${page.space?.key ?? ''} ${page.space?.name ?? ''}`;
    const { ratio: topicRatio, hits } = computeTopicHitRatio(topicTokens, searchable);

    if (topicTokens.length > 0 && topicRatio === 0) {
      continue;
    }

    const relevanceMultiplier = Math.max(0.4, topicRatio + 0.25);
    const spaceKey = page.space?.key ?? 'DOCS';
    const updatedAt =
      page.history?.lastUpdated?.when ?? page.version?.when ?? page.history?.createdDate ?? '';
    const webUrl = page._links?.webui ?? `/wiki/spaces/${spaceKey}/pages/${page.id}`;

    const creator = page.history?.createdBy ?? page.version?.by;
    if (creator?.accountId) {
      const candidate = getOrCreateCandidate(
        candidates,
        creator.accountId,
        creator.displayName
      );
      candidate.confluencePagesAuthored += 1;
      candidate.score += 2.8 * relevanceMultiplier;
      for (const hit of hits) candidate.matchedTopics.add(hit);

      candidate.confluenceEvidence.set(page.id, {
        id: page.id,
        title: page.title,
        spaceKey,
        updatedAt,
        contributionRole: 'Author',
        webUrl,
      });
    }

    const updater = page.history?.lastUpdated?.by ?? page.version?.by;
    if (updater?.accountId && updater.accountId !== creator?.accountId) {
      const candidate = getOrCreateCandidate(
        candidates,
        updater.accountId,
        updater.displayName
      );
      candidate.confluencePagesMaintained += 1;
      candidate.score += 1.5 * relevanceMultiplier;
      for (const hit of hits) candidate.matchedTopics.add(hit);

      if (!candidate.confluenceEvidence.has(page.id)) {
        candidate.confluenceEvidence.set(page.id, {
          id: page.id,
          title: page.title,
          spaceKey,
          updatedAt,
          contributionRole: 'Maintainer',
          webUrl,
        });
      }
    }
  }

  // 3. Produce ranked experts with transparent context summaries
  const ranked: RankedExpertResult[] = Array.from(candidates.values())
    .map((c) => {
      const totalInteractions =
        c.resolvedJiraCount +
        c.investigatedJiraCount +
        c.confluencePagesAuthored +
        c.confluencePagesMaintained;

      const relevantJiraIssues = Array.from(c.jiraEvidence.values())
        .sort((a, b) => b.topicRelevance - a.topicRelevance)
        .slice(0, 4);
      const relevantConfluencePages = Array.from(c.confluenceEvidence.values()).slice(0, 3);
      const projectsWorkedOn = Array.from(c.projects);
      const matchedTopics = Array.from(c.matchedTopics).slice(0, 6);

      const summaryParts: string[] = [];
      if (c.resolvedJiraCount > 0) {
        summaryParts.push(
          `resolved ${c.resolvedJiraCount} related Jira ticket${c.resolvedJiraCount === 1 ? '' : 's'}`
        );
      }
      if (c.investigatedJiraCount > 0) {
        summaryParts.push(
          `contributed to ${c.investigatedJiraCount} investigation${c.investigatedJiraCount === 1 ? '' : 's'}`
        );
      }
      if (c.confluencePagesAuthored + c.confluencePagesMaintained > 0) {
        const docCount = c.confluencePagesAuthored + c.confluencePagesMaintained;
        summaryParts.push(
          `authored/maintained ${docCount} Confluence guide${docCount === 1 ? '' : 's'}`
        );
      }

      return {
        accountId: c.accountId,
        displayName: c.displayName,
        score: Number(c.score.toFixed(2)),
        interactionBreakdown: {
          resolvedJiraCount: c.resolvedJiraCount,
          investigatedJiraCount: c.investigatedJiraCount,
          projectJiraInteractions: c.projectJiraInteractions,
          confluencePagesAuthored: c.confluencePagesAuthored,
          confluencePagesMaintained: c.confluencePagesMaintained,
          totalInteractions,
        },
        projectsWorkedOn,
        matchedTopics,
        relevantJiraIssues,
        relevantConfluencePages,
        contextSummary:
          summaryParts.length > 0
            ? `${c.displayName} ${summaryParts.join(', ')}.`
            : `${c.displayName} has related activity in ${projectsWorkedOn.join(', ') || 'Atlassian workspace'}.`,
        ownershipPolicy: 'knowledge-sharing-only' as const,
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.interactionBreakdown.totalInteractions - a.interactionBreakdown.totalInteractions;
    })
    .slice(0, limit);

  return {
    query: {
      topic,
      projectKey,
    },
    scannedJiraCount: rawIssues.length,
    scannedConfluenceCount: rawPages.length,
    experts: ranked,
    policyNote:
      'KnowLink identifies experienced teammates for advice and collaboration only; ticket ownership stays with the original assignee.',
  };
}
