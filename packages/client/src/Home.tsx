import { aiById, type PlayerProfile } from './profile.js';

export interface HomeProps {
  profile: PlayerProfile;
  onNewDuel: () => void;
  onLearn: () => void;
  onSettings: () => void;
}

export function Home({ profile, onNewDuel, onLearn, onSettings }: HomeProps) {
  const ai = aiById(profile.aiId);
  return (
    <div className="home">
      <div className="home-title">Duel for Cardia</div>
      <div className="home-sub">Welcome, {profile.displayName}</div>

      <div className="home-actions">
        <button className="home-primary" onClick={onNewDuel}>
          New Duel
        </button>
        <button className="home-secondary" onClick={onLearn}>
          Learn the game
        </button>
        <button className="home-secondary" onClick={onSettings}>
          Settings
        </button>
      </div>

      <div className="home-identity">
        <div>Playing as {profile.displayName}</div>
        <div>
          Last opponent: {ai.name} ·{' '}
          {profile.difficulty.charAt(0).toUpperCase() + profile.difficulty.slice(1)}
        </div>
        <button className="home-identity-edit" onClick={onSettings}>
          Change profile / settings
        </button>
      </div>
    </div>
  );
}