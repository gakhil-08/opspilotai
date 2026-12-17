import type {
  AtlassianApiClient,
  RawConfluencePage,
  RawJiraIssue,
} from './jiraConfluenceClient.ts';

/**
 * Realistic Jira REST API v3 (with ADF descriptions & comment threads) and
 * Confluence REST content records used to run the exact Forge backend functions
 * (`analyzeIncomingIssue`, `searchExperts`) locally and in Express API endpoints.
 */
export const DEMO_RAW_JIRA_ISSUES: RawJiraIssue[] = [
  {
    id: '10418',
    key: 'JSM-418',
    fields: {
      summary: 'Unable to access the student portal after password reset',
      description: {
        type: 'doc',
        version: 1,
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Multiple students report being redirected in a loop back to the login screen immediately after resetting their password via Okta self-service SSO.',
              },
            ],
          },
        ],
      },
      status: { name: 'Investigating' },
      priority: { name: 'High' },
      project: { key: 'JSM', name: 'Campus IT Service Desk' },
      issuetype: { name: 'Incident' },
      labels: ['sso', 'student-portal', 'password-reset', 'saml'],
      components: [{ name: 'Student Portal' }, { name: 'Auth Edge' }],
      assignee: { accountId: 'acc-aarav', displayName: 'Aarav Kulkarni' },
      reporter: { accountId: 'acc-neha', displayName: 'Neha Verma' },
      resolution: null,
      created: '2026-12-04T11:15:00Z',
      updated: '2026-12-04T11:25:00Z',
      comment: {
        comments: [
          {
            id: 'c-418-1',
            author: { accountId: 'acc-neha', displayName: 'Neha Verma' },
            body: 'Confirmed 14 student reports in the last 30 minutes after password resets.',
            created: '2026-12-04T11:18:00Z',
          },
        ],
      },
    },
  },
  {
    id: '10312',
    key: 'JSM-312',
    fields: {
      summary: 'Student portal access fails with redirect loop after password reset',
      description: {
        type: 'doc',
        version: 1,
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Students who complete a self-service password reset hit an infinite SSO login redirect loop because Redis auth-edge caches the pre-reset SAML assertion cookie for 24h.',
              },
            ],
          },
        ],
      },
      status: { name: 'Resolved' },
      priority: { name: 'High' },
      project: { key: 'JSM', name: 'Campus IT Service Desk' },
      issuetype: { name: 'Incident' },
      labels: ['sso', 'student-portal', 'password-reset', 'saml', 'redis'],
      components: [{ name: 'Student Portal' }, { name: 'Auth Edge' }],
      assignee: { accountId: 'acc-meera', displayName: 'Meera Nair' },
      reporter: { accountId: 'acc-vikram', displayName: 'Vikram Iyer' },
      resolution: { name: 'Done' },
      created: '2026-10-14T08:10:00Z',
      updated: '2026-10-15T09:40:00Z',
      resolutiondate: '2026-10-15T09:40:00Z',
      comment: {
        comments: [
          {
            id: 'c-312-1',
            author: { accountId: 'acc-meera', displayName: 'Meera Nair' },
            body: 'Root cause confirmed: stale saml:sess Redis key retained after Okta password reset. Flushed auth-edge namespace and added webhook eviction fix.',
            created: '2026-10-15T09:35:00Z',
          },
          {
            id: 'c-312-2',
            author: { accountId: 'acc-priya', displayName: 'Priya Sen' },
            body: 'Verified callback returns HTTP 200 after Redis key flush; documented CLI command in KB-104.',
            created: '2026-10-15T09:38:00Z',
          },
        ],
      },
    },
  },
  {
    id: '10189',
    key: 'AUTH-189',
    fields: {
      summary: 'Okta SAML webhook delay causing intermittent portal auth timeout',
      description: {
        type: 'doc',
        version: 1,
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'During peak Monday logins, delayed Okta webhook callbacks leave cached SAML auth sessions out of sync with identity provider credentials.',
              },
            ],
          },
        ],
      },
      status: { name: 'Resolved' },
      priority: { name: 'Medium' },
      project: { key: 'AUTH', name: 'Identity & Access' },
      issuetype: { name: 'Bug' },
      labels: ['sso', 'okta', 'saml', 'webhook'],
      components: [{ name: 'Auth Edge' }],
      assignee: { accountId: 'acc-meera', displayName: 'Meera Nair' },
      reporter: { accountId: 'acc-priya', displayName: 'Priya Sen' },
      resolution: { name: 'Done' },
      created: '2026-09-22T10:00:00Z',
      updated: '2026-09-24T15:10:00Z',
      resolutiondate: '2026-09-24T15:10:00Z',
      comment: {
        comments: [
          {
            id: 'c-189-1',
            author: { accountId: 'acc-meera', displayName: 'Meera Nair' },
            body: 'Resolved by deploying idempotent retry worker for Okta credential-update webhooks.',
            created: '2026-09-24T14:55:00Z',
          },
        ],
      },
    },
  },
  {
    id: '10274',
    key: 'JSM-274',
    fields: {
      summary: 'Password reset email link expires prematurely on mobile browsers',
      description:
        'Campus mail scanners pre-fetch password reset URLs, consuming single-use reset tokens before students open the student portal.',
      status: { name: 'Resolved' },
      priority: { name: 'Medium' },
      project: { key: 'JSM', name: 'Campus IT Service Desk' },
      issuetype: { name: 'Incident' },
      labels: ['password-reset', 'student-portal', 'email'],
      components: [{ name: 'Student Portal' }],
      assignee: { accountId: 'acc-dev', displayName: 'Dev Patel' },
      reporter: { accountId: 'acc-sonia', displayName: 'Sonia Kapoor' },
      resolution: { name: 'Done' },
      created: '2026-08-30T11:00:00Z',
      updated: '2026-09-02T16:20:00Z',
      resolutiondate: '2026-09-02T16:20:00Z',
      comment: {
        comments: [
          {
            id: 'c-274-1',
            author: { accountId: 'acc-dev', displayName: 'Dev Patel' },
            body: 'Workaround and permanent fix: require explicit POST button click before consuming password reset token.',
            created: '2026-09-02T16:15:00Z',
          },
          {
            id: 'c-274-2',
            author: { accountId: 'acc-meera', displayName: 'Meera Nair' },
            body: 'Reviewed token invalidation path with identity audit team.',
            created: '2026-09-01T14:10:00Z',
          },
        ],
      },
    },
  },
  {
    id: '10742',
    key: 'ENG-742',
    fields: {
      summary: 'PostgreSQL connection pool exhaustion during enrollment spike',
      description:
        'Read-heavy enrollment API endpoints exhaust PgBouncer transaction pool connections when admissions batch jobs run concurrently.',
      status: { name: 'Resolved' },
      priority: { name: 'Critical' },
      project: { key: 'ENG', name: 'Core Platform Engineering' },
      issuetype: { name: 'Incident' },
      labels: ['postgresql', 'database', 'pgbouncer', 'performance'],
      components: [{ name: 'Enrollment Ledger' }, { name: 'Database' }],
      assignee: { accountId: 'acc-rohan', displayName: 'Rohan Deshmukh' },
      reporter: { accountId: 'acc-dev', displayName: 'Dev Patel' },
      resolution: { name: 'Done' },
      created: '2026-11-18T08:40:00Z',
      updated: '2026-11-19T13:15:00Z',
      resolutiondate: '2026-11-19T13:15:00Z',
      comment: {
        comments: [
          {
            id: 'c-742-1',
            author: { accountId: 'acc-rohan', displayName: 'Rohan Deshmukh' },
            body: 'Resolved by routing reporting queries to pg-read-replica-02 and tuning PgBouncer max_client_conn.',
            created: '2026-11-19T13:10:00Z',
          },
        ],
      },
    },
  },
  {
    id: '10615',
    key: 'ENG-615',
    fields: {
      summary: 'Slow PostgreSQL index scan on student billing ledger reconciliation',
      description:
        'Monthly Finance ledger reconciliation queries stall on sequential scans across enrollment_invoices table.',
      status: { name: 'Resolved' },
      priority: { name: 'High' },
      project: { key: 'ENG', name: 'Core Platform Engineering' },
      issuetype: { name: 'Performance' },
      labels: ['postgresql', 'database', 'performance', 'billing'],
      components: [{ name: 'Enrollment Ledger' }, { name: 'Database' }],
      assignee: { accountId: 'acc-rohan', displayName: 'Rohan Deshmukh' },
      reporter: { accountId: 'acc-siddharth', displayName: 'Siddharth Joshi' },
      resolution: { name: 'Done' },
      created: '2026-10-02T09:00:00Z',
      updated: '2026-10-04T17:00:00Z',
      resolutiondate: '2026-10-04T17:00:00Z',
      comment: {
        comments: [
          {
            id: 'c-615-1',
            author: { accountId: 'acc-rohan', displayName: 'Rohan Deshmukh' },
            body: 'Fixed with composite covering index on (term_id, student_id); p99 dropped by 68%.',
            created: '2026-10-04T16:50:00Z',
          },
          {
            id: 'c-615-2',
            author: { accountId: 'acc-siddharth', displayName: 'Siddharth Joshi' },
            body: 'Confirmed Finance billing export completes in 4 seconds now.',
            created: '2026-10-04T16:58:00Z',
          },
        ],
      },
    },
  },
  {
    id: '10204',
    key: 'MKT-204',
    fields: {
      summary: 'Fall Campus Admissions launch checklist and brand guidelines alignment',
      description:
        'Coordinate updated brand typography, regional landing pages, and Fall 2025 admissions conversion benchmarks.',
      status: { name: 'Open' },
      priority: { name: 'Medium' },
      project: { key: 'MKT', name: 'Marketing & Growth' },
      issuetype: { name: 'Task' },
      labels: ['marketing', 'campaign', 'brand-guidelines', 'admissions'],
      components: [{ name: 'Admissions Campaign' }],
      assignee: { accountId: 'acc-ananya', displayName: 'Ananya Rao' },
      reporter: { accountId: 'acc-ananya', displayName: 'Ananya Rao' },
      resolution: null,
      created: '2026-12-03T16:10:00Z',
      updated: '2026-12-03T16:10:00Z',
      comment: { comments: [] },
    },
  },
  {
    id: '10310',
    key: 'SAL-310',
    fields: {
      summary: 'Q4 University Consortium MSA renewal security & DPA turnaround SLA',
      description:
        'Enterprise Sales deal desk requires verified EU/APAC residency tags (PR #295) and Legal DPA sign-off before Dec 12 contract signature.',
      status: { name: 'In Progress' },
      priority: { name: 'High' },
      project: { key: 'SAL', name: 'Sales & Revenue Ops' },
      issuetype: { name: 'Deal SLA' },
      labels: ['sales', 'enterprise', 'msa', 'sla', 'dpa'],
      components: [{ name: 'Deal Desk' }],
      assignee: { accountId: 'acc-karan', displayName: 'Karan Malhotra' },
      reporter: { accountId: 'acc-karan', displayName: 'Karan Malhotra' },
      resolution: null,
      created: '2026-12-04T09:10:00Z',
      updated: '2026-12-04T11:20:00Z',
      comment: {
        comments: [
          {
            id: 'c-310-1',
            author: { accountId: 'acc-shreya', displayName: 'Shreya Deshpande' },
            body: 'Linked to LEG-118 and PR #295 compliance tags; Legal turnaround SLA target is 18 hours.',
            created: '2026-12-04T11:22:00Z',
          },
        ],
      },
    },
  },
  {
    id: '10118',
    key: 'LEG-118',
    fields: {
      summary: 'Enterprise DPA addendum & GDPR sub-processor redaction verification',
      description:
        'Legal & Compliance review verifying EU/APAC tenant audit export fields in PR #295 against LEG-005 privacy decision.',
      status: { name: 'In Review' },
      priority: { name: 'Critical' },
      project: { key: 'LEG', name: 'Legal & Compliance' },
      issuetype: { name: 'Compliance Review' },
      labels: ['legal', 'dpa', 'gdpr', 'compliance', 'sla'],
      components: [{ name: 'Privacy & DPA' }],
      assignee: { accountId: 'acc-shreya', displayName: 'Shreya Deshpande' },
      reporter: { accountId: 'acc-karan', displayName: 'Karan Malhotra' },
      resolution: null,
      created: '2026-12-04T10:00:00Z',
      updated: '2026-12-04T11:30:00Z',
      comment: { comments: [] },
    },
  },
];

