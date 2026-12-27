import PageScrollUpButton from '@/components/buttons/page-scroll-up-button/PageScrollUpButton';
import PageHeader from '@/components/heroes/page-header/PageHeader';
import { richComponents } from '@/data/i18n/rich-components';
import { Locale } from '@/data/i18n/utils';
import { PageRoutes } from '@/data/page-routes';
import { WEBSITE_URL } from '@/data/server/env.server';
import { getLocale, getTranslations } from 'next-intl/server';

export async function generateMetadata() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: 'Legal.donation' });

  const title = t('metadata.title');
  const description = t('metadata.description');
  const url = `${WEBSITE_URL}${PageRoutes.donationPolicy}`;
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

const DonationPolicy = async () => {
  const t = await getTranslations('Legal.donation');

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

        {/* WAYS */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('ways.label')}</h4>
          <h5>{t('ways.descriptions.0')}</h5>
          <ul className="list-disc list-outside ml-6">
            {(t.raw('ways.items') as string[]).map((_, index) => (
              <li key={index}>{t.rich(`ways.items.${index}`, richComponents)}</li>
            ))}
          </ul>
          <h5>{t('ways.descriptions.1')}</h5>
        </div>

        {/* ONLINE */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('online.label')}</h4>
          {t.raw('online.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* DESIGNATED */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('designated.label')}</h4>
          {t.raw('designated.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* REFUND */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('donation.label')}</h4>
          {t.raw('donation.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* GIVING */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('recurring.label')}</h4>
          {t.raw('recurring.descriptions').map((d: string) => (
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

export default DonationPolicy;
