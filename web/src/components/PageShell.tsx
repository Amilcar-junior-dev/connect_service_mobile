import type { CSSProperties, ReactNode } from 'react';

import type { Theme } from '~/utils/theme';

type ThemeStyle = CSSProperties & Record<'--color' | '--on-color' | '--color-text' | '--soft', string>;

export function PageShell({ theme, children }: { theme: Theme; children: ReactNode }) {
  const style: ThemeStyle = {
    '--color': theme.color,
    '--on-color': theme.onColor,
    '--color-text': theme.text,
    '--soft': theme.soft,
  };
  return (
    <main className={`page`} style={style}>
      {children}
    </main>
  );
}
