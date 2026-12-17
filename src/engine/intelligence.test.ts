import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeIssueIntelligence,
  buildKnowledgeCaptureDraft,
  classifyRelatedIssues,
  computeHandoverReadiness,
  filterDecisions,
  findMatchingExperts,
  searchKnowledgeFlow,
  supersedeDecision,
} from './intelligence';
import {
  ALL_DEPARTMENTS,
  INITIAL_DECISIONS,
  INITIAL_DOCS,
  INITIAL_EXPERTS,
  INITIAL_HANDOVERS,
  INITIAL_ISSUES,
  INITIAL_PULL_REQUESTS,
} from '../data/seedData';

test('classifyRelatedIssues strictly separates exact duplicates from similar issues', () => {
  const incoming = INITIAL_ISSUES.find((i) => i.key === 'JSM-418')!;
  const { exactDuplicates, similarIssues } = classifyRelatedIssues(
    incoming,
    INITIAL_ISSUES,
    ALL_DEPARTMENTS
  );

  assert.equal(exactDuplicates.length, 1);
  assert.equal(exactDuplicates[0].issue.key, 'JSM-312');
  assert.equal(exactDuplicates[0].matchType, 'exact-duplicate');

  const similarKeys = similarIssues.map((m) => m.issue.key);
  assert.ok(similarKeys.includes('AUTH-189'));
  assert.ok(similarKeys.includes('JSM-274'));
  assert.ok(!similarKeys.includes('JSM-312'));
  assert.ok(similarIssues.every((m) => m.matchType === 'similar'));
});

test('analyzeIssueIntelligence enforces human confirmation guardrail and finds docs and experts', () => {
  const incoming = INITIAL_ISSUES.find((i) => i.key === 'JSM-418')!;
  const analysis = analyzeIssueIntelligence(
    incoming,
    INITIAL_ISSUES,
    INITIAL_DOCS,
    INITIAL_EXPERTS,
    ALL_DEPARTMENTS,
    INITIAL_PULL_REQUESTS
  );

  assert.equal(analysis.exactDuplicates[0].issue.key, 'JSM-312');
  assert.ok(analysis.relatedDocs.some((d) => d.code === 'KB-104'));
  assert.equal(analysis.recommendedExperts[0].expert.name, 'Meera Nair');
  assert.equal(analysis.recommendedExperts[0].preservesOriginalOwner, true);
  assert.match(analysis.confirmationRequiredNote, /not close, transition, or reassign JSM-418/i);
  assert.ok(analysis.teamworkGraphContext);
  assert.equal(analysis.teamworkGraphContext.relatedServiceRequests.length, 2);
  assert.equal(analysis.teamworkGraphContext.connectedJiraIssues.length, 3);
  assert.ok(analysis.teamworkGraphContext.relevantConfluenceDocs.length >= 1);
  assert.ok(analysis.teamworkGraphContext.associatedDevelopers.length >= 2);
  assert.equal(analysis.teamworkGraphContext.relatedRepositories.length, 1);
  assert.equal(
    analysis.teamworkGraphContext.relatedRepositories[0].repository,
    'campus/auth-service-v3'
  );
});

test('findMatchingExperts ranks database experts and filters by team category', () => {
  const pgMatches = findMatchingExperts('postgresql connection pool performance', INITIAL_EXPERTS, {
    teamCategory: 'software',
  });
  assert.ok(pgMatches.length >= 1);
  assert.equal(pgMatches[0].expert.name, 'Rohan Deshmukh');
  assert.equal(pgMatches[0].preservesOriginalOwner, true);

  const bizMatches = findMatchingExperts('admissions campaign brand', INITIAL_EXPERTS, {
    teamCategory: 'business',
  });
  assert.ok(bizMatches.length >= 1);
  assert.equal(bizMatches[0].expert.name, 'Ananya Rao');
});

test('searchKnowledgeFlow enforces department permissions and returns freshness + source citations', () => {
  const engResults = searchKnowledgeFlow(
    'postgresql mongodb billing',
    INITIAL_DOCS,
    INITIAL_DECISIONS,
    INITIAL_ISSUES,
    ['Engineering', 'Finance']
  );
  assert.ok(engResults.some((r) => r.sourceRef.includes('ADR-042')));
  assert.ok(engResults.every((r) => r.accessVerifiedLabel.startsWith('Access verified')));

  // Marketing-only user should NOT see Engineering/Finance-only ADR-042
  const mktOnlyResults = searchKnowledgeFlow(
    'postgresql mongodb',
    INITIAL_DOCS,
    INITIAL_DECISIONS,
    INITIAL_ISSUES,
    ['Marketing']
  );
  assert.equal(
    mktOnlyResults.some((r) => r.sourceRef.includes('ADR-042')),
    false
  );
});

test('filterDecisions and supersedeDecision handle decision lifecycle accurately', () => {
  const validOnly = filterDecisions(INITIAL_DECISIONS, 'PostgreSQL', 'Valid', ALL_DEPARTMENTS);
  assert.equal(validOnly.length, 1);
  assert.equal(validOnly[0].code, 'ADR-042');

  const superseded = supersedeDecision(
    INITIAL_DECISIONS,
    'dec-mkt-014',
    'MKT-029',
    'Updated brand guidelines for 2027'
  );
  const updated = superseded.find((d) => d.id === 'dec-mkt-014')!;
  assert.equal(updated.status, 'Superseded');
  assert.equal(updated.supersededByCode, 'MKT-029');
});

test('computeHandoverReadiness and buildKnowledgeCaptureDraft produce accurate structured outputs', () => {
  const readiness = computeHandoverReadiness(INITIAL_HANDOVERS[0]);
  assert.equal(readiness.completedCount, 3);
  assert.equal(readiness.totalCount, 5);
  assert.equal(readiness.percent, 60);
  assert.equal(readiness.hasOpenBlockers, true);

  const issue = INITIAL_ISSUES.find((i) => i.key === 'JSM-312')!;
  const draft = buildKnowledgeCaptureDraft(issue, 'Aarav Kulkarni', 'Verified in prod canary');
  assert.equal(draft.sourceIssueKey, 'JSM-312');
  assert.equal(draft.status, 'Draft');
  assert.match(draft.actionsTaken, /Verified in prod canary/);
});
