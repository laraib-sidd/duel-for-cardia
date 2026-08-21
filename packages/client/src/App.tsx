import { useReducer, useState } from 'react';
import { useMatchStore } from './store.js';
import { AppHeader } from './AppHeader.js';
import { GameBoard, type FilteredGame } from './GameBoard.js';
import { EncounterRow } from './EncounterRow.js';
import { AbilityPrompt } from './AbilityPrompt.js';
import { EventLog } from './EventLog.js';
import { RulesModal } from './RulesModal.js';
import { Onboarding } from './Onboarding.js';
import { Home } from './Home.js';
import { NewDuel } from './NewDuel.js';
import { Settings } from './Settings.js';
import { MatchMenu } from './MatchMenu.js';
import { describePhase } from './phase-text.js';
import { createMatch, joinMatch, playCard, chooseTarget, respond } from './connection.js';
import { startLocal, playCard as localPlayCard, chooseTarget as localChooseTarget, respond as localRespond } from './local-connection.js';
import { isMuted, playSound, setMuted } from './sound.js';
import { loadProfile, saveProfile, type PlayerProfile } from './profile.js';
import { settingsFromMemory, updateSettings, resetCoaching, resetAllLocal, type ClientSettings } from './app-settings.js';
import { nextHint, loadSeenHints, saveSeenHints, type CoachHint } from './coaching.js';
import { CoachHintBanner } from './CoachHintBanner.js';
import type { Route } from './app-view.js';

export function App() {
  const slot = useMatchStore((s) => s.slot);
  const roomState = useMatchStore((s) => s.roomState);
  const mode = useMatchStore((s) => s.mode);
  const selectedCardIndex = useMatchStore((s) => s.selectedCardIndex);
  const selectCard = useMatchStore((s) => s.selectCard);
  const clearSelection = useMatchStore((s) => s.clearSelection);

  const [profile, setProfile] = useState<PlayerProfile | null>(() => loadProfile());
  const [settings, setSettings] = useState(() => settingsFromMemory());
  const [route, setRoute] = useState<Route>('home');
  const [roomLink, setRoomLink] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showMatchMenu, setShowMatchMenu] = useState(false);
  const [seenHints, setSeenHints] = useState<Set<string>>(() => loadSeenHints());
  const [, forceRerender] = useReducer((c) => c + 1, 0);

  const dismissHint = () => {
    const next = new Set(seenHints);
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

  const handleCreateMatch = async () => {
    const roomId = await createMatch(profile?.displayName ?? 'Player');
    setRoomLink(`${window.location.origin}/join/${roomId}`);
  };

  const handleJoinMatch = async (codeOrLink: string) => {
    const roomId = codeOrLink.split('/').pop() ?? codeOrLink;
    await joinMatch(roomId, profile?.displayName ?? 'Player');
  };

  const handleStartLocal = (cfg: { aiId: string; difficulty: PlayerProfile['difficulty'] }) => {
    if (!profile) return;
    // Persist the chosen configuration so Home/NewDuel reflect it next time.
    const updated: PlayerProfile = { ...profile, aiId: cfg.aiId, difficulty: cfg.difficulty };
    const nextSettings = updateSettings({ ...settings, profile: updated });
    setSettings(nextSettings);
    setProfile(updated);
    startLocal(updated);
    setRoute('match');
  };

  const handleSettingsChange = (next: ClientSettings) => {
    const persisted = updateSettings(next);
    setSettings(persisted);
    setProfile(persisted.profile);
  };

  const handleResetCoaching = () => {
    setSettings((s) => {
      const next = resetCoaching(s);
      // Keep the legacy coaching key in sync (coaching.ts reads it directly).
      try {
        localStorage.setItem('cardia.coach.v1', JSON.stringify([]));
      } catch {
        /* non-fatal */
      }
      return next;
    });
  };

  const handleResetAll = () => {
    const next = resetAllLocal();
    setSettings(next);
    setProfile(null);
    setRoute('home');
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
    if (mode === 'local' && profile) {
      startLocal(profile);
    }
  };

  const handleLeaveMatch = () => {
    useMatchStore.getState().reset();
    setRoute('home');
    setRoomLink(null);
    setShowMatchMenu(false);
  };

  const isInGame = !!(slot && roomState);

  // First-run gate: no profile yet -> show onboarding.
  if (!profile) {
    return (
      <div className="app">
        <AppHeader onOpenRules={() => setShowRules(true)} />
        <div className="board">
          <Onboarding
            onComplete={(p) => {
              saveProfile(p);
              setProfile(p);
              setRoute('home');
            }}
          />
        </div>
        {showRules && <RulesModal onClose={() => setShowRules(false)} />}
      </div>
    );
  }

  const roomLinkBanner = roomLink ? (
    <p className="room-link-banner">
      Share this link with your friend: <code>{roomLink}</code>
    </p>
  ) : null;

  const renderView = () => {
    // route is either a bare view string ('home') or {view, mode} for new-duel.
    const activeView = typeof route === 'string' ? route : route.view;
    switch (activeView) {
      case 'home':
        return (
          <Home
            profile={profile}
            onNewDuel={() => setRoute({ view: 'new-duel', mode: 'local' })}
            onLearn={() => setShowRules(true)}
            onSettings={() => setRoute('settings')}
          />
        );
      case 'new-duel':
        return (
          <NewDuel
            profile={profile}
            onStartLocal={handleStartLocal}
            onCreateMatch={handleCreateMatch}
            onJoinMatch={handleJoinMatch}
            onBack={() => setRoute('home')}
          />
        );
      case 'settings':
        return (
          <Settings
            settings={settings}
            onChange={handleSettingsChange}
            onResetCoaching={handleResetCoaching}
            onResetAll={handleResetAll}
            onBack={() => setRoute('home')}
          />
        );
      default:
        return null;
    }
  };

  // If a match is active, show the game even if route isn't 'match'.
  if (isInGame) {
    return (
      <div className="app">
        <AppHeader
          onOpenRules={() => setShowRules(true)}
          onToggleMute={handleToggleMute}
          muted={isMuted()}
          onOpenMenu={() => setShowMatchMenu(true)}
        />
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
            onExit={handleLeaveMatch}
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
          {showMatchMenu && (
            <MatchMenu
              onResume={() => setShowMatchMenu(false)}
              onRules={() => {
                setShowMatchMenu(false);
                setShowRules(true);
              }}
              onLeave={handleLeaveMatch}
              networked={mode === 'networked'}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <AppHeader onOpenRules={() => setShowRules(true)} />
      <div className="board">{renderView()}</div>
      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}