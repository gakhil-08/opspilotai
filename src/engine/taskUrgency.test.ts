import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INITIAL_ISSUES,
  INITIAL_THREADS,
} from '../data/seedData.ts';
import {
  resolveManagerTaskUrgency,
  resolveWorkspaceTaskUrgency,
} from './taskUrgency.ts';
import { buildManagerProjectPortfolio } from './managerProjects.ts';

test('resolveWorkspaceTaskUrgency accelerates pulse for critical and high open tickets and calms for resolved tickets', () => {
  const engThread =
    INITIAL_THREADS.find((t) => t.id === 'thread-eng') ?? INITIAL_THREADS[0];
  const criticalCfg = resolveWorkspaceTaskUrgency({
    activeThread: engThread,
    issues: INITIAL_ISSUES,
    selectedIssueKey: 'ENG-742',
  });
  assert.equal(criticalCfg.level, 'critical');
  assert.equal(criticalCfg.pulseDurationSec, 2.0);

  const hubThread = INITIAL_THREADS[0];
  const highCfg = resolveWorkspaceTaskUrgency({
    activeThread: hubThread,
    issues: INITIAL_ISSUES,
    selectedIssueKey: 'JSM-418',
  });
  assert.equal(highCfg.level, 'high');
  assert.ok(highCfg.pulseDurationSec > criticalCfg.pulseDurationSec);

  const resolvedCfg = resolveWorkspaceTaskUrgency({
    activeThread: {
      ...hubThread,
      activeContextId: 'JSM-312',
    },
    issues: INITIAL_ISSUES,
    selectedIssueKey: 'JSM-312',
  });
  assert.equal(resolvedCfg.level, 'low');
  assert.ok(resolvedCfg.pulseDurationSec > highCfg.pulseDurationSec);
});

test('resolveManagerTaskUrgency adjusts pulse frequency by selected project delay status', () => {
  const projects = buildManagerProjectPortfolio(INITIAL_ISSUES, [], []);
  const delayedCfg = resolveManagerTaskUrgency({
    projects,
    selectedProjectId: 'proj-auth-v3',
  });
  assert.equal(delayedCfg.level, 'critical');

  const onTrackCfg = resolveManagerTaskUrgency({
    projects,
    selectedProjectId: 'proj-admissions-q4',
  });
  assert.equal(onTrackCfg.level, 'medium');
  assert.ok(onTrackCfg.pulseDurationSec > delayedCfg.pulseDurationSec);
});
