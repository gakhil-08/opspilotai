import {
  createForgeApiClient,
  type AtlassianApiClient,
  type ForgeApiLike,
  type ForgeRouteTag,
} from './jiraConfluenceClient.ts';
import {
  analyzeIncomingIssue,
  type ForgeIssueIntelligenceResult,
  type IncomingIssuePayload,
} from './issueIntelligence.ts';
import {
  searchExperts,
  type ExpertSearchQuery,
  type ForgeExpertConnectResult,
} from './expertConnect.ts';
import {
  analyzePrDeploymentReadiness,
  type PrDeploymentAnalysisResult,
} from './prDeploymentAnalyzer.ts';
import {
  queryTeamworkGraph,
  type ForgeTeamworkGraphSnapshot,
} from './teamworkGraph.ts';

export interface ForgeResolverRequest<TPayload = Record<string, unknown>> {
  payload?: TPayload;
  context?: {
    accountId?: string;
    extension?: {
      issue?: { key?: string; id?: string };
      project?: { key?: string };
      pullRequest?: { id?: string; repositoryId?: string };
    };
  };
}

export interface ForgeResolverLike {
  define(
    name: string,
    fn: (req: ForgeResolverRequest<Record<string, unknown>>) => Promise<unknown>
  ): void;
  getDefinitions(): unknown;
}

/**
 * Registers CampusPilot AI resolvers and Rovo agent actions onto an Atlassian
 * `@forge/resolver` instance.
 */
export function registerCampusPilotResolvers(
  resolver: ForgeResolverLike,
  api: ForgeApiLike,
  route: ForgeRouteTag
): unknown {
  const getClient = (): AtlassianApiClient => createForgeApiClient(api, route);

  resolver.define('analyzeIssueIntelligence', async (req): Promise<ForgeIssueIntelligenceResult> => {
    const payload = (req.payload ?? {}) as IncomingIssuePayload & {
      maxHistory?: number;
      projectScope?: string;
    };
    const issueKey = payload.issueKey ?? req.context?.extension?.issue?.key;
    const projectKey = payload.projectKey ?? req.context?.extension?.project?.key;

    return analyzeIncomingIssue(
      getClient(),
      {
        issueKey,
        summary: payload.summary,
        description: payload.description,
        projectKey,
        labels: payload.labels,
        components: payload.components,
      },
      {
        maxHistory: payload.maxHistory,
        projectScope: payload.projectScope,
      }
    );
  });

  resolver.define('searchExpertConnect', async (req): Promise<ForgeExpertConnectResult> => {
    const payload = (req.payload ?? {}) as Partial<ExpertSearchQuery>;
    const projectKey = payload.projectKey ?? req.context?.extension?.project?.key;

    return searchExperts(getClient(), {
      topic: payload.topic ?? '',
      projectKey,
      maxJiraIssues: payload.maxJiraIssues,
      maxConfluencePages: payload.maxConfluencePages,
      limit: payload.limit,
    });
  });

  const handlePrReadiness = async (
    req: ForgeResolverRequest<Record<string, unknown>>
  ): Promise<PrDeploymentAnalysisResult> => {
    const payload = (req.payload ?? {}) as { prId?: string };
    const prId = payload.prId ?? req.context?.extension?.pullRequest?.id;
    return analyzePrDeploymentReadiness(getClient(), { prId });
  };

  resolver.define('analyzePrDeploymentReadiness', handlePrReadiness);
  resolver.define('analyze-pr-readiness', handlePrReadiness);

  const handleTeamworkGraph = async (
    req: ForgeResolverRequest<Record<string, unknown>>
  ): Promise<ForgeTeamworkGraphSnapshot> => {
    const payload = (req.payload ?? {}) as {
      focusTeam?: 'all' | 'software' | 'business';
      sourceNodeId?: string;
      targetNodeId?: string;
    };
    return queryTeamworkGraph(getClient(), {
      focusTeam: payload.focusTeam,
      sourceNodeId: payload.sourceNodeId,
      targetNodeId: payload.targetNodeId,
    });
  };

  resolver.define('queryTeamworkGraph', handleTeamworkGraph);
  resolver.define('trace-teamwork-graph', handleTeamworkGraph);

  resolver.define('draft-business-brief', async (req) => {
    const payload = (req.payload ?? {}) as { teamFocus?: string };
    const graph = await queryTeamworkGraph(getClient(), { focusTeam: 'business' });
    return {
      status: 'draft-ready',
      teamFocus: payload.teamFocus ?? 'business',
      trackedNodes: graph.stats.businessNodes,
      blockerCount: graph.stats.blockerNodes,
      confirmationRequired: true,
    };
  });

  return resolver.getDefinitions();
}

export {
  analyzeIncomingIssue,
  analyzePrDeploymentReadiness,
  createForgeApiClient,
  queryTeamworkGraph,
  searchExperts,
};

