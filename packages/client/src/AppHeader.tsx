export interface AppHeaderProps {
  onOpenRules: () => void;
  /** Omit entirely on the lobby (no active match yet to mute). */
  onToggleMute?: () => void;
  muted?: boolean;
  /** Show a match-menu (pause) button; only in an active match. */
  onOpenMenu?: () => void;
}

export function AppHeader({ onOpenRules, onToggleMute, muted, onOpenMenu }: AppHeaderProps) {
  return (
    <header className="app-header">
      <span className="app-header-title">🂠 Duel for Cardia</span>
      <div className="app-header-actions">
        {onOpenMenu && (
          <button className="app-header-icon" onClick={onOpenMenu} aria-label="Match menu">
            ☰
          </button>
        )}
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