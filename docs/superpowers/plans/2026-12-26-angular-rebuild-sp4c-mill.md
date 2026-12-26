# SP4c — Mühle (Nine Men's Morris) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Mühle (Nine Men's Morris) as the 8th game of the Angular rebuild — a 24-node graph board, three phases (placing → moving → flying), and mill-closing → remove an opponent stone — with no engine changes.

**Architecture:** Verbatim blueprint lift + faithful factory port (as for the other games), plus porting the old graph-board CSS into the existing grid board component and generalizing the status hint to a data-driven `modeHints` registry field. The engine (`spoooky-core/.../engine/**`) already supports everything (all atoms, move types, graph methods, and `FREE CAPTURE` mode are present).

**Tech Stack:** Angular 22 (standalone, no `.component` suffix, signals, zoneless), Vitest (jsdom), two-project workspace (`spoooky-core` lib path-mapped to its build output + `spoooky-app`).

## Global Constraints

- The engine under `projects/spoooky-core/src/lib/engine/**` must NOT be modified. This plan needs NO core changes at all (not even the facade — `getGameMode()` already exists from SP4b4).
- Blueprints are lifted verbatim as `@ts-nocheck` TS modules; only the export wrapper + texture paths change.
- Human = White = player1 "Jan" (ID 0), starts; AI = Black = player2 "Scully" (ID 1). Verbatim from `src/games/ninemensmorris/game.js`.
- Win/phase messages use English (consistency with the other factories, e.g. "Player 1 wins the Game!").
- Run app tests from the `angular/` directory: `npx ng test spoooky-app --watch=false --include='**/<spec>.spec.ts'`. No `ng build spoooky-core` is needed (no core change).
- Mill must NOT set `movesThenPlaces` (placing stays unhighlighted, like TicTacToe/Gomoku).

---

### Task 1: Blueprint lift + assets

**Files:**
- Create: `projects/spoooky-app/src/app/games/blueprints/ninemensmorris.blueprint.ts`
- Create: `projects/spoooky-app/src/app/games/blueprints/ninemensmorris.blueprint.spec.ts`
- Copy (assets): `projects/spoooky-app/src/assets/ninemensmorris/{white.png,black.png,agentmemory_1.json}`

**Interfaces:**
- Produces: `export const NINEMENSMORRIS_BLUEPRINT` — an object `{ entities: { white, black } }`. Each entity: `entityType`, `typeID` ("W"/"B"), `representation.texture`, `mode:"PLACE"`, `placeTo:"ANY"`, and a `moves` array with a `"By Connected Field IDs"` move and a `"Jump To Free Field"` move.

- [ ] **Step 1: Copy the assets**

```bash
mkdir -p angular/projects/spoooky-app/src/assets/ninemensmorris
cp src/games/ninemensmorris/assets/white.png angular/projects/spoooky-app/src/assets/ninemensmorris/white.png
cp src/games/ninemensmorris/assets/black.png angular/projects/spoooky-app/src/assets/ninemensmorris/black.png
cp src/games/ninemensmorris/agentmemory_1.json angular/projects/spoooky-app/src/assets/ninemensmorris/agentmemory_1.json
```

- [ ] **Step 2: Write the failing blueprint spec**

Create `ninemensmorris.blueprint.spec.ts`:

```ts
import { NINEMENSMORRIS_BLUEPRINT } from './ninemensmorris.blueprint';

describe('NINEMENSMORRIS_BLUEPRINT', () => {
  it('has white and black PLACE entities with ANY placement', () => {
    const e = NINEMENSMORRIS_BLUEPRINT.entities;
    expect(e.white.typeID).toBe('W');
    expect(e.black.typeID).toBe('B');
    for (const ent of [e.white, e.black]) {
      expect(ent.mode).toBe('PLACE');
      expect(ent.placeTo).toBe('ANY');
    }
  });

  it('each entity has a connected-field move and a jump move', () => {
    for (const ent of [NINEMENSMORRIS_BLUEPRINT.entities.white, NINEMENSMORRIS_BLUEPRINT.entities.black]) {
      const types = ent.moves.map((m: any) => m.type);
      expect(types).toContain('By Connected Field IDs');
      expect(types).toContain('Jump To Free Field');
    }
  });

  it('points textures at the ninemensmorris asset folder', () => {
    expect(NINEMENSMORRIS_BLUEPRINT.entities.white.representation.texture).toBe('assets/ninemensmorris/white.png');
    expect(NINEMENSMORRIS_BLUEPRINT.entities.black.representation.texture).toBe('assets/ninemensmorris/black.png');
  });
});
```

- [ ] **Step 3: Run the spec, verify it fails**

Run: `npx ng test spoooky-app --watch=false --include='**/ninemensmorris.blueprint.spec.ts'`
Expected: FAIL — cannot resolve `./ninemensmorris.blueprint`.

