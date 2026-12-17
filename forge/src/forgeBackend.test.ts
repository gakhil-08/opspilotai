import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createForgeApiClient,
  extractPlainTextFromAdf,
  type ForgeApiLike,
} from './jiraConfluenceClient';
import {
  analyzeIncomingIssue,
  buildIdfMap,
  computeTfIdfVector,
  cosineSimilarity,
  extractIssueMetadata,
  tokenizeText,
} from './issueIntelligence';
import { searchExperts } from './expertConnect.ts';
import { registerCampusPilotResolvers, type ForgeResolverLike } from './index.ts';
import { analyzePrDeploymentReadiness } from './prDeploymentAnalyzer.ts';
import { queryTeamworkGraph } from './teamworkGraph.ts';
import {
  createDemoAtlassianClient,
  DEMO_RAW_CONFLUENCE_PAGES,
  DEMO_RAW_JIRA_ISSUES,
} from './demoAtlassianAdapter.ts';

test('extractPlainTextFromAdf extracts nested Atlassian Document Format text cleanly', () => {
  const adf = DEMO_RAW_JIRA_ISSUES[0].fields.description;
  const plain = extractPlainTextFromAdf(adf);
  assert.match(plain, /redirected in a loop/i);
  assert.match(plain, /Okta self-service SSO/i);
});

test('extractIssueMetadata pulls structured Jira metadata and resolution comments', () => {
  const meta = extractIssueMetadata(DEMO_RAW_JIRA_ISSUES[1]); // JSM-312
  assert.equal(meta.key, 'JSM-312');
  assert.equal(meta.projectKey, 'JSM');
  assert.equal(meta.isResolved, true);
  assert.equal(meta.assigneeName, 'Meera Nair');
  assert.ok(meta.components.includes('student portal'));
  assert.ok(meta.labels.includes('saml'));
  assert.match(meta.resolutionNotes ?? '', /stale saml:sess Redis key/i);
  assert.equal(meta.commentAuthors.length, 2);
});

test('TF-IDF cosine similarity ranks closely related text higher than unrelated text', () => {
  const docs = [
    tokenizeText('student portal login redirect loop after password reset saml'),
    tokenizeText('student portal fails redirect loop password reset saml redis'),
    tokenizeText('postgresql connection pool exhaustion pgbouncer enrollment spike'),
  ];
  const idf = buildIdfMap(docs);
  const v0 = computeTfIdfVector(docs[0], idf);
  const v1 = computeTfIdfVector(docs[1], idf);
  const v2 = computeTfIdfVector(docs[2], idf);

  const simRelated = cosineSimilarity(v0, v1);
  const simUnrelated = cosineSimilarity(v0, v2);
  assert.ok(simRelated > 0.55, `Expected high cosine similarity, got ${simRelated}`);
  assert.ok(simUnrelated < 0.1, `Expected low cosine similarity, got ${simUnrelated}`);
});

test('analyzeIncomingIssue retrieves Jira issues and separates exact duplicates from similar tickets', async () => {
  const client = createDemoAtlassianClient();
  const result = await analyzeIncomingIssue(client, { issueKey: 'JSM-418' });

  assert.equal(result.incoming.key, 'JSM-418');
  assert.equal(result.comparisonMethod, 'tfidf-cosine-plus-metadata');
  assert.ok(result.scannedIssueCount >= 5);

  assert.equal(result.exactDuplicates.length, 1);
  assert.equal(result.exactDuplicates[0].issue.key, 'JSM-312');
  assert.equal(result.exactDuplicates[0].classification, 'exact-duplicate');
  assert.ok(result.exactDuplicates[0].vectorCosineSimilarity > 0.4);

  const similarKeys = result.similarIssues.map((s) => s.issue.key);
  assert.ok(similarKeys.includes('AUTH-189'));
  assert.ok(similarKeys.includes('JSM-274'));
  assert.ok(!similarKeys.includes('JSM-312'));

  assert.equal(result.guardrails.autoMutated, false);
  assert.equal(result.guardrails.confirmationRequired, true);
});

test('searchExperts combines Jira ticket history and Confluence authorship to rank experts', async () => {
  const client = createDemoAtlassianClient();

  // Topic 1: SAML / SSO student portal issues -> Meera Nair should rank #1
  const ssoResult = await searchExperts(client, {
    topic: 'student portal saml password reset okta',
  });
  assert.ok(ssoResult.experts.length >= 2);
  assert.equal(ssoResult.experts[0].displayName, 'Meera Nair');
  assert.equal(ssoResult.experts[0].ownershipPolicy, 'knowledge-sharing-only');
  assert.ok(ssoResult.experts[0].interactionBreakdown.resolvedJiraCount >= 2);
  assert.ok(ssoResult.experts[0].interactionBreakdown.confluencePagesAuthored >= 1);
  assert.ok(ssoResult.experts[0].relevantConfluencePages.some((p) => p.id === 'kb-104'));

  // Topic 2: PostgreSQL / ENG project -> Rohan Deshmukh should rank #1
  const pgResult = await searchExperts(client, {
    topic: 'postgresql pgbouncer performance',
    projectKey: 'ENG',
  });
  assert.ok(pgResult.experts.length >= 1);
  assert.equal(pgResult.experts[0].displayName, 'Rohan Deshmukh');
  assert.equal(pgResult.experts[0].interactionBreakdown.resolvedJiraCount, 2);
  assert.equal(pgResult.experts[0].interactionBreakdown.confluencePagesAuthored, 2);
  assert.match(pgResult.experts[0].contextSummary, /resolved 2 related Jira tickets/i);
});

