import { useEffect, useRef, useState } from 'react';
import { DECK_I } from '@cardia/engine';
import { CARD_ABILITY_TEXT } from './card-text.js';

export interface RulesModalProps {
  onClose: () => void;
}

const HOW_TO_PLAY: { heading: string; body: string }[] = [
  {
    heading: 'How a round works',
    body: 'Each round, you and your opponent each play one card from your hand, face-down, then reveal together. Whoever played the higher influence (the card\'s number, plus any active modifiers) wins the encounter and earns a signet. First to 5 signets wins the match.',
  },
  {
    heading: 'Ties',
    body: "If both cards have equal influence, no one gets a signet — unless a card's ability says otherwise.",
  },
  {
    heading: 'Abilities',
    body: "The losing card's printed ability activates automatically after the encounter resolves (a few winning cards have \"ongoing\" abilities that stay active too — check the card text). Some abilities need you to make a choice when they trigger (a target, a faction, etc.) — you'll get a prompt when that happens.",
  },
  {
    heading: 'Hands and decks',
    body: 'You draw exactly 1 new card at the end of every round — hands aren\'t refilled to full each time. If your deck runs out, you simply stop drawing; if you ever can\'t play a card at all, your opponent wins immediately.',
  },
];

export function RulesModal({ onClose }: RulesModalProps) {
  const [tab, setTab] = useState<'howto' | 'cards'>('howto');
  const closeRef = useRef<HTMLButtonElement | null>(null);

  // Focus the close button on open; Escape closes (keyboard accessibility).
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-overlay">
      <div className="modal-panel rules-modal-panel">
        <div className="rules-modal-tabs">
          <button className={tab === 'howto' ? 'rules-tab active' : 'rules-tab'} onClick={() => setTab('howto')}>
            How to play
          </button>
          <button className={tab === 'cards' ? 'rules-tab active' : 'rules-tab'} onClick={() => setTab('cards')}>
            Card Reference
          </button>
        </div>

        {tab === 'howto' ? (
          <div className="rules-howto">
            {HOW_TO_PLAY.map((section) => (
              <section key={section.heading}>
                <h3>{section.heading}</h3>
                <p>{section.body}</p>
              </section>
            ))}
          </div>
        ) : (
          <div className="rules-cards">
            {DECK_I.map((card) => (
              <div className="rules-card" key={card.value}>
                <div className="rules-card-head">
                  <span className="rules-card-name">{card.name}</span>
                  {card.faction && <span className={`rules-card-faction ${card.faction.toLowerCase()}`}>{card.faction}</span>}
                  <span className="rules-card-value">{card.value}</span>
                </div>
                <div className="rules-card-ability">{CARD_ABILITY_TEXT[card.value] ?? ''}</div>
              </div>
            ))}
          </div>
        )}

        <div className="rules-modal-close">
          <button ref={closeRef} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}