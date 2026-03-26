# STARCRUSH 777 — Codex Build Spec (Godot 4.x)

**Purpose:** single source of truth for Codex implementation. Keep behavior deterministic. Tune values later.

---

## A. High Concept
- 3D third-person runner.
- Player is **Agent 777**, a space delivery rider.
- Each run ends with a **door delivery + visual-novel dialogue** (3 choices always) that changes a visible relationship label.

---

## B. Core Loop
1. **Select Contract** (shows recipient, package size/weight, value, distance, difficulty label).
2. **Run**: lane-based runner to reach target distance.
3. **On success**: door scene → **Dialogue** (4–5 choice nodes).
4. **End screen**: reveal grade (S–Fail) and rewards.
5. Return to contract selection.

**Alpha scope:** only contract selection + run + dialogue + end screen.
(Backlog: hub music/calls/mod attachment.)

---

## C. Runner Geometry + Lanes
### C1. Camera (Locked)
- Camera is **locked to the screen center**.
- Camera does **not** follow the player.
- Player remains near screen center and shifts between the 6 lane positions.
- Forward motion is simulated by moving level items/segments **toward the camera/player**.

## C2. Lane layout (Locked) (Locked)
6 discrete lanes arranged as a hex pattern (2 top, 2 mid, 2 bottom).

**Lane indices (locked):**
- 0 Top-Left
- 1 Top-Right
- 2 Mid-Left
- 3 Mid-Right
- 4 Bottom-Left
- 5 Bottom-Right

**Rule:** all pickups and hazards spawn on lanes only.

---

## D. Inputs (Keyboard + Controller + Touch)
All inputs must route to lane actions: `lane_0`…`lane_5`.

### D1. Keyboard default
- lane_0=Q, lane_1=W, lane_2=A, lane_3=S, lane_4=Z, lane_5=X

### D2. Controller
- Left stick selects one of 6 sectors → triggers lane action (edge-triggered; no spam).

### D3. Touch
- 6 invisible tap zones mapped to lanes.

---

## E. Movement + Lane Switching
### E1. Forward motion (Locked)
- Player/camera are fixed relative to the screen.
- The illusion of forward travel is created by moving spawned items/segments **toward the player/camera** along the forward axis.
- Run completes by reaching contract-defined **target distance**.
- Typical run duration: **60–180 seconds**.

## E2. Lane switching
- Player can switch **from any lane to any lane**.
- Switch feels like driving: continuous, no cooldown.
- Switch time target: **200–300ms** (tunable).
- Player may **retarget mid-switch**; movement redirects immediately.

### E3. Collision rule (Locked)
- Player has a hitbox; if it overlaps an object hitbox, collision applies **even mid-switch**.
- Objects are lane-locked, but the player travels continuously between lane positions during a switch.

---

## F. Speed Model (Locked)
There is **one effective forward speed value** at all times.
No “top speed.”

Speed is influenced by:
- Contract base speed
- Package weight penalty (reduces speed)
- Bike durability effects / damage penalties
- Boosts / run items
- Permanent mods (post-alpha)

Repair restores bike and **restores speed toward normal**.

---

## G. Pickups
Currency is **Starlings** (star-shaped coins).

**Pickup types (alpha):**
1. **Starling**: +run_starlings
2. **Mod Item**: either a run item OR a permanent mod part (per-item flag)
3. **Repair**: restores bike durability (up to max)
4. **Health**: restores player health (up to max)
5. **Overshield**: **1-hit shield** (consumes on next hit)

**Dynamic spawn rule (locked):**
- Health pickups spawn more as health decreases.
- Higher difficulty reduces sustain pickup availability.

---

## H. Hazards + Damage
Two damage channels (locked):

1) **Enemies → Player Health**
- Health <= 0 → run fails immediately.

2) **Obstacles → Bike Durability**
- On hit:
  - reduce bike durability
  - knock off Starlings (subtract; not recoverable; play knock-off animation)
  - apply speed penalty

**Bike durability <= 0 (locked):** run continues but enters severe slow state until repaired.

### H1. Hazard behaviors
- Static
- Pattern lane-switching
- Seeking (targets player current lane)
- Teleport (must telegraph destination before appearing)

### H2. Telegraphing (locked)
- Lane-switch hazards animate toward new lane.
- Teleports show effect/animation at destination lane before moving.

### H3. Post-hit behavior
- Per-hazard: breakable hazards can shatter; heavy hazards persist.

### H4. I-frames (locked)
- After taking damage, player gains invulnerability for a tunable duration.

---

## I. Regeneration
- **Health:** slow passive regen with delay after being hit (values tuned later).
- **Bike durability:** no passive regen; only Repair pickup (and later mods).

