# CampusPilot AI — 3D Animated Showcase, Floating Rovo AI Assistant & Topic Expert Ranking

This plan upgrades CampusPilot AI with an interactive Three.js 3D animated landing experience in Midnight Indigo, a globally accessible Floating Atlassian Rovo AI Assistant drawer available on every view, and a deterministic `rankExpertsForTopic` engine that ranks colleagues from Jira ticket history and Confluence authorship frequency.

## User Review & Critical Decisions

> [!IMPORTANT]
> The following core product decisions were confirmed during clarification and govern this plan:
>
> - **Confirmed Theme Strategy**: Dark Midnight Indigo 3D landing showcase (`#070A18` canvas with Electric Violet `#7C3AED` and Cyan `#06B6D4` accents) transitioning into the crisp Light 3-panel workspace, preserving the workspace's dark-mode toggle.
> - **Confirmed 3D & Website Structure**: Full animated 3D landing website featuring an interactive Three.js Organizational Intelligence Core and a primary **Launch Workspace** CTA (plus an **Overview** toggle inside the workspace to return anytime, and `?autostart=1` URL support for direct workspace launch).
> - **Confirmed Rovo AI Assistant Placement**: Single unified **Floating Rovo AI Assistant drawer** reachable via a persistent floating launcher from both the landing showcase and every workspace module.
> - **Recommended Default — Expert Ranking & Safety Guardrails**: `rankExpertsForTopic` computes transparent, deterministic rankings purely from topic-relevant `JiraIssue` history (resolved, assigned, and reported tickets) and authored `KnowledgeDocument` records, while preserving CampusPilot's human-in-the-loop rule (never auto-closing or auto-reassigning tickets).

---

## 1. Overview & Core Concept

- **What It Does**: Transforms CampusPilot AI into a cohesive two-stage product experience:
  1. **Interactive 3D Showcase Website**: Introduces CampusPilot's vision (*"No lost context. No disconnected teams. No repeated work."*) through a real-time Three.js 3D Organizational Intelligence Core surrounded by smooth animated sections detailing the 6 intelligence modules, the 8-step knowledge cycle, cross-department workflows, and Atlassian ecosystem integrations.
  2. **Global Floating Atlassian Rovo AI Assistant**: Provides a single, unmistakable Rovo AI companion accessible from any screen via a bottom-right floating launcher and slide-over drawer. Powered by the live server-side Gemini endpoint, it inherits current workspace context (selected ticket, active module, ranked experts, and Confluence pages), supports one-click Rovo Agent Actions, cites Jira/Confluence sources, and enforces human confirmation before any action.
  3. **Frequency-Based `rankExpertsForTopic` Engine**: Adds a pure, unit-tested ranking utility that processes `JiraIssue` history and `KnowledgeDocument` authorship to score and rank `ColleagueExpert` profiles by their topic-matched contribution frequency, powering live topic search inside the ExpertConnect workbench.
- **Target Audience / Persona**: Both technical teams (Software Developers, QA, DevOps, Tech Leads, Product/Engineering Managers) and business teams (HR, Marketing, Sales, Finance, Operations, Customer Support) coordinating daily across Jira, Jira Service Management, Confluence, and Bitbucket.
- **Key Value**: Gives new users and stakeholders an immediate, tactile showcase of how CampusPilot unifies scattered organizational knowledge, keeps Rovo AI one click away without context switching, and turns ExpertConnect into a mathematically grounded, auditable recommendation engine.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **3D Showcase Discovery & Workspace Launch**
   - Visitors open the Midnight Indigo landing experience with a clean 3-zone top navigation bar (`CampusPilot AI` wordmark — `Modules`, `Workflow`, `Teams`, `Ecosystem` links — single **Launch Workspace** CTA).
   - In the hero viewport, users interact directly with the live 3D Organizational Intelligence Core (dragging to orbit or picking a satellite node in a compact collapsible bottom dock to focus the 3D camera on *Jira Issue Intelligence*, *Confluence KnowledgeFlow*, *Decision Memory*, *ExpertConnect*, or *ContextBridge*).
   - Scrolling reveals choreographed sections for the 6 Core Modules, the 8-Step Intelligence Cycle, Software vs. Business team workflows, and the Atlassian ecosystem strip.
   - Clicking **Launch Workspace** (or visiting with `?autostart=1`) smoothly transitions into the existing 3-panel light productivity workspace. An **Overview** button in the workspace sidebar allows returning to the 3D showcase at any time.

