import { type ComponentProps, useRef } from 'react';

import Button from './button';

/** Button that lets the user pick a .bib file and hands over its text */
export default function FileButton({
  onText,
  onClick,
  ...props
}: ComponentProps<typeof Button> & { onText: (text: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".bib"
        hidden
        onChange={async (event) => {
          const input = event.currentTarget;
          const [file] = input.files;
          if (!file) return;
          const text = await file.text();
          input.value = ''; // Or picking the same file again would not fire a change.
          onText(text);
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
