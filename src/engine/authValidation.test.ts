import assert from 'node:assert/strict';
import test from 'node:test';
import {
  deriveDisplayNameFromEmail,
  inferAccountRole,
  validateLoginForm,
} from './authValidation';

test('validateLoginForm rejects invalid email and passwords shorter than 12 symbols', () => {
  assert.match(
    validateLoginForm({
      mode: 'signin',
      email: 'not-an-email',
      password: 'twelvecharacters',
    }) ?? '',
    /valid.*email/i
  );

  assert.match(
    validateLoginForm({
      mode: 'signin',
      email: 'hey@vino.costa',
      password: 'short11sym!',
    }) ?? '',
    /12 symbols/i
  );

  assert.equal(
    validateLoginForm({
      mode: 'signin',
      email: 'hey@vino.costa',
      password: 'correct-horse-12',
    }),
    null
  );
});

test('deriveDisplayNameFromEmail formats clean names and two-letter initials', () => {
  assert.deepEqual(deriveDisplayNameFromEmail('hey@vino.costa'), {
    name: 'Hey',
    initials: 'HE',
  });
  assert.deepEqual(deriveDisplayNameFromEmail('aarav.kulkarni@campus.edu'), {
    name: 'Aarav Kulkarni',
    initials: 'AK',
  });
});

test('inferAccountRole respects explicit selection and infers manager emails', () => {
  assert.equal(inferAccountRole('emily@campuspilot.ai'), 'manager');
  assert.equal(inferAccountRole('eng.manager@campus.edu'), 'manager');
  assert.equal(inferAccountRole('aarav@campus.edu'), 'employee');
  assert.equal(inferAccountRole('aarav@campus.edu', 'manager'), 'manager');
  assert.equal(inferAccountRole('emily@campuspilot.ai', 'employee'), 'employee');
});
