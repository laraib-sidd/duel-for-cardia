const SOUNDS = {
  play: '/sounds/card-play.ogg',
  win: '/sounds/encounter-win.ogg',
  lose: '/sounds/encounter-lose.ogg',
  gameOver: '/sounds/game-over.ogg',
} as const;

type SoundName = keyof typeof SOUNDS;

const cache = new Map<SoundName, HTMLAudioElement>();
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('cardia-muted') === 'true';

export function playSound(name: SoundName): void {
  if (muted) return;
  let audio = cache.get(name);
  if (!audio) {
    audio = new Audio(SOUNDS[name]);
    cache.set(name, audio);
  }
  audio.currentTime = 0;
  // In real browsers audio.play() returns a Promise (rejecting under autoplay-policy);
  // in jsdom it returns undefined and logs "not implemented". Guard both: only attach
  // .catch() when a thenable is actually returned, so neither throws into the caller.
  const played = audio.play();
  if (played && typeof (played as Promise<void>).then === 'function') {
    void (played as Promise<void>).catch(() => {});
  }
}

export function setMuted(value: boolean): void {
  muted = value;
  localStorage.setItem('cardia-muted', String(value));
}

export function isMuted(): boolean {
  return muted;
}
