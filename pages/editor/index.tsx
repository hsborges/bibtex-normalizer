/**
 * @author Hudson Silva Borges
 */

import { StreamLanguage } from '@codemirror/language';
import { simpleMode } from '@codemirror/legacy-modes/mode/simple-mode';
import { type Diagnostic, linter, lintGutter, openLintPanel } from '@codemirror/lint';
import CodeMirror, { EditorView, type ReactCodeMirrorRef } from '@uiw/react-codemirror';
import { countBy, isEqual } from 'lodash';
import Head from 'next/head';
import { type HTMLProps, useContext, useMemo, useRef, useState } from 'react';
import {
  IoBuildSharp,
  IoClose,
  IoCogOutline,
  IoCopyOutline,
  IoFolderOpenOutline,
  IoSaveOutline,
  IoTrashBinOutline,
} from 'react-icons/io5';

import Button from '../../components/button';
import FileButton from '../../components/file-button';
import * as Toast from '../../components/toast';
import TourComponent from '../../components/tour';
import { createFieldResolver } from '../../lib/bibtex/crossref';
import lint from '../../lib/bibtex/linter';
import normalize from '../../lib/bibtex/normalizer';
import {
  BibTeXSyntaxError,
  BlockNode,
  EntryNode,
  generateAST,
  type RootNode,
} from '../../lib/bibtex/parser';
import { restoreFields } from '../../lib/entry-cache';
import * as gtag from '../../lib/gtag';
import { syntaxErrorDiagnostic, syntaxErrorTitle } from '../../lib/syntax-error';
import ConfigContext from '../../providers/ConfigProvider';
import SessionContext from '../../providers/SessionProvider';
import { styled } from '../../stitches.config';
import Settings from './settings';

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

const SUMMARY_HEIGHT = '2.25em';

const Grid = styled('div', {
  height: '100%',
  display: 'flex',
  flexFlow: 'row',
  columnGap: '1em',
  width: 'calc(100% + 15px)',

  '@sm': { flexFlow: 'column' },
  '@md': { paddingTop: '1em', paddingBottom: '2em' },
});

const StyledCodeMirror = styled(CodeMirror, {
  // Out of the flow, so that long content scrolls inside instead of stretching the page.
  position: 'absolute',
  inset: `0 0 ${SUMMARY_HEIGHT} 0`,
  border: '1px solid $teal6',

  '& .cm-placeholder': { color: '$gray11' },
});

const CodeMirrorWraper = styled(
  (
    props: HTMLProps<HTMLDivElement> & {
      error?: BibTeXSyntaxError;
      infos?: number;
      warnings?: number;
      errors?: number;
      onSummaryClick?: () => void;
    }
  ) => {
    const { error, infos = 0, warnings = 0, errors = 0, onSummaryClick, ...divProps } = props;
    return (
      <div {...divProps} className={`${divProps.className} ${error ? 'has-syntax-error' : ''}`}>
        {props.children}
        <button
          id="bn-editor-summary"
          type="button"
          title="Show the list of problems"
          disabled={!error && !infos && !warnings && !errors}
          onClick={onSummaryClick}
        >
          <span hidden={!error}>{error && syntaxErrorTitle(error)}</span>{' '}
          <span hidden={!!error || !infos}>{plural(infos, 'info')}</span>{' '}
          <span hidden={!!error || !warnings}>{plural(warnings, 'warning')}</span>{' '}
          <span hidden={!!error || !errors}>{plural(errors, 'error')}</span>
        </button>
      </div>
    );
  },
  {
    flexGrow: 1,
    position: 'relative',
    border: '2px solid transparent',

    '&.has-syntax-error': {
      border: '2px solid $tomato8',
    },

    '& > button': {
      position: 'absolute',
      bottom: 0,
      left: 0,
      width: '100%',
      height: SUMMARY_HEIGHT,
      border: 'none',
      backgroundColor: 'transparent',
      font: 'inherit',
      fontWeight: 'bolder',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',

      '&:enabled': { cursor: 'pointer' },
      '&:enabled:hover': { textDecoration: 'underline' },
      '&:focus-visible': { outline: '2px solid $teal11', outlineOffset: -2 },

      '& > span:nth-child(2)': {
        color: '$purple11',
      },
      '& > span:nth-child(3)': {
        color: '$amber11',
      },
      '& > span:nth-child(1), & > span:nth-child(4)': {
        color: '$tomato11',
      },

      '& > span + span': {
        marginLeft: 10,
      },
    },
  }
);

