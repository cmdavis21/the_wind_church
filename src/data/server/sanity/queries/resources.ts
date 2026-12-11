import { Locale } from '@/data/i18n/utils';
import { localizedFields, ResourceItem } from '@/data/types';
import { cache } from 'react';
import { normalizeResource } from '../utils';
import { SanityQuery } from '../zeus-chain';

const getAllResourcesQuery = async () => {
  return await SanityQuery({
    allResource: [
      {},
      {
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
    ],
  }).then((y) => y.allResource);
};

const getResourcesByCategoryQuery = async (category: string) => {
  return await SanityQuery({
    allResource: [
      { where: { category: { eq: category } } },
      {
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
    ],
  }).then((y) => y.allResource);
};

const getResourceByIdQuery = async (id: string) => {
  return await SanityQuery({
    allResource: [
      { where: { _id: { eq: id } } },
      {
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
    ],
  }).then((y) => y.allResource);
};

export const getAllCategorizedResources = cache(
  async (locale: Locale): Promise<Record<string, ResourceItem[]>> => {
    const resources = await getAllResourcesQuery();

    let categorizedResources: Record<string, ResourceItem[]> = {};

    if (resources) {
      categorizedResources = resources.reduce<Record<string, ResourceItem[]>>((acc, resource) => {
        const category = resource.category;

        if (category) {
          if (!acc[category] || resource.is_active === false) acc[category] = [];

          const result = normalizeResource(resource, locale);

          if (result) acc[category].push(result);
        }

        return acc;
      }, {});
    }

    return categorizedResources;
  }
);

export const getResourcesByCategory = cache(
  async (category: string, locale: Locale): Promise<ResourceItem[]> => {
    const resources = await getResourcesByCategoryQuery(category);

    if (!resources) return [];

    return resources
      .filter((resource): resource is NonNullable<typeof resource> => resource != null)
      .filter((resource) => resource.is_active === true)
      .map((resource) => normalizeResource(resource, locale))
      .filter((resource): resource is ResourceItem => resource !== null);
  }
);

export const getResourceById = cache(
  async (id: string, locale: Locale): Promise<ResourceItem | undefined> => {
    const resources = await getResourceByIdQuery(id);

    const resource = resources?.[0];

    if (!resource || resource.is_active === false) return undefined;

    return normalizeResource(resource, locale);
  }
);