- [ ] **Step 4: Create the blueprint by verbatim lift**

Copy `src/js/blueprints/ninemensmorris.js` to `ninemensmorris.blueprint.ts` and make ONLY these edits:
1. Add `// @ts-nocheck` as the first line.
2. Replace the opening `Spoooky.Blueprints = {` … doc comment … `NINEMENSMORRIS : {` wrapper with `export const NINEMENSMORRIS_BLUEPRINT = {` so `NINEMENSMORRIS_BLUEPRINT` is directly the object containing `entities: {...}`.
3. Remove the ONE extra trailing closing brace (`};` that closed `Spoooky.Blueprints = {`) and the `NINEMENSMORRIS : {` wrapper's closing brace.
4. Rewrite the 2 textures: `assets/white.png` → `assets/ninemensmorris/white.png`, `assets/black.png` → `assets/ninemensmorris/black.png`.

Change nothing else — `moves`, conditions, `playerID`, `mode`, `placeTo` stay byte-identical. The result:

```ts
// @ts-nocheck
export const NINEMENSMORRIS_BLUEPRINT = {

    entities : {

        white: {
            entityType : "White",
            typeID : "W",
            representation : { type : "image", texture : "assets/ninemensmorris/white.png" },
            mode : "PLACE",
            placeTo : "ANY",

            moves : [{
                name : "Move to connected field",
                type : "By Connected Field IDs",
                conditions : [
                    { condition : "Is Empty", state : true },
                    { condition : "Player Owns > n Entities",
                        playerID : 0,
                        value : 3,
                        state : true }]
            }, {
                name : "Jump",
                type : "Jump To Free Field",
                conditions : [{
                    condition : "Player Owns n Entities",
                    playerID : 0,
                    value : 3,
                    state : true }]
            }]
        },

        black: {
            entityType : "Black",
            typeID : "B",
            representation : { type : "image", texture : "assets/ninemensmorris/black.png" },
            mode : "PLACE",
            placeTo : "ANY",

            moves : [{
                name : "Move to connected field",
                type : "By Connected Field IDs",
                conditions : [
                    { condition : "Is Empty", state : true },
                    { condition : "Player Owns > n Entities",
                        playerID : 1,
                        value : 3,
                        state : true }]
            }, {
                name : "Jump",
                type : "Jump To Free Field",
                conditions : [{
                    condition : "Player Owns n Entities",
                    playerID : 1,
                    value : 3,
                    state : true }]
            }]
        }
    }
};
```

- [ ] **Step 5: Run the spec, verify it passes**

Run: `npx ng test spoooky-app --watch=false --include='**/ninemensmorris.blueprint.spec.ts'`
Expected: PASS (3 tests).

- [ ] **Step 6: Verify the lift is verbatim**

Run: `diff <(sed -e '1d' angular/projects/spoooky-app/src/app/games/blueprints/ninemensmorris.blueprint.ts) src/js/blueprints/ninemensmorris.js`
Expected: only the wrapper lines (top + bottom) and the 2 texture paths differ. Nothing in `moves`/conditions.

- [ ] **Step 7: Commit**

```bash
git add angular/projects/spoooky-app/src/app/games/blueprints/ninemensmorris.blueprint.ts angular/projects/spoooky-app/src/app/games/blueprints/ninemensmorris.blueprint.spec.ts angular/projects/spoooky-app/src/assets/ninemensmorris/
git commit -m "feat(sp4c): lift NINEMENSMORRIS blueprint verbatim + assets"
```

---

### Task 2: Factory `createNineMensMorris()`

**Files:**
- Create: `projects/spoooky-app/src/app/games/ninemensmorris.game.ts`
- Create: `projects/spoooky-app/src/app/games/ninemensmorris.game.spec.ts`

**Interfaces:**
- Consumes: `NINEMENSMORRIS_BLUEPRINT` (Task 1); `{ Spoooky, SpooookyGame }` from `spoooky-core`.
- Produces: `export function createNineMensMorris(): SpooookyGame`. Builds a 13×13 board in `PLACING` mode; human White (player1, ID 0) starts vs AI Black (player2, ID 1); 9 stones per player (none placed initially); the 24 `dot` cells carry field IDs 1–24 and the adjacency graph; all mill/phase/win rules wired verbatim from `game.js`.

- [ ] **Step 1: Write the failing factory spec**

Create `ninemensmorris.game.spec.ts`:

