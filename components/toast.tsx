/**
 * @author Hudson Silva Borges
 */
import * as ToastPrimitive from '@radix-ui/react-toast';

import { keyframes, styled } from '../stitches.config';

const VIEWPORT_PADDING = 25;

const hide = keyframes({
  '0%': { opacity: 1 },
  '100%': { opacity: 0 },
});

const slideIn = keyframes({
  from: { transform: `translateX(calc(100% + ${VIEWPORT_PADDING}px))` },
  to: { transform: 'translateX(0)' },
});

const swipeOut = keyframes({
  from: { transform: 'translateX(var(--radix-toast-swipe-end-x))' },
  to: { transform: `translateX(calc(100% + ${VIEWPORT_PADDING}px))` },
});

const StyledViewport = styled(ToastPrimitive.Viewport, {
  position: 'fixed',
  bottom: 0,
  right: 0,
  display: 'flex',
  flexDirection: 'column',
  padding: VIEWPORT_PADDING,
  gap: 10,
  width: 390,
  maxWidth: '100vw',
  margin: 0,
  listStyle: 'none',
  zIndex: 2147483647,
  outline: 'none',

  // On phones the editor buttons are at the bottom.
  '@sm': { top: 0, bottom: 'auto', padding: 10 },
});

const StyledToast = styled(ToastPrimitive.Root, {
  backgroundColor: 'White',
  borderRadius: 6,
  border: '1px solid $teal8',
  boxShadow: 'hsl(206 22% 7% / 35%) 0px 10px 38px -10px, hsl(206 22% 7% / 20%) 0px 10px 20px -15px',
  padding: 15,
  display: 'grid',
  gridTemplateAreas: '"title action close" "description action close"',
  gridTemplateColumns: '1fr auto auto',
  columnGap: 15,
  alignItems: 'center',

  '@media (prefers-reduced-motion: no-preference)': {
    '&[data-state="open"]': {
      animation: `${slideIn} 150ms cubic-bezier(0.16, 1, 0.3, 1)`,
    },
    '&[data-state="closed"]': {
      animation: `${hide} 100ms ease-in forwards`,
    },
    '&[data-swipe="move"]': {
      transform: 'translateX(var(--radix-toast-swipe-move-x))',
    },
    '&[data-swipe="cancel"]': {
      transform: 'translateX(0)',
      transition: 'transform 200ms ease-out',
    },
    '&[data-swipe="end"]': {
      animation: `${swipeOut} 100ms ease-out forwards`,
    },
  },
});

const StyledTitle = styled(ToastPrimitive.Title, {
  gridArea: 'title',
  marginBottom: 5,
  fontWeight: 'bolder',
  fontSize: '1.1em',
});

const StyledDescription = styled(ToastPrimitive.Description, {
  gridArea: 'description',
  margin: 0,
  color: '$gray11',
  fontSize: '0.9em',
  lineHeight: 1.3,
  whiteSpace: 'pre-line', // Messages choose their own line breaks.
});

const StyledAction = styled(ToastPrimitive.Action, {
  gridArea: 'action',
});

const StyledClose = styled(ToastPrimitive.Close, {
  gridArea: 'close',
});

// Exports
export const Provider = ToastPrimitive.Provider;
export const Viewport = StyledViewport;
export const Root = StyledToast;
export const Title = StyledTitle;
export const Description = StyledDescription;
export const Action = StyledAction;
export const Close = StyledClose;
