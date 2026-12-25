import { amber, gray, purple, teal, tomato } from '@radix-ui/colors';
import { createStitches } from '@stitches/react';

/** Hides from view only: screen readers still read it */
export const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
} as const;

export const { styled, css, globalCss, keyframes, getCssText, theme, createTheme, config } =
  createStitches({
    theme: {
      colors: {
        ...gray,
        ...tomato,
        ...teal,
        ...amber,
        ...purple,
      },
    },
    media: {
      sm: 'screen and (max-width: 640px)',
      md: 'screen and (max-width: 1100px)',
    },
  });
