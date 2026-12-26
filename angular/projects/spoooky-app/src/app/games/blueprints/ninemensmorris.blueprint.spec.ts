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
