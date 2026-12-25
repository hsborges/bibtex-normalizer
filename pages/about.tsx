/**
 * @author Hudson Silva Borges
 */

import * as Avatar from '@radix-ui/react-avatar';
import type { HTMLAttributes } from 'react';

import PageHead from '../components/page-head';
import { basePath } from '../next.config';
import { styled } from '../stitches.config';

const MemberComponent = styled(
  ({ member, ...props }: HTMLAttributes<HTMLDivElement> & { member: MemberInfoType }) => (
    <div {...props}>
      <ImageComponent src={`${basePath || ''}/images/${member.photo}`} />
      <span>{member.name}</span>
      <span>{member.email}</span>
    </div>
  ),
  {
    display: 'inline-flex',
    flexFlow: 'column',
    rowGap: 0,
    alignItems: 'center',
    '& > *:nth-child(2)': { fontWeight: 'bolder' },
    '& > span + span': { marginTop: -5 },
  }
);

const Grid = styled('div', {
  display: 'flex',
  flexFlow: 'column',
  justifyItems: 'center',
  alignContent: 'center',
  minHeight: '80%',
  alignItems: 'center',
  justifyContent: 'center',
  rowGap: '4em',
  fontSize: 'calc(1em + 2px)',
  lineHeight: '1.5em',
  width: 'calc(100% + 15px)',

  '& > .section': {
    textAlign: 'center',
    width: '60%',
  },

  '@sm': { fontSize: '1em' },

  '@md': {
    rowGap: '2em',
    '& > .section': {
      height: 'fit-content',
      width: '90%',
    },
  },
});

const Link = styled('a', { color: '$teal11' });

type MemberInfoType = {
  name: string;
  photo: string;
  email: string;
};

const teamInfo: MemberInfoType[] = [
  {
    name: 'Hudson S. Borges',
    photo: 'hudson.jpg',
    email: 'hsborges[at]facom.ufms.br',
  },
  {
    name: 'Paulo H. de Carvalho',
    photo: 'paulo.jpg',
    email: 'paulocarvalho[at]dcc.ufmg.br',
  },
];

const ImageComponent = styled(
  ({ src, ...props }: HTMLAttributes<HTMLSpanElement> & { src: string }) => (
    <Avatar.Root {...props}>
      <Avatar.Image src={src} className="image" />
    </Avatar.Root>
  ),
  {
    '& > .image': {
      height: 125,
      padding: 4,
      margin: 4,
      border: '1px solid $gray6',

      '@sm': { height: 115 },
    },
  }
);

const SpacedGrid = styled('div', {
  display: 'flex',
  justifyContent: 'space-evenly',
  flexWrap: 'wrap',
  gap: '1.5em 1em',
});

const Title = styled('h1', {
  margin: 0,
  fontSize: '1.75em',
  lineHeight: 1.2,
  textAlign: 'center',
  color: '$teal11',
  '@sm': { marginTop: '0.5em' },
});

export default function SettingComponent() {
  return (
    <>
      <PageHead
        title="About - BibTeX Normalizer"
        description="Who maintains BibTeX Normalizer, a free online tool that checks and formats BibTeX references."
        path="/about"
      />
      <Grid>
        <Title>About BibTeX Normalizer</Title>
        <div className="section">
          BibTeX Normalizer is maintained by{' '}
          <abbr title="Laboratório de Desenvolvimento de Software">LEDES</abbr>, from Federal
          University of Mato Grosso do Sul, and{' '}
          <Link href="http://aserg.labsoft.dcc.ufmg.br/" target="_blank" rel="noreferrer">
            Applied Software Engineering Research Group
          </Link>
          , from Federal University of Minas Gerais, Brazil.
        </div>
        <SpacedGrid className="section">
          {teamInfo.map((member) => (
            <MemberComponent key={member.email} member={member} />
          ))}
        </SpacedGrid>
      </Grid>
    </>
  );
}
