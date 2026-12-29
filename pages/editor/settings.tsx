/**
 * @author Hudson Silva Borges
 */
import { capitalize, flatten, isEqual, omit, uniq } from 'lodash';
import {
  type HTMLAttributes,
  type HTMLProps,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { IoCloseCircle } from 'react-icons/io5';

import Button from '../../components/button';
import Checkbox from '../../components/checkbox';
import Switch from '../../components/switch';
import type {
  BibtexEntryDefinition,
  BibtexEntryType,
  BibtexFieldType,
} from '../../lib/bibtex/definitions';
import * as BibtexEntries from '../../lib/bibtex/entries';
import { DEFAULT } from '../../providers/ConfigProfiles';
import ConfigContext, {
  type BibtexEntryConfig,
  type NormalizerCofig,
} from '../../providers/ConfigProvider';
import { styled } from '../../stitches.config';

const Dialog = styled('dialog', {
  width: '100%',
  height: '100%',
  maxWidth: '100%',
  maxHeight: '100%',
  border: 'none',
  color: 'inherit',
  backgroundColor: 'rgba(255, 255, 255, 0.75)',
  backdropFilter: 'blur(2px)',
  padding: '4.5em 0 1em',

  // Only when open, or it would override the browser's rule that hides a closed dialog.
  '&[open]': { display: 'flex' },
  flexFlow: 'column',
  // Safe: when the panels do not fit, the top must stay reachable by scrolling.
  justifyContent: 'safe center',
  alignItems: 'center',
  rowGap: 25,
  overflowY: 'auto',

  '& > *': { width: '60%' },

  '@md': { '& > *': { width: '95%' } },
});

const CloseButton = styled('button', {
  position: 'absolute',
  display: 'flex',
  padding: 0,
  border: 'none',
  borderRadius: '100%',
  backgroundColor: 'transparent',
  cursor: 'pointer',
  '@media (hover: hover)': { '&:hover': { color: '$teal11' } },
  '&:active': { color: '$teal12' },
  right: '50%',
  bottom: '100%',
  transform: 'translateX(50%)',
  color: '$teal9',
  fontSize: '3.5em',
  '&:focus-visible': { outline: '2px solid $teal11', outlineOffset: -2 },
});

const SettingsRoot = styled('div', {
  display: 'flex',
  flexFlow: 'column',
  border: '1px solid $gray9',
  backgroundColor: 'White',
});

const SettingsTitle = styled(
  (
    props: HTMLProps<HTMLDivElement> & {
      changed?: boolean;
      onRestore?: () => void;
    }
  ) => {
    const { changed, onRestore, ...divProps } = props;
    return (
      <div {...divProps}>
        <Center>{divProps.children}</Center>
        <Center css={{ columnGap: 10 }}>
          {changed && (
            <Button
              size="small"
              bordered
              onClick={(event) => {
                event.stopPropagation();
                if (onRestore) onRestore();
              }}
            >
              Restore
            </Button>
          )}
        </Center>
      </div>
    );
  },
  {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid $gray9',
    padding: '0 15px',
    height: '3em',
    fontWeight: 'bolder',

    [`& ${Button}`]: { padding: '5px 10px' },
  }
);

const SettingsBody = styled('div', {
  padding: 5,
  '@sm': { padding: '5px 0' },
});

const SettingsFootnote = styled('div', {
  width: '90%',
  margin: 'auto',
  textAlign: 'center',
  color: '$gray11',
  padding: '10px 0',
});

const BibtexFieldSelect = styled(
  ({ entry, ...props }: HTMLProps<HTMLSelectElement> & { entry: BibtexEntryDefinition }) => (
    <select {...props}>
      {uniq(flatten([...entry.requiredFields, ...entry.optionalFields])).map((bf) => (
        <option key={bf} value={bf}>
          {bf}
        </option>
      ))}
    </select>
  ),
  {
    border: '1px solid $gray9',
    backgroundColor: 'White',
    margin: '0px 5px',
    cursor: 'pointer',
    '&:disabled': { cursor: 'not-allowed' },
    '&:focus': { outline: 'none' },
    '&:focus-visible': { outline: '2px solid $teal11', outlineOffset: 2 },
    padding: '2px 0',
  }
);

const RegExpInput = styled(
  (props: { disabled: boolean; regexp?: RegExp; onRegExpChange?: (regexp?: RegExp) => void }) => {
    const { disabled, regexp, onRegExpChange, ...otherProps } = props;

    const regexRef = useRef<HTMLInputElement>(null);
    const flagsRef = useRef<HTMLInputElement>(null);
    const typedRegExp = useRef<RegExp>(undefined);

    useEffect(() => {
      // Rewriting what the user has just typed would move the caret.
      if (regexp !== undefined && regexp === typedRegExp.current) return;
      regexRef.current.value = regexp?.source || '';
      flagsRef.current.value = regexp?.flags || '';
    }, [regexp]);

    const applyTyped = () => {
      const value = regexRef.current.value.trim();
      try {
        typedRegExp.current = value ? new RegExp(value, flagsRef.current.value.trim()) : null;
      } catch {
        return; // Still incomplete, such as an open group.
      }
      onRegExpChange?.(typedRegExp.current);
    };

    return (
      <span {...otherProps}>
        /
        <input
          ref={regexRef}
          disabled={disabled}
          type="text"
          placeholder="regex"
          aria-label="Validation pattern (regular expression)"
          onChange={applyTyped}
        />
        /
        <input
          ref={flagsRef}
          disabled={disabled}
          type="text"
          placeholder="flags"
          aria-label="Regular expression flags"
          onChange={applyTyped}
        />
      </span>
    );
  },
  {
    color: '$gray11',
    whiteSpace: 'nowrap',
    margin: '0 0.5em',
    '& > input': {
      border: 'none',
      outline: 'none',
      borderBottom: '1px solid $gray9',
      '&:disabled': { cursor: 'not-allowed' },
      padding: '0 0.5em',
      lineHeight: 1.25,
      '&:focus-visible': { outline: '2px solid $teal11', outlineOffset: 2 },

      '&:first-child': { marginRight: 5 },
      '&:last-child': { maxWidth: '4em' },
    },

    '@sm': { display: 'flex', '& > input:first-child': { width: '100%', minWidth: 0 } },
  }
);

const Center = styled('div', {
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
});

const EntrySelectComponent = styled('select', {
  border: 'none',
  backgroundColor: 'transparent',
  color: '$teal11',
  fontWeight: 'bolder',
  cursor: 'pointer',
  outline: 'none',
  '&:focus-visible': { outline: '2px solid $teal11', outlineOffset: 2 },
});

/** Groups may break after each "|", or they would not fit on small screens */
const labelOf = (field: BibtexEntryDefinition['requiredFields'][number]) =>
  typeof field === 'string' ? field : `[${field.join('|\u200b')}]`;

const EntriesSettings = styled(
  (
    props: HTMLAttributes<HTMLDivElement> & {
      config?: BibtexEntryConfig[];
      onConfigUpdate?: (data: BibtexEntryConfig) => void;
    }
  ) => {
    const { config, onConfigUpdate, ...divProps } = props;

    const [entry, setEntry] = useState<BibtexEntryDefinition>();
    const [field, setField] = useState<BibtexFieldType>();

    const selectedEntry = config.find((c) => c.entry === entry?.name);

    const resetComponent = (name: BibtexEntryType = Object.values(BibtexEntries)[0].name) => {
      const entryDefinition = BibtexEntries?.[capitalize(name)];
      setEntry(entryDefinition);
      setField(flatten([...entryDefinition.requiredFields, ...entryDefinition.optionalFields])[0]);
    };

    const updateSelectedEntry = (update: Partial<BibtexEntryConfig>) =>
      onConfigUpdate({ ...selectedEntry, ...update });

    const changed = useMemo(
      () =>
        !isEqual(
          selectedEntry,
          DEFAULT.entries.find((de) => de.entry === selectedEntry?.entry)
        ),
      [selectedEntry]
    );

    useEffect(() => resetComponent(), []);

    return (
      entry && (
        <SettingsRoot {...divProps}>
          <SettingsTitle
            changed={changed}
            onRestore={() =>
              updateSelectedEntry(DEFAULT.entries.find((de) => de.entry === selectedEntry?.entry))
            }
          >
            Entry:
            <EntrySelectComponent
              aria-label="Entry type"
              value={entry.name}
              onChange={(event) => {
                resetComponent(event.currentTarget.value as BibtexEntryType);
                // TODO - alert('Save or discard changes before proceeding.');
              }}
            >
              {Object.values(BibtexEntries).map((e) => (
                <option key={e.name} value={e.name} label={`@${e.name}`} />
              ))}
            </EntrySelectComponent>
          </SettingsTitle>
          <SettingsBody>
            <div className="row">
              <span>Normalize:</span>
              <Switch
                aria-label="Normalize"
                checked={selectedEntry?.normalize}
                onCheckedChange={(val) => updateSelectedEntry({ normalize: val })}
              />
            </div>
            <div className="row">
              <span>Mandatory:</span>
              <div>
                {entry.requiredFields.length
                  ? entry.requiredFields.map((field) => (
                      <Checkbox
                        key={`${entry.name}.${field}`}
                        defaultLabel={labelOf(field)}
                        disabled
                        checked
                      />
                    ))
                  : '<none>'}
              </div>
            </div>
            <div className="row">
              <span>Optional:</span>
              <div>
                {entry.optionalFields.length
                  ? [...entry.optionalFields]
                      .sort((a, b) => a.length - b.length)
                      .map((field) => (
                        <Checkbox
                          key={`${entry.name}.${field}`}
                          disabled={!selectedEntry?.normalize}
                          defaultLabel={labelOf(field)}
                          checked={
                            !!selectedEntry?.requiredFields?.find((rf) => isEqual(rf, field))
                          }
                          onCheckedChange={(checked) =>
                            updateSelectedEntry({
                              requiredFields: checked
                                ? [...(selectedEntry?.requiredFields ?? []), field]
                                : selectedEntry?.requiredFields.filter((rf) => !isEqual(rf, field)),
                            })
                          }
                        />
                      ))
                  : '<none>'}
              </div>
            </div>
            <div className="row">
              <span>Validators:</span>
              <div>
                <div style={{ minWidth: 0 }}>
                  Validate
                  <BibtexFieldSelect
                    aria-label="Field to validate"
                    entry={entry}
                    value={field}
                    disabled={!selectedEntry?.normalize}
                    onChange={(el) => {
                      setField(el.currentTarget.value as BibtexFieldType);
                      // TODO - alert('Save or discard changes before proceeding.');
                    }}
                  />
                  using the pattern
                  <RegExpInput
                    key={`${entry.name}.${field}`}
                    disabled={!selectedEntry?.normalize}
                    regexp={selectedEntry?.validators?.[field]}
                    onRegExpChange={(regexp) => {
                      updateSelectedEntry({
                        // Without a pattern there is no key, as in the default config.
                        validators: {
                          ...omit(selectedEntry?.validators, field),
                          ...(regexp && { [field]: regexp }),
                        } as BibtexEntryConfig['validators'],
                      });
                    }}
                  />
                </div>
              </div>
            </div>
          </SettingsBody>
          <SettingsFootnote>
            BibTeX warns when a <strong>mandatory field</strong> is missing. You can also require{' '}
            <strong>optional fields</strong> to make your references more complete.
          </SettingsFootnote>
        </SettingsRoot>
      )
    );
  },
  {
    [`& ${SettingsBody}`]: {
      display: 'flex',
      flexFlow: 'column',
      alignContent: 'center',
      padding: '15px 25px 10px',
      rowGap: '1.2em',
      '& > .row': {
        display: 'grid',
        gridAutoFlow: 'column',
        justifyContent: 'start',
        height: 'max-content',

        '& > span': {
          width: '5.75em',
          fontWeight: 'bolder',
          marginRight: 10,
          display: 'flex',
          alignItems: 'center',
        },
        '& > div': {
          minWidth: 0,
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          rowGap: 10,
          '@sm': { rowGap: 0 },
          columnGap: 5,
        },
      },

      '@sm': { padding: '15px 5px' },
    },
  }
);

const NormalizerSettings = styled(
  (
    props: HTMLAttributes<HTMLDivElement> & {
      config?: NormalizerCofig;
      onConfigUpdate?: (data: NormalizerCofig) => void;
    }
  ) => {
    const { config, onConfigUpdate, ...tableProps } = props;

    const changed = useMemo(() => !isEqual(config, DEFAULT.normalizer), [config]);

    const updateConfig = (values: Partial<NormalizerCofig>) =>
      onConfigUpdate({ ...config, ...values });

    const names = config?.preserveNames.names;
    const namesRef = useRef<HTMLTextAreaElement>(null);
    const typedNames = useRef<string[]>(null);
    useEffect(() => {
      // Rewriting what the user has just typed would drop a trailing space and move the caret.
      if (names !== typedNames.current) namesRef.current.value = names.join(' ');
    }, [names]);

    return (
      <SettingsRoot {...tableProps}>
        {tableProps.children}
        <SettingsTitle changed={changed} onRestore={() => onConfigUpdate(DEFAULT.normalizer)}>
          Normalizer
        </SettingsTitle>
        <SettingsBody>
          <table>
            <tbody>
              <tr>
                <td>
                  <label htmlFor="replace-quotes">Replace quotes with braces</label>
                </td>
                <td>
                  <Switch
                    id="replace-quotes"
                    checked={config?.useBraces}
                    onCheckedChange={(v) => updateConfig({ useBraces: v })}
                  />
                </td>
                <td></td>
              </tr>
              <tr>
                <td>
                  <label htmlFor="remove-fields">Remove unnecessary fields</label>
                </td>
                <td>
                  <Switch
                    id="remove-fields"
                    checked={config?.clearEntries}
                    onCheckedChange={(v) => updateConfig({ clearEntries: v })}
                  />
                </td>
                <td></td>
              </tr>
              <tr>
                <td>
                  <label htmlFor="format-author">
                    Format &quot;author&quot;, &quot;editor&quot; and &quot;booktitle&quot; fields
                  </label>
                </td>
                <td>
                  <Switch
                    id="format-author"
                    checked={config?.autoFormatFields}
                    onCheckedChange={(v) => updateConfig({ autoFormatFields: v })}
                  />
                </td>
                <td></td>
              </tr>
              <tr>
                <td>
                  <label htmlFor="add-doi">Add the DOI when completing entries</label>
                </td>
                <td>
                  <Switch
                    id="add-doi"
                    checked={config?.addDoi}
                    onCheckedChange={(v) => updateConfig({ addDoi: v })}
                  />
                </td>
                <td></td>
              </tr>
              <tr>
                <td>
                  <label htmlFor="escape-proper-names">Preserve proper names in titles</label>
                </td>
                <td>
                  <Switch
                    id="escape-proper-names"
                    checked={config?.preserveNames.enabled}
                    onCheckedChange={(v) =>
                      updateConfig({
                        preserveNames: { ...config?.preserveNames, enabled: v },
                      })
                    }
                  />
                </td>
                <td>
                  <textarea
                    ref={namesRef}
                    aria-label="Proper names to preserve, separated by spaces"
                    rows={2}
                    disabled={!config?.preserveNames.enabled}
                    onChange={(event) => {
                      typedNames.current = event.target.value.split(/\s+/).filter(Boolean);
                      updateConfig({
                        preserveNames: { ...config?.preserveNames, names: typedNames.current },
                      });
                    }}
                  ></textarea>
                </td>
              </tr>
            </tbody>
          </table>
        </SettingsBody>
      </SettingsRoot>
    );
  },
  {
    position: 'relative',
    '& label': { cursor: 'pointer' },
    '& textarea:disabled': { cursor: 'not-allowed' },
    '& table': {
      width: '100%',

      '& > tbody > tr': {
        backgroundColor: '$teal1',

        '& > td': {
          padding: '0.5em',
          '@sm': { padding: '0.25em' },

          verticalAlign: 'middle',
          '&:nth-child(1)': {
            width: '16em',
            '@sm': { width: '8em' },
          },
          '&:nth-child(2)': {
            width: 60,
          },
          '&:nth-child(3)': { '& textarea': { width: '100%', fontSize: '0.95em' } },
        },
      },
    },
  }
);

export default function SettingComponent({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { config, updateEntryConfig, updateNormalizerConfig } = useContext(ConfigContext);

  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) dialogRef.current.showModal();
    else dialogRef.current.close();
  }, [open]);

  return (
    <Dialog
      ref={dialogRef}
      aria-label="Settings"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <NormalizerSettings
        config={config?.normalizer}
        onConfigUpdate={(data) => updateNormalizerConfig(data)}
      >
        <CloseButton type="button" aria-label="Close settings" onClick={onClose}>
          <IoCloseCircle />
        </CloseButton>
      </NormalizerSettings>
      <EntriesSettings config={config.entries} onConfigUpdate={(data) => updateEntryConfig(data)} />
    </Dialog>
  );
}

export function getStaticProps() {
  return { notFound: true };
}
