import { useState } from 'react';

export interface MatchMenuProps {
  onResume: () => void;
  onRules: () => void;
  onLeave: () => void;
  /** For a networked match the leave consequence is more significant. */
  networked?: boolean;
}

export function MatchMenu({ onResume, onRules, onLeave, networked }: MatchMenuProps) {
  const [confirmLeave, setConfirmLeave] = useState(false);

  return (
    <div className="modal-overlay">
      <div className="modal-panel match-menu">
        <div className="modal-header">Match menu</div>

        <div className="modal-options">
          <button className="modal-option" onClick={onResume}>
            Resume
          </button>
          <button className="modal-option" onClick={onRules}>
            How to play
          </button>
          <button className="modal-option danger" onClick={() => setConfirmLeave(true)}>
            Leave match
          </button>
        </div>

        {confirmLeave && (
          <div className="match-menu-confirm">
            <p>
              {networked
                ? 'Leave this room? You will disconnect and the match will be lost.'
                : 'Leave this duel? The match will be lost.'}
            </p>
            <div className="modal-actions">
              <button className="modal-cancel" onClick={() => setConfirmLeave(false)}>
                Cancel
              </button>
              <button className="modal-confirm danger" onClick={onLeave}>
                Leave
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
