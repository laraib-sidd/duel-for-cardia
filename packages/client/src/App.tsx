import { useReducer, useState } from 'react';
import { useMatchStore } from './store.js';
import { AppHeader } from './AppHeader.js';
import { Lobby } from './Lobby.js';
import { GameBoard, type FilteredGame } from './GameBoard.js';
import { EncounterRow } from './EncounterRow.js';
import { AbilityPrompt } from './AbilityPrompt.js';
import { EventLog } from './EventLog.js';
import { RulesModal } from './RulesModal.js';
import { Onboarding } from './Onboarding.js';
import { describePhase } from './phase-text.js';
import { createMatch, joinMatch, playCard, chooseTarget, respond } from './connection.js';
import { startLocal, playCard as localPlayCard, chooseTarget as localChooseTarget, respond as localRespond } from './local-connection.js';
import { isMuted, playSound, setMuted } from './sound.js';
import { loadProfile, saveProfile, type PlayerProfile } from './profile.js';
import { nextHint, loadSeenHints, saveSeenHints, type CoachHint } from './coaching.js';
import { CoachHintBanner } from './CoachHintBanner.js';

export function App() {
  const slot = useMatchStore((s) => s.slot);
  const roomState = useMatchStore((s) => s.roomState);
  const mode = useMatchStore((s) => s.mode);
  const selectedCardIndex = useMatchStore((s) => s.selectedCardIndex);
  const selectCard = useMatchStore((s) => s.selectCard);
  const clearSelection = useMatchStore((s) => s.clearSelection);

  const [profile, setProfile] = useState<PlayerProfile | null>(() => loadProfile());
  const [roomLink, setRoomLink] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [seenHints, setSeenHints] = useState<Set<string>>(() => loadSeenHints());
  const [, forceRerender] = useReducer((c) => c + 1, 0);

  const dismissHint = () => {
    const next = new Set(seenHints);
    // Compute the current hint so we can mark it seen.
    if (slot && roomState) {
      const hint = nextHint(roomState.eventLog ?? [], next, slot);
      if (hint) next.add(hint.id);
    }
    saveSeenHints(next);
    setSeenHints(next);
  };

  const activeHint: CoachHint | null =
    slot && roomState ? nextHint(roomState.eventLog ?? [], seenHints, slot) : null;

  const handleToggleMute = () => {
    setMuted(!isMuted());
    forceRerender();
  };

  const handleCreate = async () => {
    const roomId = await createMatch(profile?.displayName ?? 'Player');
    setRoomLink(`${window.location.origin}/join/${roomId}`);
  };

  const handleJoin = async (codeOrLink: string) => {
    const roomId = codeOrLink.split('/').pop() ?? codeOrLink;
    await joinMatch(roomId, profile?.displayName ?? 'Player');
  };

  const handlePlayVsAI = () => {
    if (profile) startLocal(profile);
  };

  const handlePlayCard = (index: number) => {
    if (!slot) return;
    if (mode === 'local') localPlayCard(slot, index);
    else playCard(slot, index);
    playSound('play');
    clearSelection();
  };

  const handleChooseTarget = (payload: unknown) => {
    if (mode === 'local') localChooseTarget(payload);
    else chooseTarget(payload);
  };

  const handleRespond = (discardsHandIndex: number | null) => {
    if (mode === 'local') localRespond(discardsHandIndex);
    else respond(discardsHandIndex);
  };

  const handleRematch = () => {
    if (mode === 'local' && profile) startLocal(profile);
    // Networked rematch needs a fresh room — out of scope for local-mode pass.
  };

  const handleExit = () => {
    useMatchStore.getState().reset();
  };

  const isInGame = !!(slot && roomState);

  // First-run gate: no profile yet -> show onboarding before the lobby.
  if (!profile) {
    return (
      <div className="app">
        <AppHeader onOpenRules={() => setShowRules(true)} />
        <div className="board">
          <Onboarding
            onComplete={(p) => {
              saveProfile(p);
              setProfile(p);
            }}
          />
        </div>
        {showRules && <RulesModal onClose={() => setShowRules(false)} />}
      </div>
    );
  }

  // Rendered on both screens: the room banner must not vanish as soon as slot is assigned.
  const roomLinkBanner = roomLink ? (
    <p className="room-link-banner">
      Share this link with your friend: <code>{roomLink}</code>
    </p>
  ) : null;

  return (
    <div className="app">
      <AppHeader
        onOpenRules={() => setShowRules(true)}
        onToggleMute={isInGame ? handleToggleMute : undefined}
        muted={isMuted()}
      />

      {isInGame ? (
        <div className="board">
          {roomLinkBanner}
          <GameBoard
            slot={slot!}
            phase={typeof roomState!.value === 'string' ? roomState!.value : JSON.stringify(roomState!.value)}
            phaseDescription={describePhase(roomState!.value, roomState!.game as FilteredGame, slot!, roomState!.presentation)}
            game={roomState!.game as FilteredGame}
            presentation={roomState!.presentation}
            aiThinking={roomState!.aiThinking}
            selectedCardIndex={selectedCardIndex}
            onSelectCard={selectCard}
            onPlayCard={handlePlayCard}
            onRematch={handleRematch}
            onExit={handleExit}
          />
          {activeHint && <CoachHintBanner hint={activeHint} onDismiss={dismissHint} />}
          <div>
            <div className="section-label">Encounter history</div>
            <EncounterRow encounters={(roomState!.game as FilteredGame).encounters.slice(0, -1)} />
          </div>
          <div>
            <div className="section-label">Round log</div>
            <EventLog events={roomState!.eventLog ?? []} presentation={roomState!.presentation} />
          </div>
          <AbilityPrompt
            slot={slot!}
            phase={typeof roomState!.value === 'string' ? roomState!.value : JSON.stringify(roomState!.value)}
            game={roomState!.game as FilteredGame}
            pendingPalaceGuardFaction={roomState!.pendingPalaceGuardFaction ?? null}
            ownHandForResponse={(roomState!.game as FilteredGame).players[slot!].hand.filter((c): c is NonNullable<typeof c> => c !== null)}
            legalChoices={roomState!.legalChoices}
            onChooseTarget={handleChooseTarget}
            onRespond={handleRespond}
          />
          {showRules && <RulesModal onClose={() => setShowRules(false)} />}
        </div>
      ) : (
        <div className="board">
          <Lobby onCreate={handleCreate} onJoin={handleJoin} onPlayVsAI={handlePlayVsAI} />
          {roomLinkBanner}
          {showRules && <RulesModal onClose={() => setShowRules(false)} />}
        </div>
      )}
    </div>
  );
}