# Campus Pilot — Sticky Notes & Pre-Meeting Checklist Workflow

A docked Sticky Notes drawer and pre-meeting checklist system integrated directly into Campus Pilot's Meeting Timer, letting teams capture categorized points before a call, track completion live while time-boxing, and document outcomes across chat, Confluence, Markdown, and archived follow-up notes.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> All core workflow decisions from your answers are locked into this plan below. One question (how completion points are set when creating a timer) was skipped, so the plan adopts the recommended dual-input approach—please confirm or request changes before we build.

- **Confirmed — Sticky Notes Placement**: A **docked Sticky Notes drawer on the right workspace edge** (mid-right floating handle) accessible across both Employee Hub and Manager UI without obstructing the left navigation, bottom-right Rovo launcher, or bottom-right Meeting Timer widget.
- **Recommended Default (Skipped Question) — Setting Points During Timer Creation**: Inside the Meeting Timer tab of Quick Create, users can **both type/add completion points directly** (with category tags) **and one-click import existing Sticky Notes** linked to the selected Jira ticket or ADR—plus generate points via Rovo AI.
- **Confirmed — Post-Meeting Documentation (All 4 Outputs Included)**:
  1. **Post structured summary to active chat** (one-click chat-only log).
  2. **Log to chat & draft Confluence Knowledge Capture** (opens the existing Knowledge Capture modal pre-filled with meeting outcomes, completed decisions, and open follow-ups).
  3. **Download Markdown meeting brief** (instant `.md` file download containing metadata, checked outcomes, notes, and carry-over items).
  4. **Archive completed notes on the sticky board** (linked notes marked completed during the call move cleanly into the Archived tab).
- **Confirmed — Workflow Enhancements (All 5 Included)**:
  1. **Auto-convert unchecked points into follow-up Sticky Notes** when wrapping up a meeting.
  2. **Color-coded categories** for **Blocker**, **Decision**, **Action**, and general **Note**.
  3. **Jira ticket & ADR linking** on Sticky Notes with quick jump and ticket-filtered import.
  4. **Live agenda completion bar** inside the floating Meeting Timer widget.
  5. **One-click Rovo AI agenda suggestions** generated server-side from the selected Jira ticket or ADR context.

---

## 1. Overview & Core Concept

- **What It Does**: Connects pre-meeting note capture, structured time-boxing, and post-meeting documentation into one continuous loop inside Campus Pilot. Before a meeting, users jot down categorized Sticky Notes linked to Jira issues or Architecture Decision Records (ADRs) in a docked right-edge drawer. When launching a Meeting Timer, they assemble a checklist of must-complete points—by typing them, importing matching Sticky Notes, or requesting one-click Rovo AI suggestions. During the meeting, the floating timer displays live agenda completion progress as items are checked off. When the session concludes, users export structured results to chat, Confluence Knowledge Capture, and downloadable Markdown, while completed notes archive cleanly and unchecked items become follow-up Sticky Notes automatically.
- **Target Audience / Persona**: Engineers, incident responders, and team managers working inside Campus Pilot (both Employee Hub and Manager UI) who run short, high-stakes ticket triage calls, architecture reviews, and sprint standups.
- **Key Value**: Eliminates scattered scratchpads and lost action items—every meeting starts with clear completion criteria and ends with zero-effort documentation and follow-up continuity.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Pre-Meeting Capture (Docked Sticky Notes Drawer)**
   - A compact vertical Liquid Glass edge tab sits cleanly on the mid-right viewport edge, showing the active note count in crisp tabular numerals.
   - Clicking the tab glides open the Sticky Notes drawer with a smooth spring transition.
   - Users add a note via an inline quick-composer: text input, category selector (**Blocker**, **Decision**, **Action**, **Note**), and optional Jira ticket / ADR link picker.
   - Notes can be filtered by **Active / Archived**, category, or search text, pinned to the top, jumped directly to their linked ticket/ADR, sent straight into a new Meeting Timer, archived, or deleted.