```ts
import { setSeed } from 'spoooky-core';
import { createNineMensMorris } from './ninemensmorris.game';

describe('createNineMensMorris', () => {
  it('builds a 13×13 board in PLACING mode with the human (White) to start', () => {
    setSeed(42);
    const g: any = createNineMensMorris();
    expect(g.getColumns()).toBe(13);
    expect(g.getRows()).toBe(13);
    expect(g.getGameMode()).toBe('PLACING');
    expect(g.getCurrentPlayerType()).toBe('HUMAN');
  });

  it('starts with an empty board (all 9+9 stones still to be placed)', () => {
    setSeed(42);
    const g: any = createNineMensMorris();
    const grid = g.getGrid();
    let placed = 0;
    for (const row of grid) { for (const c of row) { if (c.contains?.length) { placed++; } } }
    expect(placed).toBe(0);
  });

  it('assigns cellID 1..24 to the dot cells and records the adjacency graph', () => {
    setSeed(42);
    const g: any = createNineMensMorris();
    // enumerateFieldIDsByClass('dot') sets cell.cellID on each cell whose baseClass === 'dot'.
    const ids = new Set<number>();
    for (const row of g.getGrid()) {
      for (const c of row) { if (typeof c.cellID === 'number' && c.cellID > 0) { ids.add(c.cellID); } }
    }
    expect(ids.size).toBe(24);
    // connectCells stores the adjacency map at raw.models.CellConnections.
    const conn = g.raw.models.CellConnections;
    expect(conn[1]).toEqual([2, 10]);
    expect(conn[5]).toEqual([2, 4, 6, 8]);
  });
});
```

> Engine facts confirmed for this task (no guessing needed): the field-ID cell property is `cell.cellID` (set by `enumerateFieldIDsByClass`, matching `cell.view.baseClass === 'dot'` exactly); the adjacency map lives at `game.raw.models.CellConnections`; the grid is `game.getGrid()` (= `raw.models.GameGrid`). Required assertions: 13×13, PLACING, HUMAN starts, empty board, 24 `cellID`s, and the two adjacency checks above.

- [ ] **Step 2: Run the spec, verify it fails**

Run: `npx ng test spoooky-app --watch=false --include='**/ninemensmorris.game.spec.ts'`
Expected: FAIL — cannot resolve `./ninemensmorris.game`.

- [ ] **Step 3: Write the factory (faithful port of game.js)**

Create `ninemensmorris.game.ts`. Translate `src/games/ninemensmorris/game.js` minus the `AngularWrapper` call; drop `setDescription` (no consumer); win messages in English:

