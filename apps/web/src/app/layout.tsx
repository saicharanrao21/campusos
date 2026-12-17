import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/noto-sans-devanagari/400.css';
import '@fontsource/noto-sans-devanagari/700.css';
import '@fontsource/noto-sans-telugu/400.css';
import '@fontsource/noto-sans-telugu/700.css';
import '@campusos/ui/tokens.css';

import type { Metadata } from 'next';
import React from 'react';
import { AppProviders } from './providers';

export const metadata: Metadata = {
  title: 'CampusOS — School Operating System',
  description: 'India-first, multi-tenant K-12 School Operating System',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
