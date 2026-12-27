import PageScrollUpButton from '@/components/buttons/page-scroll-up-button/PageScrollUpButton';
import PageHeader from '@/components/heroes/page-header/PageHeader';
import { richComponents } from '@/data/i18n/rich-components';
import { Locale } from '@/data/i18n/utils';
import { PageRoutes } from '@/data/page-routes';
import { WEBSITE_URL } from '@/data/server/env.server';
import { getLocale, getTranslations } from 'next-intl/server';
import Link from 'next/link';

export async function generateMetadata() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: 'Legal.terms' });

  const title = t('metadata.title');
  const description = t('metadata.description');
  const url = `${WEBSITE_URL}${PageRoutes.termsOfUse}`;
  const image = '/images/rental/church-building.webp';

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      images: [{ url: image, width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

const TermsOfUse = async () => {
  const t = await getTranslations('Legal.terms');

  return (
    <div>
      {/* DECORATIVE BORDER */}
      <div className="absolute top-0 left-0 bottom-0 w-[5px] md:w-3 min-h-full bg-brand-primary" />

      <div className="px-padding flex flex-col gap-xxl w-full max-w-[1240px] mx-auto">
        <PageHeader title={t('title')} />

        {/* DATE */}
        <h5 className="pt-lg">
          {t.rich('subtitle', {
            bold: (chunks) => <span className="font-bold">{chunks}</span>,
          })}
        </h5>

        {/* INTRO */}
        <div className="flex flex-col gap-sm">
          {t.raw('descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* CONTENT */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('content.label')}</h4>
          {t.raw('content.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* PROPERTY */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('property.label')}</h4>
          {t.raw('property.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* DOWNLOAD */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('download.label')}</h4>
          {t.raw('download.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* FORMS */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('forms.label')}</h4>
          {(t.raw('forms.descriptions') as string[]).map((_, index) => (
            <h5 key={index}>
              {t.rich(`forms.descriptions.${index}`, {
                privacyLink: (chunks) => (
                  <Link href={PageRoutes.privacyPolicy} className="link-style">
                    {chunks}
                  </Link>
                ),
              })}
            </h5>
          ))}
        </div>

        {/* THIRD-PARTY */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('thirdParty.label')}</h4>
          {t.raw('thirdParty.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* BOOKSTORE */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('bookstore.label')}</h4>
          {(t.raw('bookstore.descriptions') as string[]).map((_, index) => (
            <h5 key={index}>
              {t.rich(`bookstore.descriptions.${index}`, {
                shippingLink: (chunks) => (
                  <Link href={PageRoutes.privacyPolicy} className="link-style">
                    {chunks}
                  </Link>
                ),
              })}
            </h5>
          ))}
        </div>

        {/* AVAILABILITY */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('availability.label')}</h4>
          {t.raw('availability.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* CHANGES */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('changes.label')}</h4>
          {t.raw('changes.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* CONTACT */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('contact.label')}</h4>
          <h5>{t('contact.description')}</h5>
          <div>
            {(t.raw('contact.items') as string[]).map((_, index) => (
              <h5 key={index}>{t.rich(`contact.items.${index}`, richComponents)}</h5>
            ))}
          </div>
        </div>

        {/* PAGE SCROLL-UP BUTTON */}
        <PageScrollUpButton />
      </div>

      {/* DECORATIVE BORDER */}
      <div className="absolute top-0 right-0 bottom-0 w-[5px] md:w-3 min-h-full bg-brand-primary" />
    </div>
  );
};

export default TermsOfUse;