2. **Global Floating Atlassian Rovo AI Assistant**
   - A persistent **Rovo AI** floating launcher rests cleanly in the bottom-right corner across both the 3D landing site and every workspace module.
   - Clicking the launcher (or clicking **Ask Rovo AI** in the landing hero) opens a responsive slide-over drawer with a dedicated Rovo header, current context chip (e.g., active module or active Jira ticket), one-click Rovo Agent Actions (*Analyze JSM-418*, *Rank Topic Experts*, *Query Decision Memory*, *Search KnowledgeFlow*, *Draft Handover*), and an interactive prompt composer.
   - Responses stream/render cleanly with linked Jira & Confluence reference cards and explicit confirmation prompts for any suggested workflow update. Clicking a cited ticket or module jumps directly into the workspace with that context active.

3. **Live Topic-Based Expert Ranking (`rankExpertsForTopic`)**
   - Inside the **ExpertConnect** workspace workbench, users enter any technical or business topic (or select a suggested topic chip such as *SSO password reset*, *PostgreSQL architecture*, *student portal auth*, or *Q3 onboarding*).
   - `rankExpertsForTopic` dynamically scans all `JiraIssue` histories and `KnowledgeDocument` authorship records, returning a frequency-ranked list of `ColleagueExpert` profiles.
   - Each ranked expert card shows their matched contribution breakdown (resolved Jira issues, active/reported tickets, authored Confluence guides), relevant project keys, and an advice-only **Ask for Advice** action that starts a contextual message without reassigning ticket ownership.

### Visual Identity & Theme

- **Aesthetic Direction**: Sculpted dark-space enterprise precision on the landing showcase — matte obsidian/indigo surfaces, brushed metallic and translucent cyan/violet 3D geometry, crisp hairline borders, and high-contrast editorial typography — paired with the calm, high-legibility light 3-panel workspace (with seamless dark-mode toggle).
- **Color Palette & Mood**:
  - *3D Landing Showcase (Dark)*: `--background: #070A18` (Midnight Indigo), `--surface: #0E1329`, `--surface-elevated: #151C3A`, `--primary: #7C3AED` (Electric Violet), `--accent: #06B6D4` (Atlassian Cyan), `--foreground: #F8FAFC`, `--muted: #94A3B8`, borders `rgba(148, 163, 184, 0.14)`.
  - *3-Panel Workspace (Light Default + Dark Toggle)*: Retains the crisp light surfaces (`#F8FAFC` / `#FFFFFF`, `#0F172A` ink, `#5B4CF5` / `#7C3AED` violet highlights) with full Midnight Indigo dark-mode parity via the sidebar toggle.
- **Typography & Hierarchy**:
  - `Plus Jakarta Sans` for bold architectural display headlines (`clamp(2.75rem, 5.2vw, 4.5rem)`, tight `-0.03em` tracking), section titles, and readable body copy.
  - `JetBrains Mono` for Jira issue keys (`JSM-418`, `ADR-042`), Rovo command triggers, contribution counts, and Atlassian Forge labels.
- **Component Styling & Layout**:
  - **Strict 3-Zone Top Bar**: Single uncluttered row (`72px` height) containing only wordmark, 4 navigation links, and 1 primary CTA (**Launch Workspace**). No decorative pill clutter, no fake status tickers, and no accent bar strips.
  - **Unobstructed 3D Hero Stage**: Left column carries concise editorial framing and dual CTAs (**Launch Workspace** + **Ask Rovo AI**); right/full-height stage hosts the interactive Three.js 3D Organizational Intelligence Core with a compact collapsible focus dock positioned discreetly at the bottom edge so the 3D artwork remains the star.
  - **Asymmetric Showcase Sections**: Bento-proportioned module cards, a numbered 8-step intelligence loop, a side-by-side Software vs. Business teams panel, and a crisp Atlassian product integration band.

### Interactive Feedback & Motion

