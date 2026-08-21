/** Deck I ability text, keyed by card value. Source of truth: docs/reference/cards.json. */
export const CARD_ABILITY_TEXT: Record<number, string> = {
  1: 'Discard both this card and the opposing card.',
  2: 'Remove all modifiers or all ongoing tokens from any one card.',
  3: 'Add -5 influence to the next card you play.',
  4: 'This encounter is a tie, while the ongoing token remains. If the token is removed, the higher-influence card immediately wins.',
  5: 'Your opponent discards the top 2 cards of their deck.',
  6: 'In the next encounter, your opponent plays their card face up before you play your card.',
  7: 'Choose a faction. Your opponent may discard 1 card of the chosen faction from their hand. If they do not, add +7 influence to this card.',
  8: 'You win all tied encounters, including upcoming ones.',
  9: 'Choose a faction. Your opponent discards all cards of that faction from their hand.',
  10: "Discard the opposing card. Replace it with a card you randomly draw from your opponent's hand. Its ability is not triggered.",
  11: 'Add +3 influence to your card in the previous encounter as well as to the next card you play. If there is no previous encounter, ignore the first part and resolve the second part as usual.',
  12: 'The card that wins the previous encounter is worth 1 additional signet.',
  13: 'Take one of your other played cards back into your hand and discard its opposing card.',
  14: 'Copy and activate the instant ability of one of your other played cards with the same or higher influence than this card.',
  15: 'Add +3 influence to any one card and -3 influence to any other card.',
  16: 'You win the game.',
};
