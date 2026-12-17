import {
  extractPlainTextFromAdf,
  type AtlassianApiClient,
  type RawJiraIssue,
} from './jiraConfluenceClient.ts';

export interface ExtractedIssueMetadata {
  key: string;
  projectKey: string;
  summary: string;
  descriptionText: string;
  status: string;
  priority: string;
  issueType: string;
  labels: string[];
  components: string[];
  assigneeAccountId: string | null;
  assigneeName: string | null;
  reporterName: string | null;
  isResolved: boolean;
  resolutionName: string | null;
  resolutionNotes: string | null;
  createdAt: string;
  updatedAt: string;
  commentAuthors: Array<{ accountId: string; displayName: string }>;
}

export interface IncomingIssuePayload {
  issueKey?: string;
  summary?: string;
  description?: string;
  projectKey?: string;
  labels?: string[];
  components?: string[];
}

export interface HistoricalTicketMatch {
  issue: ExtractedIssueMetadata;
  classification: 'exact-duplicate' | 'similar';
  vectorCosineSimilarity: number;
  metadataOverlapScore: number;
  combinedScore: number;
  matchedTerms: string[];
  sharedComponents: string[];
  sharedLabels: string[];
  reason: string;
}

import { searchExperts } from './expertConnect.ts';
import { DEMO_BITBUCKET_PULL_REQUESTS } from './prDeploymentAnalyzer.ts';

export interface ForgeTeamworkGraphContext {
  relatedServiceRequests: Array<{ key: string; summary: string }>;
  connectedJiraIssues: Array<{ key: string; summary: string; issueType: string }>;
  relevantConfluenceDocs: Array<{ id: string; title: string }>;
  associatedDevelopers: Array<{ displayName: string; roleHint: string }>;
  relatedRepositories: Array<{ repository: string; prNumbers: number[] }>;
}

export interface ForgeIssueIntelligenceResult {
  incoming: ExtractedIssueMetadata;
  scannedIssueCount: number;
  comparisonMethod: 'tfidf-cosine-plus-metadata';
  exactDuplicates: HistoricalTicketMatch[];
  similarIssues: HistoricalTicketMatch[];
  recurringPatternDetected: boolean;
  recommendedNextSteps: string[];
  teamworkGraphContext: ForgeTeamworkGraphContext;
  guardrails: {
    autoMutated: false;
    confirmationRequired: true;
    note: string;
  };
}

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
  'user',
  'users',
  'issue',
  'ticket',
  'please',
  'check',
]);

export function tokenizeText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token));
}

/**
 * Extracts normalized, structured metadata from a Jira REST API v3 issue payload.
 */
export function extractIssueMetadata(raw: RawJiraIssue): ExtractedIssueMetadata {
  const fields = raw.fields;
  const descriptionText = extractPlainTextFromAdf(fields.description);
  const comments = fields.comment?.comments ?? [];

  const commentAuthors: Array<{ accountId: string; displayName: string }> = [];
  const seenAuthorIds = new Set<string>();
  const resolutionNotesList: string[] = [];

  for (const comment of comments) {
    if (comment.author?.accountId && !seenAuthorIds.has(comment.author.accountId)) {
      seenAuthorIds.add(comment.author.accountId);
      commentAuthors.push({
        accountId: comment.author.accountId,
        displayName: comment.author.displayName,
      });
    }
    const text = extractPlainTextFromAdf(comment.body);
    if (text && /resolv|fix|flush|workaround|root cause|mitigat|patch/i.test(text)) {
      resolutionNotesList.push(text);
    }
  }
  const latestResolutionComment =
    resolutionNotesList.length > 0 ? resolutionNotesList.slice(0, 2).join(' ') : null;

  const statusName = fields.status?.name ?? 'Open';
  const resolutionName = fields.resolution?.name ?? null;
  const isResolved =
    Boolean(resolutionName) ||
    Boolean(fields.resolutiondate) ||
    /done|resolved|closed/i.test(statusName);

  return {
    key: raw.key,
    projectKey: fields.project?.key ?? raw.key.split('-')[0] ?? 'PROJ',
    summary: fields.summary ?? '',
    descriptionText,
    status: statusName,
    priority: fields.priority?.name ?? 'Medium',
    issueType: fields.issuetype?.name ?? 'Task',
    labels: (fields.labels ?? []).map((l) => l.toLowerCase()),
    components: (fields.components ?? []).map((c) => c.name.toLowerCase()),
    assigneeAccountId: fields.assignee?.accountId ?? null,
    assigneeName: fields.assignee?.displayName ?? null,
    reporterName: fields.reporter?.displayName ?? null,
    isResolved,
    resolutionName,
    resolutionNotes: latestResolutionComment,
    createdAt: fields.created ?? '',
    updatedAt: fields.updated ?? '',
    commentAuthors,
  };
}

