import type { Card } from './types.js';

/** Deck I, values 1-16. Kept in sync with docs/reference/cards.json — that file is the source of truth. */
export const DECK_I: Card[] = [
  { value: 1, name: 'Hired Blade', faction: 'Rebellion' },
  { value: 2, name: 'Void Mage', faction: 'Academy' },
  { value: 3, name: 'Surgeon', faction: 'Guild' },
  { value: 4, name: 'Mediator', faction: 'Dynasty' },
  { value: 5, name: 'Saboteur', faction: 'Rebellion' },
  { value: 6, name: 'Fortune Teller', faction: 'Academy' },
  { value: 7, name: 'Palace Guard', faction: 'Guild' },
  { value: 8, name: 'Judge', faction: 'Dynasty' },
  { value: 9, name: 'Ambusher', faction: 'Rebellion' },
  { value: 10, name: 'Puppeteer', faction: 'Academy' },
  { value: 11, name: 'Clockmaker', faction: 'Guild' },
  { value: 12, name: 'Treasurer', faction: 'Dynasty' },
  { value: 13, name: 'Swamp Guardian', faction: 'Rebellion' },
  { value: 14, name: 'Magistra', faction: 'Academy' },
  { value: 15, name: 'Inventor', faction: 'Guild' },
  { value: 16, name: 'Djinn', faction: 'Dynasty' },
];
