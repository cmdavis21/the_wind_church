import PageScrollUpButton from '@/components/buttons/page-scroll-up-button/PageScrollUpButton';
import PageHeader from '@/components/heroes/page-header/PageHeader';
import { richComponents } from '@/data/i18n/rich-components';
import { Locale } from '@/data/i18n/utils';
import { PageRoutes } from '@/data/page-routes';
import { WEBSITE_URL } from '@/data/server/env.server';
import { getLocale, getTranslations } from 'next-intl/server';

export async function generateMetadata() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: 'Legal.shippingReturns' });

  const title = t('metadata.title');
  const description = t('metadata.description');
  const url = `${WEBSITE_URL}${PageRoutes.shippingReturns}`;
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

const ShippingAndReturns = async () => {
  const t = await getTranslations('Legal.shippingReturns');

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

        {/* ORDER */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('order.label')}</h4>
          {t.raw('order.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* SHIPPING */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('shipping.label')}</h4>
          {t.raw('shipping.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* PICKUP */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('local.label')}</h4>
          {t.raw('local.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* MADE */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('made.label')}</h4>
          <h5>{t('made.descriptions.0')}</h5>
          <h5>{t('made.descriptions.1')}</h5>
          <ol className="list-decimal list-outside ml-6">
            {(t.raw('made.items') as string[]).map((_, index) => (
              <li key={index}>{t.rich(`made.items.${index}`, richComponents)}</li>
            ))}
          </ol>
          <h5>{t('made.descriptions.2')}</h5>
        </div>

        {/* DAMAGED */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('damaged.label')}</h4>
          {Array.from({ length: 3 }).map((_, index) => (
            <h5 key={index}>{t.rich(`damaged.descriptions.${index}`, richComponents)}</h5>
          ))}
          <ol className="list-decimal list-outside ml-6">
            {(t.raw('damaged.items') as string[]).map((_, index) => (
              <li key={index}>{t.rich(`damaged.items.${index}`, richComponents)}</li>
            ))}
          </ol>
          <h5>{t('damaged.descriptions.3')}</h5>
        </div>

        {/* REFUNDS */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('refunds.label')}</h4>
          {t.raw('refunds.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* INCORRECT */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('incorrect.label')}</h4>
          {t.raw('incorrect.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* CANCELLATIONS */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('cancel.label')}</h4>
          {t.raw('cancel.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* CONTACT */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('contact.label')}</h4>
          <h5>{t('contact.descriptions.0')}</h5>
          <div>
            {(t.raw('contact.items') as string[]).map((_, index) => (
              <h5 key={index}>{t.rich(`contact.items.${index}`, richComponents)}</h5>
            ))}
          </div>
          <h5>{t.rich('contact.descriptions.1', richComponents)}</h5>
        </div>

        {/* PAGE SCROLL-UP BUTTON */}
        <PageScrollUpButton />
      </div>

      {/* DECORATIVE BORDER */}
      <div className="absolute top-0 right-0 bottom-0 w-[5px] md:w-3 min-h-full bg-brand-primary" />
    </div>
  );
};

export default ShippingAndReturns;