- **Scroll & Entrance Choreography**: Smooth `motion` viewport reveals (`opacity` + subtle vertical lift, staggered module cards) respecting `prefers-reduced-motion`.
- **3D Camera & Hover Polish**: Continuous smooth orbital drift, pointer-driven orbit/tilt responsiveness, camera focus easing when selecting Atlassian module nodes, and a clean interactive fallback view if WebGL is unavailable or context is lost.
- **Rovo Drawer Feedback**: Spring-eased slide-over entrance, animated thinking indicator during live `/api/assistant` calls, structured error recovery banner if the backend returns an error (never fabricating fake AI output), and instant focus management + `Escape` to close.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Hardware- and Software-WebGL Adaptive Three.js Core**
  - *Chosen Approach*: Build a multi-part procedural Three.js `THREE.Group` sculpture (machined metallic octahedron core, tilted interlocking orbital rings, cyan/violet Atlassian module satellites, and crisp orbital arcs) lit with `RoomEnvironment` PBR reflections, warm key directional light, and cool hemisphere fill. Automatically detect software WebGL renderers to cap pixel ratio, disable expensive multi-pass shaders/shadows, and pace animation cleanly after draw completion.
  - *Why*: Ensures smooth, artifact-free 3D interaction on high-DPI laptops, mobile browsers, and software-rendered headless environments without stalling the UI thread.
  - *Alternatives Considered*: Static SVG diagrams (misses the genuine interactive 3D requirement) or heavy bloom/transmission post-processing pipelines (risks severe frame drops on non-GPU devices).

- **Decision 2: Unified Floating Atlassian Rovo AI Drawer**
  - *Chosen Approach*: Present one globally accessible Floating Rovo AI Assistant launcher and slide-over drawer available on both the 3D landing site and every workspace view, backed by the existing server-side Gemini endpoint and seeded with live workspace context.
  - *Why*: Makes Rovo immediately discoverable on first load, prevents competing duplicate chatbots, and lets employees ask organizational questions from any module without losing their screen state.
  - *Alternatives Considered*: Keeping Rovo buried exclusively inside a center workspace tab (not visible from the landing page or while reviewing ExpertConnect/KnowledgeFlow).

- **Decision 3: Pure, Deterministic `rankExpertsForTopic` Engine**
  - *Chosen Approach*: Implement `rankExpertsForTopic` as a pure, side-effect-free TypeScript utility accepting a search topic, `JiraIssue[]` history, `KnowledgeDocument[]` authorship records, and optional known `ColleagueExpert[]` directory entries. It normalizes/tokenizes the query, scores topic-matching resolved tickets highest (followed by active/reported tickets and authored Confluence pages), merges or synthesizes `ColleagueExpert` profiles with updated contribution counts and topic context, and sorts deterministically with automated unit-test coverage.
  - *Why*: Guarantees predictable, explainable, instant expert rankings that can be independently unit-tested and reused across the workspace UI and Forge workflows.
  - *Alternatives Considered*: Using an LLM call for every ExpertConnect search (introduces latency, cost, and non-deterministic ordering).

