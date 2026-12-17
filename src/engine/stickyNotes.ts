export type StickyNoteCategory = 'blocker' | 'decision' | 'action' | 'note';

export type StickyNoteLinkedType = 'ticket' | 'decision' | 'none';

export type StickyNoteOrigin = 'manual' | 'meeting-followup';

export interface StickyNote {
  id: string;
  text: string;
  category: StickyNoteCategory;
  linkedType: StickyNoteLinkedType;
  linkedRef?: string;
  linkedTitle?: string;
  pinned: boolean;
  archived: boolean;
  origin: StickyNoteOrigin;
  createdAt: string;
  archivedAt?: string;
}

export const STICKY_NOTES_STORAGE_KEY = 'campuspilot.stickyNotes.v1';

export const STICKY_NOTE_CATEGORIES: readonly StickyNoteCategory[] = [
  'blocker',
  'decision',
  'action',
  'note',
] as const;

export const STICKY_NOTE_CATEGORY_META: Record<
  StickyNoteCategory,
  {
    label: string;
    dotClass: string;
    textClass: string;
    washClass: string;
    borderClass: string;
  }
> = {
  blocker: {
    label: 'Blocker',
    dotClass: 'bg-rose-500 dark:bg-rose-400',
    textClass: 'text-rose-700 dark:text-rose-300',
    washClass: 'bg-rose-500/10 dark:bg-rose-400/15',
    borderClass: 'border-rose-500/25 dark:border-rose-400/25',
  },
  decision: {
    label: 'Decision',
    dotClass: 'bg-indigo-600 dark:bg-indigo-400',
    textClass: 'text-indigo-700 dark:text-indigo-300',
    washClass: 'bg-indigo-500/10 dark:bg-indigo-400/15',
    borderClass: 'border-indigo-500/25 dark:border-indigo-400/25',
  },
  action: {
    label: 'Action',
    dotClass: 'bg-emerald-600 dark:bg-emerald-400',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    washClass: 'bg-emerald-500/10 dark:bg-emerald-400/15',
    borderClass: 'border-emerald-500/25 dark:border-emerald-400/25',
  },
  note: {
    label: 'Note',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
    textClass: 'text-amber-800 dark:text-amber-300',
    washClass: 'bg-amber-500/12 dark:bg-amber-400/15',
    borderClass: 'border-amber-500/25 dark:border-amber-400/25',
  },
};

export const INITIAL_STICKY_NOTES: StickyNote[] = [
  {
    id: 'sn-seed-1',
    text: 'Confirm Okta RelayState cookie SameSite=None hotfix owner before noon cutover.',
    category: 'blocker',
    linkedType: 'ticket',
    linkedRef: 'JSM-418',
    linkedTitle: 'Student portal stuck in SAML login loop after password reset',
    pinned: true,
    archived: false,
    origin: 'manual',
    createdAt: 'Today 9:15 AM',
  },
  {
    id: 'sn-seed-2',
    text: 'Sign off on raising PgBouncer transaction pool cap from 150 to 220 across enrollment pods.',
    category: 'decision',
    linkedType: 'ticket',
    linkedRef: 'ENG-742',
    linkedTitle: 'Enrollment API latency spike from PgBouncer pool saturation',
    pinned: false,
    archived: false,
    origin: 'manual',
    createdAt: 'Today 9:40 AM',
  },
  {
    id: 'sn-seed-3',
    text: 'Verify read-replica failover runbook metrics align with ADR-042 latency budget (<45ms p95).',
    category: 'action',
    linkedType: 'decision',
    linkedRef: 'ADR-042',
    linkedTitle: 'Standardize on PostgreSQL 16 as Primary Campus Datastore',
    pinned: false,
    archived: false,
    origin: 'manual',
    createdAt: 'Today 10:05 AM',
  },
];

