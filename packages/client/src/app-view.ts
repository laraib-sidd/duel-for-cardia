export type AppView =
  | 'home'
  | 'new-duel'
  | 'learn'
  | 'settings'
  | 'match';

/** The route target for a "mode" choice — local AI config vs friend match share the New Duel screen. */
export interface NewDuelRoute {
  view: 'new-duel';
  mode: 'local' | 'networked';
}

export type Route = AppView | NewDuelRoute;