export const DEMO_RAW_CONFLUENCE_PAGES: RawConfluencePage[] = [
  {
    id: 'kb-104',
    title: 'KB-104: Okta SAML Session Cache Reset & Portal Login Loop Runbook',
    type: 'page',
    space: { key: 'AUTH', name: 'IT & Auth Runbooks' },
    excerpt:
      'Step-by-step troubleshooting guide for student portal login redirect loops after Okta password reset and Redis SAML session cache eviction.',
    history: {
      createdBy: { accountId: 'acc-meera', displayName: 'Meera Nair' },
      createdDate: '2026-10-15T10:30:00Z',
      lastUpdated: {
        by: { accountId: 'acc-priya', displayName: 'Priya Sen' },
        when: '2026-11-28T14:00:00Z',
      },
    },
    _links: { webui: '/wiki/spaces/AUTH/pages/kb-104' },
  },
  {
    id: 'db-209',
    title: 'DB-209: PostgreSQL & PgBouncer Enrollment Burst Tuning Guide',
    type: 'page',
    space: { key: 'SRE', name: 'Platform Reliability' },
    excerpt:
      'Operational playbook for diagnosing PostgreSQL connection pool exhaustion, PgBouncer transaction pooling, read replicas, and ADR-042 limits.',
    history: {
      createdBy: { accountId: 'acc-rohan', displayName: 'Rohan Deshmukh' },
      createdDate: '2026-10-05T11:00:00Z',
      lastUpdated: {
        by: { accountId: 'acc-rohan', displayName: 'Rohan Deshmukh' },
        when: '2026-11-19T15:00:00Z',
      },
    },
    _links: { webui: '/wiki/spaces/SRE/pages/db-209' },
  },
  {
    id: 'adr-042-page',
    title: 'ADR-042: PostgreSQL over MongoDB for Core Student & Billing Ledger',
    type: 'page',
    space: { key: 'ARCH', name: 'Architecture Decisions' },
    excerpt:
      'Benchmark rationale selecting PostgreSQL 16 with PgBouncer over MongoDB for transactional enrollment and Finance billing ledger integrity.',
    history: {
      createdBy: { accountId: 'acc-rohan', displayName: 'Rohan Deshmukh' },
      createdDate: '2026-07-18T12:00:00Z',
      lastUpdated: {
        by: { accountId: 'acc-aarav', displayName: 'Aarav Kulkarni' },
        when: '2026-07-18T16:30:00Z',
      },
    },
    _links: { webui: '/wiki/spaces/ARCH/pages/adr-042' },
  },
  {
    id: 'mkt-kb-22',
    title: 'MKT-KB-22: 2026 Campus Admissions Brand System & Fall Retrospective',
    type: 'page',
    space: { key: 'MKT', name: 'Marketing & Growth' },
    excerpt:
      'Brand messaging, visual guidelines, and conversion benchmarks from the Fall 2025 admissions campaign.',
    history: {
      createdBy: { accountId: 'acc-ananya', displayName: 'Ananya Rao' },
      createdDate: '2026-11-24T09:00:00Z',
      lastUpdated: {
        by: { accountId: 'acc-ananya', displayName: 'Ananya Rao' },
        when: '2026-11-24T09:00:00Z',
      },
    },
    _links: { webui: '/wiki/spaces/MKT/pages/mkt-kb-22' },
  },
  {
    id: 'hr-041',
    title: 'HR-041: Cross-Department Leave & Project Handover Protocol',
    type: 'page',
    space: { key: 'HR', name: 'People Operations' },
    excerpt:
      'Standard operating checklist using Continuum to preserve project history and decisions before planned leave.',
    history: {
      createdBy: { accountId: 'acc-kavita', displayName: 'Kavita Menon' },
      createdDate: '2026-12-01T10:00:00Z',
      lastUpdated: {
        by: { accountId: 'acc-kavita', displayName: 'Kavita Menon' },
        when: '2026-12-01T10:00:00Z',
      },
    },
    _links: { webui: '/wiki/spaces/HR/pages/hr-041' },
  },
  {
    id: 'sal-kb-09',
    title: 'SAL-KB-09: Enterprise Deal Desk & Security Questionnaire SLA Playbook',
    type: 'page',
    space: { key: 'SAL', name: 'Sales & Revenue Ops' },
    excerpt:
      '24-hour Deal Desk SLA matrix, security questionnaire pre-approved responses, and escalation routing to Legal & Engineering.',
    history: {
      createdBy: { accountId: 'acc-karan', displayName: 'Karan Malhotra' },
      createdDate: '2026-11-29T10:00:00Z',
      lastUpdated: {
        by: { accountId: 'acc-karan', displayName: 'Karan Malhotra' },
        when: '2026-12-02T15:00:00Z',
      },
    },
    _links: { webui: '/wiki/spaces/SAL/pages/sal-kb-09' },
  },
  {
    id: 'leg-dpa-04',
    title: 'LEG-DPA-04: GDPR & Regional Data Residency Addendum Clauses',
    type: 'page',
    space: { key: 'LEG', name: 'Legal & Compliance' },
    excerpt:
      'Approved DPA standard clauses, sub-processor audit export fields, and 18-hour Legal review SLA for enterprise contracts.',
    history: {
      createdBy: { accountId: 'acc-shreya', displayName: 'Shreya Deshpande' },
      createdDate: '2026-11-30T11:30:00Z',
      lastUpdated: {
        by: { accountId: 'acc-shreya', displayName: 'Shreya Deshpande' },
        when: '2026-12-03T14:15:00Z',
      },
    },
    _links: { webui: '/wiki/spaces/LEG/pages/leg-dpa-04' },
  },
];

