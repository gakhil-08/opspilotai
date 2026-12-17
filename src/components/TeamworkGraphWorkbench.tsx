import { useEffect, useId, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  GitBranch,
  Loader2,
  Network,
  Play,
  Route,
  Search,
  Sparkles,
} from 'lucide-react';
import type {
  BitbucketPullRequest,
  BusinessSlaRecord,
  ColleagueExpert,
  DecisionRecord,
  JiraIssue,
  KnowledgeDocument,
  TeamFocusMode,
  TeamworkGraphFilter,
  TeamworkGraphNode,
  TeamworkGraphNodeKind,
  WorkspaceTrack,
} from '../types/campuspilot';
import {
  buildTeamworkGraph,
  findShortestGraphPath,
} from '../engine/hackathonWorkflows';
import type { ForgeTeamworkGraphSnapshot } from '../../forge/src/teamworkGraph';
import {
  FLOAT_CARD_HOVER,
  FLOAT_CARD_LARGE_HOVER,
  FLOAT_CARD_SPRING,
  SOFT_PRESS_TAP,
  SOFT_TAB_SPRING,
  WORKBENCH_CARD_ITEM,
  WORKBENCH_STAGGER_CONTAINER,
} from './liquidGlassMotion';

interface TeamworkGraphWorkbenchProps {
  experts: ColleagueExpert[];
  issues: JiraIssue[];
  pullRequests: BitbucketPullRequest[];
  docs: KnowledgeDocument[];
  decisions: DecisionRecord[];
  slas: BusinessSlaRecord[];
  teamFocusMode: TeamFocusMode;
  workspaceTrack?: WorkspaceTrack;
  authToken?: string | null;
  onJumpToRef: (ref: string) => void;
  onAskRovo: (prompt: string) => void;
}

const NODE_COLORS: Record<TeamworkGraphNodeKind, { fill: string; ring: string; tag: string }> = {
  issue: { fill: '#E11D48', ring: '#FB7185', tag: 'Incident / Issue' },
  doc: { fill: '#0D9488', ring: '#2DD4BF', tag: 'Runbook' },
  repository: { fill: '#0369A1', ring: '#38BDF8', tag: 'Git Repo' },
  pr: { fill: '#0284C7', ring: '#7DD3FC', tag: 'Git PR' },
  person: { fill: '#4F46E5', ring: '#818CF8', tag: 'Developer / Owner' },
  solution: { fill: '#059669', ring: '#34D399', tag: 'Past Resolution' },
  decision: { fill: '#7C3AED', ring: '#A78BFA', tag: 'Decision / ADR' },
  deployment: { fill: '#EA580C', ring: '#FB923C', tag: 'Deployment' },
  'deal-sla': { fill: '#D97706', ring: '#FBBF24', tag: 'SLA Target' },
};

// Semantic 5-column flow:
// Col 1 (x~78): Issues -> Col 2 (x~234): Docs -> Col 3 (x~392): Repos/PRs -> Col 4 (x~548): Developers -> Col 5 (x~702): Previous Solutions / Outcomes
const NODE_POSITIONS: Record<string, { x: number; y: number }> = {
  // Lane 1: Auth / SSO Flow (Issue -> Documentation -> Repository -> Developer -> Previous Solution)
  'issue-jsm-418': { x: 78, y: 88 },
  'doc-kb-104': { x: 234, y: 88 },
  'repo-campus-auth-service-v3': { x: 392, y: 82 },
  'pr-284': { x: 392, y: 142 },
  'exp-meera': { x: 548, y: 92 },
  'sol-jsm-312': { x: 704, y: 74 },
  'sol-auth-189': { x: 704, y: 132 },
  'deploy-auth-canary': { x: 548, y: 152 },

  // Lane 2: Database / Performance Flow
  'issue-eng-742': { x: 78, y: 224 },
  'doc-db-209': { x: 234, y: 224 },
  'repo-campus-enrollment-ledger-api': { x: 392, y: 212 },
  'pr-291': { x: 392, y: 266 },
  'exp-rohan': { x: 548, y: 224 },
  'dec-adr-042': { x: 704, y: 224 },

  // Lane 3: Legal / Sales Compliance Flow
  'issue-leg-118': { x: 78, y: 342 },
  'doc-leg-dpa-04': { x: 234, y: 332 },
  'repo-campus-enterprise-provisioning': { x: 392, y: 332 },
  'pr-295': { x: 392, y: 388 },
  'exp-shreya': { x: 548, y: 330 },
  'dec-leg-005': { x: 704, y: 320 },
  'sla-sal-310': { x: 704, y: 382 },

  // Lane 4: Business / Marketing Flow
  'issue-mkt-204': { x: 78, y: 416 },
  'doc-sal-kb-09': { x: 234, y: 412 },
  'exp-karan': { x: 548, y: 412 },
  'exp-ananya': { x: 234, y: 416 },
  'dec-mkt-014': { x: 704, y: 422 },
};

