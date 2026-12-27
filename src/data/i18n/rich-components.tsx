import type { RichTranslationValues } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';

export const richComponents = {
  display: (chunks: ReactNode) => (
    <strong className="font-display text-brand-primary">{chunks}</strong>
  ),

  bold: (chunks: ReactNode) => <strong className="font-bold">{chunks}</strong>,

  highlight: (chunks: ReactNode) => <span className="text-brand-primary">{chunks}</span>,

  italic: (chunks: ReactNode) => <em>{chunks}</em>,

  email: (chunks: ReactNode) => (
    <Link href="mailto:thewindchurch@outlook.com" className="break-normal link-style">
      {chunks}
    </Link>
  ),

  phone: (chunks: ReactNode) => (
    <Link href="tel:9513590203" className="text-link">
      {chunks}
    </Link>
  ),
} satisfies RichTranslationValues;
