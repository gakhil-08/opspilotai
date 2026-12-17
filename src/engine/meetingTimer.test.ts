import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addAgendaPointToSession,
  buildConfluenceCaptureFromMeeting,
  buildMeetingMarkdownBrief,
  buildTimerSummaryMessage,
  computeAgendaCompletion,
  computeTimerProgress,
  createAgendaPoint,
  createMeetingTimerSession,
  extendTimerSession,
  formatTimerClock,
  mergeAgendaPoints,
  resetTimerSession,
  tickTimerSession,
  toggleAgendaPointInSession,
} from './meetingTimer.ts';

test('createMeetingTimerSession clamps duration and initializes running session', () => {
  const session = createMeetingTimerSession({
    topicType: 'ticket',
    targetRef: 'JSM-418',
    targetTitle: 'Student portal SAML loop',
    durationMinutes: 15,
    agendaNote: 'Confirm Okta relay fix owner',
    nowMs: 1700000000000,
  });

  assert.equal(session.durationSec, 900);
  assert.equal(session.remainingSec, 900);
  assert.equal(session.status, 'running');
  assert.equal(session.targetRef, 'JSM-418');
  assert.equal(session.agendaNote, 'Confirm Okta relay fix owner');
  assert.deepEqual(session.checklist, []);
});

test('formatTimerClock and computeTimerProgress track countdown and urgency thresholds', () => {
  assert.equal(formatTimerClock(905), '15:05');
  assert.equal(formatTimerClock(0), '00:00');

  assert.equal(computeTimerProgress(600, 500).urgency, 'calm');
  assert.equal(computeTimerProgress(600, 120).urgency, 'warning');
  assert.equal(computeTimerProgress(600, 18).urgency, 'critical');
  assert.equal(computeTimerProgress(600, 0).urgency, 'done');
});

test('tickTimerSession, extendTimerSession, and resetTimerSession handle transitions cleanly', () => {
  let session = createMeetingTimerSession({
    topicType: 'decision',
    targetRef: 'ADR-042',
    targetTitle: 'PostgreSQL primary datastore',
    durationMinutes: 1,
  });

  session = tickTimerSession(session, 60);
  assert.equal(session.remainingSec, 0);
  assert.equal(session.status, 'completed');

  session = extendTimerSession(session, 5);
  assert.equal(session.remainingSec, 300);
  assert.equal(session.durationSec, 360);
  assert.equal(session.status, 'running');

  session = resetTimerSession(session);
  assert.equal(session.remainingSec, 360);
  assert.equal(session.status, 'paused');
});

test('agenda checklist completion, toggling, deduplication, and multi-format exports work end-to-end', () => {
  const initialPoints = mergeAgendaPoints(
    [
      createAgendaPoint({
        text: 'Confirm rollback owner',
        category: 'action',
        nowMs: 1000,
      }),
    ],
    [
      { text: 'confirm rollback owner', category: 'action' },
      { text: 'Approve PgBouncer cap increase to 220', category: 'decision' },
    ],
    2000
  );
  assert.equal(initialPoints.length, 2);

  let session = createMeetingTimerSession({
    topicType: 'ticket',
    targetRef: 'ENG-742',
    targetTitle: 'PgBouncer saturation',
    department: 'Engineering',
    durationMinutes: 10,
    agendaNote: 'Agree on pool ceiling before deploy',
    checklist: initialPoints,
  });

  session = toggleAgendaPointInSession(session, session.checklist[0].id);
  session = addAgendaPointToSession(session, {
    text: 'Check staging telemetry alert threshold',
    category: 'blocker',
  });

  const stats = computeAgendaCompletion(session.checklist);
  assert.equal(stats.completed, 1);
  assert.equal(stats.total, 3);
  assert.equal(stats.percent, 33);

  session = {
    ...session,
    remainingSec: 300,
    notes: [
      { id: 'n1', text: 'Increase transaction pool cap to 220', recordedAtClock: '05:00' },
    ],
  };

  const summary = buildTimerSummaryMessage(session, 'Aarav Kulkarni');
  assert.match(summary, /Incident \/ Work Item/);
  assert.match(summary, /ENG-742/);
  assert.match(summary, /5 min logged/);
  assert.match(summary, /1\/3 points completed/);
  assert.match(summary, /Increase transaction pool cap to 220/);

  const markdown = buildMeetingMarkdownBrief(
    session,
    'Aarav Kulkarni',
    '2026-12-07T16:30:00Z'
  );
  assert.match(markdown, /# Meeting Brief — ENG-742: PgBouncer saturation/);
  assert.match(markdown, /- \[x\] \*\*\[Action\]\*\* Confirm rollback owner/);
  assert.match(markdown, /- \[ \] \*\*\[Decision\]\*\* Approve PgBouncer cap increase to 220/);
  assert.match(markdown, /`05:00` Increase transaction pool cap to 220/);

  const draft = buildConfluenceCaptureFromMeeting(
    session,
    'Aarav Kulkarni',
    'Engineering'
  );
  assert.equal(draft.sourceIssueKey, 'ENG-742');
  assert.equal(draft.department, 'Engineering');
  assert.match(draft.outcome, /Completed 1 of 3/);
  assert.match(draft.importantDecisions, /Approve PgBouncer cap increase to 220/);
});
