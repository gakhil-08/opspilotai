import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  ALL_ATLASSIAN_PRODUCT_IDS,
  CORE_ATLASSIAN_PRODUCT_IDS,
  DEFAULT_ENABLED_ATLASSIAN_IDS,
  clearSessionAtlassianConnection,
  connectAndVerifyAtlassianCloud,
  getPublicAtlassianStatus,
  getServerEnvAtlassianConfig,
  getSessionAtlassianClient,
  querySessionAtlassianData,
  setInstantAtlassianConnection,
  setSessionEnabledProducts,
  toggleSessionAtlassianProduct,
} from './forge/src/atlassianConnection.ts';
import {
  generateRovoMeetingAgenda,
  runRovoAssistantQuery,
  runRovoDocumentAnalysis,
} from './forge/src/rovoAssistant.ts';
import { analyzeIncomingIssue } from './forge/src/issueIntelligence.ts';
import { searchExperts } from './forge/src/expertConnect.ts';
import { analyzePrDeploymentReadiness } from './forge/src/prDeploymentAnalyzer.ts';
import { queryTeamworkGraph } from './forge/src/teamworkGraph.ts';
import {
  extractBearerToken,
  issueSessionToken,
  revokeSessionToken,
  verifySessionToken,
  type AuthenticatedSessionClaims,
} from './forge/src/sessionAuth.ts';
import {
  canAccessIssueIntelligence,
  canAccessPullRequests,
  getDefaultDepartmentForTrack,
  getDepartmentsForTrack,
  isModuleAllowedForTrack,
  resolveWorkspaceTrack,
} from './src/engine/rbac.ts';
import type {
  ModuleKind,
  UserAccountRole,
  WorkspaceTrack,
} from './src/types/campuspilot.ts';
import {
  MAX_DOCUMENT_FILE_BYTES,
  resolveSupportedDocumentMime,
} from './src/engine/documentUpload.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function requireAuthSession(
  req: express.Request,
  res: express.Response
): AuthenticatedSessionClaims | null {
  const token = extractBearerToken(req.headers.authorization);
  const claims = verifySessionToken(token);
  if (!claims) {
    res.status(401).json({
      error: 'Authentication required. Please sign in to access workspace intelligence.',
    });
    return null;
  }
  return claims;
}

const KNOWN_DEMO_PERSONA_NAMES: Record<string, { name: string; initials: string }> = {
  'aarav@campuspilot.ai': { name: 'Aarav Kulkarni', initials: 'AK' },
  'aarav.kulkarni@campuspilot.ai': { name: 'Aarav Kulkarni', initials: 'AK' },
  'karan@campuspilot.ai': { name: 'Karan Malhotra', initials: 'KM' },
  'karan.malhotra@campuspilot.ai': { name: 'Karan Malhotra', initials: 'KM' },
  'emily@campuspilot.ai': { name: 'Emily Carter', initials: 'EC' },
  'emily.carter@campuspilot.ai': { name: 'Emily Carter', initials: 'EC' },
};

function deriveNameAndInitials(
  email: string,
  providedName?: string
): { name: string; initials: string } {
  const cleanName = typeof providedName === 'string' ? providedName.trim() : '';
  if (cleanName.length >= 2) {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : parts[0].slice(0, 2).toUpperCase();
    return { name: cleanName, initials };
  }
  const knownPersona = KNOWN_DEMO_PERSONA_NAMES[email.trim().toLowerCase()];
  if (knownPersona) {
    return knownPersona;
  }
  const local = email.split('@')[0]?.trim() || 'Team Member';
  const parts = local
    .split(/[._-]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    return { name: 'Workspace Member', initials: 'WM' };
  }
  const capitalized = parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1));
  const initials =
    capitalized.length >= 2
      ? `${capitalized[0][0]}${capitalized[1][0]}`.toUpperCase()
      : capitalized[0].slice(0, 2).toUpperCase();
  return { name: capitalized.join(' '), initials };
}