```ts
import { Spoooky, SpooookyGame } from 'spoooky-core';
import { NINEMENSMORRIS_BLUEPRINT } from './blueprints/ninemensmorris.blueprint';

/** Mühle / Nine Men's Morris. Graph board of 24 nodes, three phases (placing → moving →
 *  flying at ≤3 stones), mill → remove an opponent stone. Human (White) vs AI (Black). */
export function createNineMensMorris(): SpooookyGame {
  const game: any = new Spoooky.Game();
  game.initialize('Mühle / Nine Men\'s Morris');
  game.setGameMode('PLACING');

  const player1 = game.createPlayer({ name: 'Jan', type: 'HUMAN' });
  const player2 = game.createPlayer({ name: 'Scully', type: 'ARTIFICIAL' });
  game.setPlayer(player1);

  const vline = 'verticalLine disabled', hline = 'horizontalLine disabled',
    w = 'gridCellWhite disabled', dot = 'dot';

  game.setupGridWorld(13, 13, [
    dot, hline, hline, hline, hline, hline, dot, hline, hline, hline, hline, hline, dot,
    vline, w, w, w, w, w, vline, w, w, w, w, w, vline,
    vline, w, dot, hline, hline, hline, dot, hline, hline, hline, dot, w, vline,
    vline, w, vline, w, w, w, vline, w, w, w, vline, w, vline,
    vline, w, vline, w, dot, hline, dot, hline, dot, w, vline, w, vline,
    vline, w, vline, w, vline, w, w, w, vline, w, vline, w, vline,
    dot, hline, dot, hline, dot, w, w, w, dot, hline, dot, hline, dot,
    vline, w, vline, w, vline, w, w, w, vline, w, vline, w, vline,
    vline, w, vline, w, dot, hline, dot, hline, dot, w, vline, w, vline,
    vline, w, vline, w, w, w, vline, w, w, w, vline, w, vline,
    vline, w, dot, hline, hline, hline, dot, hline, hline, hline, dot, w, vline,
    vline, w, w, w, w, w, vline, w, w, w, w, w, vline,
    dot, hline, hline, hline, hline, hline, dot, hline, hline, hline, hline, hline, dot,
  ]);

  // Auto-assign field IDs to the 24 "dot" cells, then wire the adjacency graph.
  game.getGameWorld().enumerateFieldIDsByClass('dot');
  game.getGameWorld().connectCells({
    1: [2, 10], 2: [1, 3, 5], 3: [2, 15], 4: [5, 11], 5: [2, 4, 6, 8], 6: [5, 14],
    7: [8, 12], 8: [5, 7, 9], 9: [8, 13], 10: [1, 11, 22], 11: [4, 10, 12, 19], 12: [7, 11, 16],
    13: [9, 14, 18], 14: [6, 13, 15, 21], 15: [3, 14, 24], 16: [12, 17], 17: [16, 18, 20], 18: [13, 17],
    19: [11, 20], 20: [17, 19, 21, 23], 21: [14, 20], 22: [10, 23], 23: [20, 22, 24], 24: [15, 23],
  });

  const quantity = 9;
  player1.setID(0);
  player2.setID(1);
  // Blueprints use the player IDs set above (white → 0, black → 1).
  game.addBlueprint(player1, NINEMENSMORRIS_BLUEPRINT.entities.white, quantity);
  game.addBlueprint(player2, NINEMENSMORRIS_BLUEPRINT.entities.black, quantity);

  // The 16 three-in-a-row lines (8 horizontal + 8 vertical), by field ID.
  const cellConnections = [
    [1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12], [13, 14, 15], [16, 17, 18], [19, 20, 21], [22, 23, 24],
    [1, 10, 22], [4, 11, 19], [7, 12, 16], [2, 5, 8], [17, 20, 23], [9, 13, 18], [6, 14, 21], [3, 15, 24],
  ];
  player1.setCellConnections(cellConnections);
  player2.setCellConnections(cellConnections);

  // Mill closed by the last move → enable a FREE CAPTURE move.
  game.addGameRuleAtom({
    atomName: 'Three entities on a line with last move',
    atomFunction: 'Player Has Entities On Nearby Connected Fields After Last Move',
    atomArguments: cellConnections,
  });
  game.addGameRuleAtom({
    atomName: 'Opponent has free entities on the game board',
    atomFunction: 'Non-associated Opponent Entities',
    atomArguments: cellConnections,
  });
  game.assembleGameRule({
    name: 'Enable Capture Move',
    atoms: ['Three entities on a line with last move', 'Opponent has free entities on the game board'],
  });
  game.connectGameRuleConsequences({
    ruleName: 'Enable Capture Move',
    consequences: [{
      jobName: 'Output Capture message', jobFunction: 'Print Game Process', jobArguments: 'Mill.',
    }, {
      jobName: 'Restrict Moves To Capture Moves', jobFunction: 'Change Game Mode', jobArguments: { mode: 'FREE CAPTURE' },
    }],
  });

  // Switch PLACING → MOVING once all stones are placed (unless the last move made a mill).
  game.addGameRuleAtom({
    atomName: 'Every entity has been placed on the game board',
    atomFunction: 'All players have placed their entities on the game board',
  });
  game.addGameRuleAtom({
    atomName: 'Game is not in FREE CAPTURE mode',
    atomFunction: 'Game Mode Is Not',
    atomArguments: 'FREE CAPTURE',
  });
  game.assembleGameRule({
    name: 'Change game mode to moving',
    atoms: ['Game is not in FREE CAPTURE mode', 'Every entity has been placed on the game board'],
  });
  game.connectGameRuleConsequences({
    ruleName: 'Change game mode to moving',
    consequences: [{
      jobName: 'Output message', jobFunction: 'Print Game Process',
      jobArguments: 'All pieces are now on the board.',
    }, {
      jobName: 'Let the players move their entities', jobFunction: 'Change Game Mode', jobArguments: { mode: 'MOVING' },
    }, {
      jobName: 'Change current player', jobFunction: 'Next Player',
    }, {
      jobName: 'Delete this game rule', jobFunction: 'Delete Game Rule', jobArguments: { ruleName: 'Change game mode to moving' },
    }],
  });

  // Player 1 wins if player 2 can neither place nor move and still owns > 2 stones (blocked).
  game.addGameRuleAtom({
    atomName: 'No entity of player 2 can be placed',
    atomFunction: 'Player Has No Placeable Entities', atomArguments: player2.getID(),
  });
  game.addGameRuleAtom({
    atomName: 'No entity of player 2 can move',
    atomFunction: 'Player Has No Movable Entities', atomArguments: player2.getID(),
  });
  game.addGameRuleAtom({
    atomName: 'Player 2 owns more than two entities',
    atomFunction: 'Player Owns > n Entities',
    atomArguments: { playerID: player2.getID(), value: 2, state: true },
  });
  game.assembleGameRule({
    name: 'Player 1 wins the game',
    atoms: ['No entity of player 2 can be placed', 'No entity of player 2 can move', 'Player 2 owns more than two entities'],
  });
  game.connectGameRuleConsequences({
    ruleName: 'Player 1 wins the game',
    consequences: [
      { jobName: 'Stop the Game', jobFunction: 'Stop Game' },
      { jobName: 'Output winning message', jobFunction: 'Print Game Process', jobArguments: 'Player 1 wins the Game!' },
      { jobName: 'Set the Winner of the Game', jobFunction: 'Set Winner', jobArguments: player1.getID() },
    ],
  });

  // Player 2 wins if player 1 can neither place nor move and still owns > 2 stones (blocked).
  game.addGameRuleAtom({
    atomName: 'No entity of player 1 can be placed',
    atomFunction: 'Player Has No Placeable Entities', atomArguments: player1.getID(),
  });
  game.addGameRuleAtom({
    atomName: 'No entity of player 1 can move',
    atomFunction: 'Player Has No Movable Entities', atomArguments: player1.getID(),
  });
  game.addGameRuleAtom({
    atomName: 'Player 1 owns more than two entities',
    atomFunction: 'Player Owns > n Entities',
    atomArguments: { playerID: player1.getID(), value: 2, state: true },
  });
  game.assembleGameRule({
    name: 'Player 2 wins the game',
    atoms: ['No entity of player 1 can be placed', 'No entity of player 1 can move', 'Player 1 owns more than two entities'],
  });
  game.connectGameRuleConsequences({
    ruleName: 'Player 2 wins the game',
    consequences: [
      { jobName: 'Stop the Game', jobFunction: 'Stop Game' },
      { jobName: 'Output winning message', jobFunction: 'Print Game Process', jobArguments: 'Player 2 wins the Game!' },
      { jobName: 'Set the Winner of the Game', jobFunction: 'Set Winner', jobArguments: player2.getID() },
    ],
  });

  // Player wins if the opponent is reduced to only two stones.
  game.addGameRuleAtom({
    atomName: 'Player 1 has got only two entities',
    atomFunction: 'Player Has Number Of Entities', atomArguments: [player1.getID(), 2],
  });
  game.addGameRuleAtom({
    atomName: 'Player 2 has got only two entities',
    atomFunction: 'Player Has Number Of Entities', atomArguments: [player2.getID(), 2],
  });
  game.assembleGameRule({
    name: 'Only two entities: Player 1 wins the game',
    atoms: ['Player 2 has got only two entities'],
  });
  game.connectGameRuleConsequences({
    ruleName: 'Only two entities: Player 1 wins the game',
    consequences: [
      { jobName: 'Stop the Game', jobFunction: 'Stop Game' },
      { jobName: 'Output winning message', jobFunction: 'Print Game Process', jobArguments: 'Player 1 wins the Game!' },
      { jobName: 'Set the Winner of the Game', jobFunction: 'Set Winner', jobArguments: player1.getID() },
    ],
  });
  game.assembleGameRule({
    name: 'Only two entities: Player 2 wins the game',
    atoms: ['Player 1 has got only two entities'],
  });
  game.connectGameRuleConsequences({
    ruleName: 'Only two entities: Player 2 wins the game',
    consequences: [
      { jobName: 'Stop the Game', jobFunction: 'Stop Game' },
      { jobName: 'Output winning message', jobFunction: 'Print Game Process', jobArguments: 'Player 2 wins the Game!' },
      { jobName: 'Set the Winner of the Game', jobFunction: 'Set Winner', jobArguments: player2.getID() },
    ],
  });

  return new SpooookyGame(game);
}
```

