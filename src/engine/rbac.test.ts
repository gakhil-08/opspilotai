import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_TRACK_DEPARTMENTS,
  BUSINESS_DEPARTMENTS,
  SOFTWARE_DEPARTMENTS,
  canAccessBusinessSlas,
  canAccessIssueIntelligence,
  canAccessManagerDashboard,
  canAccessPullRequests,
  canExportExecutiveBrief,
  canSwitchTeamFocus,
  clampPermittedDepartmentsForTrack,
  filterDecisionsForAccess,
  filterDocsForAccess,
  filterExpertsForAccess,
  filterHandoversForAccess,
  filterIssuesForAccess,
  filterPullRequestsForAccess,
  filterRoutinesForAccess,
  filterSlasForAccess,
  filterThreadsForAccess,
  filterVideosForAccess,
  isModuleAllowedForTrack,
  resolveWorkspaceTrack,
} from './rbac.ts';
import {
  INITIAL_BUSINESS_SLAS,
  INITIAL_DECISIONS,
  INITIAL_DOCS,
  INITIAL_EXPERTS,
  INITIAL_HANDOVERS,
  INITIAL_ISSUES,
  INITIAL_PULL_REQUESTS,
  INITIAL_ROUTINES,
  INITIAL_THREADS,
  INITIAL_VIDEOS,
} from '../data/seedData.ts';
import {
  extractBearerToken,
  issueSessionToken,
  revokeSessionToken,
  verifySessionToken,
} from '../../forge/src/sessionAuth.ts';
import { createDemoAtlassianClient } from '../../forge/src/demoAtlassianAdapter.ts';

test('SOFTWARE_DEPARTMENTS and BUSINESS_DEPARTMENTS are disjoint and clamp cross-track escalation', () => {
  const swSet = new Set(SOFTWARE_DEPARTMENTS);
  for (const dept of BUSINESS_DEPARTMENTS) {
    assert.equal(swSet.has(dept), false, `Department ${dept} should not overlap tracks`);
  }

  assert.equal(resolveWorkspaceTrack('manager', 'software'), 'executive');
  assert.equal(resolveWorkspaceTrack('manager', 'business'), 'executive');
  assert.equal(resolveWorkspaceTrack('employee', 'business'), 'business');
  assert.equal(resolveWorkspaceTrack('employee', 'executive'), 'software');

  // Software employee attempting to request Sales/Legal gets clamped back to Software track
  const clampedSoftware = clampPermittedDepartmentsForTrack(
    ['Engineering', 'Sales', 'Legal'],
    'software'
  );
  assert.deepEqual(clampedSoftware, ['Engineering']);

  const fallbackBusiness = clampPermittedDepartmentsForTrack(
    ['Engineering', 'DevOps'],
    'business'
  );
  assert.deepEqual(fallbackBusiness, [...BUSINESS_DEPARTMENTS]);
});

test('module and capability gates strictly separate Software, Business, and Manager tracks', () => {
  assert.equal(isModuleAllowedForTrack('pr-deploy', 'software'), true);
  assert.equal(isModuleAllowedForTrack('issue-intelligence', 'software'), true);
  assert.equal(canAccessPullRequests('software'), true);
  assert.equal(canAccessIssueIntelligence('software'), true);
  assert.equal(canAccessBusinessSlas('software'), false);
  assert.equal(canExportExecutiveBrief('software'), false);
  assert.equal(canSwitchTeamFocus('software'), false);
  assert.equal(canAccessManagerDashboard('software'), false);

  assert.equal(isModuleAllowedForTrack('pr-deploy', 'business'), false);
  assert.equal(isModuleAllowedForTrack('issue-intelligence', 'business'), false);
  assert.equal(isModuleAllowedForTrack('teamwork-graph', 'business'), true);
  assert.equal(canAccessPullRequests('business'), false);
  assert.equal(canAccessIssueIntelligence('business'), false);
  assert.equal(canAccessBusinessSlas('business'), true);
  assert.equal(canExportExecutiveBrief('business'), true);
  assert.equal(canSwitchTeamFocus('business'), false);
  assert.equal(canAccessManagerDashboard('business'), false);

  assert.equal(canSwitchTeamFocus('executive'), true);
  assert.equal(canAccessManagerDashboard('executive'), true);
  assert.equal(canAccessPullRequests('executive'), true);
  assert.equal(canAccessIssueIntelligence('executive'), true);
  assert.equal(canAccessBusinessSlas('executive'), true);
  assert.equal(canExportExecutiveBrief('executive'), true);
});

