import PageScrollUpButton from '@/components/buttons/page-scroll-up-button/PageScrollUpButton';
import AccessibilityRequestForm from '@/components/forms/accessibility-request-form/AccessibilityRequestForm';
import PageHeader from '@/components/heroes/page-header/PageHeader';
import { richComponents } from '@/data/i18n/rich-components';
import { Locale } from '@/data/i18n/utils';
import { PageRoutes } from '@/data/page-routes';
import { WEBSITE_URL } from '@/data/server/env.server';
import { getLocale, getTranslations } from 'next-intl/server';

export async function generateMetadata() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: 'Legal.accessibility' });

  const title = t('metadata.title');
  const description = t('metadata.description');
  const url = `${WEBSITE_URL}${PageRoutes.accessibility}`;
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

const AccessibilityStatement = async () => {
  const t = await getTranslations('Legal.accessibility');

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

        <div className="flex flex-col gap-sm">
          {(t.raw('descriptions') as string[]).map((_, index) => (
            <h5 key={index}>{t.rich(`descriptions.${index}`, richComponents)}</h5>
          ))}

          <div>
            {(t.raw('contact') as string[]).map((_, index) => (
              <h5 key={index}>{t.rich(`contact.${index}`, richComponents)}</h5>
            ))}
          </div>
        </div>

        <AccessibilityRequestForm />

        {/* PAGE SCROLL-UP BUTTON */}
        <PageScrollUpButton />
      </div>

      {/* DECORATIVE BORDER */}
      <div className="absolute top-0 right-0 bottom-0 w-[5px] md:w-3 min-h-full bg-brand-primary" />
    </div>
  );
};

export default AccessibilityStatement;
