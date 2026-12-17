import {
  getPublicAtlassianStatus,
  getSessionAtlassianClient,
  querySessionAtlassianData,
} from './atlassianConnection.ts';
import { searchExperts } from './expertConnect.ts';
import { analyzeIncomingIssue } from './issueIntelligence.ts';
import { analyzePrDeploymentReadiness } from './prDeploymentAnalyzer.ts';
import { queryTeamworkGraph } from './teamworkGraph.ts';
import type { AuthenticatedSessionClaims } from './sessionAuth.ts';

export interface RovoCitation {
  label: string;
  ref: string;
  source: string;
}

export interface RovoAssistantReply {
  reply: string;
  citations: RovoCitation[];
  assistant: 'Ops Pilot AI';
  connectionSource: 'instant-backend' | 'atlassian-cloud';
  siteHost: string;
}

export interface RovoAgendaPoint {
  text: string;
  category: 'blocker' | 'decision' | 'action' | 'note';
}

export interface RovoDocumentAnalysisOutput {
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  documentType: string;
  question: string;
  answer: string;
  summary: string;
  keyPoints: string[];
  structuredData: Array<{
    label: string;
    value: string;
    category?: string;
  }>;
  transport: 'inlineData' | 'filesApi';
}

function parseContextLines(contextSummary: string): string[] {
  return contextSummary
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function extractMatchingContextSnippets(
  contextSummary: string,
  query: string
): string[] {
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9#-]+/)
    .filter((t) => t.length >= 3);
  const lines = parseContextLines(contextSummary);
  if (tokens.length === 0) return lines.slice(0, 4);

  const scored = lines
    .map((line) => {
      const lower = line.toLowerCase();
      const score = tokens.reduce(
        (acc, tok) => (lower.includes(tok) ? acc + 1 : acc),
        0
      );
      return { line, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 4).map((item) => item.line);
}

/**
 * Primary Ops Pilot AI Unified Agent synthesis combining:
 * 1) Incident Response Agent (past incidents, root causes, runbooks, post-mortems)
 * 2) DevOps Pipeline Agent (deploy history, build failures, infra changes & risk prediction)
 * alongside Service Graph and Expert Connect within active RBAC scope.
 */
export async function runRovoAssistantQuery(
  session: AuthenticatedSessionClaims,
  input: {
    message: string;
    threadName: string;
    moduleKind: string;
    contextSummary: string;
  }
): Promise<RovoAssistantReply> {
  const message = input.message.trim();
  const lower = message.toLowerCase();
  const { client, source, siteHost } = getSessionAtlassianClient(
    session.sessionId,
    session.permittedDepartments
  );
  const status = getPublicAtlassianStatus(session.sessionId);

  const liveData = await querySessionAtlassianData(
    session.sessionId,
    session.permittedDepartments,
    message,
    4
  );

  const citations: RovoCitation[] = [];
  const addCitation = (cit: RovoCitation) => {
    if (
      citations.length < 4 &&
      !citations.some((c) => c.ref.toLowerCase() === cit.ref.toLowerCase())
    ) {
      citations.push(cit);
    }
  };

  const issueKeyMatch = message.match(/\b([A-Z][A-Z0-9]+-\d+)\b/i);
  const prMatch = message.match(/\bPR\s*#?(\d+)\b/i);
  const wantsExperts =
    /\b(who|expert|colleague|owner|knowlink|specialist|help|assign)\b/i.test(lower);
  const wantsGraph =
    /\b(graph|trace|chain|dependency|impact|flow|service|teamwork)\b/i.test(lower) ||
    input.moduleKind === 'teamwork-graph';
  const wantsPr =
    Boolean(prMatch) ||
    /\b(pr|pull request|deploy|deployment|canary|pipeline|devops|build|infra|terraform|risk|release|ci)\b/i.test(
      lower
    ) ||
    input.moduleKind === 'pr-deploy';
  const wantsIssueAnalysis =
    Boolean(issueKeyMatch) ||
    /\b(duplicate|repeat|ticket|jsm|bug|incident|resolve|password|portal|loop|saml|postgres|runbook|post-mortem|root cause)\b/i.test(
      lower
    ) ||
    input.moduleKind === 'issue-intelligence';

  const segments: string[] = [];

  if (wantsPr && session.workspaceTrack !== 'business') {
    const targetPrId = prMatch ? `pr-${prMatch[1]}` : 'pr-284';
    const prAnalysis = await analyzePrDeploymentReadiness(client, {
      prId: targetPrId,
    }).catch(() => null);
    if (prAnalysis?.pullRequest) {
      const pr = prAnalysis.pullRequest;
      const blockersText =
        prAnalysis.blockingReasons.length > 0
          ? `Active gates/blockers: ${prAnalysis.blockingReasons.join('; ')}.`
          : 'All CI and rollout gates are clear.';
      const riskMem = pr.predictedRiskReason
        ? ` Pipeline memory: ${pr.predictedRiskReason}`
        : '';
      const infraCount = pr.infraChanges?.length ?? 0;
      const infraNote =
        infraCount > 0
          ? ` Tracks ${infraCount} infra change(s) (${pr.infraChanges![0].component} → ${pr.infraChanges![0].downstreamEffect}).`
          : '';
      segments.push(
        `[DevOps Pipeline Agent] Reviewed Git PR #${pr.prNumber} (${pr.repository}): "${pr.title}" (${pr.status}, risk ${pr.riskLevel}, CI ${pr.ciPipeline.passedChecks}/${pr.ciPipeline.totalChecks}). ${blockersText}${riskMem}${infraNote}`
      );
      addCitation({
        label: pr.repository,
        ref: `PR #${pr.prNumber}`,
        source: 'Git Repos & CI',
      });
    }
  }

  if (wantsGraph) {
    const graphResult = await queryTeamworkGraph(client, {
      focusTeam:
        session.workspaceTrack === 'software'
          ? 'software'
          : session.workspaceTrack === 'business'
            ? 'business'
            : 'all',
      includeDeployments: session.workspaceTrack !== 'business',
    }).catch(() => null);
    if (graphResult) {
      const nodeById = new Map(graphResult.nodes.map((n) => [n.id, n]));
      const traceSummary =
        graphResult.shortestPath && graphResult.shortestPath.nodeIds.length > 0
          ? graphResult.shortestPath.nodeIds
              .map((id) => nodeById.get(id)?.label ?? id)
              .join(' → ')
          : `${graphResult.nodes.length} connected objects across ${graphResult.edges.length} links`;
      segments.push(
        `[Service Graph] Connects ${graphResult.nodes.length} workspace items across ${graphResult.edges.length} dependencies. Primary trace: ${traceSummary}.`
      );
      addCitation({
        label: 'Dependency Trace',
        ref: 'Service Graph',
        source: 'Ops Pilot Graph',
      });
    }
  }

  if (wantsIssueAnalysis && session.workspaceTrack !== 'business') {
    const lookupKey = issueKeyMatch ? issueKeyMatch[1].toUpperCase() : 'JSM-418';
    const issueResult = await analyzeIncomingIssue(client, {
      issueKey: lookupKey,
      summary: message,
    }).catch(() => null);

    if (issueResult) {
      const exactKeys = issueResult.exactDuplicates.map((d) => d.issue.key);
      const similarKeys = issueResult.similarIssues.map((s) => s.issue.key);
      const matchParts: string[] = [];
      if (exactKeys.length > 0) {
        matchParts.push(`exact match ${exactKeys.join(', ')}`);
      }
      if (similarKeys.length > 0) {
        matchParts.push(`similar historical incidents ${similarKeys.join(', ')}`);
      }
      const matchSummary =
        matchParts.length > 0
          ? `Memory recalled ${matchParts.join(' and ')}.`
          : 'No identical duplicate incident found in recent post-mortem history.';
      const topStep = issueResult.recommendedNextSteps[0]
        ? ` Proven fix step: ${issueResult.recommendedNextSteps[0]}`
        : '';

      segments.push(
        `[Incident Response Agent] Checked ${issueResult.incoming.key} ("${issueResult.incoming.summary}", ${issueResult.incoming.status}): ${matchSummary}${topStep} Human confirmation is required before closing or reassigning incidents.`
      );
      addCitation({
        label: issueResult.incoming.status,
        ref: issueResult.incoming.key,
        source: 'Incident Tracker',
      });
    }
  }

  if (wantsExperts) {
    const expertResult = await searchExperts(client, {
      topic: message,
      limit: 3,
    }).catch(() => null);
    if (expertResult && expertResult.experts.length > 0) {
      const names = expertResult.experts
        .map(
          (e) =>
            `${e.displayName} (score ${e.score}, ${e.relevantJiraIssues.length} resolved incidents, ${e.relevantConfluencePages.length} runbooks)`
        )
        .join('; ');
      segments.push(
        `Top Expert Connect teammates for this topic: ${names}. Context sharing keeps the original on-call owner unchanged.`
      );
      addCitation({
        label: 'Teammate Match',
        ref: expertResult.experts[0].displayName,
        source: 'Expert Connect',
      });
    }
  }

  for (const issue of liveData.issues.slice(0, 2)) {
    addCitation({
      label: issue.status,
      ref: issue.key,
      source: issue.projectKey === 'JSM' ? 'Ops Service Desk' : 'Incident Tracker',
    });
  }
  for (const page of liveData.pages.slice(0, 2)) {
    const codeMatch = page.title.match(/\b([A-Z]+-(?:KB-)?\d+|ADR-\d+|LEG-DPA-\d+)\b/i);
    addCitation({
      label: page.spaceName,
      ref: codeMatch ? codeMatch[1].toUpperCase() : page.id.toUpperCase(),
      source: 'Runbooks',
    });
  }

  if (segments.length === 0) {
    const issueSummary =
      liveData.issues.length > 0
        ? `Matching Ops Tracker items: ${liveData.issues
            .slice(0, 3)
            .map((i) => `${i.key} (${i.status}, owner ${i.assignee}): ${i.summary}`)
            .join(' | ')}.`
        : '';
    const pageSummary =
      liveData.pages.length > 0
        ? `Relevant Runbooks & Post-Mortems: ${liveData.pages
            .slice(0, 2)
            .map((p) => `${p.title} (${p.spaceName})`)
            .join(' | ')}.`
        : '';
    const contextSnippets = extractMatchingContextSnippets(
      input.contextSummary,
      message
    );

    if (issueSummary || pageSummary) {
      segments.push(
        `Ops Pilot AI searched ${siteHost} (${status.connectedCount} connected tools) for "${message}". ${[issueSummary, pageSummary].filter(Boolean).join(' ')}`
      );
    } else if (contextSnippets.length > 0) {
      segments.push(
        `Ops Pilot AI checked your permitted ${input.threadName} records: ${contextSnippets
          .slice(0, 2)
          .join(' ')}`
      );
    } else {
      segments.push(
        `Ops Pilot AI unifies Incident Response + DevOps Pipeline memory across ${status.connectedCount} connected engineering tools (${session.permittedDepartments.join(', ')} scope). Ask about an incident (JSM-418), a deployment/PR (PR #284 or PR #295), a runbook, or an expert.`
      );
    }
  }

  return {
    reply: segments.join('\n\n'),
    citations,
    assistant: 'Ops Pilot AI',
    connectionSource: source,
    siteHost,
  };
}

/**
 * Generates actionable meeting agenda items natively via Atlassian Rovo rules & context.
 */
export function generateRovoMeetingAgenda(input: {
  topicType: 'ticket' | 'decision';
  targetRef: string;
  targetTitle: string;
  description?: string;
  department?: string;
  durationMinutes: number;
  existingNotes: string[];
}): RovoAgendaPoint[] {
  const existingSet = new Set(
    input.existingNotes.map((n) => n.trim().toLowerCase())
  );
  const ref = input.targetRef.trim().toUpperCase();
  const desc = (input.description ?? '').toLowerCase();

  const candidates: RovoAgendaPoint[] = [];

  if (input.topicType === 'decision') {
    candidates.push(
      {
        text: `Confirm ${ref} acceptance criteria & rollback triggers`,
        category: 'decision',
      },
      {
        text: `Review cross-team impact across ${input.department ?? 'stakeholders'}`,
        category: 'blocker',
      },
      {
        text: `Assign follow-up Runbook & Post-Mortem update owner`,
        category: 'action',
      },
      {
        text: `Record final sign-off and date in Architecture Decisions log`,
        category: 'note',
      }
    );
  } else {
    candidates.push(
      {
        text: `Verify reproduction & root cause on ${ref}`,
        category: 'blocker',
      },
      {
        text: `Compare ${ref} against prior resolved incident & runbook fixes`,
        category: 'note',
      },
      {
        text: `Confirm safe remediation step with on-call owner`,
        category: 'decision',
      },
      {
        text: `Publish verified post-mortem steps to Runbooks (human approval)`,
        category: 'action',
      }
    );
  }

  if (/saml|sso|auth|okta|redis/i.test(`${input.targetTitle} ${desc}`)) {
    candidates.unshift({
      text: `Validate Okta SAML assertion & Redis cache eviction path`,
      category: 'action',
    });
  }
  if (/sla|dpa|gdpr|legal|renewal|msa/i.test(`${input.targetTitle} ${desc}`)) {
    candidates.unshift({
      text: `Verify Legal DPA compliance clause sign-off before SLA deadline`,
      category: 'blocker',
    });
  }
  if (/db|postgres|pgbouncer|pool|latency/i.test(`${input.targetTitle} ${desc}`)) {
    candidates.unshift({
      text: `Check PgBouncer pool saturation and read-replica routing metrics`,
      category: 'action',
    });
  }

  return candidates
    .filter((pt) => !existingSet.has(pt.text.toLowerCase()))
    .slice(0, Math.min(5, Math.max(3, Math.round(input.durationMinutes / 5))));
}

function resolveFriendlyDocType(mimeType: string, fileName: string): string {
  const lower = fileName.toLowerCase();
  if (mimeType.includes('pdf') || lower.endsWith('.pdf')) return 'PDF Document';
  if (mimeType.includes('wordprocessingml') || lower.endsWith('.docx')) {
    return 'Word Document';
  }
  if (mimeType.includes('spreadsheetml') || lower.endsWith('.xlsx')) {
    return 'Excel Spreadsheet';
  }
  if (mimeType.includes('presentationml') || lower.endsWith('.pptx')) {
    return 'PowerPoint Presentation';
  }
  return 'Uploaded Document';
}

function extractReadableTokensFromBuffer(buffer: Buffer): {
  refs: string[];
  readableLines: string[];
} {
  // Decode UTF-8 / Latin1 printable runs so both XML-based Office files (or plain text payloads)
  // and readable strings inside documents can be surfaced by Rovo without third-party LLM calls.
  const raw = buffer.toString('utf8');
  const strippedXml = raw.replace(/<[^>]+>/g, ' ');
  const printableRuns = strippedXml
    .replace(/[^\x20-\x7E\n]+/g, ' ')
    .split(/\s{2,}|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 16 && /[a-zA-Z]{3,}/.test(s) && !/^PK/.test(s));

  const refMatches = Array.from(
    new Set(
      (strippedXml.match(/\b(?:JSM|ENG|AUTH|SAL|LEG|MKT|HR|FIN|KB|ADR)-\d+\b/gi) ?? [])
        .map((r) => r.toUpperCase())
        .slice(0, 6)
    )
  );

  return {
    refs: refMatches,
    readableLines: printableRuns.slice(0, 5),
  };
}

/**
 * Analyzes uploaded documents cleanly on the backend using Atlassian Rovo + Forge context matching.
 */
export async function runRovoDocumentAnalysis(
  session: AuthenticatedSessionClaims,
  input: {
    fileName: string;
    mimeType: string;
    fileBuffer: Buffer;
    question: string;
  }
): Promise<RovoDocumentAnalysisOutput> {
  const docType = resolveFriendlyDocType(input.mimeType, input.fileName);
  const { refs, readableLines } = extractReadableTokensFromBuffer(input.fileBuffer);
  const searchSeed = [
    input.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
    input.question,
    ...refs,
  ].join(' ');

  const liveData = await querySessionAtlassianData(
    session.sessionId,
    session.permittedDepartments,
    searchSeed,
    4
  );

  const keyPoints: string[] = [];
  for (const line of readableLines.slice(0, 3)) {
    keyPoints.push(line.slice(0, 140));
  }
  for (const issue of liveData.issues.slice(0, 2)) {
    keyPoints.push(`Matched Ops Tracker incident ${issue.key}: ${issue.summary}`);
  }
  for (const page of liveData.pages.slice(0, 2)) {
    keyPoints.push(`Related Runbook: ${page.title} (${page.spaceName})`);
  }
  if (keyPoints.length === 0) {
    keyPoints.push(
      `Indexed ${input.fileName} (${Math.max(1, Math.round(input.fileBuffer.byteLength / 1024))} KB) inside ${session.permittedDepartments.join(', ')} workspace scope.`
    );
    keyPoints.push(
      'Ops Pilot AI matched this file against permitted incident records, runbooks, and architecture decisions.'
    );
  }

  const structuredData: RovoDocumentAnalysisOutput['structuredData'] = [
    { label: 'File Format', value: docType, category: 'Metadata' },
    {
      label: 'File Size',
      value: `${Math.max(1, Math.round(input.fileBuffer.byteLength / 1024))} KB`,
      category: 'Metadata',
    },
    {
      label: 'Access Scope',
      value: session.permittedDepartments.join(', '),
      category: 'Governance',
    },
  ];

  if (refs.length > 0) {
    structuredData.push({
      label: 'Referenced Keys',
      value: refs.join(', '),
      category: 'Workspace Refs',
    });
  }
  if (liveData.issues[0]) {
    structuredData.push({
      label: 'Top Related Incident',
      value: `${liveData.issues[0].key} (${liveData.issues[0].status})`,
      category: 'Incident Tracker',
    });
  }
  if (liveData.pages[0]) {
    structuredData.push({
      label: 'Top Runbook Match',
      value: liveData.pages[0].title,
      category: 'Runbooks',
    });
  }

  const matchedSummary =
    liveData.issues.length > 0 || liveData.pages.length > 0
      ? `Matched ${liveData.issues.length} incident record(s) and ${liveData.pages.length} runbook(s) in ${liveData.siteHost}.`
      : `Indexed under your ${session.workspaceTrack} workspace scope with no cross-department leakage.`;

  const answer = `Ops Pilot AI analyzed ${input.fileName} (${docType}). ${
    readableLines[0]
      ? `Key extracted snippet: "${readableLines[0].slice(0, 140)}". `
      : ''
  }${matchedSummary}`;

  return {
    fileName: input.fileName,
    mimeType: input.mimeType,
    fileSizeBytes: input.fileBuffer.byteLength,
    documentType: docType,
    question: input.question,
    answer,
    summary: `Analyzed by Ops Pilot AI Unified Agent (${liveData.source}). ${matchedSummary}`,
    keyPoints: keyPoints.slice(0, 6),
    structuredData: structuredData.slice(0, 10),
    transport: 'inlineData',
  };
}
