/**
 * @author Hudson Silva Borges
 */

import Link from 'next/link';
import { useRouter } from 'next/router';
import type { FunctionComponent, HTMLAttributes } from 'react';
import { IoBook, IoCodeSlash, IoHomeSharp, IoInformationCircleOutline } from 'react-icons/io5';

import { styled, visuallyHidden } from './../stitches.config';

const Header = styled('header', {
  display: 'inline-flex',
  backgroundColor: 'White',
  margin: '1.5em 0',
  flexFlow: 'column',
  alignItems: 'center',
  rowGap: 8,

  '@sm': {
    margin: 0,
    paddingTop: '0.5em',
    width: 'calc(100% + 15px)',
    borderBottom: '1px solid $teal3',
    rowGap: 2,
  },
});

const Logo = styled(Link, {
  fontSize: '3.5em',
  display: 'flex',
  alignItems: 'center',
  cursor: 'pointer',
  fontWeight: 'bolder',
  color: '$gray11',
  '&:hover': { textDecoration: 'none' },

  '& svg': { marginRight: '0.25em' },

  '@sm': {
    fontSize: '2.5em',
    '& > span': visuallyHidden,
    '& svg': { marginRight: 0, marginBottom: 5 },
  },

  variants: {
    // Leaves more room for the editor.
    small: { true: { fontSize: '1.75em', '@sm': { fontSize: '2.5em' } } },
  },
});

const Menu = styled('nav', {
  display: 'flex',
  fontSize: 'calc(1em + 2px)',
  color: '$gray11',
});

type MenuItemProps = { href: string; title: string; icon: FunctionComponent };
const MenuItem = styled(
  (props: MenuItemProps & HTMLAttributes<HTMLAnchorElement>) => {
    const { icon: Icon, href, ...aProps } = props;
    return (
      <Link {...aProps} href={href} shallow>
        <Icon /> {props.title}
      </Link>
    );
  },
  {
    display: 'inline-flex',
    padding: '0 0.5em',

    '& svg': { marginRight: '2px' },
    '&[aria-current]': { color: '$teal11', fontWeight: 'bolder' },

    '@sm': { alignItems: 'center', minHeight: 44 },
  }
);

export default function HeaderComponemt(props: HTMLAttributes<HTMLDivElement>) {
  const router = useRouter();

  return (
    <Header {...props}>
      <Logo href="/" small={router.pathname === '/editor'}>
        <IoBook />
        <span>BibTeX Normalizer</span>
      </Logo>
      <Menu>
        <MenuItem
          href="/"
          title="Home"
          icon={IoHomeSharp}
          aria-current={router.pathname === '/' ? 'page' : undefined}
        />
        <MenuItem
          href="/editor"
          title="Editor"
          icon={IoCodeSlash}
          aria-current={router.pathname === '/editor' ? 'page' : undefined}
        />
        <MenuItem
          href="/about"
          title="About"
          icon={IoInformationCircleOutline}
          aria-current={router.pathname === '/about' ? 'page' : undefined}
        />
      </Menu>
    </Header>
  );
}
