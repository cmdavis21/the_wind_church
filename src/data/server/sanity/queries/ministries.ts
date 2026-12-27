import { Locale } from '@/data/i18n/utils';
import {
  LeaderCategoryType,
  localizedFields,
  localizedFieldsRaw,
  Ministry,
  ResourceItem,
} from '@/data/types';
import { cache } from 'react';
import { SANITY_NEXT_GEN_DOC_ID } from '../../env.server';
import {
  getLocalizedPortableText,
  getLocalizedValue,
  normalizeResource,
  portableTextToString,
} from '../utils';
import { SanityQuery } from '../zeus-chain';

const getAllMinistriesQuery = async () => {
  return await SanityQuery({
    allMinistry: [
      {},
      {
        _id: true,
        name: localizedFields,
        slug: { current: true },
        description: localizedFieldsRaw,
        image: { src: { asset: { url: true } }, alt: localizedFields },
      },
    ],
  }).then((m) => m.allMinistry);
};

const getMinistryBySlugQuery = async (slug: string) => {
  return await SanityQuery({
    allMinistry: [
      { where: { slug: { current: { eq: slug } } } },
      {
        _id: true,
        name: localizedFields,
        slug: { current: true },
        description: localizedFieldsRaw,
        scripture: { verse: localizedFields, passage: localizedFields },
        coordinators: {
          _id: true,
          contact: { first_name: true, last_name: true },
          position: localizedFields,
          category: true,
          description: localizedFields,
          image: { asset: { url: true } },
          video: { asset: { url: true } },
        },
        coach: {
          _id: true,
          contact: { first_name: true, last_name: true },
          position: localizedFields,
          category: true,
          description: localizedFields,
          image: { asset: { url: true } },
          video: { asset: { url: true } },
        },
        image: { src: { asset: { url: true } }, alt: localizedFields },
        resources: {
          _updatedAt: true,
          type: true,
          title: localizedFields,
          description: localizedFields,
          category: true,
          file: {
            asset: {
              url: true,
              size: true,
              mimeType: true,
              originalFilename: true,
            },
          },
          url: true,
          email: true,
          phone: true,
          address: {
            name: true,
            address: true,
            city: true,
            state: true,
            zip: true,
            sublocation: true,
          },
          is_active: true,
        },
      },
    ],
  }).then((m) => m.allMinistry);
};

export const getAllMinistries = cache(
  async (
    locale: Locale
  ): Promise<
    {
      name: Ministry['name'];
      slug: Ministry['slug'];
      description: string;
      image: Ministry['image'];
    }[]
  > => {
    const ministries = await getAllMinistriesQuery();

    if (!ministries) return [];

    return ministries
      .filter((ministry) => ministry._id !== SANITY_NEXT_GEN_DOC_ID)
      .map((ministry) => ({
        name: getLocalizedValue(ministry.name, locale) ?? '',
        slug: ministry.slug?.current ?? '',
        description: portableTextToString(getLocalizedPortableText(ministry.description, locale)),
        image: {
          src: ministry.image?.src?.asset?.url ?? '',
          alt: getLocalizedValue(ministry.image?.alt, locale) ?? '',
        },
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
);

export const getMinistryBySlug = cache(
  async (slug: string, locale: Locale): Promise<Ministry | undefined> => {
    const ministries = await getMinistryBySlugQuery(slug);

    const ministry = ministries?.[0];

    if (!ministry) return undefined;

    return {
      _id: ministry._id as string,
      name: getLocalizedValue(ministry.name, locale) ?? '',
      slug: ministry.slug?.current ?? '',
      scripture: {
        verse: getLocalizedValue(ministry.scripture?.verse, locale) ?? '',
        passage: getLocalizedValue(ministry.scripture?.passage, locale) ?? '',
      },
      description: getLocalizedPortableText(ministry.description, locale),
      coordinators:
        ministry.coordinators?.map((coordinator) => ({
          _id: (coordinator._id as string) ?? undefined,
          first_name: coordinator.contact?.first_name ?? '',
          last_name: coordinator.contact?.last_name ?? '',
          description: getLocalizedValue(coordinator.description, locale) ?? undefined,
          position: getLocalizedValue(coordinator.position, locale) ?? '',
          category: coordinator.category as LeaderCategoryType,
          image: coordinator.image?.asset?.url ?? '',
          video: coordinator.video?.asset?.url ?? undefined,
        })) ?? [],
      coach: {
        _id: (ministry.coach?._id as string) ?? undefined,
        first_name: ministry.coach?.contact?.first_name ?? '',
        last_name: ministry.coach?.contact?.last_name ?? '',
        description: getLocalizedValue(ministry.coach?.description, locale) ?? undefined,
        position: getLocalizedValue(ministry.coach?.position, locale) ?? '',
        category: ministry.coach?.category as LeaderCategoryType,
        image: ministry.coach?.image?.asset?.url ?? '',
        video: ministry.coach?.video?.asset?.url ?? undefined,
      },
      image: {
        src: ministry.image?.src?.asset?.url ?? '',
        alt: getLocalizedValue(ministry.image?.alt, locale) ?? '',
      },
      resources:
        ministry.resources
          ?.filter((resource): resource is NonNullable<typeof resource> => resource != null)
          .filter((resource) => resource.is_active === true)
          .map((resource) => normalizeResource(resource, locale))
          .filter((resource): resource is ResourceItem => resource !== null) ?? [],
    };
  }
);
