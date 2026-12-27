import { Locale } from '@/data/i18n/utils';
import { Location, ResourceItem, ResourceType } from '@/data/types';
import { PortableTextBlock } from '@portabletext/react';

export function portableTextToString(blocks: PortableTextBlock[] | PortableTextBlock): string {
  if (!blocks) return '';
  if (!Array.isArray(blocks)) blocks = [blocks];
  return blocks
    .map((block) =>
      block._type === 'block' && block.children
        ? block.children.map((child) => ('text' in child ? (child.text ?? '') : '')).join('')
        : ''
    )
    .join('\n');
}

export const getLocalizedValue = <T extends Record<string, any>>(
  value: T | undefined,
  locale: string,
  defaultLocale = 'en'
) => {
  if (!value) return '';
  return value[locale] ?? value[defaultLocale] ?? '';
};

export const getLocalizedPortableText = (
  value: Record<string, unknown> | undefined | null,
  locale: string
): PortableTextBlock[] => {
  if (!value) return [];

  const localized = value[`${locale}Raw`];
  const fallback = value.enRaw;

  if (Array.isArray(localized) && localized.length > 0) {
    return localized as PortableTextBlock[];
  }

  if (Array.isArray(fallback)) {
    return fallback as PortableTextBlock[];
  }

  return [];
};

export const getLinkHref = (link?: any | null): string => {
  if (!link) return '#';

  switch (link.type) {
    case 'page':
      return link.page ?? '#';

    case 'url':
      return link.url ?? '#';

    case 'email':
      return `mailto:${link.email}`;

    case 'phone':
      return `tel:${link.phone}`;

    default:
      return '#';
  }
};

export const getResourceCardFileType = (mimeType?: string): string => {
  if (!mimeType) return 'File';

  if (mimeType.startsWith('image/')) return 'Image';

  switch (mimeType) {
    case 'application/pdf':
      return 'PDF';

    case 'application/msword':
      return 'DOC';

    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      return 'DOCX';

    case 'text/csv':
    case 'application/csv':
      return 'CSV';

    case 'application/zip':
    case 'application/x-zip-compressed':
      return 'ZIP';

    default:
      return 'File';
  }
};

export const formatResourceCardFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;

  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const getResourceCardAction = (
  type: ResourceType,
  resource: {
    file?: {
      asset?: {
        url?: string | null;
      } | null;
    } | null;
    url?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: Location | null;
  }
): { label: string; href: string; new_tab: boolean } | undefined => {
  switch (type) {
    case 'file': {
      const href = resource.file?.asset?.url;

      return href
        ? {
            label: 'Download',
            href,
            new_tab: false,
          }
        : undefined;
    }

    case 'url':
      return resource.url
        ? {
            label: 'Visit Page',
            href: resource.url,
            new_tab: true,
          }
        : undefined;

    case 'email':
      return resource.email
        ? {
            label: 'Email',
            href: `mailto:${resource.email}`,
            new_tab: false,
          }
        : undefined;

    case 'phone':
      return resource.phone
        ? {
            label: 'Call',
            href: `tel:${resource.phone.replace(/[^\d+]/g, '')}`,
            new_tab: false,
          }
        : undefined;

    case 'address': {
      if (!resource.address) return undefined;

      const { name, address, city, state, zip } = resource.address;

      const fullAddress = [name, address, city, state, zip].filter(Boolean).join(', ');

      if (!fullAddress) return undefined;

      return {
        label: 'View Map',
        href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`,
        new_tab: true,
      };
    }

    default:
      return undefined;
  }
};

export const normalizeResource = (resource: any, locale: Locale): ResourceItem | undefined => {
  const type = resource.type as ResourceType;

  const action = getResourceCardAction(type, resource);

  if (!action) return undefined;

  const asset = resource.file?.asset;

  const metadata =
    type === 'file' && asset
      ? {
          fileType: getResourceCardFileType(asset.mimeType ?? undefined),
          fileSize: formatResourceCardFileSize(asset.size),
          filename: asset.originalFilename ?? undefined,
        }
      : undefined;

  return {
    type,
    title: getLocalizedValue(resource.title, locale) ?? '',
    description: getLocalizedValue(resource.description, locale) ?? undefined,
    updated_at: resource._updatedAt ? new Date(resource._updatedAt) : new Date(0),
    href: action.href,
    new_tab: action.new_tab,
    metadata,
  };
};
