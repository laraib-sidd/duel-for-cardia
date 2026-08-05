import type { AbilityResolver } from '../types.js';
import { hiredBladeResolver } from './hired-blade.js';
import { mediatorResolver } from './mediator.js';
import { saboteurResolver } from './saboteur.js';
import { fortuneTellerResolver } from './fortune-teller.js';
import { judgeResolver } from './judge.js';
import { clockmakerResolver } from './clockmaker.js';
import { treasurerResolver } from './treasurer.js';
import { djinnResolver } from './djinn.js';
import { surgeonResolver } from './surgeon.js';

/**
 * Deck I resolvers confirmed against the official rulebook and the real card
 * faces (docs/reference/cards.json is the source of truth for exact wording).
 *
 * NOT registered here — these need a per-activation player choice, so they're
 * resolver *factories* built by the caller (UI/server) once a target is picked,
 * not fixed functions: Void Mage (2), Palace Guard (7, plus the opponent's own
 * decision), Ambusher (9, faction choice), Puppeteer (10, random hand index),
 * Inventor (15), Magistra (14, and only wired in the engine — no demo UI yet
 * to pick which card to copy), Swamp Guardian (13, which past encounter).
 */
export const deckIResolvers: Partial<Record<number, AbilityResolver>> = {
  1: hiredBladeResolver,
  3: surgeonResolver,
  4: mediatorResolver,
  5: saboteurResolver,
  6: fortuneTellerResolver,
  8: judgeResolver,
  11: clockmakerResolver,
  12: treasurerResolver,
  16: djinnResolver,
};
