import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveSoundscapeProfile } from './spatialSoundscape';

test('resolves subtle typing soundscapes for Engineering and Bitbucket/Jira', () => {
  const bitbucket = resolveSoundscapeProfile({
    focusKind: 'employee',
    product: 'Bitbucket',
    departmentId: 'dept-eng',
  });
  assert.equal(bitbucket.textureType, 'typing');
  assert.match(bitbucket.label, /Keystrokes/i);

  const engDept = resolveSoundscapeProfile({
    focusKind: 'department',
    departmentId: 'dept-eng',
  });
  assert.equal(engDept.textureType, 'typing');
});

test('resolves soft UI clicks for Slack, JSM, and Support department', () => {
  const slack = resolveSoundscapeProfile({
    focusKind: 'employee',
    product: 'Slack',
    departmentId: 'dept-support',
  });
  assert.equal(slack.textureType, 'ui-clicks');

  const support = resolveSoundscapeProfile({
    focusKind: 'department',
    departmentId: 'dept-support',
  });
  assert.equal(support.textureType, 'ui-clicks');
});

test('resolves studio shimmer for Loom and paper breeze for Confluence', () => {
  const loom = resolveSoundscapeProfile({
    focusKind: 'employee',
    product: 'Loom',
    departmentId: 'dept-marketing',
  });
  assert.equal(loom.textureType, 'studio-shimmer');

  const confluence = resolveSoundscapeProfile({
    focusKind: 'employee',
    product: 'Confluence',
    departmentId: 'dept-ops',
  });
  assert.equal(confluence.textureType, 'paper-breeze');
});

test('quiets soundscape to hush when active user avatar is sleeping', () => {
  const sleeping = resolveSoundscapeProfile({
    focusKind: 'employee',
    product: 'Bitbucket',
    departmentId: 'dept-eng',
    userAnimState: 'sleeping',
  });
  assert.equal(sleeping.textureType, 'hush');
  assert.equal(sleeping.textureGain, 0);
});
