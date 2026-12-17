import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  Box,
  FileText,
  LayoutDashboard,
  Moon,
  Plug,
  Plus,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import type {
  AtlassianBackendStatus,
  TeamFocusMode,
  UserProfile,
  WorkspaceThread,
} from '../types/campuspilot';
import { filterThreadsByTeamMode } from '../engine/hackathonWorkflows';
import {
  canSwitchTeamFocus,
  getDefaultFocusModeForTrack,
  getWorkspaceTrackLabel,
  resolveWorkspaceTrack,
} from '../engine/rbac';
import {
  AvatarIcon,
  TeamTrackAvatar,
  getDefaultMotionForBot,
  type AvatarMotionPreset,
} from './AvatarIcon';
import { CampusPilotBrandMark } from './CampusPilotBrandMark';
import { WorkspaceLockLogoutControl } from './WorkspaceLockLogoutControl';
import {
  FLOAT_CARD_INTERACTIVE_HOVER,
  FLOAT_CARD_SPRING,
  FLOAT_CARD_TAP,
  SOFT_DRAWER_TRANSITION,
  SOFT_PRESS_TAP,
  SOFT_TAB_SPRING,
  SOFT_VIEW_TRANSITION,
} from './liquidGlassMotion';

interface LeftSidebarProps {
  threads: WorkspaceThread[];
  activeThreadId: string;
  onSelectThread: (threadId: string) => void;
  onGoHome?: () => void;
  teamFocusMode: TeamFocusMode;
  onChangeTeamFocusMode: (mode: TeamFocusMode) => void;
  onOpenBusinessBrief?: () => void;
  onOpenNewAction: () => void;
  onOpenIntegrations: () => void;
  onOpenSettings: () => void;
  onOpen3D?: () => void;
  spatial3DActive?: boolean;
  connectedAppsCount: number;
  atlassianBackendStatus?: AtlassianBackendStatus | null;
  userProfile: UserProfile;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  isLocked?: boolean;
  onLock?: () => void;
  onSignOut?: () => void;
  onReturnToManager?: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

type SidebarFilter = 'all' | 'modules' | 'teams';

export function LeftSidebar({
  threads,
  activeThreadId,
  onSelectThread,
  onGoHome,
  teamFocusMode,
  onChangeTeamFocusMode,
  onOpenBusinessBrief,
  onOpenNewAction,
  onOpenIntegrations,
  onOpenSettings,
  onOpen3D,
  spatial3DActive = false,
  connectedAppsCount,
  atlassianBackendStatus,
  userProfile,
  darkMode,
  onToggleDarkMode,
  isLocked = false,
  onLock,
  onSignOut,
  onReturnToManager,
  mobileOpen,
  onCloseMobile,
}: LeftSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<SidebarFilter>('all');

  const workspaceTrack = resolveWorkspaceTrack(
    userProfile.accountRole,
    userProfile.workspaceTrack
  );
  const allowTeamSwitcher = canSwitchTeamFocus(workspaceTrack);
  const effectiveTeamFocusMode: TeamFocusMode = allowTeamSwitcher
    ? teamFocusMode
    : getDefaultFocusModeForTrack(workspaceTrack);

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const teamScoped = filterThreadsByTeamMode(threads, effectiveTeamFocusMode);
    return teamScoped.filter((thread) => {
      if (filter === 'modules' && thread.kind === 'department') return false;
      if (filter === 'teams' && thread.kind !== 'department') return false;
      if (!q) return true;
      return (
        thread.name.toLowerCase().includes(q) ||
        thread.preview.toLowerCase().includes(q) ||
        thread.subtitle.toLowerCase().includes(q)
      );
    });
  }, [threads, effectiveTeamFocusMode, searchQuery, filter]);

  const unreadThreads = useMemo(
    () => threads.filter((t) => t.unreadCount > 0 && t.id !== activeThreadId),
    [threads, activeThreadId]
  );

  const handleJumpUnread = () => {
    if (unreadThreads.length > 0) {
      onSelectThread(unreadThreads[0].id);
      onCloseMobile();
    }
  };

  const sidebarContent = (
    <aside
      aria-label="Ops Pilot workspace navigation"
      className="w-[272px] shrink-0 liquid-glass-float rounded-[26px] border-0 flex flex-col h-full overflow-hidden select-none"
    >
      {/* Top Bar */}
      <div className="h-14 px-4 flex items-center justify-between shrink-0">
        <motion.button
          type="button"
          whileTap={SOFT_PRESS_TAP}
          onClick={() => {
            if (onGoHome) {
              onGoHome();
            } else {
              onSelectThread('thread-hub');
            }
            onCloseMobile();
          }}
          aria-label="Go to Ops Pilot landing page"
          title="Back to Workspace Home"
          className="flex items-center gap-2.5 min-w-0 rounded-xl py-1 pr-2 -ml-1 pl-1 hover:bg-white/40 dark:hover:bg-white/[0.08] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A]"
        >
          <CampusPilotBrandMark size="sm" />
          <span className="font-display text-[15.5px] font-bold tracking-tight text-[#111827] dark:text-slate-100 whitespace-nowrap">
            Ops Pilot
          </span>
        </motion.button>
        <div className="flex items-center gap-1">
          {onOpen3D && (
            <button
              type="button"
              onClick={() => {
                onOpen3D();
                onCloseMobile();
              }}
              aria-label="Open 3D Spatial Workspace"
              title="3D Spatial Orbit"
              className={`h-8 px-2 rounded-lg flex items-center gap-1 text-[11.5px] font-medium transition-all duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A] ${
                spatial3DActive
                  ? 'bg-[#FF6B1A] text-white shadow-xs'
                  : 'text-neutral-600 dark:text-slate-300 hover:bg-neutral-200/70 dark:hover:bg-white/[0.08] hover:-translate-y-0.5'
              }`}
            >
              <Box className="w-3.5 h-3.5 shrink-0" />
              <span>3D</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNewAction}
            aria-label="Create new ticket analysis, handover, or decision"
            title="New workflow action"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-neutral-600 dark:text-slate-300 hover:bg-neutral-200/70 dark:hover:bg-white/[0.08] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A]"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden w-8 h-8 rounded-lg flex items-center justify-center text-neutral-600 dark:text-slate-300 hover:bg-neutral-200/70 dark:hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="px-3 pb-2.5 shrink-0">
        <label className="relative flex items-center">
          <span className="sr-only">Search channels, modules, and teams</span>
          <Search className="w-3.5 h-3.5 text-slate-700 dark:text-slate-200 absolute left-3 pointer-events-none z-10" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            className="w-full h-9 pl-8.5 pr-3 rounded-full liquid-glass-float-input text-[13px] text-[#111827] dark:text-slate-100 placeholder:text-slate-600 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#FF6B1A]/35 transition-shadow"
          />
        </label>
      </div>

      {/* Team Focus Switcher (Managers only) or Scoped Privacy Pill + Type Filter Tabs */}
      <div className="px-3 pb-2 space-y-1.5 shrink-0">
        {allowTeamSwitcher ? (
          <div
            role="tablist"
            aria-label="Switch Software vs Business team focus"
            className="grid grid-cols-3 gap-1 p-0.5 rounded-full liquid-glass-float-pill"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'software', label: 'Software' },
                { id: 'business', label: 'Business' },
              ] as const
            ).map((mode) => {
              const active = teamFocusMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeTeamFocusMode(mode.id)}
                  className={`relative py-1 px-1.5 text-[11px] font-semibold rounded-full transition-colors duration-200 whitespace-nowrap inline-flex items-center justify-center gap-1 ${
                    active
                      ? mode.id === 'business'
                        ? 'text-rose-700 dark:text-amber-300'
                        : mode.id === 'software'
                          ? 'text-blue-700 dark:text-cyan-300'
                          : 'text-[#EA580C] dark:text-[#FFA066]'
                      : 'text-slate-700 dark:text-slate-200 hover:text-[#111827] dark:hover:text-slate-100'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="sidebar-team-focus-pill"
                      transition={SOFT_TAB_SPRING}
                      className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2536] shadow-xs"
                    />
                  )}
                  <TeamTrackAvatar
                    track={mode.id}
                    size="xs"
                    className="relative z-10"
                  />
                  <span className="relative z-10">{mode.label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div
            className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-2xl liquid-glass-float-pill border ${
              workspaceTrack === 'business'
                ? 'border-amber-300/60 dark:border-amber-400/25 bg-amber-50/45 dark:bg-amber-500/10'
                : 'border-blue-300/60 dark:border-cyan-400/25 bg-blue-50/45 dark:bg-blue-500/10'
            }`}
          >
            <TeamTrackAvatar
              track={workspaceTrack === 'business' ? 'business' : 'software'}
              size="md"
            />
            <div className="min-w-0 flex-1 leading-tight">
              <div
                className={`text-[11.5px] font-semibold truncate ${
                  workspaceTrack === 'business'
                    ? 'text-rose-800 dark:text-amber-300'
                    : 'text-blue-800 dark:text-cyan-300'
                }`}
              >
                {getWorkspaceTrackLabel(workspaceTrack)}
              </div>
              <div className="text-[10px] font-medium text-slate-600 dark:text-slate-300 truncate mt-0.5">
                {workspaceTrack === 'business'
                  ? 'Sales · Legal · HR · Finance'
                  : 'Eng · DevOps · QA · Support'}
              </div>
            </div>
          </div>
        )}

        <div
          role="tablist"
          aria-label="Filter workspace list"
          className="grid grid-cols-3 gap-1 p-0.5 rounded-full liquid-glass-float-pill"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'modules', label: 'Modules' },
              { id: 'teams', label: 'Teams' },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`relative py-1 text-[12px] font-medium rounded-full transition-colors duration-200 whitespace-nowrap ${
                  active
                    ? 'text-[#111827] dark:text-slate-100'
                    : 'text-slate-700 dark:text-slate-200 hover:text-[#111827] dark:hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-filter-pill"
                    transition={SOFT_TAB_SPRING}
                    className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2536] shadow-xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Thread & Module List */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        <nav
          aria-label="Modules and department channels"
          className="flex-1 overflow-y-auto workspace-scroll px-2 pb-12 space-y-0.5"
        >
          {filteredThreads.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-[13px] text-slate-700 dark:text-slate-200">
                No matching modules or teams.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilter('all');
                  onChangeTeamFocusMode(getDefaultFocusModeForTrack(workspaceTrack));
                }}
                className="mt-2 text-[12px] font-medium text-[#EA580C] dark:text-[#FF853D] hover:underline"
              >
                Reset filter
              </button>
            </div>
          ) : (
            filteredThreads.map((thread, idx) => {
              const isSelected = thread.id === activeThreadId;
              const isAiAgentThread =
                thread.kind === 'issue-intelligence' || thread.kind === 'pr-deploy';
              const basePreset = getDefaultMotionForBot(thread.avatarVariant);
              const resolvedMotion: AvatarMotionPreset =
                isSelected && basePreset === 'sleep' ? 'float' : basePreset;

              return (
                <motion.button
                  key={thread.id}
                  type="button"
                  onClick={() => {
                    onSelectThread(thread.id);
                    onCloseMobile();
                  }}
                  aria-current={isSelected ? 'page' : undefined}
                  whileHover={isSelected ? FLOAT_CARD_INTERACTIVE_HOVER : { scale: 1.008, x: 2 }}
                  whileTap={FLOAT_CARD_TAP}
                  transition={FLOAT_CARD_SPRING}
                  className={`relative group w-full text-left flex items-center gap-3 px-2.5 py-2.5 rounded-2xl transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A] ${
                    isSelected
                      ? ''
                      : 'hover:bg-white/40 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="sidebar-active-thread"
                      transition={SOFT_TAB_SPRING}
                      className="absolute inset-0 rounded-2xl liquid-glass-float-card pointer-events-none"
                    />
                  )}
                  <AvatarIcon
                    variant={thread.avatarVariant}
                    size="md"
                    motionPreset={resolvedMotion}
                    animationDelayMs={idx * 420}
                    className="relative z-10 group-hover:scale-110 group-hover:-translate-y-0.5"
                  />
                  <div className="relative z-10 min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[13.5px] font-semibold text-[#111827] dark:text-slate-100 truncate">
                        {thread.name}
                      </span>
                      {isAiAgentThread ? (
                        <span className="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-semibold uppercase tracking-wide bg-orange-500/15 text-[#EA580C] dark:text-[#FFA066] shrink-0">
                          Agent
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                          {thread.timestamp}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <span className="text-[12px] text-slate-700 dark:text-slate-200 truncate">
                        {thread.preview}
                      </span>
                      {thread.unreadCount > 0 && !isSelected && (
                        <span
                          aria-label={`${thread.unreadCount} unread updates`}
                          className="w-2 h-2 rounded-full bg-[#FF6B1A] shrink-0"
                        />
                      )}
                    </div>
                  </div>
                </motion.button>
              );
            })
          )}
        </nav>

        {/* Floating More Unreads Action */}
        <AnimatePresence>
          {unreadThreads.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.94 }}
              transition={SOFT_VIEW_TRANSITION}
              className="absolute bottom-2.5 inset-x-0 flex justify-center pointer-events-none"
            >
              <motion.button
                type="button"
                whileTap={SOFT_PRESS_TAP}
                onClick={handleJumpUnread}
                className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF6B1A] hover:bg-[#FF7B33] text-white text-[12px] font-medium shadow-sm transition-colors whitespace-nowrap"
              >
                <ArrowDown className="w-3 h-3" />
                <span>More unreads ({unreadThreads.length})</span>
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Sticky Footer: Manager Switch + Executive Brief + Connected Stack + Employee Profile */}
      <div className="bg-white/20 dark:bg-white/[0.02] px-3 py-2.5 space-y-1 shrink-0">
        {onReturnToManager && (
          <button
            type="button"
            onClick={() => {
              onReturnToManager();
              onCloseMobile();
            }}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl liquid-glass-float-pill text-[12.5px] font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:scale-[1.01] mb-1"
          >
            <span className="flex items-center gap-2">
              <LayoutDashboard className="w-4 h-4" />
              <span>MySpace</span>
            </span>
            <span className="text-[11px] opacity-80">Dashboard</span>
          </button>
        )}
        {onOpenBusinessBrief && (
          <button
            type="button"
            onClick={() => {
              onOpenBusinessBrief();
              onCloseMobile();
            }}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[12.5px] font-medium text-[#111827] dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/[0.06] transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <FileText className="w-4 h-4 text-[#EA580C] dark:text-[#FFA066]" />
              <span>Executive Brief</span>
            </span>
            <span className="text-[11px] text-slate-700 dark:text-slate-300">Runbook</span>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenIntegrations}
          className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[13px] font-medium text-[#111827] dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/[0.06] transition-colors"
        >
          <span className="flex items-center gap-2.5">
            <Plug className="w-4 h-4 text-slate-700 dark:text-slate-200" />
            <span>Connected Stack</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-700 dark:text-slate-200 tabular-nums">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                atlassianBackendStatus?.mode === 'atlassian-cloud'
                  ? 'bg-blue-500'
                  : 'bg-emerald-500'
              }`}
            />
            <span>
              {atlassianBackendStatus?.mode === 'atlassian-cloud'
                ? `Cloud · ${connectedAppsCount}`
                : `${connectedAppsCount} synced`}
            </span>
          </span>
        </button>

        <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-2.5 min-w-0 text-left group"
          >
            <span className="w-7 h-7 rounded-full bg-[#E5E7EB] dark:bg-white/[0.1] text-[#111827] dark:text-slate-100 text-[11px] font-semibold flex items-center justify-center shrink-0">
              {userProfile.initials}
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-medium text-[#111827] dark:text-slate-100 truncate group-hover:underline">
                {userProfile.name}
              </span>
              <span className="block text-[11px] text-slate-700 dark:text-slate-200 truncate">
                {userProfile.status}
              </span>
            </span>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              title={darkMode ? 'Light mode' : 'Dark mode'}
              className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-600 dark:text-slate-300 hover:bg-[#ECEEF2] dark:hover:bg-white/[0.08] transition-colors"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open workspace permissions and guardrail settings"
              title="Settings & Permissions"
              className="w-7 h-7 rounded-full bg-[#FF6B1A] hover:bg-[#FF7B33] text-white flex items-center justify-center transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Privacy Lock & Swipe-to-Logout Pod */}
        <div className="pt-1">
          <WorkspaceLockLogoutControl
            variant="inline"
            isLocked={isLocked}
            onLock={() => onLock?.()}
            onLogout={() => onSignOut?.()}
          />
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Permanent Sidebar */}
      <div className="hidden lg:block h-full">{sidebarContent}</div>

      {/* Mobile Slide-Over Sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-black/35 backdrop-blur-xs"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: '-100%', opacity: 0.7 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '-100%', opacity: 0.7 }}
              transition={SOFT_DRAWER_TRANSITION}
              className="relative z-10 h-full p-2.5"
            >
              {sidebarContent}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