/**
 * Builds corpus inverse-document-frequency (IDF) weights across tokenized documents.
 */
export function buildIdfMap(documents: string[][]): Map<string, number> {
  const docFreq = new Map<string, number>();
  const totalDocs = Math.max(documents.length, 1);

  for (const tokens of documents) {
    const unique = new Set(tokens);
    for (const token of unique) {
      docFreq.set(token, (docFreq.get(token) ?? 0) + 1);
    }
  }

  const idf = new Map<string, number>();
  for (const [term, df] of docFreq.entries()) {
    // Smoothed IDF so terms appearing in all docs still retain small positive weight
    idf.set(term, Math.log((totalDocs + 1) / (df + 1)) + 1);
  }
  return idf;
}

/**
 * Computes a sparse TF-IDF vector representation for a token sequence.
 */
export function computeTfIdfVector(
  tokens: string[],
  idfMap: Map<string, number>
): Map<string, number> {
  const tf = new Map<string, number>();
  for (const token of tokens) {
    tf.set(token, (tf.get(token) ?? 0) + 1);
  }
  const vec = new Map<string, number>();
  const len = Math.max(tokens.length, 1);
  for (const [term, count] of tf.entries()) {
    const idf = idfMap.get(term) ?? 1;
    vec.set(term, (count / len) * idf);
  }
  return vec;
}

/**
 * Computes cosine similarity in [0, 1] between two sparse TF-IDF vectors.
 */
export function cosineSimilarity(
  vecA: Map<string, number>,
  vecB: Map<string, number>
): number {
  if (vecA.size === 0 || vecB.size === 0) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const [term, valA] of vecA.entries()) {
    normA += valA * valA;
    const valB = vecB.get(term);
    if (valB !== undefined) {
      dot += valA * valB;
    }
  }
  for (const valB of vecB.values()) {
    normB += valB * valB;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return Number((dot / denom).toFixed(4));
}

function jaccardOverlap(a: string[], b: string[]): { ratio: number; shared: string[] } {
  if (a.length === 0 || b.length === 0) return { ratio: 0, shared: [] };
  const setA = new Set(a.map((v) => v.toLowerCase()));
  const setB = new Set(b.map((v) => v.toLowerCase()));
  const shared: string[] = [];
  for (const item of setA) {
    if (setB.has(item)) shared.push(item);
  }
  const union = new Set([...setA, ...setB]).size;
  return { ratio: union === 0 ? 0 : shared.length / union, shared };
}

function buildSearchableTokens(meta: ExtractedIssueMetadata): string[] {
  // Weight summary tokens 2x so core problem statements dominate vector alignment
  const summaryTokens = tokenizeText(meta.summary);
  const descTokens = tokenizeText(meta.descriptionText);
  const tagTokens = tokenizeText(`${meta.labels.join(' ')} ${meta.components.join(' ')}`);
  return [...summaryTokens, ...summaryTokens, ...descTokens, ...tagTokens];
}

