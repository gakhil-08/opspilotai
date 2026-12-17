import type {
  ColleagueExpert,
  Department,
  JiraIssue,
  KnowledgeDocument,
  TeamCategory,
} from '../types/campuspilot';
import { hasDepartmentAccess } from './intelligence';

const TOPIC_STOP_WORDS = new Set([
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
  'about',
  'over',
  'under',
  'our',
  'your',
  'their',
  'they',
  'who',
  'can',
  'help',
  'issue',
  'ticket',
  'find',
  'show',
  'all',
]);

const SOFTWARE_DEPARTMENTS = new Set<Department>([
  'Engineering',
  'DevOps',
  'QA',
  'Product',
]);

const ACCENT_PALETTE = [
  '#4F46E5',
  '#06B6D4',
  '#7C3AED',
  '#EC4899',
  '#10B981',
  '#F97316',
  '#0EA5E9',
];

export interface RankExpertsOptions {
  knownExperts?: ColleagueExpert[];
  teamCategory?: TeamCategory | 'all';
  permittedDepartments?: Department[];
  limit?: number;
}

export interface TopicContributionBreakdown {
  expertName: string;
  resolvedTickets: JiraIssue[];
  activeTickets: JiraIssue[];
  reportedTickets: JiraIssue[];
  authoredDocs: KnowledgeDocument[];
  totalContributions: number;
  weightedScore: number;
  matchedTokens: string[];
}

export interface RankedExpertResult {
  expert: ColleagueExpert;
  breakdown: TopicContributionBreakdown;
}

/**
 * Extracts normalized search tokens while preserving short domain acronyms
 * (e.g., "hr", "qa", "db", "sso") and splitting hyphenated terms.
 */
export function extractTopicTokens(text: string): string[] {
  const raw = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .map((t) => t.trim())
    .filter((token) => token.length >= 2 && !TOPIC_STOP_WORDS.has(token));

  return Array.from(new Set(raw));
}

function getMatchedTokens(topicTokens: string[], haystackText: string): string[] {
  if (topicTokens.length === 0) return [];
  const haystackTokens = extractTopicTokens(haystackText);
  const matched: string[] = [];

  for (const queryToken of topicTokens) {
    const isMatch = haystackTokens.some(
      (candidate) =>
        candidate === queryToken ||
        (queryToken.length >= 4 && candidate.includes(queryToken)) ||
        (candidate.length >= 4 && queryToken.includes(candidate))
    );
    if (isMatch) {
      matched.push(queryToken);
    }
  }

  return matched;
}

function deriveInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'EX';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function deriveAccentColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return ACCENT_PALETTE[hash % ACCENT_PALETTE.length];
}

function deriveDepartment(
  resolved: JiraIssue[],
  active: JiraIssue[],
  reported: JiraIssue[],
  docs: KnowledgeDocument[]
): Department {
  const counts = new Map<Department, number>();
  for (const doc of docs) {
    counts.set(doc.department, (counts.get(doc.department) ?? 0) + 2);
  }
  for (const issue of [...resolved, ...active, ...reported]) {
    counts.set(issue.department, (counts.get(issue.department) ?? 0) + 1);
  }
  let topDept: Department = 'Engineering';
  let topCount = -1;
  for (const [dept, count] of counts.entries()) {
    if (count > topCount) {
      topDept = dept;
      topCount = count;
    }
  }
  return topDept;
}

function buildContributionsSummary(
  topic: string,
  breakdown: TopicContributionBreakdown
): string {
  const parts: string[] = [];
  if (breakdown.resolvedTickets.length > 0) {
    parts.push(
      `${breakdown.resolvedTickets.length} resolved Jira ${
        breakdown.resolvedTickets.length === 1 ? 'issue' : 'issues'
      }`
    );
  }
  if (breakdown.authoredDocs.length > 0) {
    parts.push(
      `${breakdown.authoredDocs.length} authored Confluence ${
        breakdown.authoredDocs.length === 1 ? 'doc' : 'docs'
      }`
    );
  }
  if (breakdown.activeTickets.length > 0) {
    parts.push(
      `${breakdown.activeTickets.length} active ${
        breakdown.activeTickets.length === 1 ? 'ticket' : 'tickets'
      }`
    );
  }
  if (breakdown.reportedTickets.length > 0) {
    parts.push(
      `${breakdown.reportedTickets.length} reported ${
        breakdown.reportedTickets.length === 1 ? 'ticket' : 'tickets'
      }`
    );
  }

  const trimmedTopic = topic.trim();
  const suffix = trimmedTopic ? ` related to "${trimmedTopic}"` : ' across Atlassian history';
  return `${parts.join(', ')}${suffix}.`;
}