---

## J. Contracts (Run Selection)
Contracts are the player-facing “run config.”
Contract UI should show:
- Recipient (character)
- Package size (weight penalty)
- Value
- Distance (target)
- Difficulty label (Very Easy…Very Hard) — tuned later

Contracts influence:
- target distance
- base speed
- package weight modifier
- spawn densities and pattern pools

Runs are normally **random-seeded**.
(Optional later: fixed seeds for story events.)

---

## K. Procedural Run Generation (Alpha)
Goal: generate a lane-locked spawn schedule from authored patterns.

**Determinism requirement:** same seed + contract + progression scaling → same run.

Generator outputs:
- target_distance
- base speed + speed curve hooks
- spawn schedule of pickups/hazards

Patterns are distance-stepped (recommended) and tagged by difficulty.

---

## L. Scoring + Grade (End-of-run reveal)
Grade shown **only at end**.

**Principles (locked):**
- Time is primary.
- Starlings secondary.
- No direct damage penalty (damage already affects speed/failure).
- **S-tier is near-perfect play** (strong time + strong starlings).

**Grades:** S / A / B / C / D / Fail

Tuning (later): time curve, thresholds.

---

## M. Delivery Dialogue (Visual Novel)
Triggered **only on successful delivery**.

Flow:
- Stop bike at door → knock → door opens → dialogue.
- 4–5 interaction nodes per delivery (alpha).
- Each node shows exactly **3** player choices.

Relationship:
- Character has persistent score/state.
- Display to player as state label:
  - Hate / Dislike / Indifferent / Like / Love
- Choice effects are **character-specific** (personality preferences).

No dialogue on run failure.

---

## N. Godot Implementation Skeleton
### N1. Key Scenes
- `Scene_RunSelect`
- `Scene_Run`
- `Scene_DeliveryDialogue`
- `Scene_RunResults`

### N2. Autoloads (minimal)
- `GameState` (current contract, seed, relationships, currencies)
- `SaveManager` (stub ok in alpha)

### N3. Data Resources
- `DeliveryContractResource`
- `SpawnPatternResource`
- `CharacterResource`
- `DialogueNodeResource`

### N4. Core Scripts (suggested)
- `RunSelect_Controller.gd`
- `Run_Controller.gd` (orchestrates run state)
- `Lane_PlayerMover.gd`
- `Spawner.gd`
- `PlayerStats.gd`
- `DamageResolver.gd`
- `Run_Grader.gd`
- `Dialogue_Controller.gd`