export const ISSUE_ALLOWED_DEPARTMENTS: Record<string, string[]> = {
  'JSM-418': ['Engineering', 'DevOps', 'Customer Support'],
  'JSM-312': ['Engineering', 'DevOps', 'Customer Support'],
  'AUTH-189': ['Engineering', 'DevOps', 'Customer Support'],
  'JSM-274': ['Engineering', 'Customer Support'],
  'ENG-742': ['Engineering', 'DevOps', 'Product'],
  'ENG-615': ['Engineering', 'DevOps', 'Product'],
  'MKT-204': ['Marketing', 'Sales', 'Operations'],
  'SAL-310': ['Sales', 'Legal', 'Finance', 'Operations'],
  'LEG-118': ['Legal', 'Sales', 'Operations', 'Finance'],
};

export const PAGE_ALLOWED_DEPARTMENTS: Record<string, string[]> = {
  'kb-104': ['Engineering', 'DevOps', 'Customer Support'],
  'db-209': ['Engineering', 'DevOps', 'Product'],
  'adr-042-page': ['Engineering', 'DevOps', 'Product'],
  'mkt-kb-22': ['Marketing', 'Sales', 'Operations'],
  'hr-041': ['HR', 'Operations', 'Sales', 'Legal', 'Finance', 'Marketing'],
  'sal-kb-09': ['Sales', 'Legal', 'Finance', 'Operations'],
  'leg-dpa-04': ['Legal', 'Sales', 'Operations', 'Finance'],
};

