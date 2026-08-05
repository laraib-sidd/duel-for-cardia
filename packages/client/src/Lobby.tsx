import { useState } from 'react';

export interface LobbyProps {
  onCreate: () => void;
  onJoin: (code: string) => void;
}

export function Lobby({ onCreate, onJoin }: LobbyProps) {
  const [code, setCode] = useState('');

  return (
    <div className="lobby">
      <h1>Duel for Cardia</h1>
      <button onClick={onCreate}>Create game</button>

      <div>
        <label htmlFor="room-code">Room code</label>
        <input id="room-code" value={code} onChange={(e) => setCode(e.target.value)} />
        <button disabled={code.trim().length === 0} onClick={() => onJoin(code.trim())}>
          Join
        </button>
      </div>
    </div>
  );
}
