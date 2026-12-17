import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INITIAL_STICKY_NOTES,
  archiveStickyNotesByIds,
  createFollowUpStickyNotes,
  createStickyNote,
  filterStickyNotes,
  getActiveStickyNotesForRef,
} from './stickyNotes.ts';

test('createStickyNote builds a normalized note and clears ref when linkedType is none', () => {
  const note = createStickyNote({
    text: '  Verify SSO timeout policy  ',
    category: 'decision',
    linkedType: 'ticket',
    linkedRef: 'JSM-418',
    linkedTitle: 'Portal SAML loop',
    nowMs: 1700000000000,
  });

  assert.equal(note.text, 'Verify SSO timeout policy');
  assert.equal(note.category, 'decision');
  assert.equal(note.linkedType, 'ticket');
  assert.equal(note.linkedRef, 'JSM-418');
  assert.equal(note.archived, false);

  const unlinked = createStickyNote({
    text: 'General prep point',
    category: 'note',
    linkedType: 'none',
    linkedRef: 'JSM-418',
  });
  assert.equal(unlinked.linkedType, 'none');
  assert.equal(unlinked.linkedRef, undefined);
});

test('filterStickyNotes filters by active/archived, category, search and keeps pinned first', () => {
  const activeAll = filterStickyNotes(INITIAL_STICKY_NOTES, {
    view: 'active',
    category: 'all',
  });
  assert.equal(activeAll.length, 3);
  assert.equal(activeAll[0].pinned, true);

  const blockers = filterStickyNotes(INITIAL_STICKY_NOTES, {
    view: 'active',
    category: 'blocker',
  });
  assert.equal(blockers.length, 1);
  assert.equal(blockers[0].linkedRef, 'JSM-418');

  const searchHits = filterStickyNotes(INITIAL_STICKY_NOTES, {
    view: 'active',
    category: 'all',
    search: 'pgbouncer',
  });
  assert.equal(searchHits.length, 1);
  assert.equal(searchHits[0].linkedRef, 'ENG-742');
});

test('getActiveStickyNotesForRef and archiveStickyNotesByIds manage lifecycle cleanly', () => {
  const matching = getActiveStickyNotesForRef(INITIAL_STICKY_NOTES, 'jsm-418');
  assert.equal(matching.length, 1);

  const updated = archiveStickyNotesByIds(
    INITIAL_STICKY_NOTES,
    [matching[0].id],
    'Today 11:00 AM'
  );
  assert.equal(getActiveStickyNotesForRef(updated, 'JSM-418').length, 0);

  const archived = filterStickyNotes(updated, {
    view: 'archived',
    category: 'all',
  });
  assert.equal(archived.length, 1);
  assert.equal(archived[0].archivedAt, 'Today 11:00 AM');
});

test('createFollowUpStickyNotes turns unchecked points into follow-up notes without duplicates', () => {
  const { nextNotes, createdCount } = createFollowUpStickyNotes(
    INITIAL_STICKY_NOTES,
    [
      // Already linked to active note sn-seed-1 -> should NOT duplicate
      {
        text: 'Confirm Okta RelayState cookie SameSite=None hotfix owner before noon cutover.',
        category: 'blocker',
        sourceStickyNoteId: 'sn-seed-1',
      },
      // Brand new unchecked point -> SHOULD create follow-up note
      {
        text: 'Share canary rollback checklist with QA lead',
        category: 'action',
      },
      // Duplicate of new point -> should dedupe
      {
        text: 'share canary rollback checklist with QA lead',
        category: 'action',
      },
    ],
    {
      linkedType: 'ticket',
      linkedRef: 'JSM-418',
      linkedTitle: 'Student portal stuck in SAML login loop',
      createdAt: 'Today 11:15 AM',
      nowMs: 1700000100000,
    }
  );

  assert.equal(createdCount, 1);
  assert.equal(nextNotes.length, INITIAL_STICKY_NOTES.length + 1);
  assert.equal(nextNotes[0].origin, 'meeting-followup');
  assert.equal(nextNotes[0].linkedRef, 'JSM-418');
  assert.equal(nextNotes[0].category, 'action');
});