- [ ] **Step 4: Run the spec, verify it passes**

Run: `npx ng test spoooky-app --watch=false --include='**/ninemensmorris.game.spec.ts'`
Expected: PASS. If the adjacency/field-ID access expression is wrong, fix per the implementer note (keep the 5 required assertions).

- [ ] **Step 5: Commit**

```bash
git add angular/projects/spoooky-app/src/app/games/ninemensmorris.game.ts angular/projects/spoooky-app/src/app/games/ninemensmorris.game.spec.ts
git commit -m "feat(sp4c): createNineMensMorris factory (13×13 graph board, 3 phases)"
```

---

### Task 3: Graph-board rendering

**Files:**
- Modify: `projects/spoooky-app/src/app/board/board.ts`
- Modify: `projects/spoooky-app/src/app/board/board.html`
- Modify: `projects/spoooky-app/src/app/board/board.scss`
- Modify (add tests): `projects/spoooky-app/src/app/board/board.spec.ts`

**Interfaces:**
- Consumes: `createNineMensMorris` (Task 2) for the DOM test; the engine `baseClass` tokens `dot`, `horizontalLine`, `verticalLine`, `disabled`, `gridCellWhite`.
- Produces: a board that renders those tokens as CSS classes, draws the mill graph (dots + lines), makes `disabled` cells inert, and leaves all existing games visually unchanged.

- [ ] **Step 1: Write the failing board tests**

