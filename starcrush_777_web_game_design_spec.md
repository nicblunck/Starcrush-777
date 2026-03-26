# STARCRUSH 777 - Web Build Spec (TypeScript + Babylon.js)

Purpose: single source of truth for the web-native codebase.  
This replaces the legacy Godot implementation spec.

Platform lock:
- Runtime: Web browser only
- Rendering: Babylon.js
- UI: React
- State: Zustand
- Persistence: localStorage only (no backend for v1)

---

## A. High Concept
- 3D third-person lane runner.
- Player is Agent 777, a space delivery rider.
- Loop: contract selection -> seeded run -> delivery dialogue -> results.
- Dialogue always offers exactly 3 choices and updates a visible relationship label.

---

## B. Core Loop
1. Contract Select screen shows recipient, package size/weight, value, distance, and difficulty.
2. Run screen plays the seeded lane-runner until success/fail.
3. On success, Delivery Dialogue screen appears.
4. Results screen reveals grade and run metrics.
5. Return to contract select or restart run.

---

## C. Locked Gameplay Rules

### C1. Camera + Forward Motion
- Camera is fixed and centered on play space.
- Player remains near center and moves across six lane anchors.
- Forward travel is simulated by moving spawned items toward player/camera along Z.

### C2. Lane Layout (Locked)
Lane indices:
- 0 Top-Left
- 1 Top-Right
- 2 Mid-Left
- 3 Mid-Right
- 4 Bottom-Left
- 5 Bottom-Right

Rules:
- All hazards and pickups are lane-locked.
- Player can switch from any lane to any lane.
- Mid-switch retargeting is immediate.
- Lane switch target: 200-300ms (default 250ms).
- Lean feedback appears during switching.

### C3. Collision Rule (Locked)
- Collision applies even while player is mid-switch.
- Hazards and pickups resolve on overlap with player hit volume.

### C4. Speed Model (Locked)
- One effective forward speed value at all times.
- Influencers:
  - Contract base speed
  - Package weight penalty
  - Durability-based penalties
  - Repair recovery
- No top-speed mechanic in v1.

---

## D. Damage, Regen, and Pickups

### D1. Damage Channels (Locked)
1. Enemy -> Health
- Health <= 0 fails run immediately.

2. Obstacle -> Bike Durability
- Durability loss
- Starling loss
- Speed reduction
- Durability <= 0 triggers severe slow state until repaired

### D2. Regen Rules
- Health has delayed passive regeneration.
- Durability has no passive regen.

### D3. MVS Pickup Set
- Starling
- Health
- Repair

---

## E. Procedural Generation (Seeded)
- Every run gets a random 32-bit seed.
- Same seed + same contract settings => same spawn schedule.
- MVS scheduler steps over distance and chooses:
  - lane
  - spawn type by weighted random

MVS spawn types:
- Starling
- Enemy (static lane blocker)
- Obstacle (static)
- Health
- Repair

---

## F. Scoring + Grade
- Grade is shown only at end-of-run.
- Principles:
  - Time is primary
  - Starlings are secondary
  - No direct damage penalty term (damage already affects fail/speed)
- Grades: S / A / B / C / D / Fail

---

## G. Dialogue + Relationship
- Triggered only on successful delivery.
- MVS requires at least 2 dialogue nodes.
- Each node must have exactly 3 choices.
- Choices apply recipient-specific relationship delta.
- Relationship labels:
  - Hate / Dislike / Indifferent / Like / Love
- Relationship state is persisted locally in browser storage.

---

## H. Technical Architecture (Web)

### H1. Source Structure
- `src/core`: engine-agnostic gameplay logic
- `src/game`: Babylon runtime and render/sim loop
- `src/store`: app/session state and persistence
- `src/components`: React screens and overlays

### H2. Data + State
- Contract and tuning data are JSON/TS constants in v1.
- No backend integration in v1.
- Persist relationships only.

### H3. Runtime Model
- Fixed simulation step: 60 Hz.
- Render decoupled from simulation step.
- Determinism prioritized for run generation and logic updates.

---

## I. Performance Targets (Mobile First)
- Goal: stable 60fps on modern mobile hardware.
- Core constraints for MVS:
  - no heavy post-processing
  - no real-time shadows in gameplay loop
  - reusable meshes/instances for repeated items
  - avoid per-frame allocations in hot paths
  - cap visible active entities and clean far-behind objects

---

## J. Minimum Vertical Slice (MVS) Scope
Must include:
- single contract card
- seeded run generation
- six-lane switching with lean
- enemy + obstacle damage model
- health regen and repair behavior
- starling/health/repair pickups
- success by distance, fail by health
- dialogue (2 nodes minimum, 3 choices each)
- results with time/starlings/grade
- restart and return-to-menu flows

Must exclude:
- backend services
- multi-contract map systems
- mod inventory/equipment systems
- advanced hazard AI behaviors
- hub apartment features

---

## K. Acceptance Criteria
- Run starts from contract select.
- Different seeds produce varied runs.
- Same seed reproduces same schedule.
- Lane switching supports immediate retarget and visible lean.
- Enemy and obstacle damage channels are distinct and correct.
- Health fail condition and target-distance success condition work.
- Dialogue appears only on successful runs.
- Relationship label updates after dialogue choices.
- Results screen displays time, starlings, and grade.

---

Build this MVS first, then expand incrementally.