2. **Meeting Timer Creation with Completion Checklist (Quick Create Modal)**
   - In the Meeting Timer tab of Quick Create, users choose a Jira ticket, ADR, or custom topic and duration preset.
   - Below the duration presets sits the **Pre-Meeting Completion Points** section:
     - **Direct Checklist Entry**: Type a point, pick its category, and press Enter or click Add.
     - **Import from Sticky Notes**: Shows matching linked notes first (with an option to import all active notes) in one click, avoiding duplicate entries.
     - **Suggest with Rovo AI**: One-click button that queries the backend Gemini route using the selected ticket/ADR details and existing linked notes to propose 3–5 focused completion points. Shows a crisp loading state and surfaces any real API error cleanly without faking suggestions.

3. **Live Time-Boxing & Check-Off (Floating Meeting Timer Widget)**
   - While running, the floating timer displays a **Live Agenda Completion Bar** (`X / Y completed` and `%` in `tabular-nums`) directly beneath the countdown readout.
   - Users check off points interactively in real time—with smooth spring check transitions—and can add an ad-hoc point mid-call if a new blocker or decision surfaces.
   - Compact/minimized mode also surfaces a concise completion badge alongside the remaining time so progress stays visible even when collapsed.

4. **Post-Meeting Wrap-Up & Documentation Pipeline**
   - Clicking **Wrap Up & Log** (or reaching `00:00`) expands the outcome review tray inside the timer widget:
     - Shows a clear count of **Completed Points** vs. **Unchecked Points**.
     - Includes two clean toggles (enabled by default when relevant):
       - **Create follow-up Sticky Notes from unchecked points** (automatically links them to the meeting's ticket/ADR).
       - **Archive completed linked notes on the Sticky Board**.
     - Offers three explicit documentation actions:
       - **Log to Chat** — posts a clean, structured Markdown summary directly into the active conversation.
       - **Log & Draft Confluence** — posts to chat and immediately opens the Confluence Knowledge Capture modal pre-populated with the meeting title, ticket/ADR ref, completed decisions, notes, and follow-up items.
       - **Download `.md`** — downloads a formatted Markdown meeting brief immediately to the user's device.

### Visual Identity & Theme

- **Aesthetic Direction**: Seamless continuation of Campus Pilot's **Apple Liquid Glass** spatial workstation—translucent frosted glass panels, soft specular top highlights, high-contrast legibility, and calm, structured density with zero visual clutter.
- **Color Palette & Mood**:
  - Inherits existing light and dark Liquid Glass surfaces (`--glass-bg`, `--glass-border`, `--text-primary`, `--text-secondary`) with crisp contrast so every letter and label stays immediately legible on both themes.
  - **Category Accent System** (subtle circular indicator + tinted wash + explicit text label—never relying on color alone, and avoiding heavy left border stripes or cluttered pill stacks):
    - **Blocker**: Rose (`rose-600` light / `rose-400` dark)
    - **Decision**: Indigo (`indigo-600` light / `indigo-400` dark)
    - **Action**: Emerald (`emerald-600` light / `emerald-400` dark)
    - **Note**: Amber (`amber-600` light / `amber-400` dark)
- **Typography & Hierarchy**:
  - Matches Campus Pilot's system geometric sans-serif for titles and notes, paired with monospace + `tabular-nums` for timers, progress percentages, ticket keys (`JSM-418`, `ENG-742`, `ADR-042`), and note counters.
  - All compact action controls enforce single-line truncation/no-wrap discipline (`whitespace-nowrap shrink-0`) so buttons never stack awkwardly.
- **Spatial Layout & Anti-Collision**:
  - Right-edge Sticky Notes handle anchors vertically at `top-1/2 -translate-y-1/2 right-0` (mid-right), staying completely clear of the top header bar, the bottom-right Rovo AI button, and the bottom-right Meeting Timer widget.
  - When expanded, the Sticky Notes drawer uses a fixed readable width (`380px`, full-width responsive on narrow viewports) with translucent glass elevation and smooth slide-in from the right edge.

### Interactive Feedback & Motion

- **Consistent Soft Physics**: Reuses Campus Pilot's Framer Motion spring constants (`SOFT_DRAWER_TRANSITION`, `SOFT_MODAL_SPRING`, `SOFT_TAB_SPRING`, `SOFT_VIEW_TRANSITION`) using GPU-composited `transform` and `opacity` only, with automatic `prefers-reduced-motion` respect.
- **Tactile Micro-Interactions**:
  - Smooth animated width fill on the live agenda completion bar.
  - Spring check-off animation and subtle strikethrough fade for completed points.
  - Instant toast/confirmation banner inside the drawer when notes are archived, imported, or carried forward as follow-ups.
- **Empty & Error States**:
  - Clean empty-state guidance when no notes match a filter or when a timer has no checklist items yet.
  - Honest inline error banner if Rovo AI agenda suggestion fails (e.g., missing server API key or network error), allowing immediate manual entry or retry.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Client-Side `localStorage` Persistence with Curated Initial Seed Notes**
  - *Chosen Approach*: Persist Sticky Notes (active + archived) in browser `localStorage`, pre-seeded on first visit with 3 realistic Campus Pilot notes linked to `JSM-418`, `ENG-742`, and `ADR-042`.
  - *Why*: Matches how Campus Pilot currently manages workspace state (tickets, chats, documents) with instant zero-latency writes, offline reliability, and immediate utility on first open without forcing database provisioning.
  - *Alternatives Considered*: Server-side database storage (unnecessary overhead for a single-user workspace session where other workspace entities remain client-side).

- **Decision 2: Dedicated Server-Side Gemini Endpoint for Rovo AI Agenda Suggestions**
  - *Chosen Approach*: Add a lightweight server-side Express route (`/api/meeting-agenda`) powered by `@google/genai` using `gemini-4-hydrogen` with low thinking latency and strict JSON schema output.
  - *Why*: Keeps the `GEMINI_API_KEY` securely on the server, guarantees clean structured checklist items (text + category) grounded in the actual Jira ticket/ADR and linked Sticky Notes, and enforces strict real-AI behavior with transparent error handling.
  - *Alternatives Considered*: Hardcoded template heuristics (rejected because real context-aware AI suggestions were explicitly chosen and fake AI responses degrade trust).

- **Decision 3: Multi-Output Wrap-Up Tray Inside the Timer Widget**
  - *Chosen Approach*: Provide dedicated one-click buttons for **Log to Chat**, **Log & Draft Confluence**, and **Download `.md`**, paired with explicit toggles for follow-up note generation and completed note archiving.
  - *Why*: Respects all four post-meeting documentation workflows without forcing users through a multi-step wizard when they just finished a meeting and want to move on quickly.
  - *Alternatives Considered*: Forcing every meeting to open Confluence modal automatically (too disruptive for quick 5-minute check-ins where chat-only or Markdown export is preferred).

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                        Campus Pilot Workspace Shell                        │
│              (Shared across Employee Hub & Manager Workspace)              │
└──────────┬──────────────────────────┬─────────────────────────┬────────────┘
           │                          │                         │
           ▼                          ▼                         ▼
┌─────────────────────┐    ┌─────────────────────┐   ┌───────────────────────┐
│ Sticky Notes Drawer │    │  Quick Create Modal │   │ Meeting Timer Widget  │
│  (Mid-Right Edge)   │    │  (Meeting Timer Tab)│   │ (Floating Bottom-Rt)  │
├─────────────────────┤    ├─────────────────────┤   ├───────────────────────┤
│ • Edge Tab + Count  │───▶│ • Ticket/ADR Picker │──▶│ • Countdown + Ring    │
│ • Quick Composer    │    │ • Duration Presets  │   │ • Live Completion Bar │
│ • Category Filter   │    │ • Checklist Builder │   │ • Check-Off List      │
│ • Active / Archived │    │ • Import Notes CTA  │   │ • Add Ad-Hoc Point    │
│ • Ticket/ADR Link   │    │ • Rovo AI Suggest   │   │ • Wrap-Up Export Tray │
└──────────┬──────────┘    └──────────┬──────────┘   └──────────┬────────────┘
           │                          │                         │
           │ localStorage             │ POST /api/meeting-agenda│ Wrap-Up Outputs
           ▼                          ▼                         ▼
┌─────────────────────┐    ┌─────────────────────┐   ┌───────────────────────┐
│ Pure Domain Engines │    │  Express AI Server  │   │ Documentation Targets │
├─────────────────────┤    ├─────────────────────┤   ├───────────────────────┤
│ • Sticky Notes Core │    │ • @google/genai     │   │ 1. Active Chat Feed   │
│ • Timer & Checklist │    │ • gemini-4-hydrogen │   │ 2. Confluence Capture │
│ • Markdown Exporter │    │ • Structured Schema │   │ 3. Download .md Brief │
│ • Follow-Up Builder │    │ • Real Error Output │   │ 4. Archive + Followup │
└─────────────────────┘    └─────────────────────┘   └───────────────────────┘
```

### Data Model & State

- **Sticky Note Entity**:
  - `id`, `text`, `category` (`'blocker' | 'decision' | 'action' | 'note'`)
  - `linkedType` (`'jira' | 'decision' | 'none'`), `linkedRef` (e.g., `JSM-418`, `ADR-042`), `linkedTitle`
  - `pinned` (boolean), `archived` (boolean), `createdAt`, `archivedAt?`, `origin` (`'manual' | 'meeting-followup'`)
- **Pre-Meeting Agenda Point Entity**:
  - `id`, `text`, `category` (`'blocker' | 'decision' | 'action' | 'note'`)
  - `completed` (boolean), `sourceStickyNoteId?` (links back to the originating Sticky Note so completed items can be archived cleanly after the meeting)
- **Extended Meeting Timer Session**:
  - Retains existing `id`, `title`, `linkedType`, `linkedRef`, `durationSec`, `remainingSec`, `status`, `notes`, `startedAt`, `overtimeSec`.
  - Adds `checklist: MeetingAgendaPoint[]` and computed completion metrics (`completedCount`, `totalCount`, `percent`).

### Interactive Component & State Mapping

- **Sticky Notes Drawer**:
  - *Create*: Validates non-empty text, creates note with selected category + optional ticket/ADR ref, persists to `localStorage`.
  - *Filter & Search*: Pure derived filtering across Active/Archived tab, category chip, and search query; pinned notes always sort first.
  - *Cross-Workspace Actions*:
    - "Jump to Ticket/ADR" navigates directly to the linked Jira issue or Decision ADR in the workspace.
    - "Time-box Note" opens Quick Create on the Meeting Timer tab with that note's linked ticket/ADR and note text pre-loaded as a checklist item.
- **Quick Create Modal (Meeting Timer Tab)**:
  - *Checklist Builder*: Add/remove/toggle category on points before launch; prevents blank submissions.
  - *Import Sticky Notes*: Filters active notes matching the selected ticket/ADR (or all active notes if none match) and appends non-duplicate points with `sourceStickyNoteId` preserved.
  - *Rovo AI Suggest*: Sends `{ title, linkedType, linkedRef, contextSummary, existingNotes }` to `POST /api/meeting-agenda`; disables button with spinner while in-flight; appends returned points with categories on success or displays exact error message on failure.
- **Meeting Timer Widget**:
  - *Live Check-Off*: Clicking any checklist row toggles `completed`, smoothly updates the completion bar (`X / Y` and `%`), and persists inside active session state.
  - *Ad-Hoc Point*: Inline quick input lets users add a point mid-meeting without pausing the timer.
  - *Wrap-Up Pipeline*:
    1. If "Create follow-up notes from unchecked points" is on, converts every unchecked point into a new active Sticky Note tagged with its original category and meeting ticket/ADR link.
    2. If "Archive completed linked notes" is on, marks every linked `sourceStickyNoteId` whose agenda point was checked off as `archived: true`.
    3. Executes the user's chosen output action:
       - **Log to Chat**: Posts formatted outcome (elapsed time, completion score, checked points, remaining follow-ups, notes) to the active chat.
       - **Log & Draft Confluence**: Posts to chat AND opens the existing `KnowledgeCaptureModal` pre-filled with structured Confluence draft fields.
       - **Download `.md`**: Generates a sanitized `.md` meeting brief via Blob download without clearing the widget so the user can also log to chat if desired.

### Key Sequences & Integrations

- **Rovo AI Agenda Suggestion Flow**:
  1. User selects a Jira ticket or ADR in Quick Create and clicks **Suggest with Rovo AI**.
  2. Client calls `POST /api/meeting-agenda` with ticket/ADR metadata and any linked Sticky Notes.
  3. Server invokes `gemini-4-hydrogen` (`ThinkingLevel.LOW`) with a strict JSON schema requiring 3–5 concise, actionable completion points categorized as `blocker`, `decision`, `action`, or `note`.
  4. Client merges non-duplicate suggestions into the pre-meeting checklist where the user can edit, re-categorize, or remove any item before starting the timer.