### N5. Godot architecture guidance
Prefer modular scenes, signals, and limited Autoload usage, per Godot best practices. ([docs.godotengine.org](https://docs.godotengine.org/en/stable/tutorials/best_practices/index.html?utm_source=chatgpt.com))

---

## O. Tunables (Deferred until playable)
- Difficulty formula mapping → label
- i-frame duration
- health regen delay/rate
- speed penalty magnitudes
- grade thresholds and time curve
- overshield stacking behavior

---

# P. Feature List (Alpha Scope)

(See below for the true Minimum Vertical Slice used for initial development.)

---

# S. Minimum Vertical Slice (MVS) — Initial Development Target

**Goal:** simplest playable version that proves the core loop with randomness: contract → lane runner with hazards + pickups → success delivery → short dialogue → results.

**Locked MVS decisions (from Nic):**
- Include **enemies + health**.
- Runs use **random seeds** (procedural generation is core even in MVS).
- Constant base speed (no ramp curve yet), but speed changes via damage/penalties.
- Bike durability system included.
- Dialogue is a short multi-step exchange (2 nodes minimum).
- Results screen is minimal.
- Visuals are greybox.
- Include lane-switch lean animation.
- Failure handling is immediate restart.
- Contract selection uses 1 contract card UI.
- Enemy type in MVS is **static lane blocker**.
- Default i-frames placeholder: **1.0s**.
- Health regeneration is **enabled** (slow + delay).
- Repair pickup is **included** in MVS.

---

## S1. Included Features (Must-Have)

### 1) Contract Selection (Single Card)
- One contract presented as a card UI.
- Shows: recipient name, package size, value, distance, difficulty label.
- Confirm starts run and generates a random seed.

### 2) Random Seed Run Generation (Minimal)
- On run start, generate `current_seed`.
- Use seeded RNG to place spawns.
- Minimal generator: repeated step loop over distance:
  - choose lane
  - choose spawn type by weights

Spawn types in MVS:
- Starling
- Obstacle
- Enemy (static lane blocker)
- Health pickup
- Repair pickup

(Repair pickup optional for MVS; recommended include if bike durability can hit 0 too easily.)

### 3) Runner Core
- 3D third-person camera behind Agent 777.
- 6-lane hex layout.
- Target distance success condition.

### 4) Lane Switching + Lean
- any-to-any lane switching.
- ~250ms switch time.
- mid-switch retarget.
- Lean animation during lane switch (simple rotation/tilt on model).

### 5) Hazards + Damage
- **Enemy** (lane-locked): damages health.
- **Obstacle** (lane-locked): damages bike durability, knocks off starlings, reduces speed.
- Health <= 0 ends run (fail).
- Durability <= 0 triggers severe slow state.
- I-frames after hit (value TBD).

### 6) Pickups
- Starlings (currency counter).
- Health pickup (restore health up to max).

### 7) Dialogue (2 Nodes Minimum)
- Door stop + knock.
- 2 dialogue nodes minimum.
- Each node has exactly 3 choices.
- Relationship label updates and is shown.

### 8) Results + Restart
- End screen shows: time, starlings, grade.
- Grade revealed only at end.
- Fail flow: immediate restart button.

---

## S2. Explicitly Excluded (For MVS)
- Multiple contracts / galaxy map
- Mod items, overshield
- Repair items (optional; include only if needed)
- Multiple hazard behaviors (seeking/pattern/teleport) beyond basic static enemy + obstacle
- Hub features
- Save/load
- Advanced scoring breakdown

---

## S3. Implementation Notes (Godot)

### Scenes
- `Scene_RunSelect` (single contract card)
- `Scene_Run`
- `Scene_DeliveryDialogue`
- `Scene_RunResults`

### Core Scripts
- `RunSelect_Controller.gd`
- `Run_Controller.gd`
- `Run_Generator.gd` (minimal seeded spawner)
- `Lane_PlayerMover.gd` (switch + lean)
- `PlayerStats.gd` (health, durability, speed multipliers)
- `DamageResolver.gd`
- `Run_Grader.gd` (placeholder tuning)
- `Dialogue_Controller.gd`
- `RunResults_Controller.gd`

---

## S4. Done Criteria (MVS Acceptance)
- Player can start a run via contract card.
- Run content varies per seed.
- Player can lane-switch with lean feedback.
- Player can collect starlings and health.
- Player can be damaged by enemy/obstacle.
- Player can fail from health = 0.
- Player can succeed by reaching target distance.
- On success, dialogue triggers (2 nodes, 3 choices each) and relationship label updates.
- Results screen shows time/starlings/grade and allows restart.

---

# Q. Post-Alpha Backlog

## Q1. Hub Expansion
- Fully explorable apartment hub
- Music player (soundtrack unlocks)
- Calling characters (new dialogue branches)
- Character texting system
- Voicemail/message fallback if no new dialogue
- Visual customization of apartment

## Q2. Bike Mod System (Meta Progression)
- Attach mod parts to bike
- Visual mesh swapping
- Stat modification system (speed, durability, regen, etc.)
- Mod rarity tiers
- Mod inventory UI

## Q3. Run Modifiers / Roguelike Depth
- Mid-run item drafting system
- Rare run events (anomalies, bosses, delivery interruptions)
- Environmental biome variation
- Dynamic difficulty scaling per run segment

## Q4. Enemy Expansion
- Boss-type hazards
- Multi-lane spanning hazards
- Shielded enemies
- Enemies that drop rewards

## Q5. Dialogue & Relationship Depth
- Relationship-gated dialogue branches
- Branch reconvergence logic
- Long-term relationship arcs
- Date events / special delivery arcs
- Character-specific story seeds (fixed-run seeds)

## Q6. Scoring & Competition
- Leaderboards (per contract / daily seed)
- Replay ghost system
- Detailed stat breakdown on results screen

## Q7. Contracts & World Map
- Galaxy map with travel animation
- Distance-from-home visual indicator
- Unlockable sectors
- Faction-based contract types

## Q8. Economy Expansion
- Starling spending in hub
- Cosmetic purchases
- Contract reroll system
- Insurance system (reduce starling loss on hit)

## Q9. Audio & Presentation
- Dynamic music layering based on speed
- Hazard proximity audio cues
- Full UI polish pass (Y2K aesthetic refinement)
- Character voice snippets

---

# R. Long-Term Stretch Ideas
- Cooperative or asynchronous competitive mode
- Endless mode (no target distance)
- Story campaign structure with chapters
- Seasonal contracts
- Mobile-first UX pass

---

Codex should implement **S (MVS)** first, then expand toward **P (Alpha Scope)** incrementally.