test('registerCampusPilotResolvers binds analyzeIssueIntelligence and searchExpertConnect with user-scoped Forge API', async () => {
  const registered = new Map<
    string,
    (req: { payload?: Record<string, unknown>; context?: Record<string, unknown> }) => Promise<unknown>
  >();
  let asUserCalls = 0;
  let jiraCalls = 0;
  let confluenceCalls = 0;

  const mockResolver: ForgeResolverLike = {
    define(name, fn) {
      registered.set(name, fn);
    },
    getDefinitions() {
      return registered;
    },
  };

  const mockApi: ForgeApiLike = {
    asUser() {
      asUserCalls += 1;
      return {
        async requestJira(routeVal) {
          jiraCalls += 1;
          const url = String(routeVal);
          if (url.includes('/rest/api/3/issue/JSM-418')) {
            return {
              ok: true,
              status: 200,
              async json() {
                return DEMO_RAW_JIRA_ISSUES[0];
              },
              async text() {
                return '';
              },
            };
          }
          return {
            ok: true,
            status: 200,
            async json() {
              return { issues: DEMO_RAW_JIRA_ISSUES };
            },
            async text() {
              return '';
            },
          };
        },
        async requestConfluence() {
          confluenceCalls += 1;
          return {
            ok: true,
            status: 200,
            async json() {
              return { results: DEMO_RAW_CONFLUENCE_PAGES };
            },
            async text() {
              return '';
            },
          };
        },
      };
    },
  };

  const mockRoute = (strings: TemplateStringsArray, ...vals: unknown[]) =>
    strings.reduce((acc, str, idx) => acc + str + (vals[idx] ?? ''), '');

  // Verify createForgeApiClient directly too
  const directClient = createForgeApiClient(mockApi, mockRoute);
  assert.ok(typeof directClient.searchJiraIssues === 'function');

  registerCampusPilotResolvers(mockResolver, mockApi, mockRoute);
  assert.ok(registered.has('analyzeIssueIntelligence'));
  assert.ok(registered.has('searchExpertConnect'));

  const issueFn = registered.get('analyzeIssueIntelligence')!;
  const issueOut = (await issueFn({
    context: { extension: { issue: { key: 'JSM-418' } } },
  })) as { exactDuplicates: Array<{ issue: { key: string } }> };
  assert.equal(issueOut.exactDuplicates[0].issue.key, 'JSM-312');

  const expertFn = registered.get('searchExpertConnect')!;
  const expertOut = (await expertFn({
    payload: { topic: 'postgresql pgbouncer', projectKey: 'ENG' },
  })) as { experts: Array<{ displayName: string }> };
  assert.equal(expertOut.experts[0].displayName, 'Rohan Deshmukh');

  assert.ok(asUserCalls >= 2);
  assert.ok(jiraCalls >= 3);
  assert.ok(confluenceCalls >= 1);
  assert.ok(registered.has('analyzePrDeploymentReadiness'));
  assert.ok(registered.has('analyze-pr-readiness'));
  assert.ok(registered.has('queryTeamworkGraph'));
  assert.ok(registered.has('trace-teamwork-graph'));
  assert.ok(registered.has('draft-business-brief'));
});

test('analyzePrDeploymentReadiness links Jira issues, Confluence docs, reviewers, and enforces guardrails', async () => {
  const client = createDemoAtlassianClient();
  const pr284 = await analyzePrDeploymentReadiness(client, { prId: 'pr-284' });
  assert.equal(pr284.pullRequest.prNumber, 284);
  assert.equal(pr284.readinessLabel, 'Ready for Canary');
  assert.ok(pr284.linkedIssues.some((i) => i.key === 'JSM-418'));
  assert.ok(pr284.linkedConfluenceDocs.some((d) => d.id === 'kb-104'));
  assert.equal(pr284.suggestedReviewers[0].ownershipPolicy, 'review-advice-only');
  assert.equal(pr284.guardrails.autoMerged, false);
  assert.equal(pr284.guardrails.confirmationRequired, true);

  const pr295 = await analyzePrDeploymentReadiness(client, { prId: '295' });
  assert.equal(pr295.readinessLabel, 'Blocked');
  assert.ok(pr295.linkedIssues.some((i) => i.key === 'LEG-118'));
  assert.ok(pr295.linkedIssues.some((i) => i.key === 'SAL-310'));
});

test('queryTeamworkGraph builds Software + Business nodes and resolves shortest dependency path', async () => {
  const client = createDemoAtlassianClient();
  const fullGraph = await queryTeamworkGraph(client, {
    focusTeam: 'all',
    sourceNodeId: 'pr-295',
    targetNodeId: 'sla-sal-310',
  });
  assert.ok(fullGraph.stats.softwareNodes >= 4);
  assert.ok(fullGraph.stats.businessNodes >= 4);
  assert.ok(fullGraph.shortestPath);
  assert.deepEqual(fullGraph.shortestPath!.nodeIds, [
    'pr-295',
    'issue-leg-118',
    'sla-sal-310',
  ]);

  const swOnly = await queryTeamworkGraph(client, { focusTeam: 'software' });
  assert.equal(swOnly.stats.businessNodes, 0);
});
