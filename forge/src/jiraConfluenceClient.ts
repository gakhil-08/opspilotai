/**
 * Atlassian Forge REST API v3 (Jira) and Confluence CQL client adapter.
 *
 * Uses `api.asUser()` in Forge so every Jira and Confluence query strictly
 * inherits the logged-in Atlassian user's project and space permissions.
 */

export interface JiraUserRef {
  accountId: string;
  displayName: string;
  emailAddress?: string;
}

export interface RawJiraComment {
  id: string;
  author?: JiraUserRef;
  body?: unknown;
  created?: string;
}

export interface RawJiraIssue {
  id: string;
  key: string;
  fields: {
    summary: string;
    description?: unknown;
    status?: { name: string };
    priority?: { name: string };
    project?: { key: string; name?: string };
    issuetype?: { name: string };
    labels?: string[];
    components?: Array<{ name: string }>;
    assignee?: JiraUserRef | null;
    reporter?: JiraUserRef | null;
    resolution?: { name: string } | null;
    created?: string;
    updated?: string;
    resolutiondate?: string | null;
    comment?: { comments?: RawJiraComment[] };
  };
}

export interface RawConfluencePage {
  id: string;
  title: string;
  type?: string;
  space?: { key: string; name?: string };
  version?: {
    by?: JiraUserRef;
    when?: string;
    number?: number;
  };
  history?: {
    createdBy?: JiraUserRef;
    createdDate?: string;
    lastUpdated?: {
      by?: JiraUserRef;
      when?: string;
    };
  };
  excerpt?: string;
  body?: { storage?: { value?: string } };
  _links?: { webui?: string };
}

export interface AtlassianApiClient {
  searchJiraIssues(jql: string, maxResults?: number): Promise<RawJiraIssue[]>;
  getJiraIssue(issueKey: string): Promise<RawJiraIssue | null>;
  searchConfluenceContent(cql: string, limit?: number): Promise<RawConfluencePage[]>;
}

/**
 * Minimal structural typing for `@forge/api` (`api` & `route`) so this module
 * runs both inside Atlassian Forge Node.js runtime and in standard Node/tsx tests
 * without requiring Forge CLI globals at import time.
 */
export interface ForgeApiLike {
  asUser(): {
    requestJira(routeValue: unknown, init?: Record<string, unknown>): Promise<{
      ok: boolean;
      status: number;
      json(): Promise<unknown>;
      text(): Promise<string>;
    }>;
    requestConfluence(routeValue: unknown, init?: Record<string, unknown>): Promise<{
      ok: boolean;
      status: number;
      json(): Promise<unknown>;
      text(): Promise<string>;
    }>;
  };
}

export type ForgeRouteTag = (
  strings: TemplateStringsArray,
  ...values: unknown[]
) => unknown;

/**
 * Creates a live Atlassian Forge API client bound to `api.asUser()`.
 */
export function createForgeApiClient(
  api: ForgeApiLike,
  route: ForgeRouteTag
): AtlassianApiClient {
  const userClient = api.asUser();

  return {
    async searchJiraIssues(jql: string, maxResults = 50): Promise<RawJiraIssue[]> {
      const fields =
        'summary,description,status,priority,project,issuetype,labels,components,assignee,reporter,resolution,created,updated,resolutiondate,comment';
      const response = await userClient.requestJira(
        route`/rest/api/3/search/jql?jql=${jql}&maxResults=${maxResults}&fields=${fields}`,
        { headers: { Accept: 'application/json' } }
      );

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Jira search failed (${response.status}): ${body}`);
      }

      const payload = (await response.json()) as { issues?: RawJiraIssue[] };
      return Array.isArray(payload.issues) ? payload.issues : [];
    },

    async getJiraIssue(issueKey: string): Promise<RawJiraIssue | null> {
      const response = await userClient.requestJira(
        route`/rest/api/3/issue/${issueKey}?fields=summary,description,status,priority,project,issuetype,labels,components,assignee,reporter,resolution,created,updated,resolutiondate,comment`,
        { headers: { Accept: 'application/json' } }
      );

      if (response.status === 404) return null;
      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Jira getIssue(${issueKey}) failed (${response.status}): ${body}`);
      }

      return (await response.json()) as RawJiraIssue;
    },

    async searchConfluenceContent(cql: string, limit = 30): Promise<RawConfluencePage[]> {
      const response = await userClient.requestConfluence(
        route`/wiki/rest/api/content/search?cql=${cql}&limit=${limit}&expand=space,version,history.lastUpdated`,
        { headers: { Accept: 'application/json' } }
      );

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Confluence search failed (${response.status}): ${body}`);
      }

      const payload = (await response.json()) as { results?: RawConfluencePage[] };
      return Array.isArray(payload.results) ? payload.results : [];
    },
  };
}

/**
 * Recursively extracts plain text from Atlassian Document Format (ADF) JSON or raw strings.
 */
export function extractPlainTextFromAdf(input: unknown): string {
  if (!input) return '';
  if (typeof input === 'string') return input;
  if (Array.isArray(input)) {
    return input.map(extractPlainTextFromAdf).filter(Boolean).join(' ');
  }
  if (typeof input === 'object') {
    const node = input as { text?: unknown; content?: unknown };
    const parts: string[] = [];
    if (typeof node.text === 'string') {
      parts.push(node.text);
    }
    if (node.content) {
      const nested = extractPlainTextFromAdf(node.content);
      if (nested) parts.push(nested);
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }
  return '';
}
