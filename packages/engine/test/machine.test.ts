import { describe, expect, test, vi } from 'vitest';
import { createActor } from 'xstate';
import { createMatchMachine } from '../src/machine.js';
import { newMatchState } from '../src/match-state.js';
import { makeGame } from './fixtures.js';

describe('match machine', () => {
  test('Puppeteer (10) auto-resolves with a server-rolled random hand index — no CHOOSE_TARGET needed', () => {
    const game = makeGame(
      [{ value: 16, name: 'Djinn', faction: 'Dynasty' }, { value: 9, name: 'Ambusher', faction: 'Rebellion' }],
      [{ value: 4, name: 'Mediator', faction: 'Dynasty' }],
      [{ value: 10, name: 'Puppeteer', faction: 'Academy' }, { value: 1, name: 'Hired Blade', faction: 'Rebellion' }],
      [{ value: 5, name: 'Saboteur', faction: 'Rebellion' }],
    );
    const actor = createActor(createMatchMachine(game));
    actor.start();

    actor.send({ type: 'PLAY_CARD_A', handIndex: 0 }); // Djinn (16)
    actor.send({ type: 'PLAY_CARD_B', handIndex: 0 }); // Puppeteer (10) loses -> auto-resolves, no picker needed

    const snapshot = actor.getSnapshot();
    // No awaitingAbilityChoice step at all — the round completes on its own.
    expect(snapshot.value).toEqual({ awaitingPlay: { playerA: 'waiting', playerB: 'waiting' } });
    // A's played Djinn was discarded and replaced by a card drawn from A's OWN remaining
    // hand (Puppeteer's owner is B, so "your opponent's hand" = A's hand) — Ambusher is the
    // only card left there, so the random draw is deterministic in this fixture.
    expect(snapshot.context.game.encounters[0].cardA.card.name).toBe('Ambusher');
  });

  test('starts in awaitingPlay', () => {
    const actor = createActor(createMatchMachine(newMatchState()));
    actor.start();

    expect(actor.getSnapshot().value).toEqual({ awaitingPlay: { playerA: 'waiting', playerB: 'waiting' } });
  });

  test('a card needing no player choice resolves fully and loops back to awaitingPlay', () => {
    const game = makeGame(
      [{ value: 16, name: 'Djinn', faction: 'Dynasty' }, { value: 3, name: 'Surgeon', faction: 'Guild' }],
      [{ value: 2, name: 'Void Mage', faction: 'Academy' }],
      [{ value: 1, name: 'Hired Blade', faction: 'Rebellion' }, { value: 4, name: 'Mediator', faction: 'Dynasty' }],
      [{ value: 5, name: 'Saboteur', faction: 'Rebellion' }],
    );
    const actor = createActor(createMatchMachine(game));
    actor.start();

    actor.send({ type: 'PLAY_CARD_A', handIndex: 0 });
    actor.send({ type: 'PLAY_CARD_B', handIndex: 0 });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toEqual({ awaitingPlay: { playerA: 'waiting', playerB: 'waiting' } });

    const { game: resultGame } = snapshot.context;
    expect(resultGame.encounters).toHaveLength(1);
    expect(resultGame.encounters[0].signetHolder).toBe('A'); // Djinn (16) beats Hired Blade (1)
    expect(resultGame.encounters[0].discarded).toBe(true); // Hired Blade lost -> discards both
    expect(resultGame.players.A.hand.map((c) => c.name)).toEqual(['Surgeon', 'Void Mage']); // played card gone, 1 drawn
    expect(resultGame.players.B.hand.map((c) => c.name)).toEqual(['Mediator', 'Saboteur']);
  });

  test('a card needing a player-chosen target waits in awaitingAbilityChoice until a legal CHOOSE_TARGET arrives', () => {
    const game = makeGame(
      [{ value: 15, name: 'Inventor', faction: 'Guild' }, { value: 3, name: 'Surgeon', faction: 'Guild' }],
      [{ value: 4, name: 'Mediator', faction: 'Dynasty' }],
      [{ value: 2, name: 'Void Mage', faction: 'Academy' }, { value: 1, name: 'Hired Blade', faction: 'Rebellion' }],
      [{ value: 5, name: 'Saboteur', faction: 'Rebellion' }],
    );
    // A plays Inventor with a +3 pending modifier so the Void Mage clear has something to remove.
    game.players.A.pendingModifiers = [3];

    const actor = createActor(createMatchMachine(game));
    actor.start();

    actor.send({ type: 'PLAY_CARD_A', handIndex: 0 });
    actor.send({ type: 'PLAY_CARD_B', handIndex: 0 }); // B's Void Mage (2) loses to Inventor (15+3)

    expect(actor.getSnapshot().value).toBe('awaitingAbilityChoice');
    expect(actor.getSnapshot().context.game.encounters[0].cardA.modifiers).toEqual([3]); // pending modifier applied

    // B's Void Mage clears A's card modifiers.
    actor.send({
      type: 'CHOOSE_TARGET',
      payload: { type: 'void-mage', target: { encounterIndex: 0, side: 'cardA' }, clear: 'modifiers' },
    });

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toEqual({ awaitingPlay: { playerA: 'waiting', playerB: 'waiting' } });
    expect(snapshot.context.game.encounters[0].cardA.modifiers).toEqual([]); // genuinely cleared
  });

  test('an illegal CHOOSE_TARGET is ignored and the game stays awaiting a legal one', () => {
    const game = makeGame(
      [{ value: 15, name: 'Inventor', faction: 'Guild' }, { value: 3, name: 'Surgeon', faction: 'Guild' }],
      [{ value: 4, name: 'Mediator', faction: 'Dynasty' }],
      [{ value: 2, name: 'Void Mage', faction: 'Academy' }, { value: 1, name: 'Hired Blade', faction: 'Rebellion' }],
      [{ value: 5, name: 'Saboteur', faction: 'Rebellion' }],
    );
    game.players.A.pendingModifiers = [3];
    const actor = createActor(createMatchMachine(game));
    actor.start();
    actor.send({ type: 'PLAY_CARD_A', handIndex: 0 });
    actor.send({ type: 'PLAY_CARD_B', handIndex: 0 });
    expect(actor.getSnapshot().value).toBe('awaitingAbilityChoice');

    // Wrong family (Ambusher) for a Void Mage — must be ignored, not applied.
    actor.send({ type: 'CHOOSE_TARGET', payload: { type: 'ambusher', faction: 'Rebellion' } });
    expect(actor.getSnapshot().value).toBe('awaitingAbilityChoice');
    expect(actor.getSnapshot().context.game.encounters[0].cardA.modifiers).toEqual([3]); // untouched

    // A legal typed choice then resolves it.
    actor.send({
      type: 'CHOOSE_TARGET',
      payload: { type: 'void-mage', target: { encounterIndex: 0, side: 'cardA' }, clear: 'modifiers' },
    });
    expect(actor.getSnapshot().context.game.encounters[0].cardA.modifiers).toEqual([]);
  });

  test('awaitingAbilityChoice times out after 2 minutes with no effect applied (least-powerful default)', () => {
    vi.useFakeTimers();
    try {
      const game = makeGame(
        [{ value: 15, name: 'Inventor', faction: 'Guild' }, { value: 3, name: 'Surgeon', faction: 'Guild' }],
        [{ value: 4, name: 'Mediator', faction: 'Dynasty' }],
        [{ value: 2, name: 'Void Mage', faction: 'Academy' }, { value: 1, name: 'Hired Blade', faction: 'Rebellion' }],
        [{ value: 5, name: 'Saboteur', faction: 'Rebellion' }],
      );
      const actor = createActor(createMatchMachine(game));
      actor.start();

      actor.send({ type: 'PLAY_CARD_A', handIndex: 0 });
      actor.send({ type: 'PLAY_CARD_B', handIndex: 0 });
      expect(actor.getSnapshot().value).toBe('awaitingAbilityChoice');

      vi.advanceTimersByTime(120_000);

      const snapshot = actor.getSnapshot();
      expect(snapshot.value).toEqual({ awaitingPlay: { playerA: 'waiting', playerB: 'waiting' } });
      expect(snapshot.context.game.encounters[0].cardA.modifiers).toEqual([]); // untouched — no choice was ever applied
    } finally {
      vi.useRealTimers();
    }
  });

  test('Palace Guard: faction pick, then the OPPONENT (not the acting player) responds', () => {
    const game = makeGame(
      [{ value: 15, name: 'Inventor', faction: 'Guild' }, { value: 3, name: 'Surgeon', faction: 'Guild' }],
      [{ value: 4, name: 'Mediator', faction: 'Dynasty' }],
      [{ value: 7, name: 'Palace Guard', faction: 'Guild' }, { value: 1, name: 'Hired Blade', faction: 'Rebellion' }],
      [{ value: 5, name: 'Saboteur', faction: 'Rebellion' }],
    );

    const actor = createActor(createMatchMachine(game));
    actor.start();

    actor.send({ type: 'PLAY_CARD_A', handIndex: 0 }); // Inventor (15)
    actor.send({ type: 'PLAY_CARD_B', handIndex: 0 }); // Palace Guard (7) loses -> ability fires
    expect(actor.getSnapshot().value).toBe('awaitingAbilityChoice');

    actor.send({ type: 'CHOOSE_TARGET', payload: { type: 'palace-guard-faction', faction: 'Guild' } });
    expect(actor.getSnapshot().value).toBe('awaitingOpponentResponse');

    actor.send({ type: 'RESPOND', payload: { discardsHandIndex: 0 } }); // A's Surgeon (Guild) is the only remaining hand card

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toEqual({ awaitingPlay: { playerA: 'waiting', playerB: 'waiting' } });
    expect(snapshot.context.game.players.A.discard).toEqual([{ value: 3, name: 'Surgeon', faction: 'Guild' }]);
    expect(snapshot.context.game.players.A.hand).toEqual([{ value: 4, name: 'Mediator', faction: 'Dynasty' }]); // drew a replacement
  });

  test('Palace Guard: opponent decline means Palace Guard gains +7 influence instead', () => {
    const game = makeGame(
      [{ value: 15, name: 'Inventor', faction: 'Guild' }, { value: 3, name: 'Surgeon', faction: 'Guild' }],
      [{ value: 4, name: 'Mediator', faction: 'Dynasty' }],
      [{ value: 7, name: 'Palace Guard', faction: 'Guild' }, { value: 1, name: 'Hired Blade', faction: 'Rebellion' }],
      [{ value: 5, name: 'Saboteur', faction: 'Rebellion' }],
    );

    const actor = createActor(createMatchMachine(game));
    actor.start();

    actor.send({ type: 'PLAY_CARD_A', handIndex: 0 });
    actor.send({ type: 'PLAY_CARD_B', handIndex: 0 });
    actor.send({ type: 'CHOOSE_TARGET', payload: { type: 'palace-guard-faction', faction: 'Guild' } });
    actor.send({ type: 'RESPOND', payload: { discardsHandIndex: null } });

    const snapshot = actor.getSnapshot();
    expect(snapshot.context.game.encounters[0].cardB.modifiers).toEqual([7]);
  });

  test('Palace Guard: opponent timeout after 2 minutes defaults to decline (least-powerful)', () => {
    vi.useFakeTimers();
    try {
      const game = makeGame(
        [{ value: 15, name: 'Inventor', faction: 'Guild' }, { value: 3, name: 'Surgeon', faction: 'Guild' }],
        [{ value: 4, name: 'Mediator', faction: 'Dynasty' }],
        [{ value: 7, name: 'Palace Guard', faction: 'Guild' }, { value: 1, name: 'Hired Blade', faction: 'Rebellion' }],
        [{ value: 5, name: 'Saboteur', faction: 'Rebellion' }],
      );
      const actor = createActor(createMatchMachine(game));
      actor.start();

      actor.send({ type: 'PLAY_CARD_A', handIndex: 0 });
      actor.send({ type: 'PLAY_CARD_B', handIndex: 0 });
      actor.send({ type: 'CHOOSE_TARGET', payload: { type: 'palace-guard-faction', faction: 'Guild' } });
      expect(actor.getSnapshot().value).toBe('awaitingOpponentResponse');

      vi.advanceTimersByTime(120_000);

      const snapshot = actor.getSnapshot();
      expect(snapshot.value).toEqual({ awaitingPlay: { playerA: 'waiting', playerB: 'waiting' } });
      expect(snapshot.context.game.encounters[0].cardB.modifiers).toEqual([7]); // declined by default
    } finally {
      vi.useRealTimers();
    }
  });

  test('an ability that sets a winner directly (Djinn losing) ends the match immediately, in gameOver', () => {
    const game = makeGame(
      [{ value: 15, name: 'Inventor', faction: 'Guild' }],
      [],
      [{ value: 16, name: 'Djinn', faction: 'Dynasty' }],
      [],
    );
    // A -2 modifier queued for B's next play drops Djinn's influence to 14, so it genuinely loses to Inventor (15).
    game.players.B.pendingModifiers = [-2];

    const actor = createActor(createMatchMachine(game));
    actor.start();

    actor.send({ type: 'PLAY_CARD_A', handIndex: 0 });
    actor.send({ type: 'PLAY_CARD_B', handIndex: 0 }); // Djinn (16-2=14) loses to Inventor (15) -> Djinn's ability fires

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe('gameOver');
    expect(snapshot.context.game.winner).toBe('B');
  });

  test('5+ signets at round end sends the machine to gameOver', () => {
    const game = makeGame(
      [{ value: 16, name: 'Djinn', faction: 'Dynasty' }],
      [{ value: 15, name: 'Inventor', faction: 'Guild' }, { value: 11, name: 'Clockmaker', faction: 'Guild' }, { value: 9, name: 'Ambusher', faction: 'Rebellion' }, { value: 8, name: 'Judge', faction: 'Dynasty' }],
      [{ value: 3, name: 'Surgeon', faction: 'Guild' }],
      [{ value: 5, name: 'Saboteur', faction: 'Rebellion' }, { value: 6, name: 'Fortune Teller', faction: 'Academy' }, { value: 10, name: 'Puppeteer', faction: 'Academy' }],
    );
    // Pre-load 4 already-won encounters for A so the 5th (this round) crosses the win threshold.
    for (let i = 0; i < 4; i++) {
      game.encounters.push({
        cardA: { card: { value: 20 + i, name: 'x' }, owner: 'A', modifiers: [] },
        cardB: { card: { value: 1, name: 'y' }, owner: 'B', modifiers: [] },
        signetHolder: 'A',
      });
    }

    const actor = createActor(createMatchMachine(game));
    actor.start();

    actor.send({ type: 'PLAY_CARD_A', handIndex: 0 }); // Djinn (16)
    actor.send({ type: 'PLAY_CARD_B', handIndex: 0 }); // Surgeon (3) — loses without discarding both cards, so A keeps the 5th signet

    const snapshot = actor.getSnapshot();
    expect(snapshot.value).toBe('gameOver');
    expect(snapshot.context.game.winner).toBe('A');
  });

  test('Fortune Teller: the flagged player must submit before their opponent can', () => {
    // B's Fortune Teller loses to A's Inventor -> flags A to reveal first next round.
    const game = makeGame(
      [{ value: 15, name: 'Inventor', faction: 'Guild' }, { value: 9, name: 'Ambusher', faction: 'Rebellion' }],
      [{ value: 4, name: 'Mediator', faction: 'Dynasty' }],
      [{ value: 6, name: 'Fortune Teller', faction: 'Academy' }, { value: 1, name: 'Hired Blade', faction: 'Rebellion' }],
      [{ value: 5, name: 'Saboteur', faction: 'Rebellion' }],
    );
    const actor = createActor(createMatchMachine(game));
    actor.start();

    actor.send({ type: 'PLAY_CARD_A', handIndex: 0 }); // Inventor (15)
    actor.send({ type: 'PLAY_CARD_B', handIndex: 0 }); // Fortune Teller (6) loses -> flags A for next round
    expect(actor.getSnapshot().context.game.nextEncounterFaceUpFor).toBe('A');
    expect(actor.getSnapshot().value).toEqual({ awaitingPlay: { playerA: 'waiting', playerB: 'waiting' } });

    // B tries to go first next round — blocked, since A is flagged to submit first.
    actor.send({ type: 'PLAY_CARD_B', handIndex: 0 });
    expect(actor.getSnapshot().value).toEqual({ awaitingPlay: { playerA: 'waiting', playerB: 'waiting' } });

    // A submits (allowed, since A is the flagged player) — B's earlier attempt never landed.
    actor.send({ type: 'PLAY_CARD_A', handIndex: 0 });
    expect(actor.getSnapshot().value).toEqual({ awaitingPlay: { playerA: 'submitted', playerB: 'waiting' } });

    // Now B can submit, completing the round — and the flag is cleared for the round after.
    actor.send({ type: 'PLAY_CARD_B', handIndex: 0 });
    expect(actor.getSnapshot().context.game.nextEncounterFaceUpFor).toBeUndefined();
  });
});
