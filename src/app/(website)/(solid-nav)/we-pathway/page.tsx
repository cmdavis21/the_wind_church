import HiddenTextCard from '@/components/cards/hidden-text-card/HiddenTextCard';
import ImageWithTitleDescriptionCard from '@/components/cards/image-with-title-description-card/ImageWithTitleDescriptionCard';
import WeExperienceRegisterForm from '@/components/forms/we-experience-register-form/WeExperienceRegisterForm';
import Baby from '@/components/icons/baby';
import CenterTextSection from '@/components/sections/center-text-section/CenterTextSection';
import MediaBackgroundAndContent from '@/components/sections/media-background-and-content/MediaBackgroundAndContent';
import PassageQuote from '@/components/sections/passage-quote/PassageQuote';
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
        alt: t('how.questions.0.alt'),
      },
      title: t('questions.items.0.title'),
      description: t('questions.items.0.description'),
    },
    {
      image: {
        src: '/images/salvation/forest.webp',
        alt: t('how.questions.1.alt'),
      },
      title: t('questions.items.1.title'),
      description: t('questions.items.1.description'),
    },
    {
      image: {
        src: '/images/salvation/forest.webp',
        alt: t('how.questions.2.alt'),
      },
      title: t('questions.items.2.title'),
      description: t('questions.items.2.description'),
    },
    {
      image: {
        src: '/images/salvation/forest.webp',
        alt: t('how.questions.3.alt'),
      },
      title: t('questions.items.3.title'),
      description: t('questions.items.3.description'),
    },
  ];

  return (
    <div>
      {/* Decorative Border */}
      <div className="absolute top-0 left-0 bottom-0 w-[5px] md:w-3 min-h-full bg-brand-primary" />

      {/* Content */}
      <div className="px-padding flex flex-col gap-3xl sm:gap-4xl max-width-center">
        {/* Header */}
        <div className="text-center space-y-lg">
          <h1 className={`font-display md:text-[75px] leading-snug`}>{t('title')}</h1>
          <h2>{t('subtitle')}</h2>
          <h4 className="pt-md">
            {t.rich('description', {
              bold: (chunks) => <span className="font-semibold">{chunks}</span>,
            })}
          </h4>
        </div>

        <PassageQuote passage={t('quote.saying')} verse={t('quote.author')} />

        <div className="flex flex-col gap-xl md:gap-xxl px-padding max-width-center">
          <div className="flex flex-wrap justify-center gap-xxl">
            <ImageWithTitleDescriptionCard
              src="/images/next-gen/kids-learning.webp"
              alt={t('growth.alt')}
              title={t('growth.title')}
              description={t('growth.description')}
            />
            <ImageWithTitleDescriptionCard
              src="/images/next-gen/kids-hugging.webp"
              alt={t('principles.items.1.alt')}
              title={t('principles.items.1.title')}
              description={t('principles.items.1.subtitle')}
            />
            <ImageWithTitleDescriptionCard
              src="/images/next-gen/kids-drawing.webp"
              alt={t('principles.items.2.alt')}
              title={t('principles.items.2.title')}
              description={t('principles.items.2.subtitle')}
            />
          </div>
        </div>

        <MediaBackgroundAndContent
          rounded
          background={{
            src: '/images/about/pastor-and-congregation.webp',
            alt: t('cta.alt'),
          }}
          content={
            <>
              <div className="flex flex-col">
                <Baby className="size-[60px] fill-white" />
                <h3 className="pt-sm">{t('growth.title')}</h3>
                <h3>{t('growth.description')}</h3>
              </div>
            </>
          }
        />

        {/* STAGES */}
        <div className="max-width-center pt-3xl sm:pt-4xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4xl">
            <div className="flex flex-col gap-xxl ">
              <SectionHeader title={t('stages.title')} subtitle={t('stages.subtitle')} />
              <Timeline items={steps} />
            </div>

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
        <div className="flex flex-col gap-xxl max-width-center pt-3xl sm:pt-4xl">
          <CenterTextSection title={t('questions.title')} description={t('questions.subtitle')} />
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 place-items-center gap-lg">
            {questions.map((item) => (
              <HiddenTextCard
                key={`order-of-events-question-${item.title}`}
                image={item.image}
                title={item.title}
                description={item.description}
              />
            ))}
          </div>
        </div>

        {/* FORM */}
        <div className="pt-3xl sm:pt-4xl">
          <WeExperienceRegisterForm />
        </div>
      </div>

      {/* Decorative Border */}
      <div className="absolute top-0 right-0 bottom-0 w-[5px] md:w-3 min-h-full bg-brand-primary" />
    </div>
  );
};

export default WePathwayPage;