Append to `board.spec.ts` (imports `createNineMensMorris` at the top: `import { createNineMensMorris } from '../games/ninemensmorris.game';`):

```ts
describe('Board – Mühle Graph-Brett', () => {
  let fixture: ComponentFixture<Board>;
  let engine: GameEngineService;
  let el: HTMLElement;

  beforeEach(async () => {
    setWorkerMode('sync');
    setSeed(42);
    await TestBed.configureTestingModule({ imports: [Board] }).compileComponents();
    engine = TestBed.inject(GameEngineService);
    engine.newGame(createNineMensMorris);
    fixture = TestBed.createComponent(Board);
    el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  it('renders 169 cells and marks the board as a graph board', () => {
    expect(el.querySelectorAll('.cell').length).toBe(169);
    expect(el.querySelector('.board')!.classList.contains('graph')).toBe(true);
  });

  it('renders dot, line and disabled cells from baseClass', () => {
    expect(el.querySelectorAll('.cell.dot').length).toBe(24);
    expect(el.querySelectorAll('.cell.horizontalLine').length).toBeGreaterThan(0);
    expect(el.querySelectorAll('.cell.verticalLine').length).toBeGreaterThan(0);
    expect(el.querySelectorAll('.cell.disabled').length).toBeGreaterThan(0);
  });

  it('a disabled cell is inert (click does not change the board)', async () => {
    const disabled = el.querySelector<HTMLButtonElement>('.cell.disabled')!;
    const before = JSON.stringify(engine.board().map((c) => c.image ?? 0));
    disabled.click();
    await fixture.whenStable();
    expect(JSON.stringify(engine.board().map((c) => c.image ?? 0))).toBe(before);
  });

  it('a dot cell is playable (click places a stone)', async () => {
    const dot = el.querySelector<HTMLButtonElement>('.cell.dot')!;
    dot.click();
    await fixture.whenStable();
    const placed = engine.board().filter((c) => c.image).length;
    expect(placed).toBeGreaterThanOrEqual(1);
  });
});
```

- [ ] **Step 2: Run, verify failure**

Run: `npx ng test spoooky-app --watch=false --include='**/board.spec.ts'`
Expected: FAIL — no `.graph`/`.cell.dot` classes yet (and the disabled-inert test fails because clicks currently route to the engine).

- [ ] **Step 3: Extend `board.ts`**

Add graph helpers and guard clicks. Replace the class body additions as shown (keep everything already there — `squareClass`, `markClass`, eval helpers):

```ts
  /** The mill board is a graph: cells carry baseClass tokens dot / horizontalLine / verticalLine / disabled. */
  readonly graphBoard = computed(() =>
    this.cells().some((c) => {
      const b = c?.baseClass ?? '';
      return b.includes('dot') || b.includes('Line');
    }));

  private tokens(i: number): string { return this.cells()[i]?.baseClass ?? ''; }
  isDot(i: number): boolean { return this.tokens(i).includes('dot'); }
  isHLine(i: number): boolean { return this.tokens(i).includes('horizontalLine'); }
  isVLine(i: number): boolean { return this.tokens(i).includes('verticalLine'); }
  isDisabled(i: number): boolean { return this.tokens(i).includes('disabled'); }
```

And guard `onCellClick`:

```ts
  onCellClick(index: number): void {
    if (this.isDisabled(index)) { return; } // Mühle: nur die Punkt-Felder sind spielbar.
    const cols = this.columns();
    const x = index % cols;
    const y = Math.floor(index / cols);
    this.engine.cellClicked(x, y);
  }
```

- [ ] **Step 4: Extend `board.html`**

Add the graph modifier on `.board` and the token classes on `.cell`:

```html
<div class="board" [class.thinking]="aiThinking()" [class.graph]="graphBoard()" [style.--cols]="columns()" [style.--rows]="rows()">
  @for (cell of cells(); track $index) {
    <button class="cell" type="button" (click)="onCellClick($index)"
            [class.sq-dark]="squareClass($index) === 'sq-dark'"
            [class.sq-light]="squareClass($index) === 'sq-light'"
            [class.dot]="isDot($index)"
            [class.horizontalLine]="isHLine($index)"
            [class.verticalLine]="isVLine($index)"
            [class.disabled]="isDisabled($index)"
            [class.sel]="markClass($index) === 'sel'"
            [class.target]="markClass($index) === 'target'"
            [class.capture]="markClass($index) === 'capture'"
            [class.candidate]="evalAt($index)"
            [class.chosen]="evalAt($index)?.chosen"
            [style]="evalAt($index) ? heatStyle(evalAt($index)!) : null">
```

(Leave the inner `@if` blocks and the closing tags unchanged.)

- [ ] **Step 5: Extend `board.scss` (port the old graph CSS)**

Add, after the existing `.cell { … }` rules (inside `.board`), a graph-mode block. Ported from `src/css/spoookystyle.css`:

```scss
  // Mühle: Graph-Brett. Zellen verlieren ihren Kasten; Punkte sind Knoten, Linien verbinden sie.
  &.graph {
    gap: 0; // Lücken würden die Verbindungslinien unterbrechen.
    .cell {
      background: transparent;
      border: none;
      overflow: visible;
    }
    .cell.disabled { cursor: default; }
    // Spielbare Knoten: kleiner Kreis, zentriert (Flex zentriert bereits).
    .cell.dot::before {
      content: '';
      width: 34%; height: 34%;
      border-radius: 50%;
      background: #ddd;
      border: 1px solid #aaa;
    }
    // Verbindungslinien über Pseudo-Elemente (wie im alten Brett).
    .cell.horizontalLine::before {
      content: '';
      position: absolute; top: 50%; left: 0; right: 0;
      border-top: 2px solid #333;
    }
    .cell.verticalLine::before {
      content: '';
      position: absolute; top: 0; bottom: 0; left: 50%;
      border-left: 2px solid #333;
    }
    // Gesetzte Steine überdecken den Punkt.
    .cell img { width: 76%; height: 76%; position: relative; z-index: 1; }
  }
```

- [ ] **Step 6: Run the board spec, verify it passes**

Run: `npx ng test spoooky-app --watch=false --include='**/board.spec.ts'`
Expected: PASS (existing TicTacToe/Checkers tests + the 4 new Mühle tests). If the dot-click test lands on a dot that is not currently placeable in seed 42, pick any `.cell.dot` — in PLACING mode every empty dot is placeable, so the first dot works.

- [ ] **Step 7: Commit**

```bash
git add angular/projects/spoooky-app/src/app/board/
git commit -m "feat(sp4c): render Mühle graph board (dots + lines) in the grid board, inert disabled cells"
```

---

### Task 4: Registry `modeHints` + entry + status-hint migration

**Files:**
- Modify: `projects/spoooky-app/src/app/games/registry.ts`
- Modify: `projects/spoooky-app/src/app/game-engine.service.ts` (`refreshStatus` only)
- Modify (add tests): `projects/spoooky-app/src/app/game-engine.service.spec.ts`

**Interfaces:**
- Consumes: `createNineMensMorris` (Task 2); `facade.getGameMode()` (already exists).
- Produces: `GameDescriptor.modeHints?: Record<string, string>`; a data-driven `refreshStatus`; the `ninemensmorris` registry entry; amazons' hint migrated into `modeHints`.

- [ ] **Step 1: Write the failing tests**

Append to `game-engine.service.spec.ts` (import `createNineMensMorris` at the top):

```ts
describe('GameEngineService – modeHints Status', () => {
  beforeEach(() => {
    setWorkerMode('sync');
    setSeed(42);
    try { localStorage.clear(); } catch { /* ignore */ }
    resetMemory(); setActiveMemory(null); setMemoryEnabled(false);
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true, json: async () => ({ bestAgentEnsemble: [], learnModule: { rewards: {}, gameStates: {} } }),
    })));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    try { localStorage.clear(); } catch { /* ignore */ }
    resetMemory(); setActiveMemory(null); setMemoryEnabled(false);
  });

  it('zeigt bei Amazonen nach dem Zug weiterhin den PLACING-Hinweis (jetzt via modeHints)', async () => {
    const svc = TestBed.inject(GameEngineService);
    await svc.selectGame('amazons');
    svc.cellClicked(0, 6); // weiße Amazone wählen
    svc.cellClicked(0, 5); // ziehen -> PLACING
    expect(svc.statusText()).toBe('Amazone gezogen — jetzt Pfeil schießen.');
  });

  it('zeigt bei TicTacToe keinen Phasen-Hinweis', async () => {
    const svc = TestBed.inject(GameEngineService);
    await svc.selectGame('tictactoe');
    expect(svc.statusText()).toBe('Du bist am Zug.');
  });
});

describe('Registry – Mühle', () => {
  it('registriert Mühle 13×13 mit FREE-CAPTURE-modeHint und ohne movesThenPlaces', () => {
    const mill = GAMES.find((g) => g.id === 'ninemensmorris')!;
    expect(mill).toBeTruthy();
    expect(mill.columns).toBe(13);
    expect(mill.rows).toBe(13);
    expect(mill.movesThenPlaces).toBeFalsy();
    expect(mill.modeHints?.['FREE CAPTURE']).toBe('Mühle! Entferne einen gegnerischen Stein.');
  });

  it('Amazonen tragen den PLACING-modeHint', () => {
    const amazons = GAMES.find((g) => g.id === 'amazons')!;
    expect(amazons.modeHints?.['PLACING']).toBe('Amazone gezogen — jetzt Pfeil schießen.');
  });
});
```

