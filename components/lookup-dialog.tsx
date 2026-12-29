/**
 * @author Hudson Silva Borges
 */
import type { RefObject } from 'react';

import { styled } from '../stitches.config';
import Button from './button';

// Change it when the question names other sources or entries, so that people are asked again.
const LOOKUP_ACCEPTED_KEY = 'BN_LOOKUP_ACCEPTED_V4';

export function isLookupAccepted(): boolean {
  try {
    return !!localStorage.getItem(LOOKUP_ACCEPTED_KEY);
  } catch {
    return false; // Storage blocked: ask every time.
  }
}

const Dialog = styled('dialog', {
  width: '32em',
  maxWidth: 'calc(100% - 20px)',
  padding: 0,
  border: '1px solid $teal8',
  borderRadius: 6,
  color: 'inherit',
  backgroundColor: 'White',
  boxShadow: 'hsl(206 22% 7% / 35%) 0px 10px 38px -10px, hsl(206 22% 7% / 20%) 0px 10px 20px -15px',

  // The same as behind the settings.
  '&::backdrop': {
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
    backdropFilter: 'blur(2px)',
  },
});

const Content = styled('div', {
  padding: '1.5em',
  lineHeight: 1.4,

  '& > h2': { margin: 0, fontSize: '1.25em', color: '$teal11' },
  '& li + li': { marginTop: '0.4em' },
});

const Actions = styled('div', {
  display: 'flex',
  flexFlow: 'row wrap',
  justifyContent: 'flex-end',
  gap: 10,
});

/** Asks before any reference is sent to the sources. Open it with `showModal()`. */
export default function LookupDialog({
  ref,
  onAccept,
}: {
  ref: RefObject<HTMLDialogElement>;
  onAccept: () => void;
}) {
  const accept = () => {
    try {
      localStorage.setItem(LOOKUP_ACCEPTED_KEY, 'true');
    } catch {
      // Storage blocked: ask again next time.
    }
    ref.current.close();
    onAccept();
  };

  return (
    <Dialog
      ref={ref}
      aria-labelledby="bn-lookup-title"
      aria-describedby="bn-lookup-description"
      onClick={(event) => {
        // The content fills the dialog, so this is a click outside.
        if (event.target === event.currentTarget) ref.current.close();
      }}
    >
      <Content>
        <h2 id="bn-lookup-title">Search the web?</h2>
        <div id="bn-lookup-description">
          <p>
            Complete searches these sources for the entries with missing fields, in this order,
            until each one is complete:
          </p>
          <ol>
            <li>
              <strong>doi.org</strong>, which forwards the DOI to the agency that registered it,
              such as DataCite
            </li>
            <li>
              <strong>Crossref</strong> (api.crossref.org)
            </li>
            <li>
              <strong>DBLP</strong> (sparql.dblp.org), only for entries without a DOI
            </li>
            <li>
              <strong>OpenAlex</strong> (api.openalex.org)
            </li>
          </ol>
          <p>
            For the entries that only lack a DOI, it searches Crossref, unless you turn this off in
            Settings.
          </p>
          <p>This sends them the DOI of each entry or, without one, its title and authors.</p>
        </div>
        <Actions>
          <Button type="button" color="normal" bordered onClick={() => ref.current.close()}>
            Cancel
          </Button>
          <Button type="button" onClick={accept}>
            Search the web
          </Button>
        </Actions>
      </Content>
    </Dialog>
  );
}
