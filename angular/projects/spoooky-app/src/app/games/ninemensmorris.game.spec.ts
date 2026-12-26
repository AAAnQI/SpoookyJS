import { setSeed } from 'spoooky-core';
import { setWorkerMode, installEngineRuntime } from '../engine-runtime';
import { setActiveMemory, setMemoryEnabled, resetMemory } from '../agent-memory';
import { createNineMensMorris } from './ninemensmorris.game';

describe('createNineMensMorris', () => {
  beforeEach(() => {
    setWorkerMode('sync');
    installEngineRuntime();
    resetMemory();
    setActiveMemory(null);
    setMemoryEnabled(false);
    try { localStorage.clear(); } catch { /* ignore */ }
  });
  afterEach(() => {
    resetMemory();
    setActiveMemory(null);
    setMemoryEnabled(false);
    try { localStorage.clear(); } catch { /* ignore */ }
  });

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
    expect([...ids].sort((a, b) => a - b)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
    // connectCells stores the adjacency map at raw.models.CellConnections.
    const conn = g.raw.models.CellConnections;
    expect(conn[1]).toEqual([2, 10]);
    expect(conn[5]).toEqual([2, 4, 6, 8]);
    // Adjacency must be mutual (a transposed/one-way neighbour would be a bug).
    for (let id = 1; id <= 24; id++) {
      for (const n of conn[id]) { expect(conn[n]).toContain(id); }
    }
  });
});
