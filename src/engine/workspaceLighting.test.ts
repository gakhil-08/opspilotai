import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_USER_PROFILE } from '../data/seedData';
import { computeDepartmentHeatmapMetrics } from '../data/spatialDirectory';
import {
  computeBackdropVideoLighting,
  computeDynamicWorkspaceLighting,
  mapDepartmentToSpatialZoneId,
  resolveActiveLightingDepartmentId,
} from './workspaceLighting';

describe('Dynamic Workspace Lighting Controller', () => {
  it('maps workspace departments cleanly to 3D spatial department zones', () => {
    assert.equal(mapDepartmentToSpatialZoneId('Engineering'), 'dept-eng');
    assert.equal(mapDepartmentToSpatialZoneId('DevOps'), 'dept-devops');
    assert.equal(mapDepartmentToSpatialZoneId('Customer Support'), 'dept-support');
    assert.equal(mapDepartmentToSpatialZoneId('Marketing'), 'dept-marketing');
    assert.equal(mapDepartmentToSpatialZoneId('HR'), 'dept-ops');
    assert.equal(mapDepartmentToSpatialZoneId('Finance'), 'dept-ops');
  });

  it('prioritizes manual override, legend highlight, focus target, thread department, then user profile', () => {
    assert.equal(
      resolveActiveLightingDepartmentId({
        manualDepartmentId: 'dept-marketing',
        highlightedDepartmentId: 'dept-eng',
        activeThreadDepartment: 'HR',
        userProfile: DEFAULT_USER_PROFILE,
      }),
      'dept-marketing'
    );

    assert.equal(
      resolveActiveLightingDepartmentId({
        highlightedDepartmentId: 'dept-support',
        activeThreadDepartment: 'Marketing',
        userProfile: DEFAULT_USER_PROFILE,
      }),
      'dept-support'
    );

    assert.equal(
      resolveActiveLightingDepartmentId({
        focusedEmployeeId: 'emp-rohan',
        userProfile: DEFAULT_USER_PROFILE,
      }),
      'dept-devops'
    );

    assert.equal(
      resolveActiveLightingDepartmentId({
        activeThreadDepartment: 'Marketing',
        userProfile: DEFAULT_USER_PROFILE,
      }),
      'dept-marketing'
    );

    assert.equal(
      resolveActiveLightingDepartmentId({
        userProfile: { department: 'HR' },
      }),
      'dept-ops'
    );
  });

  it('adjusts ambient intensity and shadow softness dynamically based on department and org activity', () => {
    const busyProfile = { ...DEFAULT_USER_PROFILE, status: 'Pushing Code' as const };
    const awayProfile = { ...DEFAULT_USER_PROFILE, status: 'Away' as const };

    const busyMetrics = computeDepartmentHeatmapMetrics(busyProfile);
    const awayMetrics = computeDepartmentHeatmapMetrics(awayProfile);

    const engBusy = computeDynamicWorkspaceLighting({
      activeDepartmentId: 'dept-eng',
      metrics: busyMetrics,
      userProfile: busyProfile,
    });

    const engAway = computeDynamicWorkspaceLighting({
      activeDepartmentId: 'dept-eng',
      metrics: awayMetrics,
      userProfile: awayProfile,
    });

    assert.ok(engBusy.ambientIntensity > engAway.ambientIntensity);
    assert.ok(engBusy.shadowRadius > engAway.shadowRadius);
    assert.ok(engBusy.orgActivityLevel > engAway.orgActivityLevel);
    assert.ok(engBusy.ambientIntensity >= 0.65 && engBusy.ambientIntensity <= 1.38);
    assert.ok(engBusy.shadowRadius >= 1.2 && engBusy.shadowRadius <= 6.0);
  });

  it('shifts lighting temperature and parameters across active departments and manual biases', () => {
    const metrics = computeDepartmentHeatmapMetrics(DEFAULT_USER_PROFILE);
    const devops = computeDynamicWorkspaceLighting({
      activeDepartmentId: 'dept-devops',
      metrics,
      userProfile: DEFAULT_USER_PROFILE,
    });
    const marketing = computeDynamicWorkspaceLighting({
      activeDepartmentId: 'dept-marketing',
      metrics,
      userProfile: DEFAULT_USER_PROFILE,
    });

    assert.notEqual(devops.hemiSkyHex, marketing.hemiSkyHex);
    assert.notEqual(devops.fillColorHex, marketing.fillColorHex);

    const boosted = computeDynamicWorkspaceLighting({
      activeDepartmentId: 'dept-devops',
      metrics,
      userProfile: DEFAULT_USER_PROFILE,
      ambientOffset: 0.2,
      shadowSoftnessOffset: 1.4,
    });
    assert.ok(boosted.ambientIntensity > devops.ambientIntensity);
    assert.ok(boosted.shadowRadius > devops.shadowRadius);
  });

  it('keeps animated video backdrop balanced between glare and darkness across themes', () => {
    const lightEng = computeBackdropVideoLighting({
      darkMode: false,
      department: 'Engineering',
      status: 'Available',
    });
    const darkEng = computeBackdropVideoLighting({
      darkMode: true,
      department: 'Engineering',
      status: 'Available',
    });
    assert.ok(lightEng.brightness >= 0.68 && lightEng.brightness <= 0.81);
    assert.ok(darkEng.brightness >= 0.56 && darkEng.brightness <= 0.68);
    assert.ok(lightEng.brightness > darkEng.brightness);

    const mgrLight = computeBackdropVideoLighting({
      darkMode: false,
      department: 'Engineering',
      status: 'Available',
      surface: 'manager',
    });
    const mgrDark = computeBackdropVideoLighting({
      darkMode: true,
      department: 'Engineering',
      status: 'Available',
      surface: 'manager',
    });
    assert.ok(mgrLight.brightness > lightEng.brightness && mgrLight.brightness <= 0.94);
    assert.ok(mgrDark.brightness > darkEng.brightness && mgrDark.brightness <= 0.78);
  });
});
