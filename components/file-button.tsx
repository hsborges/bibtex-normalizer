import { type ComponentProps, useRef } from 'react';

import Button from './button';

/** Button that lets the user pick a .bib file and hands it over */
export default function FileButton({
  onFile,
  onClick,
  ...props
}: ComponentProps<typeof Button> & { onFile: (file: File) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".bib"
        hidden
        onChange={(event) => {
          const input = event.currentTarget;
          const [file] = input.files;
          input.value = ''; // Or picking the same file again would not fire a change.
          if (file) onFile(file);
        }}
      />
      <Button
        {...props}
        onClick={(event) => {
          inputRef.current.click();
          onClick?.(event);
        }}
      />
    </>
  );
}
