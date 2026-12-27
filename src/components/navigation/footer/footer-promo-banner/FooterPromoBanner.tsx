import AnimativeFillButton from '@/components/buttons/animative-fill-button/AnimativeFillButton';
import { Locale } from '@/data/i18n/utils';
import { getPromoDetails } from '@/data/server/sanity/queries/promo-details';
import cn from 'classnames';
import { getLocale, getTranslations } from 'next-intl/server';
import Image from 'next/image';
import Link from 'next/link';

const FooterPromoBanner = async () => {
  const locale = (await getLocale()) as Locale;

  const t = await getTranslations('Footer');
  const promoDetails = await getPromoDetails(locale);

  const { header, title, description, link, image, video } = promoDetails;

  const imageSrc = image?.src ?? '/images/wind_church_building.webp';

  return (
    <div
      className={cn(
        'relative sm:rounded-xl -my-5 overflow-hidden max-lg:min-w-full',
        '-mx-[25px] md:-mx-[50px] min-[1800px]:-mr-[100px]'
      )}
    >
      {/* MEDIA */}
      <div className="absolute top-0 left-0 w-full h-full">
        {video ? (
          <video
            loop
            muted
            autoPlay
            src={video}
            playsInline
            poster={imageSrc}
            className="w-full h-full object-cover md:rounded-xl pointer-events-none"
          />
        ) : (
          <div className="relative w-full h-full">
            <Image
              fill
              src={imageSrc}
              alt={image?.alt ?? t('banner.imageAlt')}
              className="object-cover pointer-events-none"
            />
          </div>
        )}
      </div>

      {/* OVERLAY */}
      <div className="absolute inset-0 bg-gradient-to-r from-light-navy/50 to-brand-primary/20 md:rounded-xl pointer-events-none" />

      {/* CONTENT */}
      <div className="relative flex flex-col gap-sm min-h-full px-[25px] md:px-[50px] min-[1800px]:pr-[100px] py-lg text-white">
        {header && (title || description) ? (
          <>
            <h6 className="uppercase tracking-wider font-light">{header}</h6>
            <div className="h-[0.10rem] w-8 rounded-full bg-brand-primary" />
            {title && <h3 className="pt-sm text-xl font-semibold leading-tight">{title}</h3>}
            {description && <h5>{description}</h5>}
            {link && (
              <Link className="mt-md" href={link.href} target={link.new_tab ? '_blank' : undefined}>
                <AnimativeFillButton variant="outline">{link.label}</AnimativeFillButton>
              </Link>
            )}
          </>
        ) : (
          <>
            <h6 className="uppercase tracking-wider font-light">{t('banner.title')}</h6>
            <p className="opacity-90 text-sm mt-2">{t('banner.subtitle')}</p>
          </>
        )}
      </div>
    </div>
  );
};

export default FooterPromoBanner;
