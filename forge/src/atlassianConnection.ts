import { createDemoAtlassianClient } from './demoAtlassianAdapter.ts';
import type {
  AtlassianApiClient,
  RawConfluencePage,
  RawJiraIssue,
} from './jiraConfluenceClient.ts';
import { extractPlainTextFromAdf } from './jiraConfluenceClient.ts';

export type AtlassianConnectionMode = 'instant-backend' | 'atlassian-cloud';

export const DEFAULT_ENABLED_ATLASSIAN_IDS = [
  'int-jira',
  'int-jsm',
  'int-confluence',
  'int-rovo',
  'int-bitbucket',
  'int-teams',
  'int-loom',
  'int-compass',
] as const;

export const CORE_ATLASSIAN_PRODUCT_IDS = [
  'int-jira',
  'int-jsm',
  'int-confluence',
  'int-rovo',
  'int-bitbucket',
  'int-teams',
] as const;

export const ALL_ATLASSIAN_PRODUCT_IDS = [
  'int-jira',
  'int-jsm',
  'int-confluence',
  'int-rovo',
  'int-bitbucket',
  'int-teams',
  'int-loom',
  'int-compass',
  'int-statuspage',
  'int-trello',
] as const;

const KNOWN_PRODUCT_ID_SET = new Set<string>(ALL_ATLASSIAN_PRODUCT_IDS);

export interface ValidatedAtlassianSite {
  valid: true;
  origin: string;
  hostname: string;
}

export interface InvalidAtlassianSite {
  valid: false;
  error: string;
}

const PRIVATE_OR_LOCAL_IP_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^0\./,
  /^::1$/,
  /^fc/i,
  /^fd/i,
  /^fe80:/i,
];

const ATLASSIAN_CLOUD_HOST_REGEX =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.atlassian\.net$/i;

/**
 * Validates and normalizes an Atlassian Cloud site URL.
 * Enforces HTTPS-only, rejects embedded credentials, private/loopback/metadata IPs,
 * non-standard ports, and strictly allowlists `*.atlassian.net` domains.
 */
export function validateAtlassianSiteUrl(
  rawUrl: string
): ValidatedAtlassianSite | InvalidAtlassianSite {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) {
    return { valid: false, error: 'Enter your Atlassian Cloud site (e.g., your-team.atlassian.net).' };
  }

  if (/\s/.test(trimmed)) {
    return { valid: false, error: 'Atlassian site URL cannot contain spaces.' };
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { valid: false, error: 'Enter a valid Atlassian Cloud domain such as team.atlassian.net.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only HTTPS Atlassian Cloud sites are allowed.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: 'Site URL must not include embedded usernames or passwords.' };
  }

  if (parsed.port && parsed.port !== '443') {
    return { valid: false, error: 'Custom ports are not permitted for Atlassian Cloud URLs.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (PRIVATE_OR_LOCAL_IP_PATTERNS.some((pattern) => pattern.test(hostname))) {
    return { valid: false, error: 'Private, loopback, or local hostnames are not permitted.' };
  }

  if (!ATLASSIAN_CLOUD_HOST_REGEX.test(hostname)) {
    return {
      valid: false,
      error: 'Only Atlassian Cloud domains ending in .atlassian.net are supported.',
    };
  }

  return {
    valid: true,
    origin: `https://${hostname}`,
    hostname,
  };
}

export function sanitizeEnabledProductIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) {
    return [...DEFAULT_ENABLED_ATLASSIAN_IDS];
  }
  const unique = new Set<string>();
  for (const item of ids) {
    if (typeof item === 'string' && KNOWN_PRODUCT_ID_SET.has(item)) {
      unique.add(item);
    }
  }
  return Array.from(unique);
}

interface SessionAtlassianState {
  mode: AtlassianConnectionMode;
  enabledProductIds: string[];
  siteOrigin?: string;
  siteHost?: string;
  accountEmail?: string;
  accountDisplayName?: string;
  apiToken?: string;
  jiraVerified?: boolean;
  confluenceVerified?: boolean;
  connectedAt: string;
  lastVerifiedAt: string;
  lastLatencyMs: number;
}

export interface PublicAtlassianStatus {
  mode: AtlassianConnectionMode;
  enabledProductIds: string[];
  connectedCount: number;
  totalProducts: number;
  siteHost: string;
  accountDisplayName?: string;
  accountEmailMasked?: string;
  hasCloudCredentials: boolean;
  envConfigured: boolean;
  jiraVerified: boolean;
  confluenceVerified: boolean;
  connectedAt: string;
  lastVerifiedAt: string;
  lastLatencyMs: number;
}

