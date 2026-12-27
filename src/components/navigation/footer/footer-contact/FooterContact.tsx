import { PageRoutes } from '@/data/page-routes';

import { getTranslations } from 'next-intl/server';
import FooterColumn from '../footer-column/FooterColumn';
import FooterLogoAndSocials from '../footer-logo-and-socials/FooterLogoAndSocials';

const FooterContact = async () => {
  const t = await getTranslations('Footer');

  const legalLinks = [
    PageRoutes.privacyPolicy,
    PageRoutes.termsOfUse,
    PageRoutes.shippingReturns,
    PageRoutes.donationPolicy,
    PageRoutes.accessibility,
  ];
  const addressRows = [{ label: t('address.row.0') }, { label: t('address.row.1') }];
  const hoursRows = [{ label: t('hours.row.0') }, { label: t('hours.row.1') }];
  const contactLinks = ['tel:9513590203', 'mailto:thewindchurch@outlook.com'];

  return (
    <div className="w-full flex flex-col gap-xxl">
      <div className="w-full flex flex-col lg:flex-row flex-wrap lg:justify-between gap-lg">
        <FooterLogoAndSocials />

        <div className="flex flex-col lg:flex-row gap-lg md:gap-xxl">
          <FooterColumn
            label={t('legal.label')}
            row={legalLinks.map((l, idx) => ({ label: t(`legal.row.${idx}`), link: l }))}
          />
          <FooterColumn label={t('address.label')} row={addressRows} />
          <FooterColumn label={t('hours.label')} row={hoursRows} />
          <FooterColumn
            label={t('contact.label')}
            row={contactLinks.map((l, idx) => ({ label: t(`contact.row.${idx}`), link: l }))}
          />
        </div>
      </div>

      <p className="text-sm text-center text-light-secondaryText dark:text-dark-primaryText">
        {t('legal.copy', { year: new Date().getFullYear() })}
      </p>
    </div>
  );
};

export default FooterContact;