test('Software employee dataset filters isolate Business channels, SLAs, docs, handovers, and experts', () => {
  const swDepts = [...SOFTWARE_DEPARTMENTS];
  const threads = filterThreadsForAccess(INITIAL_THREADS, 'software', swDepts);
  const threadIds = new Set(threads.map((t) => t.id));

  assert.equal(threadIds.has('thread-pr-deploy'), true);
  assert.equal(threadIds.has('thread-issues'), true);
  assert.equal(threadIds.has('thread-eng'), true);
  for (const deniedId of [
    'thread-sales',
    'thread-legal',
    'thread-hr',
    'thread-marketing',
    'thread-finance',
  ]) {
    assert.equal(threadIds.has(deniedId), false, `Software should not see ${deniedId}`);
  }

  assert.equal(filterSlasForAccess(INITIAL_BUSINESS_SLAS, 'software', swDepts).length, 0);

  const docCodes = new Set(filterDocsForAccess(INITIAL_DOCS, 'software', swDepts).map((d) => d.code));
  assert.equal(docCodes.has('KB-104'), true);
  assert.equal(docCodes.has('DB-209'), true);
  for (const deniedDoc of ['SAL-KB-09', 'LEG-DPA-04', 'FIN-2026-Q3', 'HR-041', 'MKT-KB-22']) {
    assert.equal(docCodes.has(deniedDoc), false, `Software should not see ${deniedDoc}`);
  }

  const handoverKeys = filterHandoversForAccess(INITIAL_HANDOVERS, 'software', swDepts).map(
    (h) => h.projectKey
  );
  assert.deepEqual(handoverKeys, ['AUTH-V3']);

  const decisionCodes = new Set(
    filterDecisionsForAccess(INITIAL_DECISIONS, 'software', swDepts).map((d) => d.code)
  );
  assert.equal(decisionCodes.has('ADR-042'), true);
  assert.equal(decisionCodes.has('DEC-019'), true);
  assert.equal(decisionCodes.has('LEG-005'), false);
  assert.equal(decisionCodes.has('MKT-014'), false);
  assert.equal(decisionCodes.has('FIN-008'), false);

  const experts = filterExpertsForAccess(INITIAL_EXPERTS, 'software', swDepts);
  assert.equal(experts.every((e) => e.teamCategory === 'software'), true);
});

test('Business team dataset filters isolate PRs, Engineering issues, runbooks, ADRs, and videos', () => {
  const bizDepts = [...BUSINESS_DEPARTMENTS];
  const threads = filterThreadsForAccess(INITIAL_THREADS, 'business', bizDepts);
  const threadIds = new Set(threads.map((t) => t.id));

  assert.equal(threadIds.has('thread-pr-deploy'), false);
  assert.equal(threadIds.has('thread-issues'), false);
  assert.equal(threadIds.has('thread-eng'), false);
  for (const allowedId of [
    'thread-sales',
    'thread-legal',
    'thread-hr',
    'thread-marketing',
    'thread-finance',
  ]) {
    assert.equal(threadIds.has(allowedId), true, `Business should see ${allowedId}`);
  }

  assert.equal(filterPullRequestsForAccess(INITIAL_PULL_REQUESTS, 'business').length, 0);

  const issueKeys = new Set(
    filterIssuesForAccess(INITIAL_ISSUES, 'business', bizDepts).map((i) => i.key)
  );
  assert.equal(issueKeys.has('SAL-310'), true);
  assert.equal(issueKeys.has('LEG-118'), true);
  assert.equal(issueKeys.has('MKT-204'), true);
  for (const deniedIssue of ['JSM-418', 'JSM-312', 'AUTH-189', 'JSM-274', 'ENG-742']) {
    assert.equal(issueKeys.has(deniedIssue), false, `Business should not see ${deniedIssue}`);
  }

  const docCodes = new Set(filterDocsForAccess(INITIAL_DOCS, 'business', bizDepts).map((d) => d.code));
  assert.equal(docCodes.has('SAL-KB-09'), true);
  assert.equal(docCodes.has('LEG-DPA-04'), true);
  assert.equal(docCodes.has('KB-104'), false);
  assert.equal(docCodes.has('DB-209'), false);

  const decisionCodes = new Set(
    filterDecisionsForAccess(INITIAL_DECISIONS, 'business', bizDepts).map((d) => d.code)
  );
  assert.equal(decisionCodes.has('DEC-019'), true);
  assert.equal(decisionCodes.has('LEG-005'), true);
  assert.equal(decisionCodes.has('ADR-042'), false);
  assert.equal(decisionCodes.has('ADR-021'), false);

  const handoverKeys = filterHandoversForAccess(INITIAL_HANDOVERS, 'business', bizDepts).map(
    (h) => h.projectKey
  );
  assert.deepEqual(handoverKeys, ['MKT-Q4']);

  const videoCodes = filterVideosForAccess(INITIAL_VIDEOS, 'business', bizDepts).map((v) => v.code);
  assert.deepEqual(videoCodes, ['LOOM-884']);

  const slas = filterSlasForAccess(INITIAL_BUSINESS_SLAS, 'business', bizDepts);
  assert.equal(slas.length, 5);

  const experts = filterExpertsForAccess(INITIAL_EXPERTS, 'business', bizDepts);
  assert.equal(experts.every((e) => e.teamCategory === 'business'), true);

  const routines = filterRoutinesForAccess(INITIAL_ROUTINES, 'business');
  assert.equal(
    routines.some((r) => r.module === 'issue-intelligence'),
    false
  );
});

