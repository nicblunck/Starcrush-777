{\rtf1\ansi\ansicpg1252\cocoartf2868
\cocoatextscaling0\cocoaplatform0{\fonttbl\f0\fswiss\fcharset0 Helvetica;}
{\colortbl;\red255\green255\blue255;}
{\*\expandedcolortbl;;}
\paperw11900\paperh16840\margl1440\margr1440\vieww11520\viewh8400\viewkind0
\pard\tx720\tx1440\tx2160\tx2880\tx3600\tx4320\tx5040\tx5760\tx6480\tx7200\tx7920\tx8640\pardirnatural\partightenfactor0

\f0\fs24 \cf0 # Starcrush 777 \'97 Codex Project Guidelines\
\
Engine: Godot 4.x  \
Language: GDScript  \
Architecture: Scene-first, modular scripts, signal-driven transitions  \
\
This document defines the implementation rules for the Minimum Vertical Slice (MVS).\
Codex must implement ONLY the MVS unless explicitly instructed to expand scope.\
\
---\
\
# 1. Project Structure\
\
Use this folder layout:\
\
res://\
  scenes/\
    run_select/\
    run/\
    dialogue/\
    results/\
  scripts/\
    run_select/\
    run/\
    dialogue/\
    results/\
  data/\
    contracts/\
    patterns/\
    characters/\
    dialogue/\
  autoload/\
  assets/\
\
Do not place logic scripts in the project root.\
\
---\
\
# 2. Input Map (Required)\
\
Define these Input Map actions:\
\
lane_0\
lane_1\
lane_2\
lane_3\
lane_4\
lane_5\
confirm\
cancel\
pause\
\
Keyboard defaults:\
lane_0 = Q\
lane_1 = W\
lane_2 = A\
lane_3 = S\
lane_4 = Z\
lane_5 = X\
\
Controller:\
Left stick selects one of 6 directional sectors and triggers a lane action.\
\
Touch:\
6 invisible tap zones mapped to lane_0\'96lane_5.\
\
All gameplay logic must use Input actions (never hardcoded keys).\
\
---\
\
# 3. Core Scenes\
\
The following scenes must exist:\
\
scenes/run_select/Scene_RunSelect.tscn  \
scenes/run/Scene_Run.tscn  \
scenes/dialogue/Scene_DeliveryDialogue.tscn  \
scenes/results/Scene_RunResults.tscn  \
\
The game must start at Scene_RunSelect.\
\
---\
\
# 4. Autoloads\
\
Add via Project Settings \uc0\u8594  Autoload:\
\
GameState.gd (singleton)\
SaveManager.gd (optional stub)\
\
GameState stores:\
- current_contract\
- current_seed\
- run results\
- relationship dictionary\
\
---\
\
# 5. Camera & Movement Model (Locked)\
\
## Camera\
\
- Camera is locked to the center of the screen.\
- Camera does NOT follow the player.\
- Camera position is fixed.\
\
## Forward Motion\
\
- Player and camera remain fixed in world space.\
- Forward motion is simulated by moving hazards, pickups, and segments toward the player/camera.\
- Distance traveled is simulated and increases over time based on effective speed.\
\
---\
\
# 6. Lane System (Locked)\
\
6 discrete lanes arranged in a hex layout:\
\
0 = Top-Left  \
1 = Top-Right  \
2 = Mid-Left  \
3 = Mid-Right  \
4 = Bottom-Left  \
5 = Bottom-Right  \
\
Rules:\
- Player can move from any lane to any lane.\
- All hazards and pickups spawn only on lanes.\
- Lane switch duration ~250ms (exported variable).\
- Mid-switch retargeting must immediately redirect.\
- Lean animation applied during lane switching (simple tilt).\
\
Collision:\
- Player has a hitbox.\
- Collision applies even mid-switch if hitboxes overlap.\
- I-frame duration default = 1.0s (exported).\
\
---\
\
# 7. Speed Model (Locked)\
\
There is ONE effective forward speed value.\
\
Speed is influenced by:\
- Contract base speed\
- Package weight penalty\
- Bike durability penalties\
- Repair restoration\
\
There is no top speed system.\
\
---\
\
# 8. Damage Systems\
\
Two independent channels:\
\
## Enemy \uc0\u8594  Player Health\
- Reduces player_health.\
- player_health <= 0 ends run immediately.\
\
## Obstacle \uc0\u8594  Bike Durability\
- Reduces bike_durability.\
- Subtracts starlings (not recoverable).\
- Applies speed penalty.\
\
If bike_durability <= 0:\
- Run continues.\
- Severe slow state until repaired.\
\
Health:\
- Passive regeneration with delay after taking damage.\
\
Durability:\
- No passive regeneration.\
\
---\
\
# 9. Pickups (MVS Only)\
\
Starling  \
Health  \
Repair  \
\
Overshield, mods, and advanced pickups are post-MVS.\
\
---\
\
# 10. Procedural Generation (MVS)\
\
- Each run generates a random seed.\
- Seed stored in GameState.\
- Run must be deterministic given seed.\
- Contract defines target distance.\
- Spawn lane-locked items up to that distance.\
- Use weighted random selection (exported weights).\
\
Spawn types in MVS:\
- Starling\
- Enemy (static lane blocker)\
- Obstacle (static)\
- Health pickup\
- Repair pickup\
\
---\
\
# 11. Scoring & Results\
\
Score is revealed only at end of run.\
\
Score factors:\
1) Time (primary)\
2) Starlings (secondary)\
\
No direct penalty for damage.\
\
Grades:\
S / A / B / C / D / Fail\
\
S tier requires near-perfect execution.\
\
Threshold values must be exported for tuning.\
\
---\
\
# 12. Dialogue (MVS)\
\
Triggered only on successful delivery.\
\
Flow:\
- Stop\
- Dialogue UI\
- Minimum 2 dialogue nodes\
- Exactly 3 choices per node\
\
Relationship states:\
Hate\
Dislike\
Indifferent\
Like\
Love\
\
Relationship persists in GameState.\
\
---\
\
# 13. Signals\
\
Use signals for transitions:\
\
run_completed\
run_failed\
dialogue_completed\
\
Avoid monolithic scripts.\
Use modular, scene-owned logic.\
\
---\
\
# 14. Required Scripts (Minimum)\
\
autoload/GameState.gd\
\
scenes/run_select/RunSelect_Controller.gd\
\
scenes/run/Run_Controller.gd\
scenes/run/Lane_PlayerMover.gd\
scenes/run/Run_Generator.gd\
scenes/run/PlayerStats.gd\
scenes/run/DamageResolver.gd\
scenes/run/Run_Grader.gd\
\
scenes/dialogue/Dialogue_Controller.gd\
\
scenes/results/RunResults_Controller.gd\
\
Helper scripts may be added if needed.\
\
---\
\
# 15. MVS Done Criteria\
\
The build is acceptable when:\
\
- Player can start a run from contract card.\
- Run uses a random seed.\
- Player moves between 6 lanes with lean animation.\
- Hazards damage correctly.\
- Health regeneration works.\
- Repair restores durability and speed.\
- Reaching target distance triggers dialogue.\
- Dialogue shows 3 choices per node.\
- Results screen shows time, starlings, and grade.\
- Restart works.\
\
---\
\
Codex must implement only this MVS unless explicitly instructed to expand scope.}