- **Decision 4: Dual-Theme Split with Direct Workspace Entry**
  - *Chosen Approach*: Scope the Midnight Indigo dark showcase strictly to the landing experience while launching the 3-panel workspace in Light mode (preserving the user's dark-mode toggle inside the workspace) and supporting `?autostart=1` to open directly into the workspace.
  - *Why*: Maximizes visual drama for the 3D showcase while preserving daylight readability inside the dense 3-panel collaboration workspace.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                         CampusPilot AI App Shell                           │
│   View State: Landing Showcase <-> 3-Panel Workspace (?autostart=1)        │
│   Theme State: Dark 3D Showcase | Light/Dark Workspace Toggle              │
├────────────────────────────────────────┬───────────────────────────────────┤
│  3D Animated Landing Website (Dark)    │  3-Panel Workspace (Light/Dark)   │
│  ┌──────────────────────────────────┐  │  ┌─────────────────────────────┐  │
│  │ 3-Zone Top Bar                   │  │  │ Left Navigation Sidebar     │  │
│  │ Wordmark | Nav | Launch Workspace│  │  │ Modules, Overview, Theme    │  │
│  ├──────────────────────────────────┤  │  ├─────────────────────────────┤  │
│  │ Split Hero + Three.js 3D Core    │  │  │ Center Workspace & Modules  │  │
│  │  • Procedural Multi-Part Group   │  │  │  • Issue Intelligence       │  │
│  │  • RoomEnvironment PBR + Lights  │  │  │  • ExpertConnect Workbench ─┼──┼──┐
│  │  • Software-GL Adaptive Pacing   │  │  │  • Decision Memory          │  │  │
│  │  • Collapsible Node Focus Dock   │  │  │  • ContextBridge / Knowledge│  │  │
│  ├──────────────────────────────────┤  │  ├─────────────────────────────┤  │  │
│  │ Animated Showcase Sections       │  │  │ Right Context Panel         │  │  │
│  │  • 6 Modules Bento Grid          │  │  │ Related Jira, Confluence,   │  │  │
│  │  • 8-Step Intelligence Cycle     │  │  │ Decisions & Pending Tasks   │  │  │
│  │  • Software & Business Teams     │  │  └─────────────────────────────┘  │  │
│  │  • Atlassian Ecosystem Strip     │  │                                   │  │
│  └──────────────────────────────────┘  │                                   │  │
├────────────────────────────────────────┴───────────────────────────────────┤  │
│               Global Floating Atlassian Rovo AI Assistant                  │  │
│  Persistent Launcher ──▶ Slide-Over Drawer (Quick Skills + Live Chat +     │  │
│                          Citations + Human Confirmation Guardrails)        │  │
└───────────────────┬────────────────────────────────────────────┬───────────┘  │
                    │ Context-Aware Prompting                    │              │
                    ▼                                            ▼              ▼
┌─────────────────────────────────────────┐    ┌─────────────────────────────────┐
│    Express Server & Gemini API Layer    │    │    Pure Intelligence Engine     │
│  • POST /api/assistant (Gemini Server)  │    │  • rankExpertsForTopic()        │
│  • POST /api/forge/issue-intelligence   │    │    (JiraIssue + KnowledgeDoc    │
│  • POST /api/forge/expert-connect       │    │     frequency scoring ->        │
│  • Grounded in Jira/Confluence Context  │    │     ranked ColleagueExpert[])   │
└─────────────────────────────────────────┘    │  • Issue Similarity & Duplicate │
                                               │    Matching + Unit Test Suite   │
                                               └─────────────────────────────────┘
```

### Data Model & State

- **Core Domain Entities**:
  - `JiraIssue`: Ticket key, title, description, status (`Resolved`, `In Progress`, `Open`), assignee, reporter, project, labels, resolution summary, and linked Confluence IDs.
  - `KnowledgeDocument`: Confluence page ID, space, title, author, summary, tags, and updated timestamp.
  - `ColleagueExpert`: Colleague identity, role, department, expertise areas, `resolvedRelatedTickets`, `authoredDocs`, `relevantProjects`, and contextual collaboration summary — dynamically updated and ranked by `rankExpertsForTopic`.
- **UI & Session State**:
  - `activeView`: `'landing' | 'workspace'` (defaults to `'landing'`, or `'workspace'` when `?autostart=1` is present).
  - `workspaceTheme`: `'light' | 'dark'` (defaults to `'light'` when entering the workspace, togglable anytime).
  - `rovoDrawerOpen` & `rovoMessages`: Global floating drawer visibility, conversation history, active Rovo skill preset, loading state, and error recovery state.
  - `focused3DNode`: Active satellite module inspected on the 3D Organizational Intelligence Core (`'all' | 'jira' | 'confluence' | 'experts' | 'decisions' | 'handover'`).
  - `expertTopicQuery`: Live search input driving `rankExpertsForTopic` in the ExpertConnect workbench.

### Interactive Component & State Mapping

- **Top Bar & Launch Controls**: Clicking nav links smoothly scrolls to `#modules`, `#workflow`, `#teams`, or `#ecosystem`; clicking **Launch Workspace** sets `activeView = 'workspace'` and initializes the workspace in Light mode; clicking **Overview** inside the workspace returns smoothly to `activeView = 'landing'`.
- **Three.js 3D Intelligence Core**: Mounts into an isolated canvas container with clean resize handling and full WebGL resource disposal on unmount. Dragging orbits the sculpture; selecting any module in the collapsible bottom focus dock smoothly moves the camera focus and highlights the corresponding satellite node and caption. Handles WebGL context loss by rendering an interactive fallback visual.
- **Floating Rovo AI Assistant Drawer**: Opening from the floating button (or hero **Ask Rovo AI** CTA) displays context-aware quick Rovo actions. Submitting a prompt validates non-empty input, shows a loading state, calls `POST /api/assistant` with current active module/ticket context, renders live responses with clickable Jira/Confluence citations (which can jump straight into the workspace), and shows a clear retryable error notice on failure.
- **ExpertConnect Workbench (`rankExpertsForTopic`)**: Typing a topic or clicking a topic preset calls `rankExpertsForTopic(topic, issues, docs, experts)` synchronously, updating the ranked `ColleagueExpert[]` list with transparent contribution counts (resolved tickets, active/reported tickets, authored Confluence guides) and empty-state guidance when no contributors match an unrelated query. Clicking **Ask for Advice** opens a direct contextual thread without modifying ticket assignment.