interface ContributorAccumulator {
  displayName: string;
  resolvedTickets: JiraIssue[];
  activeTickets: JiraIssue[];
  reportedTickets: JiraIssue[];
  authoredDocs: KnowledgeDocument[];
  weightedScore: number;
  matchedTokens: Set<string>;
}

function getOrCreateAccumulator(
  map: Map<string, ContributorAccumulator>,
  rawName: string
): ContributorAccumulator {
  const cleaned = rawName.trim();
  const key = cleaned.toLowerCase();
  const existing = map.get(key);
  if (existing) return existing;
  const created: ContributorAccumulator = {
    displayName: cleaned,
    resolvedTickets: [],
    activeTickets: [],
    reportedTickets: [],
    authoredDocs: [],
    weightedScore: 0,
    matchedTokens: new Set<string>(),
  };
  map.set(key, created);
  return created;
}

/**
 * Processes JiraIssue history and KnowledgeDocument authorship data to rank
 * colleagues by the frequency and relevance of their contributions to a search topic,
 * returning both the ColleagueExpert profile and transparent frequency breakdown.
 */
export function rankExpertsForTopicWithDetails(
  topic: string,
  issues: JiraIssue[],
  docs: KnowledgeDocument[],
  options?: RankExpertsOptions
): RankedExpertResult[] {
  const topicTokens = extractTopicTokens(topic);
  const hasTopic = topicTokens.length > 0;
  const permittedDepartments = options?.permittedDepartments;

  const knownByName = new Map<string, ColleagueExpert>();
  for (const expert of options?.knownExperts ?? []) {
    knownByName.set(expert.name.trim().toLowerCase(), expert);
  }

  const contributors = new Map<string, ContributorAccumulator>();

  // 1. Scan JiraIssue history for resolved, active, and reported contributions
  for (const issue of issues) {
    if (
      permittedDepartments &&
      !hasDepartmentAccess(issue.allowedDepartments, permittedDepartments)
    ) {
      continue;
    }

    const issueText = [
      issue.key,
      issue.title,
      issue.description,
      issue.product,
      issue.department,
      issue.symptoms.join(' '),
      issue.tags.join(' '),
      issue.resolutionSummary ?? '',
    ].join(' ');

    const matchedTokens = hasTopic ? getMatchedTokens(topicTokens, issueText) : [];
    if (hasTopic && matchedTokens.length === 0) continue;

    // Relevance multiplier boosts issues matching multiple topic keywords
    const relevanceFactor = hasTopic
      ? 1 + (matchedTokens.length / topicTokens.length) * 0.5
      : 1;

    if (issue.assignee?.trim()) {
      const acc = getOrCreateAccumulator(contributors, issue.assignee);
      if (issue.status === 'Resolved') {
        acc.resolvedTickets.push(issue);
        acc.weightedScore += 3 * relevanceFactor;
      } else {
        acc.activeTickets.push(issue);
        acc.weightedScore += 2 * relevanceFactor;
      }
      for (const token of matchedTokens) acc.matchedTokens.add(token);
    }

    if (
      issue.reporter?.trim() &&
      issue.reporter.trim().toLowerCase() !== issue.assignee?.trim().toLowerCase()
    ) {
      const acc = getOrCreateAccumulator(contributors, issue.reporter);
      acc.reportedTickets.push(issue);
      acc.weightedScore += 1 * relevanceFactor;
      for (const token of matchedTokens) acc.matchedTokens.add(token);
    }
  }

  // 2. Scan KnowledgeDocument authorship records
  for (const doc of docs) {
    if (
      permittedDepartments &&
      !hasDepartmentAccess(doc.allowedDepartments, permittedDepartments)
    ) {
      continue;
    }

    const docText = [
      doc.code,
      doc.title,
      doc.space,
      doc.department,
      doc.summary,
      doc.tags.join(' '),
      doc.content.problemOrObjective,
      doc.content.investigation,
      doc.content.actionsTaken,
      doc.content.outcome,
      doc.content.lessonsLearned,
    ].join(' ');

    const matchedTokens = hasTopic ? getMatchedTokens(topicTokens, docText) : [];
    if (hasTopic && matchedTokens.length === 0) continue;

    const relevanceFactor = hasTopic
      ? 1 + (matchedTokens.length / topicTokens.length) * 0.5
      : 1;

    if (doc.author?.trim()) {
      const acc = getOrCreateAccumulator(contributors, doc.author);
      acc.authoredDocs.push(doc);
      acc.weightedScore += 2.5 * relevanceFactor;
      for (const token of matchedTokens) acc.matchedTokens.add(token);
    }
  }

  // 3. Build ranked ColleagueExpert records from frequency accumulators
  const ranked: RankedExpertResult[] = [];

  for (const acc of contributors.values()) {
    const totalContributions =
      acc.resolvedTickets.length +
      acc.activeTickets.length +
      acc.reportedTickets.length +
      acc.authoredDocs.length;

    if (totalContributions === 0) continue;

    const breakdown: TopicContributionBreakdown = {
      expertName: acc.displayName,
      resolvedTickets: acc.resolvedTickets,
      activeTickets: acc.activeTickets,
      reportedTickets: acc.reportedTickets,
      authoredDocs: acc.authoredDocs,
      totalContributions,
      weightedScore: Number(acc.weightedScore.toFixed(2)),
      matchedTokens: Array.from(acc.matchedTokens),
    };

    const existing = knownByName.get(acc.displayName.toLowerCase());
    const matchedIssueKeys = Array.from(
      new Set([
        ...acc.resolvedTickets.map((i) => i.key),
        ...acc.activeTickets.map((i) => i.key),
        ...acc.reportedTickets.map((i) => i.key),
      ])
    );
    const matchedDocIds = Array.from(new Set(acc.authoredDocs.map((d) => d.id)));
    const summaryText = buildContributionsSummary(topic, breakdown);

    let expert: ColleagueExpert;

    if (existing) {
      expert = {
        ...existing,
        resolvedIssueKeys: Array.from(
          new Set([...matchedIssueKeys, ...existing.resolvedIssueKeys])
        ),
        authoredDocIds: Array.from(
          new Set([...matchedDocIds, ...existing.authoredDocIds])
        ),
        contributionsSummary: summaryText,
      };
    } else {
      const department = deriveDepartment(
        acc.resolvedTickets,
        acc.activeTickets,
        acc.reportedTickets,
        acc.authoredDocs
      );
      const teamCategory: TeamCategory = SOFTWARE_DEPARTMENTS.has(department)
        ? 'software'
        : 'business';

      const derivedAreas = Array.from(
        new Set([
          ...acc.resolvedTickets.flatMap((i) => i.tags),
          ...acc.activeTickets.flatMap((i) => i.tags),
          ...acc.authoredDocs.flatMap((d) => d.tags),
        ])
      )
        .slice(0, 4)
        .map((tag) =>
          tag
            .split('-')
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' ')
        );

      const topResolved = acc.resolvedTickets[0];
      const topDoc = acc.authoredDocs[0];
      const topActive = acc.activeTickets[0] ?? acc.reportedTickets[0];

      const highlight = topResolved
        ? `Resolved ${topResolved.key}: ${topResolved.resolutionSummary ?? topResolved.title}`
        : topDoc
          ? `Authored ${topDoc.code} (${topDoc.title}) in ${topDoc.space}.`
          : topActive
            ? `Active contributor on ${topActive.key}: ${topActive.title}`
            : summaryText;

      expert = {
        id: `exp-${acc.displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: acc.displayName,
        role: `${department} Contributor`,
        department,
        teamCategory,
        initials: deriveInitials(acc.displayName),
        accentColor: deriveAccentColor(acc.displayName),
        availability: 'Available',
        expertiseAreas: derivedAreas.length > 0 ? derivedAreas : [department],
        resolvedIssueKeys: matchedIssueKeys,
        authoredDocIds: matchedDocIds,
        contributionsSummary: summaryText,
        recentResolutionHighlight: highlight,
      };
    }

    if (options?.teamCategory && options.teamCategory !== 'all') {
      if (expert.teamCategory !== options.teamCategory) continue;
    }

    ranked.push({ expert, breakdown });
  }

  // Deterministic sorting: weighted frequency score -> total count -> resolved+authored -> name
  ranked.sort((a, b) => {
    if (b.breakdown.weightedScore !== a.breakdown.weightedScore) {
      return b.breakdown.weightedScore - a.breakdown.weightedScore;
    }
    if (b.breakdown.totalContributions !== a.breakdown.totalContributions) {
      return b.breakdown.totalContributions - a.breakdown.totalContributions;
    }
    const aPrimary = a.breakdown.resolvedTickets.length + a.breakdown.authoredDocs.length;
    const bPrimary = b.breakdown.resolvedTickets.length + b.breakdown.authoredDocs.length;
    if (bPrimary !== aPrimary) return bPrimary - aPrimary;
    return a.expert.name.localeCompare(b.expert.name);
  });

  if (typeof options?.limit === 'number' && options.limit >= 0) {
    return ranked.slice(0, options.limit);
  }

  return ranked;
}

/**
 * Generates a ranked list of ColleagueExpert objects based on the frequency of
 * each colleague's JiraIssue history and KnowledgeDocument authorship related
 * to the provided search topic.
 */
export function rankExpertsForTopic(
  topic: string,
  issues: JiraIssue[],
  docs: KnowledgeDocument[],
  options?: RankExpertsOptions
): ColleagueExpert[] {
  return rankExpertsForTopicWithDetails(topic, issues, docs, options).map(
    (entry) => entry.expert
  );
}
