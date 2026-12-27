import { Locale } from '@/data/i18n/utils';
import { localizedFields, PromoBannerDetails, SanityLinkField } from '@/data/types';
import { cache } from 'react';
import { getLinkHref, getLocalizedValue } from '../utils';
import { SanityQuery } from '../zeus-chain';

const getPromoDetailsQuery = async () => {
  return await SanityQuery({
    allPromoBanner: [
      {},
      {
        header: localizedFields,
        title: localizedFields,
        description: localizedFields,
        link: SanityLinkField,
        video: { asset: { url: true } },
        image: { src: { asset: { url: true } }, alt: localizedFields },
      },
    ],
  }).then((y) => y.allPromoBanner);
};

export const getPromoDetails = cache(async (locale: Locale): Promise<PromoBannerDetails> => {
  const details = await getPromoDetailsQuery();

  const detail = details?.[0];

  return {
    header: getLocalizedValue(detail.header, locale) ?? undefined,
    title: getLocalizedValue(detail.title, locale) ?? undefined,
    description: getLocalizedValue(detail.description, locale) ?? undefined,
    link: detail.link
      ? {
          label: getLocalizedValue(detail.link.label, locale) ?? undefined,
          href: getLinkHref(detail.link),
        }
      : undefined,
    image: detail.image?.src?.asset?.url
      ? {
          src: detail.image?.src?.asset?.url ?? '',
          alt: getLocalizedValue(detail.image?.alt, locale) ?? undefined,
        }
      : undefined,
    video: detail.video?.asset?.url ?? undefined,
  };
});