function isTargetRefAllowedForTrack(
  targetRef: string,
  track: WorkspaceTrack
): boolean {
  if (track === 'executive') return true;
  const upper = targetRef.trim().toUpperCase();
  const isSoftwareRef =
    upper.startsWith('JSM-') ||
    upper.startsWith('ENG-') ||
    upper.startsWith('AUTH-') ||
    upper.startsWith('ADR-') ||
    upper.startsWith('PR');
  const isBusinessRef =
    upper.startsWith('SAL-') ||
    upper.startsWith('LEG-') ||
    upper.startsWith('MKT-') ||
    upper.startsWith('HR-') ||
    upper.startsWith('FIN-');
  if (track === 'business' && isSoftwareRef) return false;
  if (track === 'software' && isBusinessRef) return false;
  return true;
}

interface AssistantRequestBody {
  message?: string;
  threadName?: string;
  moduleKind?: string;
  contextSummary?: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}

async function startServer() {
  const app = express();

  app.post(
    '/api/analyze-document',
    express.json({ limit: '60mb' }),
    async (req, res) => {
      const session = requireAuthSession(req, res);
      if (!session) return;

      const body = (req.body ?? {}) as {
        fileName?: string;
        mimeType?: string;
        dataBase64?: string;
        question?: string;
        threadName?: string;
        moduleKind?: string;
      };

      const requestedModule = (body.moduleKind ?? 'hub') as ModuleKind;
      if (!isModuleAllowedForTrack(requestedModule, session.workspaceTrack)) {
        res.status(403).json({
          error: `Your ${session.workspaceTrack} workspace role does not permit access to ${requestedModule}.`,
        });
        return;
      }

      const fileName =
        typeof body.fileName === 'string' ? body.fileName.trim() : '';
      const rawBase64 =
        typeof body.dataBase64 === 'string' ? body.dataBase64.trim() : '';
      if (!fileName || !rawBase64) {
        res.status(400).json({
          error:
            'Please upload a PDF (.pdf), Word (.docx), Excel (.xlsx), or PowerPoint (.pptx) file.',
        });
        return;
      }

      const resolvedMime = resolveSupportedDocumentMime(
        fileName,
        body.mimeType
      );
      if (!resolvedMime) {
        res.status(400).json({
          error:
            'Unsupported file format. Please upload a .pdf, .docx, .xlsx, or .pptx file.',
        });
        return;
      }

      const cleanBase64 = rawBase64.includes(',')
        ? rawBase64.split(',').pop() ?? ''
        : rawBase64;
      const fileBuffer = Buffer.from(cleanBase64, 'base64');
      if (fileBuffer.byteLength === 0) {
        res.status(400).json({ error: 'The uploaded file appears to be empty.' });
        return;
      }
      if (fileBuffer.byteLength > MAX_DOCUMENT_FILE_BYTES) {
        res.status(413).json({
          error: 'File exceeds the 40 MB upload limit. Please upload a smaller file.',
        });
        return;
      }

      const question =
        typeof body.question === 'string' && body.question.trim().length > 0
          ? body.question.trim()
          : 'Summarize the key points, extract important structured data (dates, numbers, owners, metrics, or action items), and highlight anything relevant to our team.';

      try {
        const result = await runRovoDocumentAnalysis(session, {
          fileName,
          mimeType: resolvedMime,
          fileBuffer,
          question,
        });
        res.json(result);
      } catch (error) {
        const errMessage =
          error instanceof Error ? error.message : 'Unable to analyze document.';
        res.status(502).json({
          error: `Ops Pilot AI document analysis failed: ${errMessage}`,
        });
      }
    }
  );

  app.use(express.json({ limit: '1mb' }));

  app.get('/favicon.ico', (_req, res) => {
    const publicIcon = path.resolve(__dirname, 'public/assets/aistudio/image_6dd6d100.png');
    const distIcon = path.resolve(__dirname, 'dist/assets/aistudio/image_6dd6d100.png');
    const iconPath = fs.existsSync(publicIcon) ? publicIcon : distIcon;
    if (fs.existsSync(iconPath)) {
      res.type('image/png').sendFile(iconPath);
      return;
    }
    res.status(204).end();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/auth/session', (req, res) => {
    const body = (req.body ?? {}) as {
      email?: string;
      password?: string;
      name?: string;
      role?: UserAccountRole;
      workspaceTrack?: WorkspaceTrack;
      provider?: string;
    };

    const email = typeof body.email === 'string' ? body.email.trim() : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid work or personal email address.' });
      return;
    }

    const provider = typeof body.provider === 'string' ? body.provider : 'password';
    const ALLOWED_PROVIDERS = new Set(['password', 'Google', 'Apple', 'Microsoft']);
    if (!ALLOWED_PROVIDERS.has(provider)) {
      res.status(400).json({
        error: 'Unsupported sign-in provider. Use email/password, Google, Apple, or Microsoft.',
      });
      return;
    }
    if (provider === 'password') {
      const password = typeof body.password === 'string' ? body.password : '';
      if (password.length < 12) {
        res.status(400).json({ error: 'Password must be at least 12 characters long.' });
        return;
      }
    }

    const accountRole: UserAccountRole =
      body.role === 'manager' ? 'manager' : 'employee';
    const workspaceTrack = resolveWorkspaceTrack(
      accountRole,
      body.workspaceTrack
    );
    const permittedDepartments = getDepartmentsForTrack(workspaceTrack);
    const department = getDefaultDepartmentForTrack(workspaceTrack);
    const { name, initials } = deriveNameAndInitials(email, body.name);

    const { token, claims } = issueSessionToken({
      email,
      name,
      accountRole,
      workspaceTrack,
      department,
      permittedDepartments,
    });

    const roleTitle =
      workspaceTrack === 'executive'
        ? 'Engineering & Operations Manager'
        : workspaceTrack === 'business'
          ? 'Business Operations Specialist'
          : 'Software Engineer';

    res.json({
      token,
      expiresAt: claims.expiresAt,
      profile: {
        name,
        initials,
        role: roleTitle,
        accountRole,
        workspaceTrack,
        department,
        permittedDepartments,
      },
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req.headers.authorization);
    const claims = verifySessionToken(token);
    if (claims) {
      clearSessionAtlassianConnection(claims.sessionId);
    }
    revokeSessionToken(token);
    res.json({ ok: true });
  });

  /**
   * Returns current Atlassian product connection status, enabled tools, and backend readiness.
   */
  app.get('/api/atlassian/status', (req, res) => {
    const startedAt = Date.now();
    const session = requireAuthSession(req, res);
    if (!session) return;

    const status = getPublicAtlassianStatus(session.sessionId);
    res.json({
      ok: true,
      ...status,
      backendLatencyMs: Math.max(1, Date.now() - startedAt),
      forgeResolversReady: true,
      rovoPrimaryReady: true,
    });
  });

  /**
   * 1-Click Instant Backend Connect or Live Atlassian Cloud Connect.
   */
  app.post('/api/atlassian/connect', async (req, res) => {
    const startedAt = Date.now();
    const session = requireAuthSession(req, res);
    if (!session) return;

    const body = (req.body ?? {}) as {
      mode?: 'instant' | 'cloud';
      preset?: 'core' | 'all' | 'default';
      enabledProductIds?: string[];
      siteUrl?: string;
      email?: string;
      apiToken?: string;
      useServerEnv?: boolean;
    };

    try {
      if (body.mode === 'cloud') {
        let siteUrl = typeof body.siteUrl === 'string' ? body.siteUrl : '';
        let email = typeof body.email === 'string' ? body.email : '';
        let apiToken = typeof body.apiToken === 'string' ? body.apiToken : '';

        if (body.useServerEnv) {
          const envCfg = getServerEnvAtlassianConfig();
          if (!envCfg.configured || !envCfg.origin || !envCfg.email || !envCfg.apiToken) {
            res.status(400).json({
              error:
                'Server Atlassian Cloud credentials are not configured. Enter your site URL, email, and API token to connect.',
            });
            return;
          }
          siteUrl = envCfg.origin;
          email = envCfg.email;
          apiToken = envCfg.apiToken;
        }

        const status = await connectAndVerifyAtlassianCloud(session.sessionId, {
          siteUrl,
          email,
          apiToken,
          enabledProductIds: Array.isArray(body.enabledProductIds)
            ? body.enabledProductIds
            : undefined,
        });

        res.json({
          ok: true,
          ...status,
          backendLatencyMs: Math.max(1, Date.now() - startedAt),
          message: `Connected to ${status.siteHost} (${status.accountDisplayName ?? 'Atlassian Cloud'}).`,
        });
        return;
      }

      const presetIds =
        body.preset === 'all'
          ? [...ALL_ATLASSIAN_PRODUCT_IDS]
          : body.preset === 'core'
            ? [...CORE_ATLASSIAN_PRODUCT_IDS]
            : Array.isArray(body.enabledProductIds)
              ? body.enabledProductIds
              : [...DEFAULT_ENABLED_ATLASSIAN_IDS];

      const status = setInstantAtlassianConnection(
        session.sessionId,
        presetIds,
        Math.max(1, Date.now() - startedAt)
      );
        res.json({
          ok: true,
          ...status,
          backendLatencyMs: Math.max(1, Date.now() - startedAt),
          message: `Synced ${status.connectedCount} engineering tools with the Ops Pilot backend.`,
        });
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Unable to connect workspace integrations.';
      const statusCode =
        msg.includes('rejected') || msg.includes('valid') || msg.includes('HTTPS')
          ? 400
          : 502;
      res.status(statusCode).json({ error: msg });
    }
  });

  /**
   * Syncs individual or bulk Atlassian product toggles with the backend session.
   */
  app.post('/api/atlassian/toggle', (req, res) => {
    const session = requireAuthSession(req, res);
    if (!session) return;

    const body = (req.body ?? {}) as {
      productId?: string;
      connected?: boolean;
      enabledProductIds?: string[];
    };

    const status = Array.isArray(body.enabledProductIds)
      ? setSessionEnabledProducts(session.sessionId, body.enabledProductIds)
      : typeof body.productId === 'string' && body.productId.trim()
        ? toggleSessionAtlassianProduct(
            session.sessionId,
            body.productId.trim(),
            typeof body.connected === 'boolean' ? body.connected : undefined
          )
        : getPublicAtlassianStatus(session.sessionId);

    res.json({ ok: true, ...status });
  });

  /**
   * Disconnects live Atlassian Cloud credentials and reverts to Instant Forge Backend mode.
   */
  app.post('/api/atlassian/disconnect', (req, res) => {
    const session = requireAuthSession(req, res);
    if (!session) return;

    const current = getPublicAtlassianStatus(session.sessionId);
    clearSessionAtlassianConnection(session.sessionId);
    const status = setInstantAtlassianConnection(
      session.sessionId,
      current.enabledProductIds,
      2
    );
    res.json({
      ok: true,
      ...status,
      message: 'Disconnected Atlassian Cloud credentials and reverted to Instant Forge Backend.',
    });
  });

  /**
   * Executes a live Jira + Confluence query through the active backend connection.
   */
  app.post('/api/atlassian/query', async (req, res) => {
    const session = requireAuthSession(req, res);
    if (!session) return;

    const body = (req.body ?? {}) as { query?: string; limit?: number };
    const query = typeof body.query === 'string' ? body.query.trim() : '';
    const limit = typeof body.limit === 'number' ? body.limit : 6;

    try {
      const result = await querySessionAtlassianData(
        session.sessionId,
        session.permittedDepartments,
        query,
        limit
      );
      res.json({ ok: true, ...result });
    } catch (error) {
      res.status(502).json({
        error:
          error instanceof Error
            ? error.message
            : 'Unable to query Atlassian backend records.',
      });
    }
  });

  /**
   * Executes the Node.js Forge Issue Intelligence resolver function
   * (TF-IDF vector cosine similarity + Jira metadata extraction).
   */
  app.post('/api/forge/issue-intelligence', async (req, res) => {
    const session = requireAuthSession(req, res);
    if (!session) return;

    if (!canAccessIssueIntelligence(session.workspaceTrack)) {
      res.status(403).json({
        error:
          'Incident Response Agent is restricted to Engineering Employees and Managers.',
      });
      return;
    }

    try {
      const body = (req.body ?? {}) as {
        issueKey?: string;
        summary?: string;
        description?: string;
        projectKey?: string;
        labels?: string[];
        components?: string[];
        maxHistory?: number;
        projectScope?: string;
      };
      if (!body.issueKey && !body.summary) {
        res.status(400).json({ error: 'Provide either issueKey or summary to analyze.' });
        return;
      }

      const { client: scopedClient } = getSessionAtlassianClient(
        session.sessionId,
        session.permittedDepartments
      );

      const result = await analyzeIncomingIssue(
        scopedClient,
        {
          issueKey: body.issueKey,
          summary: body.summary,
          description: body.description,
          projectKey: body.projectKey,
          labels: body.labels,
          components: body.components,
        },
        {
          maxHistory: body.maxHistory,
          projectScope: body.projectScope,
        }
      );
      res.json(result);
    } catch (error) {
      res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : 'Resolve service could not finish checking the ticket.',
      });
    }
  });

  /**
   * Executes the Node.js Forge ExpertConnect search utility
   * (Jira ticket history + Confluence authorship frequency ranking).
   */
  app.post('/api/forge/expert-connect', async (req, res) => {
    const session = requireAuthSession(req, res);
    if (!session) return;

    try {
      const body = (req.body ?? {}) as {
        topic?: string;
        projectKey?: string;
        limit?: number;
      };
      const { client: scopedClient } = getSessionAtlassianClient(
        session.sessionId,
        session.permittedDepartments
      );

      const result = await searchExperts(scopedClient, {
        topic: typeof body.topic === 'string' ? body.topic : '',
        projectKey: typeof body.projectKey === 'string' ? body.projectKey : undefined,
        limit: typeof body.limit === 'number' ? body.limit : 6,
      });
      res.json(result);
    } catch (error) {
      res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : 'KnowLink teammate search could not finish.',
      });
    }
  });

  /**
   * Executes the Node.js Forge Bitbucket PR Review & Deployment Readiness analyzer.
   */
  app.post('/api/forge/pr-readiness', async (req, res) => {
    const session = requireAuthSession(req, res);
    if (!session) return;

    if (!canAccessPullRequests(session.workspaceTrack)) {
      res.status(403).json({
        error:
          'DevOps Pipeline Agent is restricted to Engineering Employees and Managers.',
      });
      return;
    }

    try {
      const body = (req.body ?? {}) as { prId?: string };
      const { client: scopedClient } = getSessionAtlassianClient(
        session.sessionId,
        session.permittedDepartments
      );
      const result = await analyzePrDeploymentReadiness(scopedClient, {
        prId: typeof body.prId === 'string' ? body.prId : undefined,
      });
      res.json(result);
    } catch (error) {
      res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : 'DevOps Pipeline Agent resolver failed.',
      });
    }
  });

  /**
   * Executes the Node.js Forge Teamwork Graph query & dependency path tracer.
   */
  app.post('/api/forge/teamwork-graph', async (req, res) => {
    const session = requireAuthSession(req, res);
    if (!session) return;

    try {
      const body = (req.body ?? {}) as {
        focusTeam?: 'all' | 'software' | 'business';
        sourceNodeId?: string;
        targetNodeId?: string;
      };

      const effectiveFocusTeam: 'all' | 'software' | 'business' =
        session.workspaceTrack === 'software'
          ? 'software'
          : session.workspaceTrack === 'business'
            ? 'business'
            : body.focusTeam === 'software' || body.focusTeam === 'business'
              ? body.focusTeam
              : 'all';

      const { client: scopedClient } = getSessionAtlassianClient(
        session.sessionId,
        session.permittedDepartments
      );

      const result = await queryTeamworkGraph(scopedClient, {
        focusTeam: effectiveFocusTeam,
        sourceNodeId: typeof body.sourceNodeId === 'string' ? body.sourceNodeId : undefined,
        targetNodeId: typeof body.targetNodeId === 'string' ? body.targetNodeId : undefined,
        pullRequests: effectiveFocusTeam === 'business' ? [] : undefined,
        includeDeployments: effectiveFocusTeam !== 'business',
      });
      res.json(result);
    } catch (error) {
      res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : 'Teamwork Graph Forge resolver failed.',
      });
    }
  });

  app.post('/api/assistant', async (req, res) => {
    const session = requireAuthSession(req, res);
    if (!session) return;

    const body = (req.body ?? {}) as AssistantRequestBody;
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    const requestedModule = (body.moduleKind ?? 'hub') as ModuleKind;
    if (!isModuleAllowedForTrack(requestedModule, session.workspaceTrack)) {
      res.status(403).json({
        error: `Your ${session.workspaceTrack} workspace role does not permit access to ${requestedModule}.`,
      });
      return;
    }

    const threadName = body.threadName ?? 'CampusPilot Hub';
    const contextSummary = body.contextSummary ?? '';

    try {
      const result = await runRovoAssistantQuery(session, {
        message,
        threadName,
        moduleKind: requestedModule,
        contextSummary,
      });
      res.json(result);
    } catch (error) {
      res.status(502).json({
        error: `Ops Pilot AI could not complete the request: ${
          error instanceof Error ? error.message : 'Unable to reach Ops Pilot backend.'
        }`,
      });
    }
  });

  app.post('/api/meeting-agenda', (req, res) => {
    const session = requireAuthSession(req, res);
    if (!session) return;

    const body = (req.body ?? {}) as {
      topicType?: 'ticket' | 'decision';
      targetRef?: string;
      targetTitle?: string;
      description?: string;
      department?: string;
      durationMinutes?: number;
      existingNotes?: string[];
    };

    const targetRef = typeof body.targetRef === 'string' ? body.targetRef.trim() : '';
    const targetTitle = typeof body.targetTitle === 'string' ? body.targetTitle.trim() : '';
    if (!targetRef || !targetTitle) {
      res.status(400).json({
        error: 'Select an Incident item or Decision ADR before requesting Ops Pilot AI agenda suggestions.',
      });
      return;
    }

    if (
      body.department &&
      !session.permittedDepartments.includes(body.department as never)
    ) {
      res.status(403).json({
        error: `Access denied for department ${body.department} under your ${session.workspaceTrack} workspace policy.`,
      });
      return;
    }

    if (!isTargetRefAllowedForTrack(targetRef, session.workspaceTrack)) {
      res.status(403).json({
        error: `Reference ${targetRef} is outside your ${session.workspaceTrack} role access scope.`,
      });
      return;
    }

    const durationMin =
      typeof body.durationMinutes === 'number' && Number.isFinite(body.durationMinutes)
        ? Math.max(1, Math.min(90, Math.round(body.durationMinutes)))
        : 15;
    const existingNotes = Array.isArray(body.existingNotes)
      ? body.existingNotes
          .filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
          .slice(0, 8)
      : [];

    const agendaPoints = generateRovoMeetingAgenda({
      topicType: body.topicType === 'decision' ? 'decision' : 'ticket',
      targetRef,
      targetTitle,
      description: body.description,
      department: body.department,
      durationMinutes: durationMin,
      existingNotes,
    });

    res.json({ agendaPoints });
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`CampusPilot AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CampusPilot AI server:', err);
  process.exit(1);
});
