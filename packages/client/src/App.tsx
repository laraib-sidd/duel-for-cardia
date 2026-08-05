import { useState } from 'react';
import { useMatchStore } from './store.js';
import { Lobby } from './Lobby.js';
import { GameBoard, type FilteredGame } from './GameBoard.js';
import { EncounterRow } from './EncounterRow.js';
import { AbilityPrompt } from './AbilityPrompt.js';
import { describePhase } from './phase-text.js';
import { createMatch, joinMatch, playCard, chooseTarget, respond } from './connection.js';

export function App() {
  const slot = useMatchStore((s) => s.slot);
  const roomState = useMatchStore((s) => s.roomState);
  const selectedCardIndex = useMatchStore((s) => s.selectedCardIndex);
  const selectCard = useMatchStore((s) => s.selectCard);
  const clearSelection = useMatchStore((s) => s.clearSelection);

  const [roomLink, setRoomLink] = useState<string | null>(null);

  const handleCreate = async () => {
    const roomId = await createMatch();
    setRoomLink(`${window.location.origin}/join/${roomId}`);
  };

  const handleJoin = async (codeOrLink: string) => {
    const roomId = codeOrLink.split('/').pop() ?? codeOrLink;
    await joinMatch(roomId);
  };

  const handlePlayCard = (index: number) => {
    if (!slot) return;
    playCard(slot, index);
    clearSelection();
  };

  // Rendered outside the lobby/game branch below: `slot` gets assigned almost
  // immediately after creating a room, so if this lived inside the "not yet
  // in a game" branch it would vanish before there was ever a chance to copy it.
  const roomLinkBanner = roomLink && (
    <p className="room-link-banner">
      Share this link with your friend: <code>{roomLink}</code>
    </p>
  );

  if (!slot || !roomState) {
    return (
      <div>
        <Lobby onCreate={handleCreate} onJoin={handleJoin} />
        {roomLinkBanner}
      </div>
    );
  }

  const game = roomState.game as FilteredGame;
  const phase = typeof roomState.value === 'string' ? roomState.value : JSON.stringify(roomState.value);
  const phaseDescription = describePhase(roomState.value, game, slot);
  const ownHand = game.players[slot].hand.filter((c): c is NonNullable<typeof c> => c !== null);

  return (
    <div className="board">
      {roomLinkBanner}
      <GameBoard
        slot={slot}
        phase={phase}
        phaseDescription={phaseDescription}
        game={game}
        selectedCardIndex={selectedCardIndex}
        onSelectCard={selectCard}
        onPlayCard={handlePlayCard}
      />
      <div>
        <div className="section-label">Encounter history</div>
        <EncounterRow encounters={game.encounters} />
      </div>
      <AbilityPrompt
        slot={slot}
        phase={phase}
        game={game}
        pendingPalaceGuardFaction={roomState.pendingPalaceGuardFaction ?? null}
        ownHandForResponse={ownHand}
        onChooseTarget={chooseTarget}
        onRespond={respond}
      />
    </div>
  );
}
