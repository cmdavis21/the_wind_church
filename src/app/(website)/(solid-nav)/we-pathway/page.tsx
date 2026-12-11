import HiddenTextCard from '@/components/cards/hidden-text-card/HiddenTextCard';
import { MultiInfoCard } from '@/components/cards/multi-info-card/MultiInfoCard';
import SimpleCarousel from '@/components/carousels/simple-carousel/SimpleCarousel';
import WeExperienceRegisterForm from '@/components/forms/we-experience-register-form/WeExperienceRegisterForm';
import CenterTextSection from '@/components/sections/center-text-section/CenterTextSection';
import SectionHeader from '@/components/sections/section-header/SectionHeader';
import Timeline, { TimelineProps } from '@/components/sections/timeline/Timeline';
import { Locale } from '@/data/i18n/utils';
import { PageRoutes } from '@/data/page-routes';
import { WEBSITE_URL } from '@/data/server/env.server';
import { getLocale, getTranslations } from 'next-intl/server';
import Image from 'next/image';

export async function generateMetadata() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations({ locale, namespace: 'WePathway' });

  const title = t('metadata.title');
  const description = t('metadata.description');
  const url = `${WEBSITE_URL}${PageRoutes.wePathway}`;
  const image = '/images/rental/church-building.webp';

  return {
    metadataBase: new URL(WEBSITE_URL!),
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

const WePathwayPage = async () => {
  const t = await getTranslations('WePathway');

  const steps: TimelineProps['items'] = [
    {
      icon: 'welcome',
      brow: t('stages.items.0.header'),
      title: t('stages.items.0.title'),
      description: t('stages.items.0.description'),
    },
    {
      icon: 'understand',
      brow: t('stages.items.1.header'),
      title: t('stages.items.1.title'),
      description: t('stages.items.1.description'),
    },
    {
      icon: 'belong',
      brow: t('stages.items.2.header'),
      title: t('stages.items.2.title'),
      description: t('stages.items.2.description'),
    },
    {
      icon: 'cultivate',
      brow: t('stages.items.3.header'),
      title: t('stages.items.3.title'),
      description: t('stages.items.3.description'),
    },
    {
      icon: 'serve',
      brow: t('stages.items.4.header'),
      title: t('stages.items.4.title'),
      description: t('stages.items.4.description'),
    },
    {
      icon: 'develop',
      brow: t('stages.items.5.header'),
      title: t('stages.items.5.title'),
      description: t('stages.items.5.description'),
    },
    {
      icon: 'lead',
      brow: t('stages.items.6.header'),
      title: t('stages.items.6.title'),
      description: t('stages.items.6.description'),
    },
  ];

  const questions = [
    {
      image: {
        src: '/images/salvation/forest.webp',
        alt: t('process.items.0.alt'),
      },
      title: t('process.items.0.title'),
      description: t('process.items.0.description'),
    },
    {
      image: {
        src: '/images/salvation/forest.webp',
        alt: t('process.items.1.alt'),
      },
      title: t('process.items.1.title'),
      description: t('process.items.1.description'),
    },
    {
      image: {
        src: '/images/salvation/forest.webp',
        alt: t('process.items.2.alt'),
      },
      title: t('process.items.2.title'),
      description: t('process.items.2.description'),
    },
    {
      image: {
        src: '/images/salvation/forest.webp',
        alt: t('process.items.3.alt'),
      },
      title: t('process.items.3.title'),
      description: t('process.items.3.description'),
    },
  ];

  const aftermath = [
    { label: t('aftermath.items.0.title'), descriptions: [t('aftermath.items.0.description')] },
    { label: t('aftermath.items.1.title'), descriptions: [t('aftermath.items.1.description')] },
    { label: t('aftermath.items.2.title'), descriptions: [t('aftermath.items.2.description')] },
  ];

  return (
    <div>
      {/* DECORATIVE BORDER */}
      <div className="absolute top-0 left-0 bottom-0 w-[5px] md:w-3 min-h-full bg-brand-primary" />

      <div className="px-padding flex flex-col gap-3xl sm:gap-4xl max-width-center">
        {/* HEADER */}
        <div className="text-center space-y-lg">
          <h1 className={`font-display md:text-[75px] leading-snug`}>{t('title')}</h1>
          <h3>{t('subtitle')}</h3>
        </div>

        {/* GROWTH */}
        <div className="flex flex-col gap-lg">
          <SectionHeader title={t('growth.title')} />
          <h4 className="pt-md">{t('growth.description')}</h4>
          <h5 className="font-semibold">{t('growth.quote')}</h5>
        </div>

        {/* STAGES */}
        <div className="flex flex-col gap-xxl">
          <CenterTextSection title={t('stages.title')} description={t('stages.subtitle')} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4xl">
            <Timeline items={steps} />
            <Image
              alt=""
              src="/images/give/garage.webp"
              width={100}
              height={100}
              className="max-lg:hidden aspect-[9/16] max-h-[80vh] object-cover w-full rounded-xl"
            />
          </div>
        </div>

        {/* WHAT HAPPENS */}
        <div className="flex flex-col gap-xxl">
          <SectionHeader title={t('process.title')} subtitle={t('process.subtitle')} />

          {/* Tablet/Desktop */}
          <div className="hidden sm:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 justify-center gap-lg lg:gap-xl">
            {questions.map((item) => (
              <HiddenTextCard key={`desktop-${item.title}`} {...item} />
            ))}
          </div>

          {/* Mobile */}
          <SimpleCarousel
            className="sm:hidden"
            slides={questions.map((item) => (
              <HiddenTextCard key={`desktop-${item.title}`} {...item} />
            ))}
          />
        </div>

        {/* FORM */}
        <WeExperienceRegisterForm />

        {/* AFTER STEPS */}
        <div className="flex flex-col gap-xxl">
          <CenterTextSection title={t('aftermath.title')} description={t('aftermath.subtitle')} />
          <div
            className="grid gap-xl"
            style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))' }}
          >
            {aftermath.map((item) => (
              <MultiInfoCard
                key={`aftermath-${item.label}`}
                label={item.label}
                content={{ type: 'list', data: item.descriptions }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* DECORATIVE BORDER */}
      <div className="absolute top-0 right-0 bottom-0 w-[5px] md:w-3 min-h-full bg-brand-primary" />
    </div>
  );
};

export default WePathwayPage;
