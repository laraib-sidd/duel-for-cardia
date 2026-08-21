export interface AppHeaderProps {
  onOpenRules: () => void;
  /** Omit entirely on the lobby (no active match yet to mute). */
  onToggleMute?: () => void;
  muted?: boolean;
}

export function AppHeader({ onOpenRules, onToggleMute, muted }: AppHeaderProps) {
  return (
    <header className="app-header">
      <span className="app-header-title">🂠 Duel for Cardia</span>
      <div className="app-header-actions">
        {onToggleMute && (
          <button className="app-header-icon" onClick={onToggleMute} aria-label="Toggle sound">
            {muted ? '🔇' : '🔊'}
          </button>
        )}
        <button className="app-header-icon" onClick={onOpenRules} aria-label="How to play">
          ?
        </button>
      </div>
    </header>
  );
}