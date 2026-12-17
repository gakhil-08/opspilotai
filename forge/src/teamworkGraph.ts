import type { AtlassianApiClient } from './jiraConfluenceClient.ts';
import {
  DEMO_BITBUCKET_PULL_REQUESTS,
  type RawBitbucketPullRequest,
} from './prDeploymentAnalyzer.ts';

export type ForgeGraphNodeKind =
  | 'person'
  | 'issue'
  | 'pr'
  | 'repository'
  | 'deployment'
  | 'doc'
  | 'decision'
  | 'solution'
  | 'deal-sla';

export type ForgeGraphTeamAffinity = 'software' | 'business' | 'shared';

export interface ForgeTeamworkGraphNode {
  id: string;
  ref: string;
  label: string;
  kind: ForgeGraphNodeKind;
  teamAffinity: ForgeGraphTeamAffinity;
  department: string;
  status: string;
  blocker?: boolean;
  summary: string;
}

export interface ForgeTeamworkGraphEdge {
  id: string;
  sourceId: string;
  targetId: string;
  relation:
    | 'resolves'
    | 'implements'
    | 'governed_by'
    | 'blocks_deploy'
    | 'requires_legal_sla'
    | 'authored'
    | 'owns_handover'
    | 'documented_in'
    | 'hosted_in'
    | 'maintained_by'
    | 'resolved_by_past_fix';
  label: string;
}

export interface ForgeTeamworkGraphSnapshot {
  nodes: ForgeTeamworkGraphNode[];
  edges: ForgeTeamworkGraphEdge[];
  shortestPath: {
    sourceId: string;
    targetId: string;
    nodeIds: string[];
    edgeLabels: string[];
  } | null;
  stats: {
    totalNodes: number;
    totalEdges: number;
    softwareNodes: number;
    businessNodes: number;
    blockerNodes: number;
  };
}

export function findGraphShortestPath(
  nodes: ForgeTeamworkGraphNode[],
  edges: ForgeTeamworkGraphEdge[],
  sourceId: string,
  targetId: string
): ForgeTeamworkGraphSnapshot['shortestPath'] {
  if (!sourceId || !targetId) return null;
  const nodeSet = new Set(nodes.map((n) => n.id));
  if (!nodeSet.has(sourceId) || !nodeSet.has(targetId)) return null;
  if (sourceId === targetId) {
    return { sourceId, targetId, nodeIds: [sourceId], edgeLabels: [] };
  }

  const runBfs = (directedOnly: boolean): ForgeTeamworkGraphSnapshot['shortestPath'] => {
    const adj = new Map<string, Array<{ nextId: string; label: string }>>();
    for (const edge of edges) {
      if (!nodeSet.has(edge.sourceId) || !nodeSet.has(edge.targetId)) continue;
      const fwd = adj.get(edge.sourceId) ?? [];
      fwd.push({ nextId: edge.targetId, label: edge.label });
      adj.set(edge.sourceId, fwd);

      if (!directedOnly) {
        const rev = adj.get(edge.targetId) ?? [];
        rev.push({ nextId: edge.sourceId, label: edge.label });
        adj.set(edge.targetId, rev);
      }
    }

    const queue: Array<{ id: string; path: string[]; labels: string[] }> = [
      { id: sourceId, path: [sourceId], labels: [] },
    ];
    const visited = new Set<string>([sourceId]);

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const neighbor of adj.get(current.id) ?? []) {
        if (visited.has(neighbor.nextId)) continue;
        const nextPath = [...current.path, neighbor.nextId];
        const nextLabels = [...current.labels, neighbor.label];
        if (neighbor.nextId === targetId) {
          return {
            sourceId,
            targetId,
            nodeIds: nextPath,
            edgeLabels: nextLabels,
          };
        }
        visited.add(neighbor.nextId);
        queue.push({ id: neighbor.nextId, path: nextPath, labels: nextLabels });
      }
    }

    return null;
  };

  return runBfs(true) ?? runBfs(false);
}