Add `import { GAMES } from './games/registry';` to the spec if not already imported.

- [ ] **Step 2: Run, verify failure**

Run: `npx ng test spoooky-app --watch=false --include='**/game-engine.service.spec.ts'`
Expected: FAIL — `modeHints` undefined / no `ninemensmorris` entry.

- [ ] **Step 3: Update `registry.ts`**

Add the import, the `modeHints` field, the mill entry, and migrate amazons' hint:

```ts
import { createNineMensMorris } from './ninemensmorris.game';
```

In `GameDescriptor`, add after `movesThenPlaces?`:

```ts
  /** Status-Hinweis je Engine-Spielmodus (z. B. { 'FREE CAPTURE': '…' } für Mühle, { PLACING: '…' } für Amazonen). */
  modeHints?: Record<string, string>;
```

Change the amazons entry to add `modeHints` (keep `movesThenPlaces: true` — it still gates the arrow highlight):

```ts
  { id: 'amazons', name: 'Amazonen 10×10', factory: createAmazons, columns: 10, rows: 10, memory: mem('amazons'), movesThenPlaces: true, modeHints: { PLACING: 'Amazone gezogen — jetzt Pfeil schießen.' } },
```

Append the mill entry after amazons:

```ts
  { id: 'ninemensmorris', name: 'Mühle', factory: createNineMensMorris, columns: 13, rows: 13, memory: mem('ninemensmorris'), modeHints: { 'FREE CAPTURE': 'Mühle! Entferne einen gegnerischen Stein.' } },
```

- [ ] **Step 4: Update `refreshStatus` in `game-engine.service.ts`**

Replace the amazons-specific branch with a generic `modeHints` lookup:

```ts
  private refreshStatus(): void {
    if (this.gameState() === 'END') { this.statusText.set('Spiel beendet.'); return; }
    if (this.currentPlayerType() === 'ARTIFICIAL') { this.statusText.set('KI denkt …'); return; }
    // Datengetriebener Phasen-Hinweis je Engine-Spielmodus (Amazonen PLACING, Mühle FREE CAPTURE, …).
    const hint = this.active.modeHints?.[this.game?.getGameMode() ?? ''];
    if (hint) { this.statusText.set(hint); return; }
    this.statusText.set('Du bist am Zug.');
  }
```

- [ ] **Step 5: Run the service spec, verify it passes**

Run: `npx ng test spoooky-app --watch=false --include='**/game-engine.service.spec.ts'`
Expected: PASS — including the existing amazons phase-hint test (now satisfied via `modeHints`) and the new mill/registry tests.

- [ ] **Step 6: Commit**

```bash
git add angular/projects/spoooky-app/src/app/games/registry.ts angular/projects/spoooky-app/src/app/game-engine.service.ts angular/projects/spoooky-app/src/app/game-engine.service.spec.ts
git commit -m "feat(sp4c): registry entry + data-driven modeHints status hint (migrate amazons)"
```

---

## Final verification (controller, after all tasks)

1. `cd angular && npx ng build spoooky-core` (should be a no-op — no core change — but confirms the workspace builds).
2. Full app suite: `npx ng test spoooky-app --watch=false` — all green.
3. Prod build: `npx ng build spoooky-app` — exit 0.
4. Browser (dev server): select Mühle; place stones; **close a mill** → confirm the FREE CAPTURE hint "Mühle! Entferne einen gegnerischen Stein." shows and removable opponent stones highlight as capture; remove one; confirm placing→moving transition after all placed; AI plays. Check no console errors. Regression: a square game (e.g. Dame) still renders normal squares; Amazonen still shows its PLACING hint.
5. Final whole-branch review on the most capable model.

## Honest limitations (document in PR)

- Generic MCTS is weak at mill (expected for this framework).
- A full forced game-END is impractical to drive by hand (as with amazons); win rules are a verbatim port on the shared Stop-Game/Set-Winner plumbing.
- The ported CSS board reproduces the classic mill board; responsive-scaling pixel polish is verified visually, not pixel-asserted.

## Self-review notes

- **Spec coverage:** blueprint lift ✓ (T1), factory/phases/win rules ✓ (T2), graph board + inert disabled ✓ (T3), `modeHints` generalization + amazons migration + mill entry ✓ (T4). All spec sections map to a task.
- **Type consistency:** `createNineMensMorris` name used identically in T2/T3/T4; `modeHints?: Record<string,string>` defined in T4 and only consumed there; `graphBoard`/`isDot`/`isHLine`/`isVLine`/`isDisabled` defined and used within T3.
- **No placeholders:** every code step carries complete code; the engine property names (`cell.cellID`, `raw.models.CellConnections`, `raw.models.GameGrid`) were verified against the engine source, so no step relies on guessing.
