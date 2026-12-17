import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_ATLASSIAN_PRODUCT_IDS,
  CORE_ATLASSIAN_PRODUCT_IDS,
  clearSessionAtlassianConnection,
  getPublicAtlassianStatus,
  querySessionAtlassianData,
  setInstantAtlassianConnection,
  toggleSessionAtlassianProduct,
  validateAtlassianSiteUrl,
} from './atlassianConnection.ts';

test('validateAtlassianSiteUrl accepts valid *.atlassian.net hosts and normalizes to https origin', () => {
  const bare = validateAtlassianSiteUrl('mycampus.atlassian.net');
  assert.equal(bare.valid, true);
  if (bare.valid) {
    assert.equal(bare.origin, 'https://mycampus.atlassian.net');
    assert.equal(bare.hostname, 'mycampus.atlassian.net');
  }

  const withPath = validateAtlassianSiteUrl('https://Campus-Team-01.atlassian.net/jira/your-work');
  assert.equal(withPath.valid, true);
  if (withPath.valid) {
    assert.equal(withPath.origin, 'https://campus-team-01.atlassian.net');
  }
});

test('validateAtlassianSiteUrl blocks insecure schemes, SSRF hosts, embedded creds, and custom ports', () => {
  const blocked = [
    '',
    'http://mycampus.atlassian.net',
    'https://localhost',
    'https://127.0.0.1',
    'https://169.254.169.254',
    'https://10.0.0.12',
    'https://192.168.1.10',
    'https://evil.com',
    'https://mycampus.atlassian.net.evil.com',
    'https://user:secret@mycampus.atlassian.net',
    'https://mycampus.atlassian.net:8443',
  ];

  for (const candidate of blocked) {
    const res = validateAtlassianSiteUrl(candidate);
    assert.equal(res.valid, false, `Expected URL to be rejected: ${candidate}`);
  }
});

test('1-click instant presets and product toggles sync session state cleanly without exposing secrets', () => {
  const sessionId = 'test-session-connect-1';
  clearSessionAtlassianConnection(sessionId);

  const coreStatus = setInstantAtlassianConnection(
    sessionId,
    [...CORE_ATLASSIAN_PRODUCT_IDS],
    3
  );
  assert.equal(coreStatus.mode, 'instant-backend');
  assert.equal(coreStatus.connectedCount, CORE_ATLASSIAN_PRODUCT_IDS.length);
  assert.equal(coreStatus.hasCloudCredentials, false);

  const allStatus = setInstantAtlassianConnection(
    sessionId,
    [...ALL_ATLASSIAN_PRODUCT_IDS],
    2
  );
  assert.equal(allStatus.connectedCount, ALL_ATLASSIAN_PRODUCT_IDS.length);

  const toggledOff = toggleSessionAtlassianProduct(sessionId, 'int-trello', false);
  assert.equal(toggledOff.enabledProductIds.includes('int-trello'), false);
  assert.equal(toggledOff.connectedCount, ALL_ATLASSIAN_PRODUCT_IDS.length - 1);

  const publicCheck = getPublicAtlassianStatus(sessionId);
  assert.equal('apiToken' in publicCheck, false);

  clearSessionAtlassianConnection(sessionId);
});

test('querySessionAtlassianData returns RBAC-scoped Jira issues and Confluence pages', async () => {
  const sessionId = 'test-session-query-1';
  setInstantAtlassianConnection(sessionId, [...CORE_ATLASSIAN_PRODUCT_IDS], 2);

  const softwareRes = await querySessionAtlassianData(
    sessionId,
    ['Engineering', 'DevOps', 'Customer Support'],
    'JSM-418',
    6
  );
  assert.equal(softwareRes.source, 'instant-backend');
  assert.ok(softwareRes.issues.some((i) => i.key === 'JSM-418'));
  assert.ok(softwareRes.pages.some((p) => p.id === 'kb-104'));

  const businessRes = await querySessionAtlassianData(
    sessionId,
    ['Sales', 'Legal', 'Operations'],
    'SAL-310',
    6
  );
  assert.ok(businessRes.issues.some((i) => i.key === 'SAL-310'));
  assert.equal(
    businessRes.issues.some((i) => i.key === 'JSM-418'),
    false
  );

  clearSessionAtlassianConnection(sessionId);
});
