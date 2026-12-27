import PageScrollUpButton from '@/components/buttons/page-scroll-up-button/PageScrollUpButton';
import PageHeader from '@/components/heroes/page-header/PageHeader';
import { richComponents } from '@/data/i18n/rich-components';
import { Locale } from '@/data/i18n/utils';
import { PageRoutes } from '@/data/page-routes';
import { WEBSITE_URL } from '@/data/server/env.server';
import { getLocale, getTranslations } from 'next-intl/server';

export async function generateMetadata() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: 'Legal.privacy' });

  const title = t('metadata.title');
  const description = t('metadata.description');
  const url = `${WEBSITE_URL}${PageRoutes.privacyPolicy}`;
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

const PrivacyPolicy = async () => {
  const t = await getTranslations('Legal.privacy');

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

        {/* COLLECT */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('collect.label')}</h4>
          <h5>{t('collect.description')}</h5>
          <ul className="list-disc list-outside ml-6">
            {(t.raw('collect.items') as string[]).map((_, index) => (
              <li key={index}>{t.rich(`collect.items.${index}`, richComponents)}</li>
            ))}
          </ul>
        </div>

        {/* USE */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('use.label')}</h4>
          <h5>{t('use.descriptions.0')}</h5>
          <ol className="list-decimal list-outside ml-6">
            {(t.raw('use.items') as string[]).map((_, index) => (
              <li key={index}>{t.rich(`use.items.${index}`, richComponents)}</li>
            ))}
          </ol>
          <h5>{t('use.descriptions.1')}</h5>
        </div>

        {/* SHARE */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('share.label')}</h4>
          {t.raw('share.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* SENSITIVE */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('sensitive.label')}</h4>
          {t.raw('sensitive.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* CHILDREN */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('children.label')}</h4>
          {t.raw('children.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* DATA */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('data.label')}</h4>
          {t.raw('data.descriptions').map((d: string) => (
            <h5>{d}</h5>
          ))}
        </div>

        {/* CHOICES */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('choices.label')}</h4>
          <h5>{t('choices.descriptions.0')}</h5>
          <ul className="list-disc list-outside ml-6">
            {(t.raw('choices.items') as string[]).map((_, index) => (
              <li key={index}>{t.rich(`choices.items.${index}`, richComponents)}</li>
            ))}
          </ul>
          <h5>{t('choices.descriptions.1')}</h5>
        </div>

        {/* COOKIES */}
        <div className="flex flex-col gap-sm">
          <h4 className="font-bold pb-md">{t('cookies.label')}</h4>
          <h5>{t('cookies.descriptions.0')}</h5>
          <ul className="list-disc list-outside ml-6">
            {(t.raw('cookies.items') as string[]).map((_, index) => (
              <li key={index}>{t.rich(`cookies.items.${index}`, richComponents)}</li>
            ))}
          </ul>
          <h5>{t('cookies.descriptions.1')}</h5>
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
            {(t.raw('contact.address') as string[]).map((_, index) => (
              <h5 key={index}>{t.rich(`contact.address.${index}`, richComponents)}</h5>
            ))}
          </div>
          <div>
            {(t.raw('contact.contact') as string[]).map((_, index) => (
              <h5 key={index}>{t.rich(`contact.contact.${index}`, richComponents)}</h5>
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

export default PrivacyPolicy;
