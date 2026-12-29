/**
 * @author Hudson Silva Borges
 */
import { useRouter } from 'next/router';
import { type DragEventHandler, type LiHTMLAttributes, useContext, useRef, useState } from 'react';
import {
  IoArrowForwardOutline,
  IoCheckmarkSharp,
  IoCloudUploadOutline,
  IoCopyOutline,
} from 'react-icons/io5';
import { LuBot } from 'react-icons/lu';

import Button from '../components/button';
import FileButton from '../components/file-button';
import PageHead from '../components/page-head';
import * as gtag from '../lib/gtag';
import EditorConfig from '../providers/SessionProvider';
import { styled, visuallyHidden } from './../stitches.config';

const MainComponent = styled('section', {
  display: 'flex',
  justifyItems: 'center',
  columnGap: '2em',
  fontSize: 'calc(1em + 2px)',
  height: '90%',
  minHeight: 350,
  width: '80%',
  maxWidth: 1100,
  margin: 'auto',

  '@sm': {
    display: 'flex',
    flexFlow: 'column',
    fontSize: '1em',
    width: 'calc(100% + 15px)',
  },

  '@md': { width: '100%' },
});

const Panel = styled('div', {
  flex: '1 1 0',
  textAlign: 'center',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  '@sm': { flexBasis: 'auto' },
});

const PanelFeatures = styled(Panel, {});

const PanelTitle = styled('h1', {
  fontWeight: 'bolder',
  fontSize: '2em',
  margin: 0,
  marginBottom: 15,
  color: '$teal11',
  '@sm': { fontSize: '1.75em' },
});

const Intro = styled('p', {
  maxWidth: '30em',
  margin: '0 1em 1.5em',
  lineHeight: 1.5,
});

const FeatureList = styled('ul', { listStyle: 'none', margin: 0, padding: 0, textAlign: 'left' });

const FeatureItem = styled(
  (props: LiHTMLAttributes<HTMLLIElement>) => (
    <li {...props}>
      <IoCheckmarkSharp />
      {props.children}
    </li>
  ),
  {
    display: 'flex',
    alignItems: 'center',
    lineHeight: '1.5em',
    '& svg': {
      color: '$teal9',
      height: '1em',
      width: '1em',
      fontWeight: 'bolder',
      fontSize: '1.5em',
    },
    '@sm': { lineHeight: '1.5em' },
  }
);

const MobileOnly = styled('div', {
  display: 'none',
  '@sm': { display: 'block', marginTop: '1em' },
});

const FileSubmitPanel = styled(Panel, {
  '@md': { fontSize: '0.9em' },
});
const AgentSection = styled('section', {
  width: 'calc(100% - 2em)',
  maxWidth: '27em',
  marginTop: '1.75em',
  paddingTop: '1.75em',
  borderTop: '1px solid $gray6',
  textAlign: 'left',

  '& h2': {
    display: 'flex',
    alignItems: 'center',
    columnGap: '0.35em',
    margin: 0,
    fontSize: '1em',
    color: '$gray12',
  },
  '& h2 svg': { fontSize: '1.25em', color: '$teal11' },
  '& p': { margin: 0, fontSize: '0.85em', lineHeight: 1.4 },
});
const Command = styled('div', {
  display: 'flex',
  justifyContent: 'space-between',
  margin: '0.5em 0',
  border: '1px solid $gray8',
  borderRadius: '8px',

  '& code': {
    alignSelf: 'center',
    padding: '0.6em',
    fontSize: '0.75em',
    color: '$gray12',
  },
  '& button': { color: '$teal11' },
});
const Status = styled('span', visuallyHidden);
const AgentLink = styled('a', { color: '$teal11', textDecoration: 'underline' });

const DropArea = styled('div', {
  width: 'calc(100% - 2em)',
  maxWidth: '27em',
  padding: '1.25em 1em',
  border: '2px dashed $gray8',
  backgroundColor: '$teal2',
  color: '$gray11',
  borderRadius: '5px',

  '&.hover': { borderColor: '$teal9', backgroundColor: '$teal4' },
  '& > p': { margin: '0.5em 0 0' },

  // Phones have nothing to drag from, so only the button is left.
  '@sm': {
    padding: 0,
    border: 'none',
    backgroundColor: 'transparent',
    '& > p': { display: 'none' },
  },
});
const PrivacyNote = styled('p', { margin: '0.75em 0.5em 0', fontSize: '0.85em', color: '$gray11' });

const skillCommand = 'npx skills add hsborges/bibtex-normalizer';