export async function queryTeamworkGraph(
  client: AtlassianApiClient,
  options: {
    focusTeam?: 'all' | 'software' | 'business';
    sourceNodeId?: string;
    targetNodeId?: string;
    pullRequests?: RawBitbucketPullRequest[];
    includeDeployments?: boolean;
  } = {}
): Promise<ForgeTeamworkGraphSnapshot> {
  const focus = options.focusTeam ?? 'all';
  const issues = await client.searchJiraIssues('ORDER BY updated DESC', 50);
  const docs = await client.searchConfluenceContent('type = page', 30);
  const prs =
    options.pullRequests !== undefined
      ? options.pullRequests
      : focus === 'business'
        ? []
        : DEMO_BITBUCKET_PULL_REQUESTS;
  const allowDeployments =
    options.includeDeployments !== false && focus !== 'business' && prs.length > 0;

  const nodes: ForgeTeamworkGraphNode[] = [
    {
      id: 'person-meera',
      ref: 'Meera Nair',
      label: 'Meera Nair · Principal Auth',
      kind: 'person',
      teamAffinity: 'software',
      department: 'Engineering',
      status: 'Available',
      summary: 'Prior resolver for JSM-312 & AUTH-189; reviewer for PR #284.',
    },
    {
      id: 'person-rohan',
      ref: 'Rohan Deshmukh',
      label: 'Rohan Deshmukh · Staff DB',
      kind: 'person',
      teamAffinity: 'software',
      department: 'DevOps',
      status: 'Available',
      summary: 'Co-author of ADR-042 and author of PR #291 PgBouncer tuning.',
    },
    {
      id: 'person-shreya',
      ref: 'Shreya Deshpande',
      label: 'Shreya Deshpande · Legal Counsel',
      kind: 'person',
      teamAffinity: 'business',
      department: 'Legal',
      status: 'Available',
      summary: 'Privacy & DPA sign-off owner for LEG-118 compliance audits.',
    },
    {
      id: 'person-karan',
      ref: 'Karan Malhotra',
      label: 'Karan Malhotra · Enterprise Sales',
      kind: 'person',
      teamAffinity: 'business',
      department: 'Sales',
      status: 'In Meeting',
      summary: 'Deal Desk lead for SAL-310 Q4 University Consortium renewal.',
    },
    {
      id: 'adr-042',
      ref: 'ADR-042',
      label: 'ADR-042 · PostgreSQL Ledger',
      kind: 'decision',
      teamAffinity: 'software',
      department: 'Engineering',
      status: 'Valid',
      summary: 'Canonical ledger choice governing Engineering and DevOps.',
    },
    {
      id: 'leg-005',
      ref: 'LEG-005',
      label: 'LEG-005 · EU/APAC DPA Standard',
      kind: 'decision',
      teamAffinity: 'business',
      department: 'Legal',
      status: 'Valid',
      summary: 'Requires explicit sub-processor redaction tags prior to enterprise go-live.',
    },
    {
      id: 'sla-sal-310',
      ref: 'SAL-310',
      label: 'SAL-310 · Enterprise MSA SLA',
      kind: 'deal-sla',
      teamAffinity: 'business',
      department: 'Sales',
      status: 'At Risk · 6h left',
      blocker: true,
      summary: 'Enterprise deal close requires LEG-118 DPA sign-off.',
    },
  ];

  if (allowDeployments) {
    nodes.push({
      id: 'deploy-auth-canary',
      ref: 'Canary 10%',
      label: 'Auth v3 Canary 10% Gate',
      kind: 'deployment',
      teamAffinity: 'software',
      department: 'DevOps',
      status: 'Pending',
      blocker: true,
      summary: 'Staged rollout gated by PR #284 review & Okta webhook secret rotation.',
    });
  }

  const issueKeysNeeded = ['JSM-418', 'ENG-742', 'LEG-118'];
  for (const key of issueKeysNeeded) {
    const found = issues.find((i) => i.key.toUpperCase() === key);
    if (found) {
      const isBusiness = key === 'LEG-118';
      nodes.push({
        id: `issue-${key.toLowerCase()}`,
        ref: found.key,
        label: `${found.key} · ${found.fields.summary.slice(0, 34)}`,
        kind: 'issue',
        teamAffinity: isBusiness ? 'business' : 'software',
        department: isBusiness ? 'Legal' : found.fields.project?.name ?? 'Engineering',
        status: found.fields.status?.name ?? 'Open',
        blocker: key === 'JSM-418' || key === 'LEG-118',
        summary: found.fields.summary,
      });
    }
  }

  const sol312 = issues.find((i) => i.key.toUpperCase() === 'JSM-312');
  if (sol312) {
    nodes.push({
      id: 'sol-jsm-312',
      ref: 'JSM-312 Fix',
      label: 'JSM-312 · Prior Solution',
      kind: 'solution',
      teamAffinity: 'software',
      department: 'Customer Support',
      status: sol312.fields.status?.name ?? 'Resolved',
      summary: sol312.fields.summary,
    });
  }

  for (const pr of prs) {
    const repoSlug = pr.repository.split('/')[1] ?? pr.repository;
    const repoNodeId = `repo-${pr.repository.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    if (!nodes.some((n) => n.id === repoNodeId)) {
      nodes.push({
        id: repoNodeId,
        ref: repoSlug,
        label: pr.repository,
        kind: 'repository',
        teamAffinity: 'software',
        department: 'Engineering',
        status: `${pr.filesChanged.length} files`,
        blocker: pr.status === 'Hold Flagged',
        summary: `Bitbucket repository hosting PR #${pr.prNumber}: ${pr.title}`,
      });
    }
    nodes.push({
      id: pr.id,
      ref: `PR #${pr.prNumber}`,
      label: `PR #${pr.prNumber} · ${repoSlug}`,
      kind: 'pr',
      teamAffinity: 'software',
      department: 'Engineering',
      status: pr.status,
      blocker: pr.status === 'Hold Flagged',
      summary: pr.title,
    });
  }

  const docIds = ['kb-104', 'db-209', 'leg-dpa-04', 'sal-kb-09'];
  for (const dId of docIds) {
    const found = docs.find((d) => d.id.toLowerCase() === dId);
    if (found) {
      const isBiz = dId.startsWith('leg') || dId.startsWith('sal');
      nodes.push({
        id: `doc-${dId}`,
        ref: dId.toUpperCase(),
        label: found.title.slice(0, 38),
        kind: 'doc',
        teamAffinity: isBiz ? 'business' : 'software',
        department: found.space?.name ?? 'Confluence',
        status: 'Verified',
        summary: found.excerpt ?? found.title,
      });
    }
  }

  const edges: ForgeTeamworkGraphEdge[] = [
    { id: 'e17', sourceId: 'issue-jsm-418', targetId: 'doc-kb-104', relation: 'documented_in', label: 'documented in' },
    { id: 'e18', sourceId: 'doc-kb-104', targetId: 'repo-campus-auth-service-v3', relation: 'hosted_in', label: 'links repo' },
    { id: 'e19', sourceId: 'repo-campus-auth-service-v3', targetId: 'person-meera', relation: 'maintained_by', label: 'maintained by' },
    { id: 'e20', sourceId: 'person-meera', targetId: 'sol-jsm-312', relation: 'resolved_by_past_fix', label: 'resolved fix' },
    { id: 'e21', sourceId: 'pr-284', targetId: 'repo-campus-auth-service-v3', relation: 'hosted_in', label: 'in repository' },
    { id: 'e1', sourceId: 'person-meera', targetId: 'doc-kb-104', relation: 'authored', label: 'authored KB-104' },
    { id: 'e3', sourceId: 'pr-284', targetId: 'issue-jsm-418', relation: 'resolves', label: 'evicts stale SAML' },
    { id: 'e4', sourceId: 'pr-284', targetId: 'deploy-auth-canary', relation: 'blocks_deploy', label: 'gates 10% canary' },
    { id: 'e22', sourceId: 'issue-eng-742', targetId: 'doc-db-209', relation: 'documented_in', label: 'documented in' },
    { id: 'e23', sourceId: 'doc-db-209', targetId: 'repo-campus-enrollment-ledger-api', relation: 'hosted_in', label: 'links repo' },
    { id: 'e24', sourceId: 'repo-campus-enrollment-ledger-api', targetId: 'person-rohan', relation: 'maintained_by', label: 'maintained by' },
    { id: 'e25', sourceId: 'pr-291', targetId: 'repo-campus-enrollment-ledger-api', relation: 'hosted_in', label: 'in repository' },
    { id: 'e5', sourceId: 'person-rohan', targetId: 'pr-291', relation: 'implements', label: 'authored PR #291' },
    { id: 'e6', sourceId: 'pr-291', targetId: 'issue-eng-742', relation: 'resolves', label: 'fixes PgBouncer pool' },
    { id: 'e7', sourceId: 'pr-291', targetId: 'adr-042', relation: 'governed_by', label: 'enforces ADR-042' },
    { id: 'e8', sourceId: 'person-rohan', targetId: 'doc-db-209', relation: 'authored', label: 'authored DB-209' },
    { id: 'e9', sourceId: 'pr-295', targetId: 'issue-leg-118', relation: 'requires_legal_sla', label: 'needs DPA check' },
    { id: 'e10', sourceId: 'issue-leg-118', targetId: 'sla-sal-310', relation: 'blocks_deploy', label: 'unblocks Q4 MSA' },
    { id: 'e11', sourceId: 'person-shreya', targetId: 'issue-leg-118', relation: 'owns_handover', label: 'Legal SLA owner' },
    { id: 'e12', sourceId: 'person-karan', targetId: 'sla-sal-310', relation: 'owns_handover', label: 'Deal Desk lead' },
    { id: 'e13', sourceId: 'leg-005', targetId: 'pr-295', relation: 'governed_by', label: 'governs GDPR tags' },
    { id: 'e16', sourceId: 'leg-005', targetId: 'issue-leg-118', relation: 'governed_by', label: 'governs DPA SLA' },
    { id: 'e14', sourceId: 'person-shreya', targetId: 'doc-leg-dpa-04', relation: 'authored', label: 'authored DPA guide' },
    { id: 'e15', sourceId: 'person-karan', targetId: 'doc-sal-kb-09', relation: 'authored', label: 'authored Deal Playbook' },
  ];

  const filteredNodes =
    focus === 'all'
      ? nodes
      : nodes.filter((n) => n.teamAffinity === focus || n.teamAffinity === 'shared');
  const allowedIds = new Set(filteredNodes.map((n) => n.id));
  const filteredEdges = edges.filter(
    (e) => allowedIds.has(e.sourceId) && allowedIds.has(e.targetId)
  );

  const defaultSource =
    focus === 'business'
      ? 'person-karan'
      : focus === 'software'
        ? 'person-meera'
        : 'pr-295';
  const defaultTarget =
    focus === 'business'
      ? 'leg-005'
      : focus === 'software'
        ? 'deploy-auth-canary'
        : 'sla-sal-310';

  const shortestPath =
    options.sourceNodeId && options.targetNodeId
      ? findGraphShortestPath(
          filteredNodes,
          filteredEdges,
          options.sourceNodeId,
          options.targetNodeId
        )
      : findGraphShortestPath(filteredNodes, filteredEdges, defaultSource, defaultTarget);

  return {
    nodes: filteredNodes,
    edges: filteredEdges,
    shortestPath,
    stats: {
      totalNodes: filteredNodes.length,
      totalEdges: filteredEdges.length,
      softwareNodes: filteredNodes.filter((n) => n.teamAffinity === 'software').length,
      businessNodes: filteredNodes.filter((n) => n.teamAffinity === 'business').length,
      blockerNodes: filteredNodes.filter((n) => n.blocker).length,
    },
  };
}
