import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AVATAR_ENTRANCE_DURATION_SEC,
  evaluateAvatarEntranceSpring,
} from './spatialEntrance';

describe('3D Avatar Entrance Spring Animation', () => {
  it('starts faded out and scaled down before entrance begins', () => {
    const pre = evaluateAvatarEntranceSpring(0.05, 0.2);
    assert.equal(pre.opacity, 0);
    assert.equal(pre.scale, 0.35);
    assert.equal(pre.bounceY, 0);
    assert.equal(pre.settled, false);
  });

  it('produces fade-in, scale-up overshoot, and gentle vertical bounce mid-entrance', () => {
    const early = evaluateAvatarEntranceSpring(0.18, 0);
    const peak = evaluateAvatarEntranceSpring(0.34, 0);

    assert.ok(early.opacity > 0 && early.opacity <= 1);
    assert.ok(peak.opacity > early.opacity);
    assert.ok(peak.scale > 1.0, `Expected scale overshoot > 1.0, got ${peak.scale}`);
    assert.ok(early.bounceY > 0 || peak.bounceY > 0);
    assert.equal(peak.settled, false);
  });

  it('settles cleanly to full opacity, unit scale, and zero bounce offset', () => {
    const done = evaluateAvatarEntranceSpring(AVATAR_ENTRANCE_DURATION_SEC + 0.1, 0);
    assert.equal(done.opacity, 1);
    assert.equal(done.scale, 1);
    assert.equal(done.bounceY, 0);
    assert.equal(done.settled, true);
  });
});