const description =
  'Free online BibTeX formatter and checker. It finds missing fields and errors in your .bib file and rewrites the entries in one consistent format for LaTeX.';

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'BibTeX Normalizer',
  url: 'https://hsborges.github.io/bibtex-normalizer/',
  description,
  applicationCategory: 'UtilitiesApplication',
  operatingSystem: 'Any',
  offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
};

export default function Home() {
  const dragRef = useRef<HTMLDivElement>(null);
  const commandRef = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState<boolean>(); // Undefined until the first try.

  const router = useRouter();

  const { updateContent, updateFileName } = useContext(EditorConfig);

  const disable = (event) => {
    event.preventDefault();
    event.stopPropagation();
  };

  const composer =
    (func1: DragEventHandler, func2: DragEventHandler): DragEventHandler =>
    (event) => {
      func1(event);
      func2(event);
    };

  const openFile = async (file: File) => {
    updateContent(await file.text());
    updateFileName(file.name);
    router.push({ pathname: '/editor' });
  };

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(skillCommand);
    } catch {
      // The browser blocked the clipboard: leave the command selected, ready to be copied.
      if (commandRef.current) window.getSelection()?.selectAllChildren(commandRef.current);
      setCopied(false);
      return;
    }
    setCopied(true);
    gtag.event({ action: 'copy_skill_command', category: 'index' });
  };

  return (
    <MainComponent>
      <PageHead
        title="BibTeX Normalizer - Check and format .bib files online"
        description={description}
        path="/"
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <PanelFeatures>
        <PanelTitle>Normalize your BibTeX files</PanelTitle>
        <Intro>{description}</Intro>
        <FeatureList>
          <FeatureItem>Remove unnecessary fields</FeatureItem>
          <FeatureItem>Find missing required fields</FeatureItem>
          <FeatureItem>Find duplicated keys and invalid values</FeatureItem>
          <FeatureItem>Format author names and sort fields</FeatureItem>
          <FeatureItem>Set your own validation rules</FeatureItem>
        </FeatureList>
      </PanelFeatures>
      <FileSubmitPanel>
        <DropArea
          ref={dragRef}
          onDragEnter={composer(disable, () => dragRef.current.classList.add('hover'))}
          onDragLeave={composer(disable, (event) => {
            // Moving onto the button inside also fires this.
            if (!dragRef.current.contains(event.relatedTarget as Node))
              dragRef.current.classList.remove('hover');
          })}
          onDragOver={disable}
          onDrop={composer(disable, (event) => {
            dragRef.current.classList.remove('hover');
            gtag.event({ action: 'file_drop', category: 'index' });
            const [file] = event.dataTransfer.files;
            if (file) openFile(file);
          })}
        >
          <FileButton
            size="large"
            onClick={() => gtag.event({ action: 'file_button_click', category: 'index' })}
            onFile={(file) => {
              gtag.event({ action: 'file_submission', category: 'index' });
              openFile(file);
            }}
          >
            <IoCloudUploadOutline style={{ marginRight: 5 }} /> Choose a BibTeX file
          </FileButton>
          <p>or drop it here</p>
        </DropArea>
        <PrivacyNote>
          Your references stay in your browser, unless you search for missing fields.
        </PrivacyNote>
        <MobileOnly>
          <Button
            size="large"
            color="normal"
            bordered
            onMouseEnter={() => router.prefetch('/editor')}
            onClick={() => router.push('/editor')}
          >
            Open editor <IoArrowForwardOutline />
          </Button>
        </MobileOnly>
        <AgentSection aria-labelledby="agent-title">
          <h2 id="agent-title">
            Or use it with your coding agent <LuBot aria-hidden />
          </h2>
          <Command>
            <code ref={commandRef}>{skillCommand}</code>
            <Button color="transparent" size="small" onClick={copyCommand}>
              <IoCopyOutline /> {copied ? 'Copied' : 'Copy'}
            </Button>
            <Status role="status">
              {copied && 'Command copied'}
              {copied === false && 'The browser blocked the copy. The command is selected.'}
            </Status>
          </Command>
          <p>
            Then ask it to normalize a .bib file. It follows the same rules and makes the names of
            conferences and journals consistent, but may send your references to the company that
            provides its model.{' '}
            <AgentLink
              href="https://github.com/hsborges/bibtex-normalizer#agent-skill"
              target="_blank"
              rel="noopener"
              onClick={() => gtag.event({ action: 'skill_instructions', category: 'index' })}
            >
              How it works
            </AgentLink>
          </p>
        </AgentSection>
      </FileSubmitPanel>
    </MainComponent>
  );
}