const sessionConnections = new Map<string, SessionAtlassianState>();

function maskEmail(email: string | undefined): string | undefined {
  if (!email) return undefined;
  const [local, domain] = email.split('@');
  if (!local || !domain) return undefined;
  const visible = local.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`;
}

export function getServerEnvAtlassianConfig(): {
  configured: boolean;
  origin?: string;
  hostname?: string;
  email?: string;
  apiToken?: string;
} {
  const rawSite = process.env.ATLASSIAN_SITE_URL?.trim() ?? '';
  const email = process.env.ATLASSIAN_EMAIL?.trim() ?? '';
  const apiToken = process.env.ATLASSIAN_API_TOKEN?.trim() ?? '';
  if (!rawSite || !email || !apiToken) {
    return { configured: false };
  }
  const validated = validateAtlassianSiteUrl(rawSite);
  if (!validated.valid) {
    return { configured: false };
  }
  return {
    configured: true,
    origin: validated.origin,
    hostname: validated.hostname,
    email,
    apiToken,
  };
}

function getOrInitSessionState(sessionId: string): SessionAtlassianState {
  const existing = sessionConnections.get(sessionId);
  if (existing) return existing;

  const nowIso = new Date().toISOString();
  const initial: SessionAtlassianState = {
    mode: 'instant-backend',
    enabledProductIds: [...DEFAULT_ENABLED_ATLASSIAN_IDS],
    siteHost: 'ops-sandbox.devteam.internal',
    jiraVerified: true,
    confluenceVerified: true,
    connectedAt: nowIso,
    lastVerifiedAt: nowIso,
    lastLatencyMs: 6,
  };
  sessionConnections.set(sessionId, initial);
  return initial;
}

export function getPublicAtlassianStatus(sessionId: string): PublicAtlassianStatus {
  const state = getOrInitSessionState(sessionId);
  const envCfg = getServerEnvAtlassianConfig();

  return {
    mode: state.mode,
    enabledProductIds: [...state.enabledProductIds],
    connectedCount: state.enabledProductIds.length,
    totalProducts: ALL_ATLASSIAN_PRODUCT_IDS.length,
    siteHost:
      state.mode === 'atlassian-cloud' && state.siteHost
        ? state.siteHost
        : 'ops-sandbox.devteam.internal',
    accountDisplayName: state.accountDisplayName,
    accountEmailMasked: maskEmail(state.accountEmail),
    hasCloudCredentials: state.mode === 'atlassian-cloud' && Boolean(state.apiToken),
    envConfigured: envCfg.configured,
    jiraVerified: state.jiraVerified ?? true,
    confluenceVerified: state.confluenceVerified ?? true,
    connectedAt: state.connectedAt,
    lastVerifiedAt: state.lastVerifiedAt,
    lastLatencyMs: state.lastLatencyMs,
  };
}

export function setInstantAtlassianConnection(
  sessionId: string,
  enabledProductIds: string[],
  latencyMs = 4
): PublicAtlassianStatus {
  const nowIso = new Date().toISOString();
  const existing = sessionConnections.get(sessionId);
  const next: SessionAtlassianState = {
    mode: 'instant-backend',
    enabledProductIds: sanitizeEnabledProductIds(enabledProductIds),
    siteHost: 'ops-sandbox.devteam.internal',
    jiraVerified: true,
    confluenceVerified: true,
    connectedAt: existing?.connectedAt ?? nowIso,
    lastVerifiedAt: nowIso,
    lastLatencyMs: latencyMs,
  };
  sessionConnections.set(sessionId, next);
  return getPublicAtlassianStatus(sessionId);
}

export function toggleSessionAtlassianProduct(
  sessionId: string,
  productId: string,
  forcedConnected?: boolean
): PublicAtlassianStatus {
  const state = getOrInitSessionState(sessionId);
  if (!KNOWN_PRODUCT_ID_SET.has(productId)) {
    return getPublicAtlassianStatus(sessionId);
  }
  const current = new Set(state.enabledProductIds);
  const nextConnected =
    typeof forcedConnected === 'boolean' ? forcedConnected : !current.has(productId);
  if (nextConnected) {
    current.add(productId);
  } else {
    current.delete(productId);
  }
  state.enabledProductIds = Array.from(current);
  state.lastVerifiedAt = new Date().toISOString();
  sessionConnections.set(sessionId, state);
  return getPublicAtlassianStatus(sessionId);
}

export function setSessionEnabledProducts(
  sessionId: string,
  productIds: string[]
): PublicAtlassianStatus {
  const state = getOrInitSessionState(sessionId);
  state.enabledProductIds = sanitizeEnabledProductIds(productIds);
  state.lastVerifiedAt = new Date().toISOString();
  sessionConnections.set(sessionId, state);
  return getPublicAtlassianStatus(sessionId);
}

export function clearSessionAtlassianConnection(sessionId: string): void {
  sessionConnections.delete(sessionId);
}

const REQUEST_TIMEOUT_MS = 8500;
const JIRA_FIELDS =
  'summary,description,status,priority,project,issuetype,labels,components,assignee,reporter,resolution,created,updated,resolutiondate,comment';

export function createAtlassianCloudClient(config: {
  origin: string;
  email: string;
  apiToken: string;
}): AtlassianApiClient & {
  verifyConnection(): Promise<{
    accountDisplayName: string;
    jiraVerified: boolean;
    confluenceVerified: boolean;
    latencyMs: number;
  }>;
} {
  const basicAuth = Buffer.from(`${config.email}:${config.apiToken}`).toString('base64');
  const defaultHeaders = {
    Authorization: `Basic ${basicAuth}`,
    Accept: 'application/json',
  };

  return {
    async verifyConnection() {
      const startedAt = Date.now();
      const meResponse = await fetch(`${config.origin}/rest/api/3/myself`, {
        method: 'GET',
        headers: defaultHeaders,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!meResponse.ok) {
        const errBody = await meResponse.text().catch(() => '');
        if (meResponse.status === 401 || meResponse.status === 403) {
          throw new Error(
            'Atlassian Cloud rejected the email or API token. Check your Atlassian API token and try again.'
          );
        }
        throw new Error(
          `Atlassian Cloud connection check failed (${meResponse.status})${errBody ? `: ${errBody.slice(0, 140)}` : ''}`
        );
      }

      const meData = (await meResponse.json()) as {
        displayName?: string;
        emailAddress?: string;
      };

      let confluenceVerified = false;
      try {
        const confResponse = await fetch(`${config.origin}/wiki/rest/api/space?limit=1`, {
          method: 'GET',
          headers: defaultHeaders,
          signal: AbortSignal.timeout(5000),
        });
        confluenceVerified = confResponse.ok;
      } catch {
        confluenceVerified = false;
      }

      return {
        accountDisplayName: meData.displayName || config.email,
        jiraVerified: true,
        confluenceVerified,
        latencyMs: Math.max(1, Date.now() - startedAt),
      };
    },

    async searchJiraIssues(jql: string, maxResults = 25): Promise<RawJiraIssue[]> {
      const safeMax = Math.max(1, Math.min(50, maxResults));
      const url = new URL(`${config.origin}/rest/api/3/search/jql`);
      url.searchParams.set('jql', jql);
      url.searchParams.set('maxResults', String(safeMax));
      url.searchParams.set('fields', JIRA_FIELDS);

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: defaultHeaders,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!response.ok) {
        const body = await response.text().catch(() => '');
        throw new Error(`Jira Cloud search failed (${response.status}): ${body.slice(0, 180)}`);
      }

      const payload = (await response.json()) as { issues?: RawJiraIssue[] };
      return Array.isArray(payload.issues) ? payload.issues : [];
    },

    async getJiraIssue(issueKey: string): Promise<RawJiraIssue | null> {
      const cleanKey = issueKey.trim().toUpperCase();
      if (!/^[A-Z0-9]+-\d+$/.test(cleanKey)) {
        return null;
      }
      const url = new URL(
        `${config.origin}/rest/api/3/issue/${encodeURIComponent(cleanKey)}`
      );
      url.searchParams.set('fields', JIRA_FIELDS);

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: defaultHeaders,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (response.status === 404) return null;
      if (!response.ok) {
        const body = await response.text().catch(() => '');
        throw new Error(
          `Jira Cloud getIssue(${cleanKey}) failed (${response.status}): ${body.slice(0, 180)}`
        );
      }

      return (await response.json()) as RawJiraIssue;
    },

    async searchConfluenceContent(cql: string, limit = 20): Promise<RawConfluencePage[]> {
      const safeLimit = Math.max(1, Math.min(30, limit));
      const url = new URL(`${config.origin}/wiki/rest/api/content/search`);
      url.searchParams.set('cql', cql);
      url.searchParams.set('limit', String(safeLimit));
      url.searchParams.set('expand', 'space,version,history.lastUpdated');

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: defaultHeaders,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!response.ok) {
        const body = await response.text().catch(() => '');
        throw new Error(
          `Confluence Cloud search failed (${response.status}): ${body.slice(0, 180)}`
        );
      }

      const payload = (await response.json()) as { results?: RawConfluencePage[] };
      return Array.isArray(payload.results) ? payload.results : [];
    },
  };
}

export async function connectAndVerifyAtlassianCloud(
  sessionId: string,
  params: {
    siteUrl: string;
    email: string;
    apiToken: string;
    enabledProductIds?: string[];
  }
): Promise<PublicAtlassianStatus> {
  const validated = validateAtlassianSiteUrl(params.siteUrl);
  if (!validated.valid) {
    throw new Error(validated.error);
  }

  const email = params.email.trim();
  const apiToken = params.apiToken.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Enter a valid Atlassian account email address.');
  }
  if (!apiToken || apiToken.length < 8) {
    throw new Error('Enter a valid Atlassian API token.');
  }

  const cloudClient = createAtlassianCloudClient({
    origin: validated.origin,
    email,
    apiToken,
  });

  const verification = await cloudClient.verifyConnection();
  const nowIso = new Date().toISOString();
  const existing = sessionConnections.get(sessionId);

  const nextEnabled =
    params.enabledProductIds && params.enabledProductIds.length > 0
      ? sanitizeEnabledProductIds(params.enabledProductIds)
      : existing?.enabledProductIds?.length
        ? existing.enabledProductIds
        : [...CORE_ATLASSIAN_PRODUCT_IDS];

  sessionConnections.set(sessionId, {
    mode: 'atlassian-cloud',
    enabledProductIds: nextEnabled,
    siteOrigin: validated.origin,
    siteHost: validated.hostname,
    accountEmail: email,
    accountDisplayName: verification.accountDisplayName,
    apiToken,
    jiraVerified: verification.jiraVerified,
    confluenceVerified: verification.confluenceVerified,
    connectedAt: existing?.connectedAt ?? nowIso,
    lastVerifiedAt: nowIso,
    lastLatencyMs: verification.latencyMs,
  });

  return getPublicAtlassianStatus(sessionId);
}

/**
 * Returns the active AtlassianApiClient for the authenticated user session.
 * Uses verified live Atlassian Cloud credentials when connected, otherwise uses
 * the RBAC-scoped Forge demo adapter so backend communication always works smoothly.
 */
export function getSessionAtlassianClient(
  sessionId: string,
  permittedDepartments: string[]
): {
  client: AtlassianApiClient;
  source: AtlassianConnectionMode;
  siteHost: string;
  enabledProductIds: string[];
} {
  const state = getOrInitSessionState(sessionId);

  if (
    state.mode === 'atlassian-cloud' &&
    state.siteOrigin &&
    state.accountEmail &&
    state.apiToken
  ) {
    return {
      client: createAtlassianCloudClient({
        origin: state.siteOrigin,
        email: state.accountEmail,
        apiToken: state.apiToken,
      }),
      source: 'atlassian-cloud',
      siteHost: state.siteHost ?? 'atlassian.net',
      enabledProductIds: [...state.enabledProductIds],
    };
  }

  return {
    client: createDemoAtlassianClient(undefined, undefined, {
      permittedDepartments,
    }),
    source: 'instant-backend',
    siteHost: 'ops-sandbox.devteam.internal',
    enabledProductIds: [...state.enabledProductIds],
  };
}

export interface LiveBackendQueryResult {
  source: AtlassianConnectionMode;
  siteHost: string;
  query: string;
  latencyMs: number;
  issues: Array<{
    key: string;
    summary: string;
    status: string;
    priority: string;
    assignee: string;
    projectKey: string;
    snippet: string;
  }>;
  pages: Array<{
    id: string;
    title: string;
    spaceName: string;
    author: string;
    updatedAt: string;
    excerpt: string;
  }>;
}

function escapeJqlOrCqlLiteral(input: string): string {
  return input.replace(/["\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
}

/**
 * Queries Jira issues and Confluence pages through the active backend client
 * for direct UI <-> backend Atlassian communication checks.
 */
export async function querySessionAtlassianData(
  sessionId: string,
  permittedDepartments: string[],
  rawQuery: string,
  limit = 8
): Promise<LiveBackendQueryResult> {
  const startedAt = Date.now();
  const cleanQuery = rawQuery.trim();
  const safeLimit = Math.max(1, Math.min(20, limit));
  const { client, source, siteHost } = getSessionAtlassianClient(
    sessionId,
    permittedDepartments
  );

  const escaped = escapeJqlOrCqlLiteral(cleanQuery);
  const keyMatch = cleanQuery.match(/\b([A-Z][A-Z0-9]+-\d+)\b/i);

  let rawIssues: RawJiraIssue[] = [];
  let rawPages: RawConfluencePage[] = [];

  if (source === 'atlassian-cloud') {
    const jql = keyMatch
      ? `key = "${keyMatch[1].toUpperCase()}" OR text ~ "${escaped}" ORDER BY updated DESC`
      : escaped
        ? `text ~ "${escaped}" ORDER BY updated DESC`
        : 'ORDER BY updated DESC';
    const cql = escaped ? `type = page AND text ~ "${escaped}"` : 'type = page';

    const [jiraResults, confResults] = await Promise.all([
      client.searchJiraIssues(jql, safeLimit),
      client.searchConfluenceContent(cql, safeLimit).catch(() => [] as RawConfluencePage[]),
    ]);
    rawIssues = jiraResults;
    rawPages = confResults;
  } else {
    const [allScopedIssues, allScopedPages] = await Promise.all([
      client.searchJiraIssues('ORDER BY updated DESC', 50),
      client.searchConfluenceContent('type = page', 30),
    ]);

    if (!cleanQuery) {
      rawIssues = allScopedIssues.slice(0, safeLimit);
      rawPages = allScopedPages.slice(0, safeLimit);
    } else {
      const tokens = cleanQuery
        .toLowerCase()
        .split(/\s+/)
        .filter((t) => t.length >= 2);
      const exactKey = keyMatch?.[1]?.toLowerCase();

      rawIssues = allScopedIssues
        .filter((issue) => {
          if (exactKey && issue.key.toLowerCase() === exactKey) return true;
          const haystack = [
            issue.key,
            issue.fields.summary,
            extractPlainTextFromAdf(issue.fields.description),
            issue.fields.project?.key ?? '',
            issue.fields.project?.name ?? '',
            issue.fields.assignee?.displayName ?? '',
            ...(issue.fields.labels ?? []),
          ]
            .join(' ')
            .toLowerCase();
          return tokens.length === 0 || tokens.some((tok) => haystack.includes(tok));
        })
        .slice(0, safeLimit);

      rawPages = allScopedPages
        .filter((page) => {
          const haystack = [
            page.id,
            page.title,
            page.excerpt ?? '',
            page.space?.key ?? '',
            page.space?.name ?? '',
            page.history?.createdBy?.displayName ?? '',
          ]
            .join(' ')
            .toLowerCase();
          return tokens.length === 0 || tokens.some((tok) => haystack.includes(tok));
        })
        .slice(0, safeLimit);

      if (rawPages.length === 0 && rawIssues.length > 0) {
        const primary = rawIssues[0];
        const relatedTokens = [
          ...(primary.fields.labels ?? []),
          ...primary.fields.summary
            .toLowerCase()
            .split(/[^a-z0-9-]+/)
            .filter((t) => t.length >= 4),
        ]
          .map((t) => t.toLowerCase())
          .filter(Boolean);

        rawPages = allScopedPages
          .filter((page) => {
            const haystack = [
              page.id,
              page.title,
              page.excerpt ?? '',
              page.space?.key ?? '',
              page.space?.name ?? '',
            ]
              .join(' ')
              .toLowerCase();
            return relatedTokens.some((tok) => haystack.includes(tok));
          })
          .slice(0, safeLimit);
      }
    }
  }

  return {
    source,
    siteHost,
    query: cleanQuery,
    latencyMs: Math.max(1, Date.now() - startedAt),
    issues: rawIssues.map((issue) => ({
      key: issue.key,
      summary: issue.fields.summary,
      status: issue.fields.status?.name ?? 'Open',
      priority: issue.fields.priority?.name ?? 'Medium',
      assignee: issue.fields.assignee?.displayName ?? 'Unassigned',
      projectKey: issue.fields.project?.key ?? issue.key.split('-')[0] ?? 'JIRA',
      snippet: extractPlainTextFromAdf(issue.fields.description).slice(0, 140),
    })),
    pages: rawPages.map((page) => ({
      id: page.id,
      title: page.title,
      spaceName: page.space?.name ?? page.space?.key ?? 'Confluence',
      author:
        page.history?.lastUpdated?.by?.displayName ??
        page.history?.createdBy?.displayName ??
        page.version?.by?.displayName ??
        'Workspace Author',
      updatedAt:
        page.history?.lastUpdated?.when ??
        page.version?.when ??
        page.history?.createdDate ??
        '',
      excerpt: (page.excerpt ?? '').replace(/\s+/g, ' ').trim().slice(0, 140),
    })),
  };
}
