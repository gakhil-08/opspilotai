import { useState } from 'react';
import { motion } from 'motion/react';
import { Loader2, Play, ShieldCheck } from 'lucide-react';
import type { ForgeIssueIntelligenceResult } from '../../forge/src/issueIntelligence';
import type { ForgeExpertConnectResult } from '../../forge/src/expertConnect';
import type { WorkspaceTrack } from '../types/campuspilot';
import { FLOAT_CARD_LARGE_HOVER, FLOAT_CARD_SPRING } from './liquidGlassMotion';

interface ForgeIssueRunnerProps {
  activeIssueKey: string;
  activeIssueSummary: string;
  activeIssueDescription: string;
  activeIssueTags: string[];
  authToken?: string | null;
}

export function ForgeIssueRunner({
  activeIssueKey,
  activeIssueSummary,
  activeIssueDescription,
  activeIssueTags,
  authToken,
}: ForgeIssueRunnerProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ForgeIssueIntelligenceResult | null>(null);

  const handleRunResolver = async () => {
    setLoading(true);
    setError('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const response = await fetch('/api/forge/issue-intelligence', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          issueKey: activeIssueKey,
          summary: activeIssueSummary,
          description: activeIssueDescription,
          labels: activeIssueTags,
          components: activeIssueTags.includes('sso')
            ? ['Student Portal', 'Auth Edge']
            : activeIssueTags.includes('postgresql')
              ? ['Enrollment Ledger', 'Database']
              : [],
        }),
      });
      const data = (await response.json()) as ForgeIssueIntelligenceResult & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'Incident memory scan request failed.');
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to execute incident memory scan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.section
      aria-label="Incident Response Agent memory scanner"
      whileHover={FLOAT_CARD_LARGE_HOVER}
      transition={FLOAT_CARD_SPRING}
      className="rounded-2xl liquid-glass-float-card p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[13.5px] font-semibold text-[#111827] dark:text-slate-100">
            Incident Memory Scanner
          </h3>
          <p className="text-[12px] text-slate-700 dark:text-slate-200">
            Recalls past incidents, root causes, and post-mortems you have access to for exact repeats and close matches.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunResolver}
          disabled={loading}
          aria-label={`Scan past incidents for ${activeIssueKey}`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#FF6B1A] dark:hover:bg-[#FF7B33] text-white text-[12.5px] font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Play className="w-3.5 h-3.5" />
          )}
          <span>Recall Past Incidents ({activeIssueKey})</span>
        </button>
      </div>

      {error && (
        <p role="alert" className="text-[12.5px] text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      {result && (
        <div className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-700 dark:text-slate-200">
            <span>
              Scanned <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">{result.scannedIssueCount}</strong> incident records · Method: <span className="font-mono">{result.comparisonMethod}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Read-only · Confirmation required</span>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12px]">
              <thead>
                <tr className="text-slate-700 dark:text-slate-200">
                  <th className="py-1.5 pr-3 font-medium">Ticket</th>
                  <th className="py-1.5 pr-3 font-medium">Match Type</th>
                  <th className="py-1.5 pr-3 font-medium text-right">Text Match</th>
                  <th className="py-1.5 pr-3 font-medium text-right">Details</th>
                  <th className="py-1.5 font-medium text-right">Overall</th>
                </tr>
              </thead>
              <tbody>
                {[...result.exactDuplicates, ...result.similarIssues].map((match) => (
                  <tr key={match.issue.key}>
                    <td className="py-2 pr-3">
                      <span className="font-mono font-semibold text-[#111827] dark:text-slate-100">
                        {match.issue.key}
                      </span>{' '}
                      <span className="text-slate-700 dark:text-slate-200">
                        {match.issue.summary}
                      </span>
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <span
                        className={`font-medium ${
                          match.classification === 'exact-duplicate'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-[#EA580C] dark:text-[#FF8542]'
                        }`}
                      >
                        {match.classification === 'exact-duplicate' ? 'Exact Duplicate' : 'Similar'}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#111827] dark:text-slate-200">
                      {match.vectorCosineSimilarity.toFixed(2)}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums text-neutral-600 dark:text-slate-200">
                      {match.metadataOverlapScore.toFixed(2)}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums font-semibold text-[#111827] dark:text-slate-100">
                      {Math.round(match.combinedScore * 100)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {result.teamworkGraphContext && (
            <div className="rounded-xl liquid-glass-float-subcard p-3 space-y-1.5">
              <p className="text-[12px] font-semibold text-[#111827] dark:text-slate-100">
                Service Dependency Context
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11.5px] text-slate-700 dark:text-slate-200 list-disc list-inside">
                <li>
                  <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">
                    {result.teamworkGraphContext.relatedServiceRequests.length}
                  </strong>{' '}
                  related service{' '}
                  {result.teamworkGraphContext.relatedServiceRequests.length === 1
                    ? 'request'
                    : 'requests'}
                  {result.teamworkGraphContext.relatedServiceRequests.length > 0 && (
                    <span className="font-mono ml-1 text-indigo-700 dark:text-cyan-300">
                      (
                      {result.teamworkGraphContext.relatedServiceRequests
                        .map((i) => i.key)
                        .join(', ')}
                      )
                    </span>
                  )}
                </li>
                <li>
                  <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">
                    {result.teamworkGraphContext.connectedJiraIssues.length}
                  </strong>{' '}
                  connected{' '}
                  {result.teamworkGraphContext.connectedJiraIssues.length === 1
                    ? 'incident'
                    : 'incidents'}
                  {result.teamworkGraphContext.connectedJiraIssues.length > 0 && (
                    <span className="font-mono ml-1 text-indigo-700 dark:text-cyan-300">
                      (
                      {result.teamworkGraphContext.connectedJiraIssues
                        .map((i) => i.key)
                        .join(', ')}
                      )
                    </span>
                  )}
                </li>
                <li>
                  <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">
                    {result.teamworkGraphContext.relevantConfluenceDocs.length}
                  </strong>{' '}
                  effective{' '}
                  {result.teamworkGraphContext.relevantConfluenceDocs.length === 1
                    ? 'runbook'
                    : 'runbooks'}
                  {result.teamworkGraphContext.relevantConfluenceDocs.length > 0 && (
                    <span className="font-mono ml-1 text-teal-700 dark:text-teal-300">
                      (
                      {result.teamworkGraphContext.relevantConfluenceDocs
                        .map((d) => d.id)
                        .join(', ')}
                      )
                    </span>
                  )}
                </li>
                <li>
                  <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">
                    {result.teamworkGraphContext.associatedDevelopers.length}
                  </strong>{' '}
                  associated{' '}
                  {result.teamworkGraphContext.associatedDevelopers.length === 1
                    ? 'engineer'
                    : 'engineers'}
                  {result.teamworkGraphContext.associatedDevelopers.length > 0 && (
                    <span className="ml-1 text-slate-600 dark:text-slate-300">
                      (
                      {result.teamworkGraphContext.associatedDevelopers
                        .map((d) => d.displayName)
                        .join(', ')}
                      )
                    </span>
                  )}
                </li>
                <li className="sm:col-span-2">
                  <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">
                    {result.teamworkGraphContext.relatedRepositories.length}
                  </strong>{' '}
                  related Git{' '}
                  {result.teamworkGraphContext.relatedRepositories.length === 1
                    ? 'repository'
                    : 'repositories'}
                  {result.teamworkGraphContext.relatedRepositories.length > 0 && (
                    <span className="font-mono ml-1 text-sky-700 dark:text-sky-300">
                      (
                      {result.teamworkGraphContext.relatedRepositories
                        .map((r) => `${r.repository} · PR #${r.prNumbers.join(', #')}`)
                        .join('; ')}
                      )
                    </span>
                  )}
                </li>
              </ul>
            </div>
          )}
        </div>
      )}
    </motion.section>
  );
}

interface ForgeExpertRunnerProps {
  topicQuery: string;
  authToken?: string | null;
  workspaceTrack?: WorkspaceTrack;
}

export function ForgeExpertRunner({
  topicQuery,
  authToken,
  workspaceTrack = 'software',
}: ForgeExpertRunnerProps) {
  const [projectKey, setProjectKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ForgeExpertConnectResult | null>(null);

  const defaultTopic =
    workspaceTrack === 'business'
      ? 'enterprise renewal compliance onboarding'
      : 'student portal saml password reset';

  const projectOptions =
    workspaceTrack === 'business'
      ? [
          { value: 'SAL', label: 'Project: SAL' },
          { value: 'LEG', label: 'Project: LEG' },
          { value: 'MKT', label: 'Project: MKT' },
        ]
      : workspaceTrack === 'software'
        ? [
            { value: 'JSM', label: 'Project: JSM' },
            { value: 'AUTH', label: 'Project: AUTH' },
            { value: 'ENG', label: 'Project: ENG' },
          ]
        : [
            { value: 'JSM', label: 'Project: JSM' },
            { value: 'AUTH', label: 'Project: AUTH' },
            { value: 'ENG', label: 'Project: ENG' },
            { value: 'SAL', label: 'Project: SAL' },
            { value: 'LEG', label: 'Project: LEG' },
            { value: 'MKT', label: 'Project: MKT' },
          ];

  const effectiveProjectKey = projectOptions.some((o) => o.value === projectKey)
    ? projectKey
    : '';

  const handleRunSearch = async () => {
    setLoading(true);
    setError('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const response = await fetch('/api/forge/expert-connect', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          topic: topicQuery.trim() || defaultTopic,
          projectKey: effectiveProjectKey.trim() || undefined,
          limit: 5,
        }),
      });
      const data = (await response.json()) as ForgeExpertConnectResult & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'Expert Connect search failed.');
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run Expert Connect search.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.section
      aria-label="Expert Connect teammate finder"
      whileHover={FLOAT_CARD_LARGE_HOVER}
      transition={FLOAT_CARD_SPRING}
      className="rounded-2xl liquid-glass-float-card p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[13.5px] font-semibold text-[#111827] dark:text-slate-100">
            Expert Connect Teammate Finder
          </h3>
          <p className="text-[12px] text-slate-700 dark:text-slate-200">
            Checks resolved incidents and runbooks to find teammates with the strongest hands-on experience on this topic.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Filter Expert Connect by project"
            value={effectiveProjectKey}
            onChange={(e) => setProjectKey(e.target.value)}
            className="h-8 px-2.5 text-[12px] rounded-full liquid-glass-float-input text-[#111827] dark:text-slate-100"
          >
            <option value="">All Permitted Projects</option>
            {projectOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleRunSearch}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#FF6B1A] dark:hover:bg-[#FF7B33] text-white text-[12.5px] font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>Scan Incidents + Runbooks</span>
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-[12.5px] text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      {result && (
        <div className="space-y-2.5 pt-2">
          <p className="text-[12px] text-slate-700 dark:text-slate-200">
            Scanned <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">{result.scannedJiraCount}</strong> incidents and{' '}
            <strong className="font-mono tabular-nums text-[#111827] dark:text-slate-100">{result.scannedConfluenceCount}</strong> runbooks for{' '}
            <span className="font-mono text-[#111827] dark:text-slate-200">"{result.query.topic}"</span>
          </p>

          {result.experts.length === 0 ? (
            <p className="text-[12.5px] text-slate-700 dark:text-slate-200">
              No incident or runbook contributors matched that topic/project filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="text-slate-700 dark:text-slate-200">
                    <th className="py-1.5 pr-3 font-medium">Team Member</th>
                    <th className="py-1.5 pr-3 font-medium text-right">Incidents Resolved</th>
                    <th className="py-1.5 pr-3 font-medium text-right">Runbooks</th>
                    <th className="py-1.5 pr-3 font-medium">Context Evidence</th>
                    <th className="py-1.5 font-medium text-right">Rank Score</th>
                  </tr>
                </thead>
                <tbody>
                  {result.experts.map((expert) => (
                    <tr key={expert.accountId}>
                      <td className="py-2 pr-3 font-medium text-[#111827] dark:text-slate-100 whitespace-nowrap">
                        {expert.displayName}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#111827] dark:text-slate-200">
                        {expert.interactionBreakdown.resolvedJiraCount}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#111827] dark:text-slate-200">
                        {expert.interactionBreakdown.confluencePagesAuthored +
                          expert.interactionBreakdown.confluencePagesMaintained}
                      </td>
                      <td className="py-2 pr-3 text-neutral-600 dark:text-slate-300">
                        {expert.contextSummary.replace(/Jira tickets/gi, 'incidents')}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums font-semibold text-indigo-600 dark:text-cyan-400">
                        {expert.score.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </motion.section>
  );
}
