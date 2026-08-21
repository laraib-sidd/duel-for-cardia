import { describe, expect, test } from 'vitest';
import { createActor, type Actor } from 'xstate';
import { createMatchMachine } from '../../src/machine.js';
import { countSignets } from '../../src/win-conditions.js';
import { activatePhase2 } from '../../src/ability.js';
import { clockmakerResolver } from '../../src/cards/clockmaker.js';
import { settleAllEncounters } from '../../src/settle.js';
import { makeGame, card, played, encounter, playedWithExtraSignets } from '../fixtures.js';

/**
 * Consequence tests: every card that changes influence / ongoing tokens / row
 * must move the signet(s) as the rulebook requires.
 */

function freshActor(handA: object[], handB: object[]) {
  return createActor(createMatchMachine(makeGame(handA as never, [], handB as never, [])));
}

describe('signet-consequence scenarios', () => {
  test('Treasurer (12): when B loses, the previous winner gains an extra signet (even on an opponent card)', () => {
    const actor = freshActor(
      [card(15, 'Inventor'), card(16, 'Djinn')],
      [card(3, 'Surgeon'), card(12, 'Treasurer')],
    );
    actor.start();
    // Round 1: Inventor(15) beats Surgeon(3) → A wins encounter 0.
    actor.send({ type: 'PLAY_CARD_A', handIndex: 0 });
    actor.send({ type: 'PLAY_CARD_B', handIndex: 0 });
    expect(actor.getSnapshot().context.game.encounters[0].signetHolder).toBe('A');

    // Round 2: Djinn(16) beats Treasurer(12); Treasurer (loser) → +1 extra signet on prev winner (A's Inventor).
    actor.send({ type: 'PLAY_CARD_A', handIndex: 0 });
    actor.send({ type: 'PLAY_CARD_B', handIndex: 0 });
    const snap = actor.getSnapshot();
    expect(snap.context.game.encounters[0].cardA.extraSignets).toBe(1);
    expect(countSignets(snap.context.game, 'A')).toBe(3); // 2 main + 1 treasurer extra
  });

  test('Clockmaker (11): +3 to previous encounter can flip it to a tie, signet returns to supply', () => {
    // Encounter0: A(7) beat B(4) → A holds signet.
    const prevSlot = encounter(played(card(7, 'Palace Guard'), 'A'), played(card(4, 'Mediator'), 'B'), 'A');
    // Encounter1: B's CLOCKMAKER(11) loses to A(16) → Clockmaker's ability fires.
    const curSlot = encounter(played(card(16, 'Djinn'), 'A'), played(card(11, 'Clockmaker'), 'B'), 'A');

    const state = makeGame([card(1)], [], [card(2)], [], [prevSlot, curSlot]);

    // Clockmaker adds +3 to the previous encounter's OWN card (B's Mediator: 4 -> 7),
    // making encounter0 a 7-vs-7 tie → signet returns to supply.
    const after = settleAllEncounters(
      activatePhase2(state, { 11: clockmakerResolver }),
      'clockmaker',
    );
    const enc0 = after.game.encounters[0];
    expect(enc0.cardB.modifiers).toEqual([3]);
    expect(enc0.signetHolder).toBeNull(); // tie
  });

  test('Palace Guard (7): +7 to a losing Palace Guard, signet stays correct after settlement', () => {
    const actor = freshActor(
      [card(15, 'Inventor'), card(3, 'Surgeon')],
      [card(7, 'Palace Guard'), card(5, 'Saboteur')],
    );
    actor.start();
    actor.send({ type: 'PLAY_CARD_A', handIndex: 0 }); // Inventor(15)
    actor.send({ type: 'PLAY_CARD_B', handIndex: 0 }); // Palace Guard(7) loses -> ability
    expect(actor.getSnapshot().value).toBe('awaitingAbilityChoice');
    actor.send({ type: 'CHOOSE_TARGET', payload: { type: 'palace-guard-faction', faction: 'Rebellion' } });
    actor.send({ type: 'RESPOND', payload: { discardsHandIndex: null } }); // decline -> +7
    const snap = actor.getSnapshot();
    expect(snap.context.game.encounters[0].cardB.modifiers).toEqual([7]);
    expect(snap.context.game.encounters[0].signetHolder).toBe('A'); // 7+7=14 < 15
  });

  test('a natural tie awards no signet', () => {
    const actor = freshActor(
      [card(9, 'Ambusher'), card(7, 'Palace Guard')],
      [card(9, 'Ambusher'), card(5, 'Saboteur')],
    );
    actor.start();
    actor.send({ type: 'PLAY_CARD_A', handIndex: 0 });
    actor.send({ type: 'PLAY_CARD_B', handIndex: 0 });
    expect(actor.getSnapshot().context.game.encounters[0].signetHolder).toBeNull();
  });
});
