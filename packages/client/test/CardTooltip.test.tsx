import { describe, expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { CardTooltip } from '../src/CardTooltip.js';

describe('CardTooltip', () => {
  test('renders nothing when not visible', () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(
      <div ref={ref}>
        <CardTooltip anchorRef={ref} visible={false} abilityText="X" />
      </div>,
    );
    expect(container.querySelector('.card-tooltip')).toBeNull();
  });

  test('renders the ability text when visible', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <div ref={ref}>
        <CardTooltip anchorRef={ref} visible={true} abilityText="Discard both cards." />
      </div>,
    );
    expect(screen.getByText('Discard both cards.')).toBeInTheDocument();
  });
});