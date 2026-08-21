import type { CoachHint } from './coaching.js';

export interface CoachHintBannerProps {
  hint: CoachHint;
  onDismiss: () => void;
}

/** A small dismissible coaching banner shown on the first occurrence of a concept. */
export function CoachHintBanner({ hint, onDismiss }: CoachHintBannerProps) {
  return (
    <div className="coach-banner" role="status">
      <span className="coach-banner-text">{hint.text}</span>
      <button className="coach-banner-dismiss" onClick={onDismiss} aria-label="Dismiss coaching tip">
        ✕
      </button>
    </div>
  );
}