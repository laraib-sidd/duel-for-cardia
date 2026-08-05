import { Client } from '@colyseus/sdk';
import { loserOf, type EncounterSlot, type Faction } from '@cardia/engine';

/**
 * Local-testing helper: joins an existing room as player B and plays randomly.
 * Not part of the real game — no bot mode is offered to real players.
 * Usage: npm run bot --workspace=@cardia/server -- <roomId> [serverUrl]
 */
const roomId = process.argv[2];
const serverUrl = process.argv[3] ?? 'ws://localhost:2567';

if (!roomId) {
  console.error('Usage: npm run bot --workspace=@cardia/server -- <roomId> [serverUrl]');
  process.exit(1);
}

const FACTIONS: Faction[] = ['Rebellion', 'Academy', 'Guild', 'Dynasty'];
const MAGISTRA_COPYABLE_VALUES = [1, 3, 6, 16]; // fixed-function instant abilities only

function randomChoice<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

async function main() {
  const client = new Client(serverUrl);
  const room = await client.joinById(roomId, {});
  console.log(`[bot] joined room ${roomId}`);

  let latest: { value: unknown; game: any } | null = null;
  let lastActedKey = '';

  room.onMessage('assignedSlot', (msg: { slot: string }) => {
    console.log(`[bot] assigned slot ${msg.slot}`);
  });

  room.onMessage('state', (msg: { value: unknown; game: any }) => {
    latest = msg;
    act();
  });

  room.send('REQUEST_STATE', {});

  function currentLoser(): { slot: EncounterSlot; owner: 'A' | 'B' } | null {
    if (!latest) return null;
    const slot = latest.game.encounters[latest.game.encounters.length - 1];
    if (!slot) return null;
    const loser = loserOf(slot);
    if (!loser) return null;
    return { slot, owner: loser.owner };
  }

  function act() {
    if (!latest) return;
    const value = latest.value;
    const encountersSoFar = latest.game.encounters.length;
    // The server re-broadcasts on every processed event, even ones that don't change
    // the machine's state (e.g. a resend after we've already submitted). Without this
    // guard the bot would resend a fresh random choice on every single broadcast tick.
    const actionKey = `${JSON.stringify(value)}:${encountersSoFar}`;
    if (actionKey === lastActedKey) return;

    if (value === 'gameOver') {
      console.log(`[bot] game over. winner: ${latest.game.winner}`);
      lastActedKey = actionKey;
      return;
    }

    if (value === 'awaitingAbilityChoice') {
      const loser = currentLoser();
      if (!loser || loser.owner !== 'B') return; // human's card lost — let the browser UI choose
      const lastIndex = encountersSoFar - 1;
      const loserValue = loserOf(loser.slot)!.card.value;
      const payload = buildChoicePayload(loserValue, lastIndex);
      console.log(`[bot] CHOOSE_TARGET for card ${loserValue}:`, payload);
      room.send('CHOOSE_TARGET', { payload });
      lastActedKey = actionKey;
      return;
    }

    if (value === 'awaitingOpponentResponse') {
      const loser = currentLoser();
      // Palace Guard's owner is the one being responded to; the OTHER player responds.
      if (!loser || loser.owner !== 'A') return; // bot only responds when human (A) played Palace Guard
      console.log('[bot] RESPOND: declining');
      room.send('RESPOND', { payload: { discardsHandIndex: null } });
      lastActedKey = actionKey;
      return;
    }

    // awaitingPlay: play a random card from hand if we have one.
    const hand = latest.game.players.B.hand;
    if (Array.isArray(hand) && hand.length > 0) {
      const handIndex = Math.floor(Math.random() * hand.length);
      console.log(`[bot] PLAY_CARD_B index ${handIndex} (${hand[handIndex]?.name})`);
      room.send('PLAY_CARD_B', { handIndex });
      lastActedKey = actionKey;
    }
  }

  function buildChoicePayload(loserValue: number, lastIndex: number): unknown {
    switch (loserValue) {
      case 2: // Void Mage
        return { side: randomChoice(['cardA', 'cardB']), clear: randomChoice(['modifiers', 'ongoingTokens']) };
      case 7: // Palace Guard — faction pick; opponent's discard-or-decline is handled in awaitingOpponentResponse
        return { faction: randomChoice(FACTIONS) };
      case 9: // Ambusher
        return { faction: randomChoice(FACTIONS) };
      case 13: // Swamp Guardian
        return { targetEncounterIndex: Math.max(0, lastIndex - 1) };
      case 14: // Magistra
        return { copiedCardValue: randomChoice(MAGISTRA_COPYABLE_VALUES) };
      case 15: // Inventor
        return { selfDelta: 0, otherEncounterIndex: lastIndex, otherSide: 'cardA', otherDelta: 0 };
      default:
        return {};
    }
  }
}

main().catch((err) => {
  console.error('[bot] fatal error:', err);
  process.exit(1);
});
