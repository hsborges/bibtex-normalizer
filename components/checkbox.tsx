/**
 * @author Hudson Silva Borges
 */

import * as Checkbox from '@radix-ui/react-checkbox';
import type { FunctionComponent, HTMLAttributes, JSX } from 'react';
import { IoCheckmarkSharp } from 'react-icons/io5';

import { styled } from '../stitches.config';

const CheckboxRoot = styled(Checkbox.Root, {
  all: 'unset',
  color: '$teal9',
  backgroundColor: 'white',
  width: 16,
  flexShrink: 0,
  height: 16,
  border: '1px solid $teal9',
  borderRadius: 2,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  position: 'relative',
  cursor: 'pointer',
  '&:hover': { backgroundColor: '$teal2' },
  '&:focus-visible': { outline: '2px solid $teal11', outlineOffset: 2 },
  '&[disabled]': {
    backgroundColor: '$teal3',
    color: '$teal8',
    borderColor: '$teal8',
    cursor: 'not-allowed',
  },
  // Easier to tap, and looks the same.
  '@sm': { '&::before': { content: '""', position: 'absolute', inset: '-14px 0' } },
});
const CheckboxIndicator = styled(Checkbox.Indicator, { display: 'flex', alignItems: 'center' });
const CheckboxLabel = styled('label', {
  lineHeight: '20px',
  paddingLeft: 5,
  cursor: 'pointer',
  '[disabled] + &': { cursor: 'not-allowed' },
  '@sm': { padding: '12px 0 12px 5px' },
});
const Flex = styled('div', { display: 'flex', alignItems: 'center' });

const CheckboxComponent: FunctionComponent<
  HTMLAttributes<HTMLDivElement> & Checkbox.CheckboxProps & { defaultLabel?: string }
> = ({
  checked,
  defaultChecked,
  disabled,
  onCheckedChange,
  defaultLabel,
  ...props
}): JSX.Element => (
  <Flex {...props}>
    <CheckboxRoot
      id={defaultLabel}
      checked={checked}
      defaultChecked={defaultChecked}
      disabled={disabled}
      onCheckedChange={onCheckedChange}
    >
      <CheckboxIndicator>
        <IoCheckmarkSharp />
      </CheckboxIndicator>
    </CheckboxRoot>
    <CheckboxLabel hidden={!defaultLabel} htmlFor={defaultLabel}>
      {defaultLabel}
    </CheckboxLabel>
  </Flex>
);

export default styled(CheckboxComponent, {
  display: 'flex',
  justifyItems: 'center',
});
