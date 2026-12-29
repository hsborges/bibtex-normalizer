/**
 * @author Hudson Silva Borges
 */

import * as ReactSwitch from '@radix-ui/react-switch';
import type { RefAttributes } from 'react';

import { styled } from '../stitches.config';

const StyledSwitch = styled(ReactSwitch.Root, {
  all: 'unset',
  width: 42,
  height: 18,
  backgroundColor: '$gray9',
  border: '1px solid transparent',
  borderRadius: '9999px',
  position: 'relative',
  cursor: 'pointer',
  WebkitTapHighlightColor: 'rgba(0, 0, 0, 0)',
  '&:focus-visible': { outline: '2px solid $teal11', outlineOffset: 2 },
  '&[data-state="checked"]': { backgroundColor: '$teal9' },
  '&[data-disabled]': { border: '1px solid $teal6', cursor: 'not-allowed' },
  // Easier to tap, and looks the same.
  '@sm': { '&::before': { content: '""', position: 'absolute', inset: '-13px 0' } },
});

const StyledThumb = styled(ReactSwitch.Thumb, {
  display: 'block',
  width: 20,
  height: 16,
  backgroundColor: 'white',
  borderRadius: '9999px',
  transition: 'transform 100ms',
  transform: 'translateX(2px)',
  willChange: 'transform',
  '&[data-state="checked"]': { transform: 'translateX(20px)' },
  '&[data-disabled]': { backgroundColor: '$teal6' },
});

export default function Switch(props: ReactSwitch.SwitchProps & RefAttributes<HTMLButtonElement>) {
  return (
    <StyledSwitch {...props}>
      <StyledThumb />
    </StyledSwitch>
  );
}