const COLUMN_LANES = [
  { x: 78, label: '1. Issue' },
  { x: 234, label: '2. Documentation' },
  { x: 392, label: '3. Repository / PR' },
  { x: 548, label: '4. Developer' },
  { x: 704, label: '5. Previous Solution' },
];

function resolveNodePosition(node: TeamworkGraphNode, index: number): { x: number; y: number } {
  if (NODE_POSITIONS[node.id]) return NODE_POSITIONS[node.id];
  const col = index % 5;
  const row = Math.floor(index / 5);
  return { x: 78 + col * 156, y: 88 + row * 86 };
}

export function TeamworkGraphWorkbench({
  experts,
  issues,
  pullRequests,
  docs,
  decisions,
  slas,
  teamFocusMode,
  workspaceTrack = 'executive',
  authToken,
  onJumpToRef,
  onAskRovo,
}: TeamworkGraphWorkbenchProps) {
  const defaultTrackFilter: TeamworkGraphFilter =
    workspaceTrack === 'software'
      ? 'software'
      : workspaceTrack === 'business'
        ? 'business'
        : teamFocusMode === 'software' || teamFocusMode === 'business'
          ? teamFocusMode
          : 'all';

  const arrowMarkerId = useId();
  const arrowActiveMarkerId = useId();
  const [filter, setFilter] = useState<TeamworkGraphFilter>(defaultTrackFilter);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    workspaceTrack === 'business'
      ? 'issue-leg-118'
      : workspaceTrack === 'software'
        ? 'issue-jsm-418'
        : 'issue-jsm-418'
  );
  const [pathTargetId, setPathTargetId] = useState<string>(
    workspaceTrack === 'business'
      ? 'dec-leg-005'
      : workspaceTrack === 'software'
        ? 'sol-jsm-312'
        : 'sol-jsm-312'
  );
  const [forgeLoading, setForgeLoading] = useState(false);
  const [forgeError, setForgeError] = useState('');
  const [forgeSnapshot, setForgeSnapshot] = useState<ForgeTeamworkGraphSnapshot | null>(null);

  useEffect(() => {
    setFilter((prev) => {
      if (workspaceTrack === 'software' && prev !== 'software' && prev !== 'blockers') {
        return 'software';
      }
      if (workspaceTrack === 'business' && prev !== 'business' && prev !== 'blockers') {
        return 'business';
      }
      return prev;
    });
  }, [workspaceTrack]);

  const effectiveFilter: TeamworkGraphFilter =
    workspaceTrack === 'software'
      ? filter === 'blockers'
        ? 'blockers'
        : 'software'
      : workspaceTrack === 'business'
        ? filter === 'blockers'
          ? 'blockers'
          : 'business'
        : filter;

  const { nodes, edges } = useMemo(
    () =>
      buildTeamworkGraph({
        experts,
        issues,
        pullRequests,
        docs,
        decisions,
        slas,
        filter: effectiveFilter,
        searchQuery,
      }),
    [experts, issues, pullRequests, docs, decisions, slas, effectiveFilter, searchQuery]
  );

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? nodes[0] ?? null,
    [nodes, selectedNodeId]
  );

  const resolvedPathTargetId = useMemo(() => {
    if (nodes.some((n) => n.id === pathTargetId)) return pathTargetId;
    if (workspaceTrack === 'business') {
      return (
        nodes.find((n) => n.id === 'dec-leg-005')?.id ??
        nodes[nodes.length - 1]?.id ??
        ''
      );
    }
    if (workspaceTrack === 'software') {
      return (
        nodes.find((n) => n.id === 'sol-jsm-312')?.id ??
        nodes.find((n) => n.id === 'pr-284')?.id ??
        nodes[nodes.length - 1]?.id ??
        ''
      );
    }
    return (
      nodes.find((n) => n.id === 'sol-jsm-312')?.id ??
      nodes[nodes.length - 1]?.id ??
      ''
    );
  }, [nodes, pathTargetId, workspaceTrack]);

  const activePath = useMemo(() => {
    if (!selectedNode || !resolvedPathTargetId) return null;
    return findShortestGraphPath(nodes, edges, selectedNode.id, resolvedPathTargetId);
  }, [nodes, edges, selectedNode, resolvedPathTargetId]);

  const highlightedNodeIds = useMemo(
    () => new Set(activePath?.nodeIds ?? (selectedNode ? [selectedNode.id] : [])),
    [activePath, selectedNode]
  );

  const connectedEdges = useMemo(() => {
    if (!selectedNode) return [];
    return edges.filter(
      (e) => e.sourceId === selectedNode.id || e.targetId === selectedNode.id
    );
  }, [edges, selectedNode]);

  const posById = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    nodes.forEach((n, idx) => map.set(n.id, resolveNodePosition(n, idx)));
    return map;
  }, [nodes]);

  const handleRunForgeGraph = async () => {
    setForgeLoading(true);
    setForgeError('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const focusTeam =
        workspaceTrack === 'software'
          ? 'software'
          : workspaceTrack === 'business'
            ? 'business'
            : effectiveFilter === 'software' || effectiveFilter === 'business'
              ? effectiveFilter
              : 'all';
      const response = await fetch('/api/forge/teamwork-graph', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          focusTeam,
          sourceNodeId: selectedNode?.id,
          targetNodeId: resolvedPathTargetId,
        }),
      });
      const data = (await response.json()) as ForgeTeamworkGraphSnapshot & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'Service Dependency Graph sync failed.');
      }
      setForgeSnapshot(data);
    } catch (err) {
      setForgeError(
        err instanceof Error ? err.message : 'Unable to query Service Dependency Graph.'
      );
    } finally {
      setForgeLoading(false);
    }
  };

  const filterTabs: Array<{ id: TeamworkGraphFilter; label: string }> =
    workspaceTrack === 'software'
      ? [
          { id: 'software', label: 'Software View' },
          { id: 'blockers', label: 'Blockers Only' },
        ]
      : workspaceTrack === 'business'
        ? [
            { id: 'business', label: 'Business View' },
            { id: 'blockers', label: 'Blockers Only' },
          ]
        : [
            { id: 'all', label: 'All Items' },
            { id: 'software', label: 'Software' },
            { id: 'business', label: 'Business' },
            { id: 'blockers', label: 'Blockers Only' },
          ];

  const graphDescription =
    workspaceTrack === 'software'
      ? 'Visualizes live engineering relationships: Incident → Runbook → Repository / PR → Developer → Past Resolution.'
      : workspaceTrack === 'business'
        ? 'Visualizes how Incidents, Runbooks, Owners, Architecture Decisions, and SLAs connect.'
        : 'Visualizes end-to-end dependencies across Incident → Runbook → Repository / PR → Developer → Past Resolution & SLAs.';

  const presetFlows = useMemo(() => {
    const candidates = [
      {
        id: 'flow-sso',
        label: 'JSM-418 → KB-104 → auth-service-v3 → Meera Nair → JSM-312',
        sourceId: 'issue-jsm-418',
        targetId: 'sol-jsm-312',
      },
      {
        id: 'flow-db',
        label: 'ENG-742 → DB-209 → enrollment-ledger-api → Rohan Deshmukh → ADR-042',
        sourceId: 'issue-eng-742',
        targetId: 'dec-adr-042',
      },
      {
        id: 'flow-compliance',
        label: 'LEG-118 → LEG-DPA-04 → enterprise-provisioning → PR #295 → SAL-310',
        sourceId: 'issue-leg-118',
        targetId: 'sla-sal-310',
      },
      {
        id: 'flow-biz-compliance',
        label: 'LEG-118 → Shreya Deshpande → LEG-005 → SAL-310',
        sourceId: 'issue-leg-118',
        targetId: 'dec-leg-005',
      },
    ];
    return candidates.filter(
      (flow) =>
        nodes.some((n) => n.id === flow.sourceId) &&
        nodes.some((n) => n.id === flow.targetId)
    );
  }, [nodes]);

  const searchPlaceholder =
    workspaceTrack === 'business'
      ? 'Search node (e.g. SAL-310, LEG-118, Shreya, LEG-005)...'
      : workspaceTrack === 'software'
        ? 'Search node (e.g. JSM-418, PR #284, Meera, ADR-042)...'
        : 'Search node (e.g. PR #295, LEG-118, Meera, SAL-310)...';

  return (
    <motion.div
      key="wb-teamwork-graph"
      variants={WORKBENCH_STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="flex-1 overflow-y-auto workspace-scroll px-6 py-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold text-[#111827] dark:text-slate-100">
            Service Dependency Graph
          </h2>
          <p className="text-[13px] text-slate-700 dark:text-slate-200 mt-0.5">
            {graphDescription}
          </p>
        </div>
        <motion.button
          type="button"
          whileTap={SOFT_PRESS_TAP}
          onClick={() => {
            const pathNames =
              activePath?.nodeIds
                .map((id) => nodes.find((n) => n.id === id)?.ref ?? id)
                .join(' → ') ?? selectedNode?.ref;
            onAskRovo(
              `Explain the Service Dependency Graph path (${pathNames}) and what actions unblock downstream deployments or incident resolution within my permitted workspace scope.`
            );
          }}
          aria-label="Explain active dependency path with Ops Pilot AI"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111318] dark:bg-[#FF6B1A] text-white text-[13px] font-medium hover:opacity-90 whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          <span>Explain Path with Ops Pilot AI</span>
        </motion.button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center gap-3">
        <div
          role="tablist"
          aria-label="Filter Service Dependency Graph nodes"
          className="inline-flex items-center gap-1 p-0.5 rounded-full liquid-glass-float-pill"
        >
          {filterTabs.map((opt) => {
            const active = effectiveFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(opt.id)}
                className={`relative px-3 py-1 text-[12px] font-medium rounded-full transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[#111827] dark:text-slate-100'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="twg-filter-pill"
                    transition={SOFT_TAB_SPRING}
                    className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2536] shadow-xs"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            );
          })}
        </div>

        <label className="relative flex-1 min-w-[200px]">
          <span className="sr-only">Search Service Dependency Graph nodes</span>
          <Search className="w-3.5 h-3.5 text-slate-700 absolute left-3 top-2.5 z-10" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full h-9 pl-8.5 pr-3 rounded-full liquid-glass-float-input text-[12.5px] text-[#111827] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/35"
          />
        </label>
      </div>

      {/* Interactive SVG Topology + Inspector Split */}
      {nodes.length === 0 ? (
        <motion.div
          variants={WORKBENCH_CARD_ITEM}
          whileHover={FLOAT_CARD_HOVER}
          transition={FLOAT_CARD_SPRING}
          className="p-8 rounded-2xl liquid-glass-float-card text-center space-y-2"
        >
          <p className="text-[14px] font-medium text-[#111827] dark:text-slate-100">
            No Service Dependency Graph nodes matched "{searchQuery}".
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter(defaultTrackFilter);
              setSearchQuery('');
            }}
            className="px-3 py-1.5 rounded-full bg-[#111318] dark:bg-[#FF6B1A] text-white text-[12px] font-medium"
          >
            Reset Graph Filters
          </button>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* SVG Canvas */}
          <motion.div
            variants={WORKBENCH_CARD_ITEM}
            whileHover={FLOAT_CARD_LARGE_HOVER}
            transition={FLOAT_CARD_SPRING}
            className="lg:col-span-8 rounded-2xl liquid-glass-float-card p-4 flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#111827] dark:text-slate-100">
                <Network className="w-4 h-4 text-indigo-600 dark:text-cyan-400" />
                <span className="font-mono tabular-nums">
                  {nodes.length} nodes · {edges.length} relationships
                </span>
              </span>
              <div className="flex items-center gap-2 text-[11.5px] text-slate-700 dark:text-slate-200">
                <span>Trace path to:</span>
                <select
                  aria-label="Select destination node for dependency path"
                  value={resolvedPathTargetId}
                  onChange={(e) => setPathTargetId(e.target.value)}
                  className="h-7 px-2 rounded-full liquid-glass-float-input text-[11.5px] text-[#111827] dark:text-slate-100"
                >
                  {nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.ref}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {presetFlows.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-semibold text-slate-600 dark:text-slate-300 mr-0.5">
                  Trace Flow:
                </span>
                {presetFlows.map((flow) => {
                  const active =
                    selectedNode?.id === flow.sourceId &&
                    resolvedPathTargetId === flow.targetId;
                  return (
                    <button
                      key={flow.id}
                      type="button"
                      onClick={() => {
                        setSelectedNodeId(flow.sourceId);
                        setPathTargetId(flow.targetId);
                      }}
                      className={`px-2.5 py-1 rounded-full font-mono transition-colors ${
                        active
                          ? 'bg-[#EA580C] dark:bg-[#FF6B1A] text-white shadow-xs'
                          : 'liquid-glass-float-pill text-slate-700 dark:text-slate-200 hover:scale-[1.01]'
                      }`}
                    >
                      {flow.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="relative rounded-xl bg-white/45 dark:bg-[#0B111E]/75 overflow-hidden border border-white/50 dark:border-white/[0.08]">
              <svg
                viewBox="0 0 780 460"
                role="img"
                aria-label="Interactive Service Dependency Graph showing Incident, Runbook, Repository, Developer, and Past Resolution relationships"
                className="w-full h-[360px] sm:h-[400px] select-none"
              >
                <defs>
                  <marker
                    id={arrowMarkerId}
                    viewBox="0 0 10 10"
                    refX="23"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#94A3B8" fillOpacity="0.65" />
                  </marker>
                  <marker
                    id={arrowActiveMarkerId}
                    viewBox="0 0 10 10"
                    refX="21"
                    refY="5"
                    markerWidth="6.5"
                    markerHeight="6.5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#FF6B1A" />
                  </marker>
                </defs>

                {/* Semantic Stage Column Headers */}
                {COLUMN_LANES.map((lane) => (
                  <g key={lane.label} transform={`translate(${lane.x}, 24)`}>
                    <line
                      x1={0}
                      y1={14}
                      x2={0}
                      y2={420}
                      stroke="#94A3B8"
                      strokeOpacity={0.14}
                      strokeDasharray="3 5"
                    />
                    <rect
                      x={-58}
                      y={-12}
                      width={116}
                      height={22}
                      rx={11}
                      className="fill-slate-900/[0.06] dark:fill-white/[0.07]"
                    />
                    <text
                      y={2}
                      textAnchor="middle"
                      className="fill-slate-700 dark:fill-slate-200 text-[9.5px] font-semibold tracking-tight"
                    >
                      {lane.label}
                    </text>
                  </g>
                ))}

                {/* Directed Relationship Edges */}
                {edges.map((edge) => {
                  const p1 = posById.get(edge.sourceId);
                  const p2 = posById.get(edge.targetId);
                  if (!p1 || !p2) return null;
                  const inPath =
                    highlightedNodeIds.has(edge.sourceId) &&
                    highlightedNodeIds.has(edge.targetId);
                  const midX = (p1.x + p2.x) / 2;
                  const midY = (p1.y + p2.y) / 2;
                  return (
                    <g key={edge.id}>
                      <line
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke={inPath ? '#FF6B1A' : '#94A3B8'}
                        strokeWidth={inPath ? 2.6 : 1.3}
                        strokeOpacity={inPath ? 0.95 : 0.45}
                        strokeDasharray={
                          edge.relation === 'blocks_deploy' ? '5 4' : undefined
                        }
                        markerEnd={`url(#${inPath ? arrowActiveMarkerId : arrowMarkerId})`}
                      />
                      {inPath && (
                        <text
                          x={midX}
                          y={midY - 6}
                          textAnchor="middle"
                          className="fill-[#EA580C] dark:fill-[#FDBA74] text-[9.5px] font-semibold"
                        >
                          {edge.label}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Nodes */}
                {nodes.map((node) => {
                  const pos = posById.get(node.id) ?? { x: 100, y: 100 };
                  const palette = NODE_COLORS[node.kind];
                  const isSelected = selectedNode?.id === node.id;
                  const isHighlighted = highlightedNodeIds.has(node.id);
                  return (
                    <g
                      key={node.id}
                      transform={`translate(${pos.x}, ${pos.y})`}
                      onClick={() => setSelectedNodeId(node.id)}
                      role="button"
                      tabIndex={0}
                      aria-label={`Inspect ${node.ref}: ${node.label}`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedNodeId(node.id);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      {isSelected && (
                        <circle
                          r={24}
                          fill="none"
                          stroke="#FF6B1A"
                          strokeWidth={2.5}
                          strokeOpacity={0.9}
                        />
                      )}
                      {node.blocker && !isSelected && (
                        <circle
                          r={21}
                          fill="none"
                          stroke="#E11D48"
                          strokeWidth={1.6}
                          strokeDasharray="3 3"
                        />
                      )}
                      <circle
                        r={16}
                        fill={palette.fill}
                        stroke={isHighlighted ? '#FFFFFF' : palette.ring}
                        strokeWidth={isHighlighted ? 2.5 : 1.5}
                      />
                      <text
                        y={4}
                        textAnchor="middle"
                        className="fill-white text-[8.5px] font-mono font-bold pointer-events-none"
                      >
                        {node.ref.slice(0, 8)}
                      </text>
                      <text
                        y={30}
                        textAnchor="middle"
                        className="fill-[#0F172A] dark:fill-slate-100 text-[10px] font-medium pointer-events-none"
                      >
                        {node.label.slice(0, 22)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {activePath && activePath.nodeIds.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-slate-700 dark:text-slate-200">
                <Route className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                <span className="font-semibold text-[#111827] dark:text-slate-100">
                  Relationship Chain:
                </span>
                {activePath.nodeIds.map((id, idx) => {
                  const n = nodes.find((item) => item.id === id);
                  return (
                    <span key={id} className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedNodeId(id)}
                        className="font-mono font-semibold text-indigo-700 dark:text-cyan-300 hover:underline"
                      >
                        {n?.ref ?? id}
                      </button>
                      {idx < activePath.nodeIds.length - 1 && (
                        <span className="text-[11px] text-[#EA580C] dark:text-[#FDBA74]">
                          —({activePath.edgeLabels[idx]})→
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            )}

            {/* Node Type Legend */}
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-600 dark:text-slate-300">
              {(['issue', 'doc', 'repository', 'person', 'solution', 'deal-sla'] as TeamworkGraphNodeKind[]).map(
                (kind) => (
                  <span key={kind} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: NODE_COLORS[kind].fill }}
                    />
                    <span>{NODE_COLORS[kind].tag}</span>
                  </span>
                )
              )}
            </div>
          </motion.div>

          {/* Right Inspector Pane */}
          <motion.div
            variants={WORKBENCH_CARD_ITEM}
            whileHover={FLOAT_CARD_LARGE_HOVER}
            transition={FLOAT_CARD_SPRING}
            className="lg:col-span-4 rounded-2xl liquid-glass-float-card p-4 flex flex-col justify-between gap-4"
          >
            {selectedNode ? (
              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11.5px] font-mono font-semibold text-indigo-700 dark:text-cyan-400">
                      {NODE_COLORS[selectedNode.kind].tag} · {selectedNode.department}
                    </span>
                    <h3 className="text-[15.5px] font-semibold text-[#111827] dark:text-slate-100 mt-0.5">
                      {selectedNode.label}
                    </h3>
                  </div>
                  <span
                    className={`text-[11.5px] font-semibold shrink-0 ${
                      selectedNode.blocker
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {selectedNode.status}
                  </span>
                </div>

                <p className="text-[12.5px] text-neutral-600 dark:text-slate-300 leading-relaxed">
                  {selectedNode.summary}
                </p>

                <div className="space-y-2 pt-1">
                  <p className="text-[12px] font-semibold text-[#111827] dark:text-slate-100">
                    Connected Artifacts ({connectedEdges.length})
                  </p>
                  <div className="space-y-1.5 max-h-[190px] overflow-y-auto workspace-scroll pr-1">
                    {connectedEdges.map((edge) => {
                      const peerId =
                        edge.sourceId === selectedNode.id ? edge.targetId : edge.sourceId;
                      const peer = nodes.find((n) => n.id === peerId);
                      if (!peer) return null;
                      return (
                        <button
                          key={edge.id}
                          type="button"
                          onClick={() => setSelectedNodeId(peer.id)}
                          className="w-full text-left p-2 rounded-xl liquid-glass-float-subcard"
                        >
                          <div className="flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-200">
                            <span className="font-mono font-semibold text-indigo-700 dark:text-cyan-400">
                              {peer.ref}
                            </span>
                            <span className="text-[#EA580C] dark:text-[#FDBA74]">
                              {edge.label}
                            </span>
                          </div>
                          <p className="text-[12px] text-[#111827] dark:text-slate-100 truncate mt-0.5">
                            {peer.label}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {selectedNode && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onJumpToRef(selectedNode.ref)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full liquid-glass-float-pill text-[12px] font-medium text-[#111827] dark:text-slate-100 hover:scale-[1.02]"
                >
                  <span>Open {selectedNode.ref}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAskRovo(
                      `Summarize responsibilities, risks, and downstream business or software impact for ${selectedNode.ref} (${selectedNode.label}).`
                    )
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#111318] dark:bg-[#FF6B1A] text-white text-[12px] font-medium hover:opacity-90"
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>Inspect with Ops Pilot AI</span>
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}

      {/* Live Service Dependency Graph Sync Runner */}
      <motion.section
        aria-label="Service Dependency Graph Sync Utility"
        variants={WORKBENCH_CARD_ITEM}
        whileHover={FLOAT_CARD_HOVER}
        transition={FLOAT_CARD_SPRING}
        className="rounded-2xl liquid-glass-float-card p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[13.5px] font-semibold text-[#111827] dark:text-slate-100">
              Service Dependency Graph Live Sync
            </h3>
            <p className="text-[12px] text-slate-700 dark:text-slate-200">
              Refreshes the latest dependency links across incidents, deployments, repositories, and runbooks.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunForgeGraph}
            disabled={forgeLoading}
            aria-label="Refresh Service Dependency Graph links"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#FF6B1A] dark:hover:bg-[#FF7B33] text-white text-[12.5px] font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {forgeLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>Refresh Live Links</span>
          </button>
        </div>

        {forgeError && (
          <p role="alert" className="text-[12.5px] text-rose-600 dark:text-rose-400">
            {forgeError}
          </p>
        )}

        {forgeSnapshot && (
          <p className="text-[12.5px] text-slate-700 dark:text-slate-200 font-mono tabular-nums">
            Synced {forgeSnapshot.stats.totalNodes} nodes ({forgeSnapshot.stats.softwareNodes} software,{' '}
            {forgeSnapshot.stats.businessNodes} business, {forgeSnapshot.stats.blockerNodes} blockers) ·{' '}
            {forgeSnapshot.stats.totalEdges} edges
            {forgeSnapshot.shortestPath
              ? ` · Shortest path (${forgeSnapshot.shortestPath.nodeIds.join(' → ')})`
              : ''}
          </p>
        )}
      </motion.section>
    </motion.div>
  );
}
