'use client';
import React from 'react';

import AtIcon from '@/components/icons/at-icon';
import FileIcon from '@/components/icons/file';
import Globe from '@/components/icons/globe';
import Location from '@/components/icons/location';
import Phone from '@/components/icons/phone';
import { formatDateMMMddyyyy } from '@/data/format-date';
import { ResourceItem, ResourceType } from '@/data/types';
import { Button } from 'flowbite-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';

export const getResourceCardIcon = (type: ResourceType) => {
  switch (type) {
    case 'url':
      return Globe;
    case 'email':
      return AtIcon;
    case 'phone':
      return Phone;
    case 'address':
      return Location;
    default:
      return FileIcon;
  }
};

interface ResourceCardProps extends ResourceItem {}

const ResourceCard: React.FC<ResourceCardProps> = ({
  type,
  title,
  description,
  updated_at,
  href,
  metadata,
  new_tab,
}) => {
  const t = useTranslations('ResourceCenter');

  const Icon = getResourceCardIcon(type);

  return (
    <div className="w-[325px] h-auto flex flex-col gap-md rounded-xl border border-light-gray dark:bg-dark-gray dark:border-dark-gray shadow-sm hover:shadow-md transition-all p-md">
      <div className="flex gap-md">
        <div className="size-[48px] min-w-[48px] rounded-lg bg-light-gray dark:bg-dark-neutral flex items-center justify-center">
          <Icon width={30} height={30} />
        </div>

        <div className="flex flex-col">
          <h3 className="font-semibold text-lg leading-tight">{title}</h3>
          <p className="body-small text-light-secondaryText dark:text-dark-secondaryText">
            {t('date', { date: formatDateMMMddyyyy(updated_at) })}
          </p>
        </div>
      </div>

      {description && (
        <p className="text-sm text-light-charcoal dark:text-dark-charcoal line-clamp-3">
          {description}
        </p>
      )}

      <Link
        href={href}
        className="mt-auto w-full"
        target={new_tab ? '_blank' : undefined}
        rel={new_tab ? 'noopener noreferrer' : undefined}
      >
        <Button color="outline" pill fullSized>
          {metadata && <p>{[metadata.fileType, metadata.fileSize].filter(Boolean).join(' • ')}</p>}
          {t(`actions.${type}`)}
        </Button>
      </Link>
    </div>
  );
};

export default ResourceCard;