function hasDepartmentIntersection(
  allowed: string[] | undefined,
  permitted: Set<string> | null
): boolean {
  if (!permitted) return true;
  if (!allowed || allowed.length === 0) return false;
  return allowed.some((dept) => permitted.has(dept));
}

/**
 * Local AtlassianApiClient backed by realistic Jira REST v3 & Confluence records.
 * Supports project JQL filtering and server-side department RBAC scoping.
 */
export function createDemoAtlassianClient(
  issues: RawJiraIssue[] = DEMO_RAW_JIRA_ISSUES,
  pages: RawConfluencePage[] = DEMO_RAW_CONFLUENCE_PAGES,
  options?: { permittedDepartments?: string[] }
): AtlassianApiClient {
  const permittedSet =
    options?.permittedDepartments && options.permittedDepartments.length > 0
      ? new Set(options.permittedDepartments)
      : null;

  const scopedIssues = permittedSet
    ? issues.filter((issue) =>
        hasDepartmentIntersection(
          ISSUE_ALLOWED_DEPARTMENTS[issue.key.toUpperCase()],
          permittedSet
        )
      )
    : issues;

  const scopedPages = permittedSet
    ? pages.filter((page) =>
        hasDepartmentIntersection(
          PAGE_ALLOWED_DEPARTMENTS[page.id.toLowerCase()],
          permittedSet
        )
      )
    : pages;

  return {
    async searchJiraIssues(jql: string, maxResults = 50): Promise<RawJiraIssue[]> {
      let filtered = [...scopedIssues];
      const projectMatch = jql.match(/project\s*=\s*"([^"]+)"/i);
      if (projectMatch) {
        const proj = projectMatch[1].toUpperCase();
        filtered = filtered.filter(
          (i) => (i.fields.project?.key ?? i.key.split('-')[0]).toUpperCase() === proj
        );
      }
      const excludeKeyMatch = jql.match(/key\s*!=\s*"([^"]+)"/i);
      if (excludeKeyMatch) {
        const excludeKey = excludeKeyMatch[1].toUpperCase();
        filtered = filtered.filter((i) => i.key.toUpperCase() !== excludeKey);
      }
      return filtered.slice(0, maxResults);
    },

    async getJiraIssue(issueKey: string): Promise<RawJiraIssue | null> {
      return (
        scopedIssues.find((i) => i.key.toUpperCase() === issueKey.toUpperCase()) ?? null
      );
    },

    async searchConfluenceContent(_cql: string, limit = 30): Promise<RawConfluencePage[]> {
      return scopedPages.slice(0, limit);
    },
  };
}
