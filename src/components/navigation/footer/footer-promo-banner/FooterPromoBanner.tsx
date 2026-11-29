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

  return (
    <div
      className={cn(
        'relative sm:rounded-xl -my-5 overflow-hidden max-lg:min-w-full',
        '-mx-[25px] md:-mx-[50px] min-[1800px]:-mr-[100px]'
      )}
    >
      {/* MEDIA */}
      <div className="absolute top-0 left-0 w-full h-full">
        {promoDetails ? (
          <>
            {promoDetails.video ? (
              <video
                loop
                muted
                autoPlay
                playsInline
                poster={promoDetails.image.src}
                className="w-full h-full object-cover md:rounded-xl pointer-events-none"
              >
                <source src={promoDetails.video} type="video/mp4" />
              </video>
            ) : (
              <div className="relative w-full h-full">
                <Image
                  fill
                  src={promoDetails.image.src}
                  alt={promoDetails.image.alt}
                  className="object-cover pointer-events-none"
                />
              </div>
            )}
          </>
        ) : (
          <div className="relative w-full h-full">
            <Image
              fill
              src="/images/wind_church_building.webp"
              alt="Image of The Wind Church"
              className="object-cover pointer-events-none"
            />
          </div>
        )}
      </div>

      {/* OVERLAY */}
      <div className="absolute inset-0 bg-gradient-to-r from-light-navy/50 to-brand-primary/20 md:rounded-xl pointer-events-none" />

      {/* Content */}
      {promoDetails ? (
        <div className="relative flex flex-col gap-sm px-[25px] md:px-[50px] min-[1800px]:pr-[100px] py-lg text-white">
          <h6 className="uppercase tracking-wider font-light">{promoDetails.header}</h6>
          <div className="w-10 min-h-px h-px rounded-sm bg-brand-primary" />
          <h3 className="pt-sm text-xl font-semibold leading-tight">{promoDetails.title}</h3>
          <h5>{promoDetails.description}</h5>
          {promoDetails.link && (
            <Link
              href={promoDetails.link.href}
              target={promoDetails.link.new_tab ? '_blank' : undefined}
              className="mt-md"
            >
              <AnimativeFillButton variant="outline">{promoDetails.link.label}</AnimativeFillButton>
            </Link>
          )}
        </div>
      ) : (
        <div className="relative flex flex-col gap-sm min-h-full px-[25px] md:px-[50px] min-[1800px]:pr-[100px] py-lg text-white">
          <h6 className="uppercase tracking-wider font-light">Welcome to The Wind Church</h6>
          <p className="opacity-90 text-sm mt-2">
            A Christ-focused community where lives are transformed and hope is restored. We gather
            to worship, grow, and walk out our faith together.
          </p>
        </div>
      )}
    </div>
  );
};

export default FooterPromoBanner;