test('Executive Manager track retains full visibility across all departments', () => {
  const execDepts = [...ALL_TRACK_DEPARTMENTS];
  assert.equal(
    filterThreadsForAccess(INITIAL_THREADS, 'executive', execDepts).length,
    INITIAL_THREADS.length
  );
  assert.equal(
    filterPullRequestsForAccess(INITIAL_PULL_REQUESTS, 'executive').length,
    INITIAL_PULL_REQUESTS.length
  );
  assert.equal(
    filterSlasForAccess(INITIAL_BUSINESS_SLAS, 'executive', execDepts).length,
    INITIAL_BUSINESS_SLAS.length
  );
});

test('sessionAuth issues, verifies, rejects tampered tokens, and supports revocation', () => {
  const { token, claims } = issueSessionToken({
    email: 'karan@campuspilot.ai',
    name: 'Karan Malhotra',
    accountRole: 'employee',
    workspaceTrack: 'business',
    department: 'Sales',
    permittedDepartments: [...BUSINESS_DEPARTMENTS],
  });

  assert.equal(extractBearerToken(`Bearer ${token}`), token);
  assert.equal(extractBearerToken('Basic abc'), null);

  const verified = verifySessionToken(token);
  assert.ok(verified);
  assert.equal(verified.sessionId, claims.sessionId);
  assert.equal(verified.workspaceTrack, 'business');

  const tampered = `${token.slice(0, -4)}zzzz`;
  assert.equal(verifySessionToken(tampered), null);
  assert.equal(verifySessionToken('invalid-token'), null);

  assert.equal(revokeSessionToken(token), true);
  assert.equal(verifySessionToken(token), null);
});

test('createDemoAtlassianClient enforces server-side department scoping on Jira & Confluence', async () => {
  const swClient = createDemoAtlassianClient(undefined, undefined, {
    permittedDepartments: [...SOFTWARE_DEPARTMENTS],
  });
  const swIssues = await swClient.searchJiraIssues('');
  const swKeys = new Set(swIssues.map((i) => i.key));
  assert.equal(swKeys.has('JSM-418'), true);
  assert.equal(swKeys.has('SAL-310'), false);
  assert.equal(swKeys.has('LEG-118'), false);
  assert.equal(await swClient.getJiraIssue('SAL-310'), null);

  const swPages = await swClient.searchConfluenceContent('');
  const swPageIds = new Set(swPages.map((p) => p.id));
  assert.equal(swPageIds.has('kb-104'), true);
  assert.equal(swPageIds.has('sal-kb-09'), false);
  assert.equal(swPageIds.has('leg-dpa-04'), false);

  const bizClient = createDemoAtlassianClient(undefined, undefined, {
    permittedDepartments: [...BUSINESS_DEPARTMENTS],
  });
  const bizIssues = await bizClient.searchJiraIssues('');
  const bizKeys = new Set(bizIssues.map((i) => i.key));
  assert.equal(bizKeys.has('SAL-310'), true);
  assert.equal(bizKeys.has('LEG-118'), true);
  assert.equal(bizKeys.has('JSM-418'), false);
  assert.equal(bizKeys.has('ENG-742'), false);
  assert.equal(await bizClient.getJiraIssue('JSM-418'), null);

  const bizPages = await bizClient.searchConfluenceContent('');
  const bizPageIds = new Set(bizPages.map((p) => p.id));
  assert.equal(bizPageIds.has('sal-kb-09'), true);
  assert.equal(bizPageIds.has('leg-dpa-04'), true);
  assert.equal(bizPageIds.has('kb-104'), false);
  assert.equal(bizPageIds.has('db-209'), false);
});
