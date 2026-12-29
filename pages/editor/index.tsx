/**
 * @author Hudson Silva Borges
 */

import { StreamLanguage } from '@codemirror/language';
import { simpleMode } from '@codemirror/legacy-modes/mode/simple-mode';
import { type Diagnostic, linter, lintGutter, openLintPanel } from '@codemirror/lint';
import CodeMirror, { EditorView, type ReactCodeMirrorRef } from '@uiw/react-codemirror';
import { countBy, isEqual, sumBy } from 'lodash';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  IoBuildSharp,
  IoClose,
  IoCogOutline,
  IoCopyOutline,
  IoFolderOpenOutline,
  IoSaveOutline,
  IoSearchOutline,
  IoTrashBinOutline,
} from 'react-icons/io5';

import Button from '../../components/button';
import FileButton from '../../components/file-button';
import LookupDialog, { isLookupAccepted } from '../../components/lookup-dialog';
import PageHead from '../../components/page-head';
import * as Toast from '../../components/toast';
import TourComponent from '../../components/tour';
import lint, { countEntries } from '../../lib/bibtex/linter';
import normalize from '../../lib/bibtex/normalizer';
import {
  BibTeXSyntaxError,
  BlockNode,
  EntryNode,
  generateAST,
  type RootNode,
} from '../../lib/bibtex/parser';
import { downloadName } from '../../lib/file-name';
import * as gtag from '../../lib/gtag';
import {
  syntaxErrorDiagnostic,
  syntaxErrorMessage,
  syntaxErrorTitle,
} from '../../lib/syntax-error';
import {
  addedText,
  addFoundFields,
  completionChanges,
  lookupEntries,
  plural,
  searchWorks,
  type TextChange,
  type Work,
} from '../../lib/web-lookup';
import ConfigContext from '../../providers/ConfigProvider';
import SessionContext from '../../providers/SessionProvider';
import { styled, visuallyHidden } from '../../stitches.config';
import Settings from './settings';

const Grid = styled('div', {
  height: '100%',
  display: 'flex',
  flexFlow: 'row',
  columnGap: '1em',
  width: 'calc(100% + 15px)',

  '@sm': { flexFlow: 'column' },
  '@md': { paddingTop: '1em' },
});

// Not shown, to leave the space for the editor.
const Title = styled('h1', visuallyHidden);

const StyledCodeMirror = styled(CodeMirror, {
  // Out of the flow, so that long content scrolls inside instead of stretching the page.
  position: 'absolute',
  inset: 0,
  border: '1px solid $teal6',

  '& .cm-placeholder': { color: '$gray11' },
  // Scrolling past the start of the lines must not go back to the previous page.
  '& .cm-scroller': { overscrollBehaviorX: 'contain' },

  '@sm': { '& .cm-scroller': { fontSize: 14 } },
});

const CodeMirrorWraper = styled('div', {
  flexGrow: 1,
  position: 'relative',
  border: '2px solid transparent',

  variants: {
    failed: { true: { borderColor: '$tomato8' } },
  },
});

const Summary = styled('button', {
  // Takes the width of the buttons above, so that a long text does not widen the column.
  width: 0,
  minWidth: '100%',
  padding: '0.5em 0',
  border: 'none',
  backgroundColor: 'transparent',
  font: 'inherit',
  fontWeight: 'bolder',

  '&:enabled': { cursor: 'pointer' },
  '&:enabled:hover': { textDecoration: 'underline' },
  '&:focus-visible': { outline: '2px solid $teal11', outlineOffset: -2 },

  '& > span:not([hidden])': { display: 'block' },
  '& > span:nth-child(2)': { color: '$purple11' },
  '& > span:nth-child(3)': { color: '$amber11' },
  '& > span:nth-child(1), & > span:nth-child(4)': { color: '$tomato11' },
  '& > span:nth-child(5)': { color: '$gray11' },

  // One line between the editor and the buttons.
  '@sm': {
    order: -1,
    height: 44,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',

    '& > span:not([hidden])': { display: 'inline' },
    '& > span + span': { marginLeft: 10 },
  },
});

