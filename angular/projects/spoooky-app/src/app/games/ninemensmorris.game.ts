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
