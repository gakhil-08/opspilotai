import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDepartmentHeatmapMetrics,
  getEmployeesForDepartment,
  mapEmployeeActivityToAnimationState,
  mapUserProfileToAvatarAnimation,
  resolveAvatarHighlightState,
  SPATIAL_EMPLOYEES,
} from '../data/spatialDirectory';

test('maps Away user status to sleeping animation with top priority', () => {
  assert.equal(
    mapUserProfileToAvatarAnimation({
      status: 'Away',
      currentActivity: 'Pushing Code',
    }),
    'sleeping'
  );
  assert.equal(
    mapUserProfileToAvatarAnimation({
      status: 'Away',
      currentActivity: 'Idle',
    }),
    'sleeping'
  );
});

test('maps Pushing Code status or activity to jump animation', () => {
  assert.equal(
    mapUserProfileToAvatarAnimation({
      status: 'Pushing Code',
      currentActivity: 'Idle',
    }),
    'jump'
  );
  assert.equal(
    mapUserProfileToAvatarAnimation({
      status: 'Available',
      currentActivity: 'Pushing Code',
    }),
    'jump'
  );
});

test('maps Recording Loom, In Meeting, Deep Work, and Available states deterministically', () => {
  assert.equal(
    mapUserProfileToAvatarAnimation({
      status: 'Available',
      currentActivity: 'Recording Loom',
    }),
    'recording'
  );
  assert.equal(
    mapUserProfileToAvatarAnimation({
      status: 'In Meeting',
      currentActivity: 'Triaging Issues',
    }),
    'nod'
  );
  assert.equal(
    mapUserProfileToAvatarAnimation({
      status: 'Deep Work',
      currentActivity: 'Idle',
    }),
    'typing'
  );
  assert.equal(
    mapUserProfileToAvatarAnimation({
      status: 'Available',
      currentActivity: 'Idle',
    }),
    'float'
  );
});

test('maps spatial employee activity states to 3D animation states', () => {
  const base = SPATIAL_EMPLOYEES[0];
  assert.equal(
    mapEmployeeActivityToAnimationState({ ...base, activityState: 'Away' }),
    'sleeping'
  );
  assert.equal(
    mapEmployeeActivityToAnimationState({ ...base, activityState: 'Recording' }),
    'recording'
  );
  assert.equal(
    mapEmployeeActivityToAnimationState({ ...base, activityState: 'Deep Work' }),
    'typing'
  );
  assert.equal(
    mapEmployeeActivityToAnimationState({ ...base, activityState: 'Collaborating' }),
    'nod'
  );
  assert.equal(
    mapEmployeeActivityToAnimationState({ ...base, activityState: 'Active' }),
    'float'
  );
});

test('getEmployeesForDepartment returns all colleagues belonging to the selected department', () => {
  const eng = getEmployeesForDepartment('dept-eng');
  assert.equal(eng.length, 3);
  assert.deepEqual(
    eng.map((e) => e.name),
    ['Ravi Kumar', 'Priya Sen', 'Aarav Kulkarni']
  );

  const devops = getEmployeesForDepartment('dept-devops');
  assert.equal(devops.length, 2);
  assert.ok(devops.every((e) => e.departmentId === 'dept-devops'));
});

test('resolveAvatarHighlightState highlights all avatars in selected department and dims others', () => {
  const engMember = resolveAvatarHighlightState({
    employeeId: 'emp-ravi',
    employeeDepartmentId: 'dept-eng',
    employeeProduct: 'Jira',
    highlightedDepartmentId: 'dept-eng',
    productFilter: 'All',
    focusedEmployeeId: null,
    animState: 'float',
  });
  assert.equal(engMember.highlighted, true);
  assert.equal(engMember.dimmed, false);
  assert.equal(engMember.ringVisible, true);
  assert.ok(engMember.targetScale > 1.1);
  assert.ok(engMember.emissiveIntensity > 1.0);

  const outsider = resolveAvatarHighlightState({
    employeeId: 'emp-neha',
    employeeDepartmentId: 'dept-support',
    employeeProduct: 'JSM',
    highlightedDepartmentId: 'dept-eng',
    productFilter: 'All',
    focusedEmployeeId: null,
    animState: 'float',
  });
  assert.equal(outsider.highlighted, false);
  assert.equal(outsider.dimmed, true);
  assert.equal(outsider.ringVisible, false);
  assert.ok(outsider.targetScale < 1.0);
  assert.ok(outsider.emissiveIntensity < 0.3);
});

test('computeDepartmentHeatmapMetrics ranks Engineering highest when active and updates on Away status', () => {
  const pushingMetrics = computeDepartmentHeatmapMetrics({
    name: 'Aarav Kulkarni',
    status: 'Pushing Code',
    currentActivity: 'Pushing Code',
  });
  assert.equal(pushingMetrics.length, 5);
  const engPushing = pushingMetrics.find((m) => m.departmentId === 'dept-eng')!;
  const devopsPushing = pushingMetrics.find((m) => m.departmentId === 'dept-devops')!;
  assert.equal(engPushing.activeTasksCount, 3);
  assert.equal(engPushing.intensityLabel, 'Peak');
  assert.equal(engPushing.thermalHex, '#FF6B1A');
  assert.ok(engPushing.heatScore > devopsPushing.heatScore);

  const awayMetrics = computeDepartmentHeatmapMetrics({
    name: 'Aarav Kulkarni',
    status: 'Away',
    currentActivity: 'Idle',
  });
  const engAway = awayMetrics.find((m) => m.departmentId === 'dept-eng')!;
  assert.equal(engAway.activeTasksCount, 2);
  assert.ok(engAway.rawLoadScore < engPushing.rawLoadScore);
});
