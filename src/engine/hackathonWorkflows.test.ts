import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_DEPARTMENTS,
  INITIAL_BUSINESS_SLAS,
  INITIAL_DECISIONS,
  INITIAL_DOCS,
  INITIAL_EXPERTS,
  INITIAL_HANDOVERS,
  INITIAL_ISSUES,
  INITIAL_PULL_REQUESTS,
  INITIAL_THREADS,
} from '../data/seedData';
import {
  buildExecutiveBusinessBriefDraft,
  buildTeamworkGraph,
  evaluatePullRequestReadiness,
  filterThreadsByTeamMode,
  findShortestGraphPath,
  formatExecutiveBriefMarkdown,
} from './hackathonWorkflows';

test('evaluatePullRequestReadiness ranks reviewers without changing ownership and surfaces blockers', () => {
  const pr284 = INITIAL_PULL_REQUESTS.find((p) => p.prNumber === 284)!;
  const report284 = evaluatePullRequestReadiness(
    pr284,
    INITIAL_ISSUES,
    INITIAL_DECISIONS,
    INITIAL_DOCS,
    INITIAL_EXPERTS,
    ALL_DEPARTMENTS
  );

  assert.equal(report284.readinessLabel, 'Ready for Canary');
  assert.ok(report284.linkedIssues.some((i) => i.key === 'JSM-418'));
  assert.ok(report284.linkedDecisions.some((d) => d.code === 'ADR-042'));
  assert.ok(report284.suggestedReviewers.length >= 1);
  assert.equal(report284.suggestedReviewers[0].preservesOriginalOwner, true);

  const pr295 = INITIAL_PULL_REQUESTS.find((p) => p.prNumber === 295)!;
  const report295 = evaluatePullRequestReadiness(
    pr295,
    INITIAL_ISSUES,
    INITIAL_DECISIONS,
    INITIAL_DOCS,
    INITIAL_EXPERTS,
    ALL_DEPARTMENTS
  );
  assert.equal(report295.readinessLabel, 'Blocked');
  assert.ok(report295.blockingReasons.length >= 2);
});

test('buildTeamworkGraph connects Software PRs to Legal & Sales SLAs and finds shortest path', () => {
  const full = buildTeamworkGraph({
    experts: INITIAL_EXPERTS,
    issues: INITIAL_ISSUES,
    pullRequests: INITIAL_PULL_REQUESTS,
    docs: INITIAL_DOCS,
    decisions: INITIAL_DECISIONS,
    slas: INITIAL_BUSINESS_SLAS,
    filter: 'all',
  });

  const path = findShortestGraphPath(full.nodes, full.edges, 'pr-295', 'sla-sal-310');
  assert.ok(path);
  assert.deepEqual(path!.nodeIds, ['pr-295', 'issue-leg-118', 'sla-sal-310']);

  const resolutionChain = findShortestGraphPath(
    full.nodes,
    full.edges,
    'issue-jsm-418',
    'sol-jsm-312'
  );
  assert.ok(resolutionChain);
  assert.deepEqual(resolutionChain!.nodeIds, [
    'issue-jsm-418',
    'doc-kb-104',
    'repo-campus-auth-service-v3',
    'exp-meera',
    'sol-jsm-312',
  ]);

  const blockersOnly = buildTeamworkGraph({
    experts: INITIAL_EXPERTS,
    issues: INITIAL_ISSUES,
    pullRequests: INITIAL_PULL_REQUESTS,
    docs: INITIAL_DOCS,
    decisions: INITIAL_DECISIONS,
    slas: INITIAL_BUSINESS_SLAS,
    filter: 'blockers',
  });
  assert.ok(blockersOnly.nodes.every((n) => Boolean(n.blocker)));
});

test('filterThreadsByTeamMode separates Software vs Business tracks while retaining shared hubs', () => {
  const swThreads = filterThreadsByTeamMode(INITIAL_THREADS, 'software');
  assert.ok(swThreads.some((t) => t.id === 'thread-pr-deploy'));
  assert.ok(!swThreads.some((t) => t.id === 'thread-sales'));
  assert.ok(!swThreads.some((t) => t.id === 'thread-legal'));

  const bizThreads = filterThreadsByTeamMode(INITIAL_THREADS, 'business');
  assert.ok(bizThreads.some((t) => t.id === 'thread-sales'));
  assert.ok(bizThreads.some((t) => t.id === 'thread-legal'));
  assert.ok(!bizThreads.some((t) => t.id === 'thread-pr-deploy'));
});

test('buildExecutiveBusinessBriefDraft and formatExecutiveBriefMarkdown include Sales & Legal SLAs', () => {
  const draft = buildExecutiveBusinessBriefDraft({
    authorName: 'Emily Carter',
    teamFocus: 'business',
    slas: INITIAL_BUSINESS_SLAS,
    issues: INITIAL_ISSUES,
    handovers: INITIAL_HANDOVERS,
    decisions: INITIAL_DECISIONS,
    pullRequests: INITIAL_PULL_REQUESTS,
  });

  assert.match(draft.slaSummary, /SAL-310/);
  assert.match(draft.slaSummary, /LEG-118/);
  const md = formatExecutiveBriefMarkdown(draft);
  assert.match(md, /## Department SLA & Operational Health/);
  assert.match(md, /Shreya Deshpande/);
});