const ActionsMenu = styled('div', {
  display: 'flex',
  flexFlow: 'column',
  gap: 10,

  // Clear stands apart, so that it is not hit by mistake.
  '& > #bn-editor-clear': { marginTop: '1.5em' },

  '@sm': {
    gap: 4,
    flexFlow: 'row wrap',

    '& > #bn-editor-clear': { marginTop: 0, marginLeft: '1em' },

    justifyContent: 'center',

    [`& > ${Button}`]: {
      display: 'inline-flex',
      padding: '0.5em 0.6em',
      '& > span': visuallyHidden,
    },
  },
});

const bibtexSyntaxHighlight = {
  start: [
    { regex: /.*@comment/i, token: 'comment', push: 'comment' },
    {
      regex: /(\s*)(@preamble)(\s*{)/i,
      token: ['', 'variable-2'],
      push: 'braced',
    },
    {
      regex: /(\s*)(@preamble)(\s*\()/i,
      token: ['', 'variable-2'],
      push: 'parenthesised',
    },
    {
      regex: /(\s*)(@string)(\s*{)/i,
      token: ['', 'variable-2'],
      push: 'braced',
    },
    {
      regex: /(\s*)(@string)(\s*\()/i,
      token: ['', 'variable-2'],
      push: 'parenthesised',
    },
    {
      regex: /(\s*)(@[^=#,{}()[\] \t\n\r]+)(\s*\{\s*)([^=,{} \t\n\r]+)(\s*,)/,
      token: ['', 'variable-2'],
      push: 'entry',
    },
    { regex: /.*/, token: 'comment' },
  ],
  entry: [
    {
      regex: /([^=,{}()[\]\t\n\r]+)(\s*)(=)/,
      token: ['keyword', '', 'operator'],
    },
    { regex: /"/, push: 'quoted' },
    { regex: /\d+/i, token: 'number' },
    { regex: /\{/, push: 'braced' },
    { regex: /}/, pop: true },
  ],
  quoted: [
    { regex: /\{/, push: 'braced' },
    { regex: /[^{"]+/, token: 'string' },
    { regex: /"/, pop: true },
  ],
  braced: [
    { regex: /\{/, push: 'braced' },
    { regex: /[^{}]+/, token: 'string' },
    { regex: /\}/, pop: true },
  ],
  parenthesised: [
    { regex: /\{/, token: 'comment', push: 'braced' },
    { regex: /[^{)]+/, token: 'string' },
    { regex: /\)/, pop: true },
  ],
  comment: [
    { regex: /.*\}/, token: 'comment', pop: true },
    { regex: /.*/, token: 'comment' },
  ],
};

/** Why a search was stopped, when it was not canceled */
const FILE_REPLACED = 'file replaced';

const bibtexLanguage = StreamLanguage.define(simpleMode(bibtexSyntaxHighlight));

export default function SettingComponent() {
  const { config } = useContext(ConfigContext);
  const { content, updateContent, fileName, updateFileName, updateEntry, findEntry } =
    useContext(SessionContext);

  const ref = useRef<ReactCodeMirrorRef>(null);
  const normalizeButtonRef = useRef<HTMLButtonElement>(null);

  const [showSettings, setShowSettings] = useState<boolean>(false);

  const [toast, setToast] = useState<{
    opened: boolean;
    failed?: boolean;
    title?: string;
    description?: string;
    duration?: number;
    undo?: () => void;
  }>({ opened: false });

  const updateToast = (status: typeof toast) => {
    setToast({ opened: false });
    setTimeout(() => setToast(status), 250);
  };

  /** Replaces the text of the editor and returns a function that brings the old one back */
  // shortcut: Ctrl+Z brings back the text but not the file name, keep the name in the editor state if that matters.
  const replaceContent = (insert: string, newFileName = fileName) => {
    const { view } = ref.current;
    const before = view.state.doc.toString();
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert } });
    updateFileName(newFileName);
    return () => {
      replaceContent(before, fileName);
    };
  };

  /** Answers by address, kept so that a second search only asks for what is new */
  const works = useRef(new Map<string, Work[]>());

  /** Parses the text of the editor and restores the missing fields known in the cache */
  const loadEntries = (failureTitle: string) => {
    let ast: RootNode;
    try {
      ast = generateAST(ref.current.view.state.doc.toString());
    } catch (error) {
      if (!(error instanceof BibTeXSyntaxError)) throw error;
      updateToast({
        opened: true,
        failed: true,
        title: failureTitle,
        description: syntaxErrorMessage(error),
      });
      return undefined;
    }

    const blocks = ast.children
      .map((c) => c instanceof BlockNode && c.block)
      .filter((block) => block instanceof EntryNode);

    blocks.forEach(updateEntry);

    const entries = lookupEntries(ast, config, works.current, findEntry);
    return { ast, entries };
  };

  const normalizeContent = () => {
    if (content.length === 0) return;

    const loaded = loadEntries('Not normalized');
    if (!loaded) return;

    const text = normalize(loaded.ast, config);
    const undo = replaceContent(text);

    const diagnostics = lint(generateAST(text), config.entries);
    const problems = countBy(diagnostics, 'severity');
    const failing = countEntries(diagnostics.filter((d) => d.severity === 'error'));
    Object.entries(problems).forEach(([label, value]) => {
      gtag.event({
        action: 'normalize',
        category: 'editor',
        label,
        value: Number(value).toString(),
      });
    });

    updateToast({
      opened: true,
      title: 'Normalized',
      description: `${plural(loaded.entries.length, 'entry', 'entries')} normalized\n${plural(problems.error ?? 0, 'error')} left${failing ? ` in ${plural(failing, 'entry', 'entries')}` : ''}`,
      undo,
    });
  };

  const lookup = useRef<AbortController>(undefined);
  const [search, setSearch] = useState<{
    done: number;
    total: number;
    key?: string;
    found: number;
  }>();

  useEffect(() => () => lookup.current?.abort(), []);

  /** Writes what was found in the text, which may have changed since the search started */
  const writeFound = (address?: string) => {
    const { view } = ref.current;
    const text = view.state.doc.toString();
    const changes = completionChanges(text, config, works.current, findEntry, address);
    view.dispatch({ changes });
    return changes;
  };

  /** Entry by entry, so that what was edited during the search stays */
  const undoFound = (changes: TextChange[]) => {
    replaceContent(
      changes.reduceRight(
        (text, { before, insert }) => text.replace(insert, () => before),
        ref.current.view.state.doc.toString()
      )
    );
  };

  /** Replaces the file, which ends the search of the old one without a trace in the new one */
  const replaceFile = (insert: string, newFileName: string) => {
    lookup.current?.abort(FILE_REPLACED);
    const undo = replaceContent(insert, newFileName);
    return () => {
      lookup.current?.abort(FILE_REPLACED);
      undo();
    };
  };

  // Nothing else is sent only for a DOI after this is turned off. What was found stays.
  const { addDoi } = config.normalizer;
  useEffect(() => {
    if (!addDoi) lookup.current?.abort();
  }, [addDoi]);

  // The settings and the file may change during a search, which only sees the ones it started with.
  const latest = useRef({ writeFound, undoFound });
  useEffect(() => {
    latest.current = { writeFound, undoFound };
  });

  const lookupDialogRef = useRef<HTMLDialogElement>(null);

  const completeEntries = async (accepted = isLookupAccepted()) => {
    const incomplete = loadEntries('Not searched')?.entries.filter((e) => e.missingBefore);
    if (!incomplete) return;
    if (!incomplete.length) {
      updateToast({
        opened: true,
        title: 'Nothing to complete',
        description: 'No entry has fields to search for',
      });
      return;
    }

    const pending = incomplete.filter(
      ({ urls, notFound }) => notFound().length && urls.some((url) => !works.current.has(url))
    );
    if (pending.length && !accepted) {
      lookupDialogRef.current.showModal();
      return;
    }

    lookup.current = new AbortController();
    const { signal } = lookup.current;
    const changes: TextChange[] = [];
    const write = (address?: string): BibTeXSyntaxError | undefined => {
      try {
        changes.push(...latest.current.writeFound(address));
      } catch (error) {
        if (!(error instanceof BibTeXSyntaxError)) throw error;
        return error;
      }
    };

    let searched: string;
    let failed: string[];
    try {
      failed = await searchWorks(pending, works.current, signal, ({ entry, urls }, done) => {
        // The entry before this one is done. If the text has an error now, it is tried again at the end.
        if (searched && searched !== urls[0]) write(searched);
        searched = urls[0];
        setSearch({
          done,
          total: pending.length,
          key: entry.key,
          found: sumBy(incomplete, (e) => e.missingBefore - e.notFound().length),
        });
      });
    } finally {
      setSearch(undefined);
    }
    // The page was closed, or has another file.
    if (!ref.current || signal.reason === FILE_REPLACED) return;

    const syntaxError = write();
    const added = sumBy(changes, 'added');
    // The first line counts what was found, but the text may have changed since then.
    const [, ...problems] = addFoundFields(incomplete, works.current).summary;

    gtag.event({
      action: 'find_missing',
      category: 'editor',
      label: 'fields',
      value: added.toString(),
    });

    const title = failed.length ? `No answer from ${failed.join(', ')}` : 'Searched';
    const errorTitle = changes.length ? 'Some fields not added' : 'Fields not added';
    updateToast({
      opened: true,
      failed: !!syntaxError || failed.length > 0,
      title: syntaxError ? errorTitle : signal.aborted ? 'Search canceled' : title,
      description: syntaxError
        ? syntaxErrorMessage(syntaxError)
        : [addedText(added, changes.length), ...problems].join('\n'),
      duration: 15000,
      undo: changes.length ? () => latest.current.undoFound(changes) : undefined,
    });
  };

  const [resultsSummary, setResultsSummary] = useState<{
    infos?: number;
    errors?: number;
    warnings?: number;
    entries?: number;
    error?: BibTeXSyntaxError;
  }>({});
  const { error, infos = 0, warnings = 0, errors = 0, entries = 0 } = resultsSummary;

  // The editor reconfigures itself whenever these or onChange change, so keep them stable.
  const extensions = useMemo(
    () => [
      linter((view) => {
        let lintError: BibTeXSyntaxError;
        let diagnotic: Diagnostic[] = [];
        let entries = 0;

        try {
          const problems = lint(generateAST(view.state.doc.toJSON().join('\n')), config.entries);
          diagnotic = problems;
          entries = countEntries(problems);
        } catch (error) {
          if (error instanceof BibTeXSyntaxError) {
            lintError = error;
            diagnotic = [syntaxErrorDiagnostic(error, view.state.doc.length)];
          } else console.error(error);
        }

        const data = {
          infos: diagnotic.filter((d) => d.severity === 'info').length,
          warnings: diagnotic.filter((d) => d.severity === 'warning').length,
          errors: diagnotic.filter((d) => d.severity === 'error').length,
          entries,
          error: lintError,
        };

        setResultsSummary((current) => (isEqual(data, current) ? current : data));

        return diagnotic;
      }),
      lintGutter(),
      EditorView.contentAttributes.of({ 'aria-label': 'BibTeX editor' }),
      bibtexLanguage,
    ],
    [config.entries]
  );

  return (
    <>
      <PageHead
        title="BibTeX Editor - BibTeX Normalizer"
        description="Paste or open a .bib file to see missing fields, duplicated keys and invalid values as you type, then normalize the entries with one click."
        path="/editor"
      />
      <Title>BibTeX editor</Title>
      <Settings open={showSettings} onClose={() => setShowSettings(false)} />
      <LookupDialog ref={lookupDialogRef} onAccept={() => completeEntries(true)} />
      <Toast.Provider swipeDirection="right">
        <TourComponent
          tourName="editor"
          steps={[
            {
              element: '#bn-editor-codemirror',
              popover: {
                title: 'BibTeX editor',
                description: 'Paste your references here.',
              },
            },
            {
              element: '#bn-editor-summary',
              popover: {
                title: 'Summary',
                description: 'Problems are marked as you type. Click the counts to list them.',
              },
            },
            {
              element: '#bn-editor-settings',
              popover: {
                title: 'Settings',
                description:
                  'Choose the required fields, validation patterns and formatting options.',
              },
            },
            {
              element: '#bn-editor-normalize',
              popover: {
                title: 'Normalize',
                description: 'Click Normalize to rewrite the entries in one format.',
              },
            },
            {
              element: '#bn-editor-codemirror',
              popover: {
                title: 'BibTeX editor',
                description: `
                  <div style="margin-bottom: 25px">
                    Normalize made these changes. Fix what is left by hand.
                  </div>
                  <ul style="text-align: start; margin-bottom: 25px">
                    <li>Aligned and sorted the fields</li>
                    <li>Put the entry type in lowercase</li>
                    <li>Replaced quotes with braces</li>
                    <li>Rewrote author names as Last, First</li>
                  </ul>
                  <div>You can change these rules in Settings.</div>
                `,
              },
            },
            {
              element: '#bn-editor-clipboard',
              popover: {
                title: 'Download or copy',
                description: 'Finally, you can copy the normalized references to clipboard',
              },
            },
            {
              element: '#bn-editor-download',
              popover: {
                title: 'Download or copy',
                description: '... or download directly <br> ✌(-‿-)✌',
              },
            },
          ]}
          onBeforeChange={(nextIndex) => {
            switch (nextIndex) {
              case 0:
                if (ref.current?.view.state.doc.toString().trim() === '') {
                  replaceContent(`@Article{borges2019developers,
  title="How do developers promote open source projects?",
  author={Borges, Hudson Silva and Marco Tulio Valente},
  journal={Computer}, pages={27--33},
  year={2019},
  number={8},
}`);
                }
                break;

              case 4:
                normalizeButtonRef.current.click();
                break;

              default:
                break;
            }
          }}
        />
        <Grid>
          <CodeMirrorWraper id="bn-editor-codemirror" failed={!!error}>
            <StyledCodeMirror
              ref={ref}
              height="100%"
              basicSetup
              placeholder={`// Paste your BibTeX content and click on "Normalize"`}
              value={content || ''}
              extensions={extensions}
              onChange={updateContent}
            />
          </CodeMirrorWraper>

          <ActionsMenu>
            <Button
              id="bn-editor-normalize"
              ref={normalizeButtonRef}
              size="normal"
              onClick={normalizeContent}
            >
              <IoBuildSharp style={{ height: '1.25em', width: '1.25em' }} /> <span>Normalize</span>
            </Button>
            <Button
              id="bn-editor-complete"
              size="normal"
              color="normal"
              bordered
              title={`Search doi.org, Crossref, DBLP and OpenAlex for the missing required fields${config.normalizer.addDoi ? ' and DOIs' : ''}`}
              disabled={!!search}
              onClick={() => completeEntries()}
            >
              <IoSearchOutline style={{ height: '1.25em', width: '1.25em' }} />{' '}
              <span>Complete</span>
            </Button>
            <Button
              id="bn-editor-settings"
              size="normal"
              color="normal"
              bordered
              onClick={() => setShowSettings(true)}
            >
              <IoCogOutline style={{ height: '1.25em', width: '1.25em' }} /> <span>Settings</span>
            </Button>
            <FileButton
              id="bn-editor-open"
              size="normal"
              color="normal"
              bordered
              onFile={async (file) => {
                let text: string;
                try {
                  text = await file.text();
                } catch {
                  updateToast({
                    opened: true,
                    failed: true,
                    title: 'Not opened',
                    description: 'The browser could not read the file',
                  });
                  return;
                }

                gtag.event({ action: 'file_submission', category: 'editor' });
                updateToast({
                  opened: true,
                  title: 'Opened',
                  description: 'The file replaced\nthe previous content',
                  undo: replaceFile(text, file.name),
                });
              }}
            >
              <IoFolderOpenOutline style={{ height: '1.25em', width: '1.25em' }} />{' '}
              <span>Open</span>
            </FileButton>
            <Button
              id="bn-editor-clipboard"
              size="normal"
              color="normal"
              bordered
              onClick={async () => {
                const text = ref.current.view.state.doc.toString();
                try {
                  await navigator.clipboard.writeText(text);
                } catch {
                  updateToast({
                    opened: true,
                    failed: true,
                    title: 'Not copied',
                    description: 'The browser blocked the clipboard.\nSelect the text and copy it.',
                  });
                  return;
                }

                gtag.event({
                  action: 'copy_to_clipboard',
                  category: 'editor',
                  label: 'length',
                  value: text.length.toString(),
                });

                updateToast({
                  opened: true,
                  title: 'Copied',
                  description: 'Content copied to clipboard',
                });
              }}
            >
              <IoCopyOutline style={{ height: '1.25em', width: '1.25em' }} /> <span>Copy</span>
            </Button>
            <Button
              id="bn-editor-download"
              size="normal"
              color="normal"
              bordered
              onClick={() => {
                const element = document.createElement('a');
                const file = new Blob([ref.current.view.state.doc.toJSON().join('\n')], {
                  type: 'application/x-bibtex',
                  endings: 'transparent',
                });
                element.href = URL.createObjectURL(file);
                element.download = downloadName(fileName);
                document.body.appendChild(element);
                element.click();
                element.remove();

                gtag.event({
                  action: 'download',
                  category: 'editor',
                  label: 'length',
                  value: Number(ref.current.view.state.doc.length).toString(),
                });
              }}
            >
              <IoSaveOutline style={{ height: '1.25em', width: '1.25em' }} /> <span>Download</span>
            </Button>
            <Button
              id="bn-editor-clear"
              size="normal"
              bordered
              color="warning"
              onClick={() => {
                const undo = replaceFile('', '');

                gtag.event({
                  action: 'editor_clear',
                  category: 'editor',
                  label: 'length',
                  value: Number(ref.current.view.state.doc.length).toString(),
                });

                updateToast({
                  opened: true,
                  title: 'Cleared',
                  description: 'Content cleared',
                  undo,
                });
              }}
            >
              <IoTrashBinOutline style={{ height: '1em', width: '1em' }} /> <span>Clear</span>
            </Button>
            <Summary
              id="bn-editor-summary"
              type="button"
              title="Show the list of problems"
              disabled={!error && !infos && !warnings && !errors}
              onClick={() => openLintPanel(ref.current.view)}
            >
              <span hidden={!error}>{error && syntaxErrorTitle(error)}</span>{' '}
              <span hidden={!!error || !infos}>{plural(infos, 'info')}</span>{' '}
              <span hidden={!!error || !warnings}>{plural(warnings, 'warning')}</span>{' '}
              <span hidden={!!error || !errors}>{plural(errors, 'error')}</span>{' '}
              <span hidden={!!error || !entries}>
                {plural(entries, 'entry', 'entries')} with problems
              </span>
            </Summary>
          </ActionsMenu>

          {/* Apart from the other toast, so that using the editor does not hide the progress. */}
          <Toast.Root
            open={!!search}
            onOpenChange={() => lookup.current.abort()}
            onEscapeKeyDown={(event) => event.preventDefault()}
            duration={Infinity}
          >
            <Toast.Title css={{ color: '$teal11' }}>Searching the web</Toast.Title>
            <Toast.Description css={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Toast.Progress
                aria-label="Entries searched"
                value={search?.done ?? 0}
                max={search?.total ?? 1}
              />
              {search &&
                `${search.done + 1} of ${search.total}: ${search.key || '(no key)'}\n${plural(search.found, 'field')} found so far`}
            </Toast.Description>
            <Toast.Action asChild altText="Cancel the search">
              <Button color="normal" size="small" bordered>
                Cancel
              </Button>
            </Toast.Action>
          </Toast.Root>

          <Toast.Root
            open={toast.opened}
            onOpenChange={(opened) => setToast({ ...toast, opened })}
            duration={toast.duration ?? (toast.undo ? 8000 : 3000)}
          >
            <Toast.Title css={{ color: toast.failed ? '$tomato11' : '$teal11' }}>
              {toast.failed ? '✖' : '✔'} | {toast.title}
            </Toast.Title>
            <Toast.Description>{toast.description}</Toast.Description>
            {toast.undo && (
              <Toast.Action asChild altText="Undo with Ctrl+Z in the editor">
                <Button color="normal" size="small" bordered onClick={toast.undo}>
                  Undo
                </Button>
              </Toast.Action>
            )}
            <Toast.Close asChild>
              <Button color="transparent" aria-label="Close" css={{ padding: '0.5em' }}>
                <IoClose />
              </Button>
            </Toast.Close>
          </Toast.Root>

          <Toast.Viewport />
        </Grid>
      </Toast.Provider>
    </>
  );
}
