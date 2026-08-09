import { useLayoutEffect, useRef, useState } from 'react';

export interface CardTooltipProps {
  anchorRef: React.RefObject<HTMLElement>;
  visible: boolean;
  abilityText: string;
}

/**
 * Floating tooltip showing a card's ability text on hover/focus. Positioned above the
 * anchor and centered, flipping below if it would clip off the top of the viewport, with
 * left/right clamped to the visible area.
 */
export function CardTooltip({ anchorRef, visible, abilityText }: CardTooltipProps) {
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const selfRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!visible || !abilityText) {
      setPos(null);
      return;
    }
    const anchor = anchorRef.current;
    const self = selfRef.current;
    if (!anchor || !self) return;

    const a = anchor.getBoundingClientRect();
    const t = self.getBoundingClientRect();
    const gap = 8;
    let top = a.top - t.height - gap;
    if (top < 8) top = a.bottom + gap; // flip below if it would clip the top
    let left = a.left + a.width / 2 - t.width / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - t.width - 8));
    setPos({ left, top });
  }, [visible, abilityText, anchorRef]);

  if (!visible || !abilityText) return null;

  return (
    <div className="card-tooltip" ref={selfRef} style={pos ?? undefined} role="tooltip">
      {abilityText}
    </div>
  );
}