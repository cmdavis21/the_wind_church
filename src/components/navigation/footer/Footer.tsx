import { getTranslations } from 'next-intl/server';

import { PageRoutes } from '@/data/page-routes';
import FooterColumn from './footer-column/FooterColumn';
import FooterContact from './footer-contact/FooterContact';
import FooterPromoBanner from './footer-promo-banner/FooterPromoBanner';

const Footer = async () => {
  const t = await getTranslations('Footer');

  const aboutLinks = [
    PageRoutes.aboutPastor,
    `${PageRoutes.about}#mission-and-vision`,
    `${PageRoutes.about}#history`,
    PageRoutes.windLeaders,
    PageRoutes.wePathway,
    PageRoutes.foursquare,
  ];

  const windFamilyLinks = [
    PageRoutes.sermons,
    PageRoutes.salvation,
    PageRoutes.prayerRequests,
    PageRoutes.deepDive,
    PageRoutes.ministries,
    PageRoutes.giftAssessment,
    PageRoutes.resourceCenter,
  ];

  const moreWindLinks = [
    PageRoutes.give,
    PageRoutes.bookstore,
    PageRoutes.churchRental,
    PageRoutes.events,
    PageRoutes.gallery,
    PageRoutes.feedback,
  ];

  return (
    <div className="p-padding w-full flex flex-col gap-xxl lg:gap-4xl 2xl:gap-5xl max-width-center">
      <div className="max-md:pt-xxl flex flex-col lg:flex-row max-lg:flex-col-reverse gap-xxl lg:gap-4xl !min-w-[1800px]:gap-7xl">
        <div className="flex flex-col lg:flex-row gap-xxl lg:gap-4xl !min-w-[1800px]:gap-7xl">
          <FooterColumn
            label={t('about.label')}
            row={aboutLinks.map((l, idx) => ({ label: t(`about.row.${idx}`), link: l }))}
          />
          <FooterColumn
            label={t('windFamily.label')}
            row={windFamilyLinks.map((l, idx) => ({ label: t(`windFamily.row.${idx}`), link: l }))}
          />
          <FooterColumn
            label={t('moreWind.label')}
            row={moreWindLinks.map((l, idx) => ({ label: t(`moreWind.row.${idx}`), link: l }))}
          />
        </div>
        <FooterPromoBanner />
      </div>
      <FooterContact />
    </div>
  );
};

export default Footer;
