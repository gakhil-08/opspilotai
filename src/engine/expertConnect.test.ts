import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_DOCS, INITIAL_EXPERTS, INITIAL_ISSUES } from '../data/seedData';
import type { JiraIssue, KnowledgeDocument } from '../types/campuspilot';
import {
  rankExpertsForTopic,
  rankExpertsForTopicWithDetails,
} from './expertConnect';

test('rankExpertsForTopic ranks Meera Nair #1 for SAML password reset topic from Jira + Confluence frequency', () => {
  const ranked = rankExpertsForTopic(
    'student portal password reset saml',
    INITIAL_ISSUES,
    INITIAL_DOCS,
    { knownExperts: INITIAL_EXPERTS }
  );

  assert.ok(ranked.length >= 2, 'Expected multiple matching contributors');
  assert.equal(ranked[0].name, 'Meera Nair');
  assert.ok(ranked[0].resolvedIssueKeys.includes('JSM-312'));
  assert.ok(ranked[0].resolvedIssueKeys.includes('AUTH-189'));
  assert.ok(ranked[0].authoredDocIds.includes('doc-kb104'));
});

test('rankExpertsForTopic ranks Rohan Deshmukh #1 for PostgreSQL PgBouncer topic', () => {
  const ranked = rankExpertsForTopic(
    'postgresql pgbouncer connection pool',
    INITIAL_ISSUES,
    INITIAL_DOCS,
    { knownExperts: INITIAL_EXPERTS }
  );

  assert.ok(ranked.length >= 1);
  assert.equal(ranked[0].name, 'Rohan Deshmukh');
  assert.ok(ranked[0].authoredDocIds.includes('doc-pg-tuning'));
});

test('rankExpertsForTopic synthesizes ColleagueExpert objects even without knownExperts directory', () => {
  const customIssues: JiraIssue[] = [
    {
      ...INITIAL_ISSUES[1],
      id: 'i-1',
      key: 'NET-101',
      department: 'DevOps',
      title: 'Campus WiFi radius auth drop in library',
      description: 'RADIUS controller timeout during peak exam login.',
      assignee: 'Tara Iyer',
      reporter: 'Karan Mehta',
      status: 'Resolved',
      tags: ['wifi', 'radius', 'network'],
      symptoms: ['radius timeout'],
    },
    {
      ...INITIAL_ISSUES[1],
      id: 'i-2',
      key: 'NET-102',
      department: 'DevOps',
      title: 'Campus WiFi VLAN roaming failure',
      description: 'Students lose WiFi sessions when moving between floors.',
      assignee: 'Tara Iyer',
      reporter: 'Karan Mehta',
      status: 'Resolved',
      tags: ['wifi', 'vlan', 'network'],
      symptoms: ['wifi disconnect'],
    },
    {
      ...INITIAL_ISSUES[1],
      id: 'i-3',
      key: 'NET-103',
      department: 'DevOps',
      title: 'Library WiFi captive portal timeout',
      description: 'Captive portal redirect hangs on mobile.',
      assignee: 'Karan Mehta',
      reporter: 'Tara Iyer',
      status: 'Open',
      tags: ['wifi', 'portal'],
      symptoms: ['captive portal hang'],
    },
  ];

  const customDocs: KnowledgeDocument[] = [
    {
      ...INITIAL_DOCS[0],
      id: 'd-wifi-1',
      code: 'NET-KB-01',
      title: 'Campus WiFi & RADIUS Troubleshooting Runbook',
      author: 'Tara Iyer',
      department: 'DevOps',
      tags: ['wifi', 'radius', 'network'],
    },
  ];

  const results = rankExpertsForTopicWithDetails('wifi radius', customIssues, customDocs);

  assert.equal(results.length, 2);
  assert.equal(results[0].expert.name, 'Tara Iyer');
  assert.equal(results[0].expert.initials, 'TI');
  assert.equal(results[0].expert.teamCategory, 'software');
  assert.equal(results[0].breakdown.resolvedTickets.length, 2);
  assert.equal(results[0].breakdown.authoredDocs.length, 1);
  assert.equal(results[1].expert.name, 'Karan Mehta');
});

test('rankExpertsForTopic respects teamCategory filter and empty topic fallback', () => {
  const businessOnly = rankExpertsForTopic('', INITIAL_ISSUES, INITIAL_DOCS, {
    knownExperts: INITIAL_EXPERTS,
    teamCategory: 'business',
  });

  assert.ok(businessOnly.length > 0);
  assert.ok(businessOnly.every((e) => e.teamCategory === 'business'));
  assert.ok(businessOnly.some((e) => e.name === 'Ananya Rao'));
});

test('rankExpertsForTopic returns empty list when no Jira issues or Confluence docs match an unrelated topic', () => {
  const ranked = rankExpertsForTopic(
    'quantum astrophysics telescope calibration',
    INITIAL_ISSUES,
    INITIAL_DOCS,
    { knownExperts: INITIAL_EXPERTS }
  );

  assert.equal(ranked.length, 0);
});

test('rankExpertsForTopic enforces permittedDepartments access boundaries', () => {
  const marketingOnly = rankExpertsForTopic(
    'password reset saml',
    INITIAL_ISSUES,
    INITIAL_DOCS,
    {
      knownExperts: INITIAL_EXPERTS,
      permittedDepartments: ['Marketing'],
    }
  );

  assert.equal(marketingOnly.length, 0);
});
