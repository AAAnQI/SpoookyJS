# SP4c — Mühle (Nine Men's Morris) — Design

**Status:** approved (design) · 2026-12-26
**Part of:** the AngularJS → Angular 22 rebuild of SpoookyJS. 8th game in the rebuild.

## Scope decision

The original rebuild plan bundled SP4c as "mill + backgammon". These are two independent games with completely different interaction models and board renderings (mill = graph board + 3 phases + mill-capture; backgammon = dice + off-board bear-off areas + stacking + bar re-entry). Per the brainstorming process this was decomposed:

- **SP4c = Mühle / Nine Men's Morris** (this spec).
- **SP4d = Backgammon** (separate later sub-project — the hardest game, best done last).

## Goal

Add **Mühle (Nine Men's Morris)** as a playable game: a 24-node graph board, the three-phase flow (placing → moving → "flying" at ≤3 stones), and mill-closing → remove an opponent stone. Human (White) starts against the AI (Black). The engine is **not** modified.

## Feasibility (explored, confirmed)

- **Engine: zero changes needed.** Every required piece is already present in the ported TS engine (`spoooky-core`): atoms `Player Has Entities On Nearby Connected Fields After Last Move`, `Non-associated Opponent Entities`, `All players have placed their entities on the game board`, `Game Mode Is Not`, `Player Has No Placeable Entities`, `Player Owns > n Entities`, `Player Owns n Entities`, `Player Has Number Of Entities`; move types `By Connected Field IDs` and `Jump To Free Field`; grid-graph methods `connectCells`, `enumerateFieldIDsByClass`, `setCellConnections`; and `FREE CAPTURE` mode with `getEntityMovesFreeCapture`.
- **Blueprint** `src/js/blueprints/ninemensmorris.js` (67 lines): `white`/`black` entities, `mode:"PLACE"` / `placeTo:"ANY"`, a `By Connected Field IDs` move (condition: owner has > 3 entities) and a `Jump To Free Field` move (condition: owner has exactly 3 — the flying phase). Standard verbatim-lift candidate.
- **Assets exist**: `src/games/ninemensmorris/assets/{white.png,black.png}` and `agentmemory_1.json`.
- **Three phases are engine/blueprint-driven** — no app logic. Flying (jump when ≤3) is entirely in the blueprint's `Jump To Free Field` move.

## The board (the one real design challenge)

The mill board is a **graph**, not a plain grid. `game.js` builds a 13×13 `setupGridWorld` where only the 24 `dot` cells are playable nodes; the rest are `horizontalLine`/`verticalLine` cells (drawn with CSS `:before` pseudo-elements) or blank `gridCellWhite disabled` spacers. `enumerateFieldIDsByClass("dot")` assigns field IDs 1–24 to the dots, and `connectCells({...})` wires the adjacency graph the moves use.

**Decision: port the old CSS into the existing grid-based board component** (rather than build a custom SVG board).
- The engine already emits the 13×13 grid with `baseClass` tokens `dot`, `horizontalLine`, `verticalLine`, `disabled`, `gridCellWhite`.
- The board component renders those tokens generically as CSS classes, and `board.scss` gets the ~40 lines of ported CSS (the dot circle; the line segments via `:before`).
- Cells whose `baseClass` contains `disabled` are **inert**: no pointer, and `onCellClick` does nothing for them (only `dot` cells are playable).
- The board is 13×13 (square → existing `aspect-ratio: 1/1` logic; no non-square work).
- Rationale: verbatim-aligned, low risk, reuses the one board component, no divergence. Pixel-level fidelity of the scaled responsive board is an implementation detail, verified visually in the browser.

## Highlights (all already supported — no new highlight work)

- **Placing:** empty dots are **not** highlighted — engine marks free cells `move_place`, which maps to `''` for non-`movesThenPlaces` games (same as TicTacToe/Gomoku). The player clicks any empty dot to place. Mill does **not** set `movesThenPlaces`.
- **Moving:** selecting a stone highlights connected empty dots as `move_standard` → `.target`.
- **FREE CAPTURE (mill closed):** removable opponent stones highlight as `move_goal` → `.capture`.

## Status hint — generalize to `modeHints`

Mill closing a mill switches the engine to `FREE CAPTURE`; the player must then click an opponent stone. This needs a status hint, the analog of the amazons arrow-phase hint. Rather than add another per-game `if` branch to `refreshStatus`, make it **data-driven**:

- Add optional `modeHints?: Record<string, string>` to `GameDescriptor` (engine `gameMode` → status text).
- `refreshStatus` (human turn, not END): if `this.active.modeHints?.[game.getGameMode()]` is set, show that text and return; else "Du bist am Zug.".
- **Migrate the amazons hint into it**: amazons descriptor gains `modeHints: { PLACING: 'Amazone gezogen — jetzt Pfeil schießen.' }`, and the amazons-specific branch is removed from `refreshStatus`. `movesThenPlaces` **stays** on amazons — it still gates the `move_place → move_standard` highlight mapping in `sync()` (a separate concern from the status text).
- Mill descriptor: `modeHints: { 'FREE CAPTURE': 'Mühle! Entferne einen gegnerischen Stein.' }`.

This also sets up backgammon's dice-state hints later.

## Components / files

- **Create** `projects/spoooky-app/src/app/games/blueprints/ninemensmorris.blueprint.ts` — verbatim lift (`@ts-nocheck`, `export const NINEMENSMORRIS_BLUEPRINT`, 2 texture paths → `assets/ninemensmorris/`).
- **Create** `projects/spoooky-app/src/app/games/ninemensmorris.game.ts` — `createNineMensMorris()`, faithful port of `src/games/ninemensmorris/game.js` minus the `AngularWrapper` call. Win/phase rules verbatim; win messages in English for consistency with the other factories.
- **Add assets** `projects/spoooky-app/src/assets/ninemensmorris/{white.png,black.png,agentmemory_1.json}`.
- **Modify** `board/board.ts` + `board.html` + `board.scss` — generic `baseClass`-token rendering, inert `disabled` cells, ported graph CSS.
- **Modify** `games/registry.ts` — `GameDescriptor.modeHints?`, new `ninemensmorris` entry (13×13), and add `modeHints` to the amazons entry.
- **Modify** `game-engine.service.ts` — `refreshStatus` uses `modeHints` (remove the amazons-specific branch).

## Players / setup (verbatim from game.js)

- player1 "Jan" HUMAN White, ID 0, **starts** (`setPlayer(player1)`); player2 "Scully" ARTIFICIAL Black, ID 1.
- `setGameMode("PLACING")`; 9 stones per player (`addBlueprint(..., 9)`), none placed initially.
- 13×13 `setupGridWorld` with the `dot`/line/`disabled` pattern; `enumerateFieldIDsByClass("dot")`; `connectCells({...})` adjacency; `setCellConnections(cellConnections)` for both players (the 16 three-in-a-row lines).
- Rule blocks verbatim: mill → `FREE CAPTURE`; placing→moving switch once all placed; both players' win rules (opponent can't place AND can't move AND owns > 2) and the "opponent down to 2 stones" win rules.

## Testing

- **Blueprint spec:** 2 entities, PLACE mode / `placeTo:"ANY"`, both move types present, texture paths.
- **Factory spec:** 13×13, HUMAN White starts, PLACING mode, empty board initially, 24 dot cells carry field IDs / are connected (assert a couple of known adjacencies), player IDs 0/1.
- **Board spec:** `disabled` cell is inert (click → no `cellClicked`); `dot` cell renders as playable; existing games' `gridCellBlack/White` → `sq-dark/sq-light` unchanged (regression).
- **Service/registry spec:** `modeHints` drives the status (amazons PLACING hint still shown — now via `modeHints`; mill `FREE CAPTURE` hint shown); non-`modeHints` games unaffected.

## Verification

Full app suite + `ng build spoooky-core` + prod build + browser: place stones, close a mill → remove an opponent stone (FREE CAPTURE hint + capture highlight), transition to the moving phase, AI plays. Honest: a full forced game-END is impractical to drive by hand (as with amazons); the win rules are a verbatim port on the shared Stop-Game/Set-Winner plumbing. Final opus whole-branch review.

## Honest limitations

- The generic MCTS is weak at mill (expected for this framework).
- The ported CSS board aims to reproduce the classic mill board; responsive-scaling pixel polish is an implementation detail, verified visually.