const ActionsMenu = styled('div', {
  display: 'flex',
  flexFlow: 'column',
  gap: 10,

  // Clear stands apart, so that it is not hit by mistake.
  '& > :last-child': { marginTop: '1.5em' },

  '@sm': {
    marginTop: 15,
    gap: 6,
    flexFlow: 'row',

    '& > :last-child': { marginTop: 0, marginLeft: '1em' },

    justifyContent: 'center',

    [`& > ${Button}`]: {
      display: 'inline-flex',
      padding: '0.5em 0.6em',
      // Hidden from view only: the text is still the name of the button for screen readers.
      '& > span': {
        position: 'absolute',
        width: 1,
        height: 1,
        overflow: 'hidden',
        clipPath: 'inset(50%)',
      },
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
      regex: /(\s*)(@[^=#,{}()[\] \t\n\r]+)(\s*\{\s*)([^=#,{}()[\] \t\n\r]+)(\s*,)/,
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

const bibtexLanguage = StreamLanguage.define(simpleMode(bibtexSyntaxHighlight));

export default function SettingComponent() {
  const { config } = useContext(ConfigContext);
  const { content, updateContent, updateEntry, findEntry } = useContext(SessionContext);

  const ref = useRef<ReactCodeMirrorRef>(null);
  const normalizeButtonRef = useRef<HTMLButtonElement>(null);

  const [showSettings, setShowSettings] = useState<boolean>(false);

  const [toast, setToast] = useState<{
    opened: boolean;
    failed?: boolean;
    title?: string;
    description?: string;
    undo?: () => void;
  }>({ opened: false });

  const updateToast = (status: typeof toast) => {
    setToast({ opened: false });
    setTimeout(() => setToast(status), 250);
  };

  /** Replaces the text of the editor and returns a function that brings the old one back */
  const replaceContent = (insert: string) => {
    const { view } = ref.current;
    const before = view.state.doc.toString();
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert } });
    return () => {
      replaceContent(before);
    };
  };

  const [resultsSummary, setResultsSummary] = useState<{
    infos?: number;
    errors?: number;
    warnings?: number;
    error?: BibTeXSyntaxError;
  }>({});

  // The editor reconfigures itself whenever these or onChange change, so keep them stable.
  const extensions = useMemo(
    () => [
      linter((view) => {
        let lintError: BibTeXSyntaxError;
        let diagnotic: Diagnostic[] = [];

        try {
          diagnotic = lint(generateAST(view.state.doc.toJSON().join('\n')), config.entries);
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
          error: lintError,
        };

        setResultsSummary((current) => (isEqual(data, current) ? current : data));

        return diagnotic;
      }),
      lintGutter(),
      EditorView.lineWrapping,
      bibtexLanguage,
    ],
    [config.entries]
  );

  return (
    <>
      <Head>
        <title>BibTeX Normalizer - Editor</title>
      </Head>
      <Settings open={showSettings} onClose={() => setShowSettings(false)} />
      <Toast.Provider swipeDirection="right">
        <TourComponent
          tourName="editor"
          steps={[
            {
              element: '#bn-editor-codemirror',
              popover: {
                title: 'BibTeX editor',
                description: 'You can start by copying your references to this editor.',
              },
            },
            {
              element: '#bn-editor-summary',
              popover: {
                title: 'Summary',
                description: 'The tool validates the content and puts marks on important parts',
              },
            },
            {
              element: '#bn-editor-settings',
              popover: {
                title: 'Settings',
                description:
                  'You can change the settings (e.g., set the required fields, use custom validators, and enable/disable options)',
              },
            },
            {
              element: '#bn-editor-normalize',
              popover: {
                title: 'Normalize',
                description: 'Then, click on "Normalize" to automatically fix several issues',
              },
            },
            {
              element: '#bn-editor-codemirror',
              popover: {
                title: 'BibTeX editor',
                description: `
                  <div style="margin-bottom: 25px">
                    Several issues can be fixed and other ones may need your help. Here, we
                    performed:
                  </div>
                  <ul style="text-align: start; margin-bottom: 25px">
                    <li>Code indentation</li>
                    <li>Fields normalization</li>
                    <li>Fields sorting</li>
                    <li>Preserved proper names</li>
                  </ul>
                  <div>You can use your own settings by accessing the menu</div>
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
          <CodeMirrorWraper
            {...resultsSummary}
            id="bn-editor-codemirror"
            onSummaryClick={() => openLintPanel(ref.current.view)}
          >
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
              onClick={() => {
                if (content.length === 0) return;

                let ast: RootNode;
                try {
                  ast = generateAST(ref.current.view.state.doc.toString());
                } catch (error) {
                  if (!(error instanceof BibTeXSyntaxError)) throw error;
                  updateToast({
                    opened: true,
                    failed: true,
                    title: 'Not normalized',
                    description: syntaxErrorTitle(error),
                  });
                  return;
                }

                const entries = ast.children
                  .map((c) => c instanceof BlockNode && c.block)
                  .filter((block) => block instanceof EntryNode);

                entries.forEach(updateEntry);

                const resolveField = createFieldResolver(ast);
                let normalized = 0;
                for (const entry of entries) {
                  const rules = config.entries.find(
                    (e) => e.entry === entry.parent.command.trim().toLowerCase()
                  );
                  if (!rules?.normalize) continue;
                  normalized++;
                  const cached = findEntry(entry);
                  if (cached) restoreFields(entry, rules.requiredFields, cached, resolveField);
                }

                const text = normalize(ast, config);
                const undo = replaceContent(text);

                const problems = countBy(lint(generateAST(text), config.entries), 'severity');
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
                  description: `${plural(normalized, 'entry', 'entries')} normalized\n${plural(problems.error ?? 0, 'error')} left`,
                  undo,
                });
              }}
            >
              <IoBuildSharp style={{ height: '1.25em', width: '1.25em' }} /> <span>Normalize</span>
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
                  undo: replaceContent(text),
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
                element.download = 'references.bib';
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
                const undo = replaceContent('');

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
          </ActionsMenu>

          <Toast.Root
            open={toast.opened}
            onOpenChange={(opened) => setToast({ ...toast, opened })}
            duration={toast.undo ? 8000 : 3000}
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