/**
 * Core Forge Issue Intelligence function:
 * 1. Retrieves recent Jira issues via the user-scoped Forge Jira REST API client.
 * 2. Extracts normalized metadata (ADF description, components, labels, resolution).
 * 3. Computes TF-IDF vector cosine similarity + structured metadata overlap.
 * 4. Separates exact duplicates from similar historical tickets.
 * 5. Enforces non-destructive guardrails (no automatic ticket closure or reassignment).
 */
export async function analyzeIncomingIssue(
  client: AtlassianApiClient,
  input: IncomingIssuePayload,
  options?: {
    maxHistory?: number;
    projectScope?: string;
    duplicateThreshold?: number;
    similarThreshold?: number;
  }
): Promise<ForgeIssueIntelligenceResult> {
  const maxHistory = options?.maxHistory ?? 50;
  const duplicateThreshold = options?.duplicateThreshold ?? 0.62;
  const similarThreshold = options?.similarThreshold ?? 0.2;

  let incomingMeta: ExtractedIssueMetadata;

  if (input.issueKey && (!input.summary || !input.description)) {
    const fetched = await client.getJiraIssue(input.issueKey);
    if (!fetched) {
      throw new Error(`Jira issue ${input.issueKey} was not found or is not accessible.`);
    }
    incomingMeta = extractIssueMetadata(fetched);
  } else {
    incomingMeta = {
      key: input.issueKey ?? 'INCOMING-NEW',
      projectKey: input.projectKey ?? input.issueKey?.split('-')[0] ?? 'JSM',
      summary: input.summary ?? '',
      descriptionText: input.description ?? '',
      status: 'Open',
      priority: 'High',
      issueType: 'Incident',
      labels: (input.labels ?? []).map((l) => l.toLowerCase()),
      components: (input.components ?? []).map((c) => c.toLowerCase()),
      assigneeAccountId: null,
      assigneeName: null,
      reporterName: null,
      isResolved: false,
      resolutionName: null,
      resolutionNotes: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      commentAuthors: [],
    };
  }

  const jqlParts: string[] = [];
  if (options?.projectScope) {
    jqlParts.push(`project = "${options.projectScope.replace(/"/g, '')}"`);
  }
  if (incomingMeta.key && incomingMeta.key !== 'INCOMING-NEW') {
    jqlParts.push(`key != "${incomingMeta.key.replace(/"/g, '')}"`);
  }
  const jql =
    jqlParts.length > 0
      ? `${jqlParts.join(' AND ')} ORDER BY updated DESC`
      : 'ORDER BY updated DESC';

  const rawHistory = await client.searchJiraIssues(jql, maxHistory);
  const historicalMetas = rawHistory
    .map(extractIssueMetadata)
    .filter((m) => m.key !== incomingMeta.key);

  const incomingTokens = buildSearchableTokens(incomingMeta);
  const historyTokenLists = historicalMetas.map(buildSearchableTokens);
  const idfMap = buildIdfMap([incomingTokens, ...historyTokenLists]);
  const incomingVector = computeTfIdfVector(incomingTokens, idfMap);
  const incomingTokenSet = new Set(incomingTokens);

  const exactDuplicates: HistoricalTicketMatch[] = [];
  const similarIssues: HistoricalTicketMatch[] = [];

  for (let i = 0; i < historicalMetas.length; i += 1) {
    const candidate = historicalMetas[i];
    const candTokens = historyTokenLists[i];
    const candVector = computeTfIdfVector(candTokens, idfMap);

    const vectorCosine = cosineSimilarity(incomingVector, candVector);
    const labelOverlap = jaccardOverlap(incomingMeta.labels, candidate.labels);
    const compOverlap = jaccardOverlap(incomingMeta.components, candidate.components);
    const projectBonus = incomingMeta.projectKey === candidate.projectKey ? 0.08 : 0;

    const metadataScore = Number(
      Math.min(1, labelOverlap.ratio * 0.55 + compOverlap.ratio * 0.45 + projectBonus).toFixed(4)
    );

    const combinedScore = Number(
      Math.min(0.99, vectorCosine * 0.72 + metadataScore * 0.28).toFixed(4)
    );

    const matchedTerms = Array.from(
      new Set(candTokens.filter((token) => incomingTokenSet.has(token)))
    ).slice(0, 6);

    const titleVecIncoming = computeTfIdfVector(tokenizeText(incomingMeta.summary), idfMap);
    const titleVecCand = computeTfIdfVector(tokenizeText(candidate.summary), idfMap);
    const titleCosine = cosineSimilarity(titleVecIncoming, titleVecCand);

    if (combinedScore >= duplicateThreshold || (titleCosine >= 0.68 && vectorCosine >= 0.45)) {
      exactDuplicates.push({
        issue: candidate,
        classification: 'exact-duplicate',
        vectorCosineSimilarity: vectorCosine,
        metadataOverlapScore: metadataScore,
        combinedScore: Math.max(combinedScore, Number(titleCosine.toFixed(4))),
        matchedTerms,
        sharedComponents: compOverlap.shared,
        sharedLabels: labelOverlap.shared,
        reason: `High TF-IDF cosine alignment (${Math.round(vectorCosine * 100)}%) across summary and symptoms (${matchedTerms.slice(0, 3).join(', ') || 'exact scope'})`,
      });
    } else if (combinedScore >= similarThreshold || vectorCosine >= 0.22) {
      similarIssues.push({
        issue: candidate,
        classification: 'similar',
        vectorCosineSimilarity: vectorCosine,
        metadataOverlapScore: metadataScore,
        combinedScore,
        matchedTerms,
        sharedComponents: compOverlap.shared,
        sharedLabels: labelOverlap.shared,
        reason:
          compOverlap.shared.length > 0 || labelOverlap.shared.length > 0
            ? `Shares metadata (${[...compOverlap.shared, ...labelOverlap.shared].slice(0, 3).join(', ')}) and vector terms (${matchedTerms.slice(0, 3).join(', ')})`
            : `Related historical context via vector terms (${matchedTerms.slice(0, 4).join(', ')})`,
      });
    }
  }

  exactDuplicates.sort((a, b) => b.combinedScore - a.combinedScore);
  similarIssues.sort((a, b) => b.combinedScore - a.combinedScore);

  const recommendedNextSteps: string[] = [];
  const topResolved = [...exactDuplicates, ...similarIssues].filter(
    (m) => m.issue.isResolved && m.issue.resolutionNotes
  );

  for (const resolved of topResolved.slice(0, 2)) {
    recommendedNextSteps.push(
      `Review resolution from ${resolved.issue.key}: ${resolved.issue.resolutionNotes}`
    );
  }
  if (recommendedNextSteps.length === 0) {
    recommendedNextSteps.push(
      'Check recent setup changes and gather steps to reproduce the issue.',
      'Use KnowLink to ask teammates who resolved related project tickets.'
    );
  }

  const connectedMap = new Map<string, ExtractedIssueMetadata>();
  for (const match of [...exactDuplicates, ...similarIssues]) {
    if (match.issue.key !== incomingMeta.key) {
      connectedMap.set(match.issue.key, match.issue);
    }
  }

  const candidateKeys = new Set<string>([incomingMeta.key, ...connectedMap.keys()]);
  const matchedPrs = DEMO_BITBUCKET_PULL_REQUESTS.filter((pr) =>
    pr.linkedIssueKeys.some((k) => candidateKeys.has(k))
  );
  for (const pr of matchedPrs) {
    for (const linkedKey of pr.linkedIssueKeys) {
      if (linkedKey === incomingMeta.key || connectedMap.has(linkedKey)) continue;
      const inHistory = historicalMetas.find((m) => m.key === linkedKey);
      if (inHistory) {
        connectedMap.set(inHistory.key, inHistory);
      }
    }
  }

  const connectedJiraIssues = Array.from(connectedMap.values()).map((m) => ({
    key: m.key,
    summary: m.summary,
    issueType: m.issueType,
  }));
  const relatedServiceRequests = Array.from(connectedMap.values())
    .filter((m) => m.projectKey.toUpperCase() === 'JSM' || /incident|service/i.test(m.issueType))
    .map((m) => ({ key: m.key, summary: m.summary }));

  const confluencePages = await client
    .searchConfluenceContent('type = page', 20)
    .catch(() => []);
  const contextTokens = new Set(
    tokenizeText(
      `${incomingMeta.summary} ${incomingMeta.descriptionText} ${incomingMeta.labels.join(' ')} ${matchedPrs.map((p) => p.linkedDocCodes.join(' ')).join(' ')}`
    )
  );
  const relevantConfluenceDocs = confluencePages
    .filter((page) => {
      const linkedViaPr = matchedPrs.some((pr) =>
        pr.linkedDocCodes.some((code) => code.toLowerCase() === page.id.toLowerCase())
      );
      if (linkedViaPr) return true;
      const pageTokens = tokenizeText(`${page.id} ${page.title} ${page.excerpt ?? ''}`);
      return pageTokens.filter((t) => contextTokens.has(t)).length >= 2;
    })
    .slice(0, 4)
    .map((page) => ({ id: page.id.toUpperCase(), title: page.title }));

  const expertSearch = await searchExperts(client, {
    topic: `${incomingMeta.summary} ${incomingMeta.labels.join(' ')}`,
    limit: 3,
  }).catch(() => ({ experts: [] }));

  const devMap = new Map<string, { displayName: string; roleHint: string }>();
  for (const exp of expertSearch.experts) {
    devMap.set(exp.displayName.toLowerCase(), {
      displayName: exp.displayName,
      roleHint: exp.contextSummary,
    });
  }
  for (const m of [incomingMeta, ...connectedMap.values()]) {
    if (m.assigneeName && !devMap.has(m.assigneeName.toLowerCase())) {
      devMap.set(m.assigneeName.toLowerCase(), {
        displayName: m.assigneeName,
        roleHint: `Assigned to ${m.key}`,
      });
    }
  }
  for (const pr of matchedPrs) {
    if (pr.author && !devMap.has(pr.author.toLowerCase())) {
      devMap.set(pr.author.toLowerCase(), {
        displayName: pr.author,
        roleHint: `Authored PR #${pr.prNumber}`,
      });
    }
  }

  const repoMap = new Map<string, { repository: string; prNumbers: number[] }>();
  for (const pr of matchedPrs) {
    const existing = repoMap.get(pr.repository);
    if (existing) {
      if (!existing.prNumbers.includes(pr.prNumber)) existing.prNumbers.push(pr.prNumber);
    } else {
      repoMap.set(pr.repository, { repository: pr.repository, prNumbers: [pr.prNumber] });
    }
  }

  return {
    incoming: incomingMeta,
    scannedIssueCount: historicalMetas.length,
    comparisonMethod: 'tfidf-cosine-plus-metadata',
    exactDuplicates,
    similarIssues,
    recurringPatternDetected: exactDuplicates.length + similarIssues.length >= 2,
    recommendedNextSteps,
    teamworkGraphContext: {
      relatedServiceRequests,
      connectedJiraIssues,
      relevantConfluenceDocs,
      associatedDevelopers: Array.from(devMap.values()),
      relatedRepositories: Array.from(repoMap.values()),
    },
    guardrails: {
      autoMutated: false,
      confirmationRequired: true,
      note: `CampusPilot analyzed ${incomingMeta.key} read-only. Explicit owner confirmation is required before closing, linking, or reassigning.`,
    },
  };
}
