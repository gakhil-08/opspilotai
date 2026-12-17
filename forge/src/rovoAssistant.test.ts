import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generateRovoMeetingAgenda,
  runRovoAssistantQuery,
  runRovoDocumentAnalysis,
} from './rovoAssistant.ts';
import { issueSessionToken } from './sessionAuth.ts';

test('runRovoAssistantQuery serves Incident Response, DevOps Pipeline, Service Graph, and Expert Connect answers via Ops Pilot AI', async () => {
  const { claims } = issueSessionToken({
    email: 'aarav.kulkarni@campuspilot.ai',
    name: 'Aarav Kulkarni',
    accountRole: 'employee',
    workspaceTrack: 'software',
    department: 'Engineering',
    permittedDepartments: [
      'Engineering',
      'DevOps',
      'QA',
      'Product',
      'Customer Support',
    ],
  });

  const issueReply = await runRovoAssistantQuery(claims, {
    message: 'Analyze JSM-418 duplicates and next steps',
    threadName: 'Incident Response Agent',
    moduleKind: 'issue-intelligence',
    contextSummary: '',
  });
  assert.equal(issueReply.assistant, 'Ops Pilot AI');
  assert.match(issueReply.reply, /JSM-418/);
  assert.ok(issueReply.citations.some((c) => c.ref === 'JSM-418'));

  const prReply = await runRovoAssistantQuery(claims, {
    message: 'Check PR #284 deployment readiness',
    threadName: 'DevOps Pipeline Agent',
    moduleKind: 'pr-deploy',
    contextSummary: '',
  });
  assert.match(prReply.reply, /PR #284/);
  assert.ok(prReply.citations.some((c) => c.ref === 'PR #284'));

  const expertReply = await runRovoAssistantQuery(claims, {
    message: 'Who is the SAML expert for student portal password reset?',
    threadName: 'KnowLink',
    moduleKind: 'expert-connect',
    contextSummary: '',
  });
  assert.match(expertReply.reply, /Meera Nair/);
});

test('runRovoAssistantQuery enforces RBAC department isolation on Business track', async () => {
  const { claims: businessClaims } = issueSessionToken({
    email: 'karan.malhotra@campuspilot.ai',
    name: 'Karan Malhotra',
    accountRole: 'employee',
    workspaceTrack: 'business',
    department: 'Sales',
    permittedDepartments: [
      'Sales',
      'Legal',
      'HR',
      'Marketing',
      'Finance',
      'Operations',
      'Customer Support',
    ],
  });

  const reply = await runRovoAssistantQuery(businessClaims, {
    message: 'Check PR #284 and SAL-310 enterprise renewal SLA',
    threadName: 'Sales & Revenue Ops',
    moduleKind: 'department',
    contextSummary: '',
  });
  assert.equal(reply.assistant, 'Ops Pilot AI');
  assert.doesNotMatch(reply.reply, /Git PR #284/);
  assert.match(reply.reply, /SAL-310/);
});

test('generateRovoMeetingAgenda produces 3-5 domain-specific checklist items', () => {
  const items = generateRovoMeetingAgenda({
    topicType: 'ticket',
    targetRef: 'JSM-418',
    targetTitle: 'Okta SAML redirect loop after password reset',
    description: 'Stale Redis saml cache key causes callback loop.',
    department: 'Engineering',
    durationMinutes: 25,
    existingNotes: [],
  });
  assert.ok(items.length >= 3 && items.length <= 5);
  assert.ok(items.some((item) => /Okta SAML/i.test(item.text)));
});

test('runRovoDocumentAnalysis extracts readable text and matches permitted Atlassian refs', async () => {
  const { claims } = issueSessionToken({
    email: 'emily.carter@campuspilot.ai',
    name: 'Emily Carter',
    accountRole: 'manager',
    workspaceTrack: 'executive',
    department: 'Operations',
    permittedDepartments: [
      'Engineering',
      'DevOps',
      'QA',
      'Product',
      'Customer Support',
      'Sales',
      'Legal',
      'HR',
      'Marketing',
      'Finance',
      'Operations',
    ],
  });

  const docText = Buffer.from(
    'Post-incident review for JSM-418 Okta SAML redirect fix and SAL-310 SLA milestone',
    'utf8'
  );
  const result = await runRovoDocumentAnalysis(claims, {
    fileName: 'jsm418_saml_review.docx',
    mimeType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    fileBuffer: docText,
    question: 'Summarize linked tickets',
  });
  assert.equal(result.documentType, 'Word Document');
  assert.match(result.summary, /Ops Pilot AI Unified Agent/);
  assert.ok(
    result.structuredData.some(
      (d) => d.label === 'Referenced Keys' && d.value.includes('JSM-418')
    )
  );
});
