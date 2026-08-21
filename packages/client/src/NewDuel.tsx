import { useState } from 'react';
import { AI_ROSTER, aiById, sanitizeName, type PlayerProfile } from './profile.js';

const DIFFICULTIES = [
  { id: 'guided', label: 'Guided', note: 'Makes simpler plays and leaves you room to learn.' },
  { id: 'recommended', label: 'Recommended', note: 'A fair match while you learn the game.' },
  { id: 'competitive', label: 'Competitive', note: 'Plans further ahead and punishes obvious mistakes.' },
] as const;

export interface NewDuelProps {
  profile: PlayerProfile;
  onStartLocal: (cfg: { aiId: string; difficulty: PlayerProfile['difficulty'] }) => void;
  onCreateMatch: () => void;
  onJoinMatch: (code: string) => void;
  onBack: () => void;
}

export function NewDuel({ profile, onStartLocal, onCreateMatch, onJoinMatch, onBack }: NewDuelProps) {
  const [mode, setMode] = useState<'local' | 'networked'>('local');
  const [aiId, setAiId] = useState(profile.aiId);
  const [difficulty, setDifficulty] = useState<PlayerProfile['difficulty']>(profile.difficulty);
  const [code, setCode] = useState('');

  const ai = aiById(aiId);

  return (
    <div className="newduel">
      <div className="newduel-title">New Duel</div>

      <div className="newduel-mode-row" role="radiogroup" aria-label="Mode">
        <button
          type="button"
          role="radio"
          aria-checked={mode === 'local'}
          className={`newduel-mode ${mode === 'local' ? 'selected' : ''}`}
          onClick={() => setMode('local')}
        >
          Practice vs AI
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={mode === 'networked'}
          className={`newduel-mode ${mode === 'networked' ? 'selected' : ''}`}
          onClick={() => setMode('networked')}
        >
          Friend Match
        </button>
      </div>

      {mode === 'local' ? (
        <>
          <div className="newduel-section-label">Opponent</div>
          <div role="radiogroup" aria-label="Choose your opponent">
            {AI_ROSTER.map((opponent) => {
              const checked = aiId === opponent.id;
              return (
                <button
                  key={opponent.id}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  className="opponent-option"
                  onClick={() => setAiId(opponent.id)}
                >
                  <span className="opponent-name">{opponent.name}</span>
                  <span className="opponent-epithet">{opponent.epithet}</span>
                  <span className="opponent-aitag">AI OPPONENT</span>
                  <div className="opponent-blurb">{opponent.blurb}</div>
                </button>
              );
            })}
          </div>

          <div className="newduel-section-label">Difficulty</div>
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

          <p className="fairness-note">{sanitizeName(ai.name)} plays by the same rules and sees only what you see.</p>

          <button
            className="newduel-start"
            onClick={() => onStartLocal({ aiId, difficulty })}
          >
            Start Duel
          </button>
        </>
      ) : (
        <>
          <div className="newduel-section-label">Friend Match</div>
          <div className="lobby-join">
            <button className="lobby-primary" onClick={onCreateMatch}>
              Create room
            </button>
          </div>

          <div className="lobby-divider">
            <span>or</span>
          </div>

          <div className="lobby-join">
            <label htmlFor="newduel-room-code">Room code</label>
            <div className="lobby-join-row">
              <input
                id="newduel-room-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. abc123"
              />
              <button
                className="lobby-join-btn"
                disabled={code.trim().length === 0}
                onClick={() => onJoinMatch(code.trim())}
              >
                Join
              </button>
            </div>
          </div>
        </>
      )}

      <button className="newduel-back" onClick={onBack}>
        Back
      </button>
    </div>
  );
}