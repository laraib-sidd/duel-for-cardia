import { useState } from 'react';
import { AI_ROSTER, aiById, sanitizeName, DEFAULT_NAME, type PlayerProfile } from './profile.js';

export interface OnboardingProps {
  onComplete: (profile: PlayerProfile) => void;
}

const DIFFICULTIES = [
  { id: 'guided', label: 'Guided', note: 'Makes simpler plays and leaves you room to learn.' },
  { id: 'recommended', label: 'Recommended', note: 'A fair match while you learn the game.' },
  { id: 'competitive', label: 'Competitive', note: 'Plans further ahead and punishes obvious mistakes.' },
] as const;

export function Onboarding({ onComplete }: OnboardingProps) {
  const [step, setStep] = useState<'name' | 'opponent'>('name');
  const [nameInput, setNameInput] = useState('');
  const [aiId, setAiId] = useState(AI_ROSTER[0].id);
  const [difficulty, setDifficulty] = useState<'guided' | 'recommended' | 'competitive'>('recommended');

  const advanceName = () => {
    setStep('opponent');
  };

  const beginDuel = () => {
    onComplete({
      displayName: sanitizeName(nameInput),
      aiId,
      difficulty,
    });
  };

  return (
    <div className="onboarding">
      {step === 'name' ? (
        <>
          <div className="onboarding-title">Duel for Cardia</div>
          <div className="onboarding-sub">Learn the basics, then challenge an opponent.</div>

          <label htmlFor="player-name">What should we call you?</label>
          <input
            id="player-name"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') advanceName();
            }}
            autoFocus
          />
          <p className="onboarding-hint">Your name stays on this device. No account required.</p>

          <div className="onboarding-actions">
            <button className="lobby-primary" onClick={advanceName}>
              Continue
            </button>
            <button
              className="lobby-join-btn"
              onClick={() => {
                setNameInput('');
                advanceName();
              }}
            >
              Use Player
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="onboarding-title">Choose your opponent</div>

          <div role="radiogroup" aria-label="Choose your opponent">
            {AI_ROSTER.map((ai) => {
              const checked = aiId === ai.id;
              return (
                <button
                  key={ai.id}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  className="opponent-option"
                  onClick={() => setAiId(ai.id)}
                >
                  <span className="opponent-name">{ai.name}</span>
                  <span className="opponent-epithet">{ai.epithet}</span>
                  <span className="opponent-aitag">AI OPPONENT</span>
                  <div className="opponent-blurb">{ai.blurb}</div>
                </button>
              );
            })}
          </div>

          <div className="difficulty-row" role="radiogroup" aria-label="Difficulty">
            {DIFFICULTIES.map((d) => {
              const checked = difficulty === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  className="difficulty-option"
                  onClick={() => setDifficulty(d.id)}
                  title={d.note}
                >
                  {d.label}
                </button>
              );
            })}
          </div>

          <p className="fairness-note">
            {aiById(aiId).name} plays by the same rules and sees only what you see.
          </p>

          <div className="onboarding-actions">
            <button
              className="lobby-join-btn"
              onClick={() => setStep('name')}
            >
              Back
            </button>
            <button className="lobby-primary" onClick={beginDuel}>
              Begin duel
            </button>
          </div>
        </>
      )}
    </div>
  );
}