export function createStickyNote(params: {
  text: string;
  category: StickyNoteCategory;
  linkedType?: StickyNoteLinkedType;
  linkedRef?: string;
  linkedTitle?: string;
  pinned?: boolean;
  origin?: StickyNoteOrigin;
  createdAt?: string;
  nowMs?: number;
}): StickyNote {
  const nowMs = params.nowMs ?? Date.now();
  const linkedType: StickyNoteLinkedType =
    params.linkedRef && params.linkedType && params.linkedType !== 'none'
      ? params.linkedType
      : 'none';

  return {
    id: `sn-${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
    text: params.text.trim(),
    category: params.category,
    linkedType,
    linkedRef: linkedType !== 'none' ? params.linkedRef?.trim() : undefined,
    linkedTitle: linkedType !== 'none' ? params.linkedTitle?.trim() : undefined,
    pinned: Boolean(params.pinned),
    archived: false,
    origin: params.origin ?? 'manual',
    createdAt: params.createdAt ?? 'Just now',
  };
}

export function filterStickyNotes(
  notes: StickyNote[],
  options: {
    view: 'active' | 'archived';
    category: StickyNoteCategory | 'all';
    search?: string;
  }
): StickyNote[] {
  const query = (options.search ?? '').trim().toLowerCase();

  return notes
    .filter((note) => (options.view === 'archived' ? note.archived : !note.archived))
    .filter((note) =>
      options.category === 'all' ? true : note.category === options.category
    )
    .filter((note) => {
      if (!query) return true;
      const haystack = `${note.text} ${note.linkedRef ?? ''} ${note.linkedTitle ?? ''} ${note.category}`.toLowerCase();
      return haystack.includes(query);
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return 0;
    });
}

export function getActiveStickyNotesForRef(
  notes: StickyNote[],
  targetRef: string
): StickyNote[] {
  const normalized = targetRef.trim().toLowerCase();
  if (!normalized) return [];
  return notes.filter(
    (note) => !note.archived && note.linkedRef?.trim().toLowerCase() === normalized
  );
}

export function archiveStickyNotesByIds(
  notes: StickyNote[],
  ids: string[],
  archivedAtLabel: string
): StickyNote[] {
  if (ids.length === 0) return notes;
  const idSet = new Set(ids);
  return notes.map((note) =>
    idSet.has(note.id)
      ? {
          ...note,
          archived: true,
          pinned: false,
          archivedAt: archivedAtLabel,
        }
      : note
  );
}

export function createFollowUpStickyNotes(
  existingNotes: StickyNote[],
  uncheckedPoints: Array<{
    text: string;
    category: StickyNoteCategory;
    sourceStickyNoteId?: string;
  }>,
  meta: {
    linkedType: 'ticket' | 'decision';
    linkedRef: string;
    linkedTitle: string;
    createdAt: string;
    nowMs?: number;
  }
): { nextNotes: StickyNote[]; createdCount: number } {
  const existingActiveSet = new Set(
    existingNotes
      .filter((n) => !n.archived)
      .map((n) => `${(n.linkedRef ?? '').toLowerCase()}::${n.text.trim().toLowerCase()}`)
  );
  const existingActiveIds = new Set(
    existingNotes.filter((n) => !n.archived).map((n) => n.id)
  );

  const created: StickyNote[] = [];
  const baseMs = meta.nowMs ?? Date.now();

  uncheckedPoints.forEach((pt, idx) => {
    const trimmed = pt.text.trim();
    if (!trimmed) return;
    // Skip if it already came from an active sticky note still on the board
    if (pt.sourceStickyNoteId && existingActiveIds.has(pt.sourceStickyNoteId)) {
      return;
    }
    const dedupKey = `${meta.linkedRef.trim().toLowerCase()}::${trimmed.toLowerCase()}`;
    if (existingActiveSet.has(dedupKey)) return;
    existingActiveSet.add(dedupKey);

    created.push(
      createStickyNote({
        text: trimmed,
        category: pt.category,
        linkedType: meta.linkedType,
        linkedRef: meta.linkedRef,
        linkedTitle: meta.linkedTitle,
        origin: 'meeting-followup',
        createdAt: meta.createdAt,
        nowMs: baseMs + idx,
      })
    );
  });

  if (created.length === 0) {
    return { nextNotes: existingNotes, createdCount: 0 };
  }

  return {
    nextNotes: [...created, ...existingNotes],
    createdCount: created.length,
  };
}

export function loadStickyNotesFromStorage(
  storageKey = STICKY_NOTES_STORAGE_KEY
): StickyNote[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return INITIAL_STICKY_NOTES;
    }
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return INITIAL_STICKY_NOTES;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return INITIAL_STICKY_NOTES;
    const valid = parsed.filter(
      (item): item is StickyNote =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as StickyNote).id === 'string' &&
        typeof (item as StickyNote).text === 'string' &&
        STICKY_NOTE_CATEGORIES.includes((item as StickyNote).category)
    );
    return valid;
  } catch {
    return INITIAL_STICKY_NOTES;
  }
}

export function saveStickyNotesToStorage(
  notes: StickyNote[],
  storageKey = STICKY_NOTES_STORAGE_KEY
): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(storageKey, JSON.stringify(notes));
  } catch {
    // Ignore quota or private-browsing storage errors
  }
}
