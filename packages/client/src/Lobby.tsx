import { useState } from 'react';

export interface LobbyProps {
  onCreate: () => void;
  onJoin: (code: string) => void;
  onPlayVsAI: () => void;
}

const isStaticHost =
  typeof window !== 'undefined' && typeof window.location !== 'undefined' && window.location.hostname.endsWith('github.io');

export function Lobby({ onCreate, onJoin, onPlayVsAI }: LobbyProps) {
  const [code, setCode] = useState('');

  const networkDisabledNote = isStaticHost
    ? 'Requires a local server — try Play vs AI instead'
    : undefined;

  return (
    <div className="lobby">
      <div className="lobby-actions">
        <button className="lobby-primary" onClick={onCreate} disabled={isStaticHost} title={networkDisabledNote}>
          Create game
        </button>
        <button className="lobby-primary" onClick={onPlayVsAI}>
          Play vs AI
        </button>
      </div>

      <div className="lobby-divider">
        <span>or</span>
      </div>

      <div className="lobby-join">
        <label htmlFor="room-code">Room code</label>
        <div className="lobby-join-row">
          <input id="room-code" value={code} onChange={(e) => setCode(e.target.value)} disabled={isStaticHost} />
          <button className="lobby-join-btn" disabled={isStaticHost || code.trim().length === 0} onClick={() => onJoin(code.trim())}>
            Join
          </button>
        </div>
        {isStaticHost && (
          <p className="lobby-static-notice">
            Multiplayer needs a locally-running server. Click &quot;Play vs AI&quot; to try the game right now.
          </p>
        )}
      </div>
    </div>
  );
}