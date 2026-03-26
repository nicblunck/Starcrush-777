# Starcrush 777 - Agent Implementation Rules (Web)

Platform:
- TypeScript
- Babylon.js
- React
- Zustand
- Browser storage only (no backend in v1)

This file defines coding rules for contributors and AI agents.  
Implement only MVS scope unless explicitly told to expand.

---

## 1. Scope Guardrails
- Do not reintroduce Godot engine assets or scene workflows.
- Do not add backend services, auth, multiplayer, or cloud persistence.
- Do not add features outside the locked MVS without explicit approval.

---

## 2. Project Layout
Use and preserve this structure:
- `src/core` deterministic gameplay logic, no Babylon/React dependencies
- `src/game` Babylon runtime, scene setup, render/sim loop, collisions
- `src/store` app flow and persistence
- `src/components` React screens and HUD

Avoid placing new gameplay logic directly in React components.

---

## 3. Gameplay Contracts (Locked)

### 3.1 Lanes
- Six fixed lanes with indices:
  - 0 TL
  - 1 TR
  - 2 ML
  - 3 MR
  - 4 BL
  - 5 BR
- Hazards and pickups spawn only on those lane anchors.
- Player supports any-lane to any-lane switching.

### 3.2 Forward Motion
- Player stays near camera center.
- World items move toward player along Z to simulate travel.

### 3.3 Switch Behavior
- Default switch duration near 250ms.
- Mid-switch retargeting must immediately redirect.
- Maintain lean visual feedback during switching.

### 3.4 Damage Model
- Enemy damages health.
- Obstacle damages durability and removes starlings.
- Health <= 0 fails run.
- Durability <= 0 applies severe slow (run still continues).
- Use temporary invulnerability frames after hazard hit.

### 3.5 Dialogue
- Trigger only on successful run.
- Minimum 2 nodes in MVS.
- Exactly 3 choices per node.
- Choices update relationship label state.

---

## 4. Determinism Rules
- Spawn schedule must be deterministic from seed + contract config.
- Use seeded RNG for all scheduled spawn decisions.
- Keep random generation logic in `src/core`.
- Do not use `Math.random()` inside deterministic generation paths.

---

## 5. Input Rules
- Keyboard defaults:
  - Q/W/A/S/Z/X for lanes 0..5
  - Arrow keys for row/side helpers
- Touch:
  - six lane actions available from on-screen controls
- Keep input mapping centralized and explicit.

---

## 6. Performance Rules (Mobile 60fps)
- Use fixed-step simulation (60 Hz) and separate rendering.
- Avoid per-frame allocations in hot loops.
- Prefer reusing meshes/instances for repeated objects.
- Keep lighting simple for v1 (no heavy post effects).
- Profile before adding visual complexity.

---

## 7. State + Persistence
- Global game flow lives in Zustand store.
- Persist only relationship data in localStorage for MVS.
- Keep run-time transient state in memory only.

---

## 8. Required MVS Behaviors
- Contract select starts run with generated seed.
- Seeded run generation produces varied schedules.
- Player can complete run by reaching target distance.
- Player can fail run from health depletion.
- Success goes to dialogue, then results.
- Fail goes directly to results.
- Results show time, starlings, grade, and restart/menu actions.

---

## 9. Coding Standards
- Keep modules small and purpose-specific.
- Prefer pure functions for core logic.
- Keep rendering concerns out of `src/core`.
- Keep UI concerns out of `src/game`.
- Add concise comments only where behavior is not obvious.

---

## 10. Change Management
- Before expanding scope, update:
  - `starcrush_777_web_game_design_spec.md`
  - `agents.md`
- Any new feature should include explicit acceptance criteria in spec first.

---

Default directive: ship deterministic MVS first, then expand in controlled increments.
