import { getResourceCardIcon } from '@/components/cards/resource-card/ResourceCard';
import { ResourceType, SanityResourceCategories, SanityResourceTypes } from '@/data/types';
import { defineField } from 'sanity';

export const ResourceSchema = {
  name: 'resource',
  title: 'Resource',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      type: 'localizedString',
      title: 'Title',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'type',
      type: 'string',
      title: 'Resource Type',
      options: {
        list: [...SanityResourceTypes],
        layout: 'radio',
      },
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'description',
      type: 'localizedText',
      title: 'Description',
      description: 'One sentence explanation of what this resource is or how it should be used.',
    }),
    defineField({
      name: 'category',
      type: 'string',
      title: 'Category',
      options: { list: [...SanityResourceCategories] },
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'file',
      type: 'file',
      title: 'File',
      description: 'PDF, DOC, DOCX, CSV, ZIP, JPG, JPEG, PNG, WebP',
      validation: (Rule) =>
        Rule.custom((value, context) => {
          if (context.document?.type !== 'file') return true;
          return value ? true : 'A file is required.';
        }),
      hidden: ({ document }) => document?.type !== 'file',
      options: {
        storeOriginalFilename: true,
        accept: '.pdf,.doc,.docx,.csv,.zip,.jpg,.jpeg,.png,.webp',
      },
    }),
    defineField({
      name: 'url',
      type: 'url',
      title: 'URL',
      validation: (Rule) =>
        Rule.custom((value, context) => {
          if (context.document?.type !== 'url') return true;
          return value ? true : 'A URL is required.';
        }),
      hidden: ({ document }) => document?.type !== 'url',
    }),
    defineField({
      name: 'email',
      type: 'email',
      title: 'Email',
      validation: (Rule) =>
        Rule.custom((value, context) => {
          if (context.document?.type !== 'email') return true;
          return value ? true : 'An email address is required.';
        }),
      hidden: ({ document }) => document?.type !== 'email',
    }),
    defineField({
      name: 'phone',
      type: 'string',
      title: 'Phone',
      validation: (Rule) =>
        Rule.custom((value, context) => {
          if (context.document?.type !== 'phone') return true;
          return value ? true : 'A phone number is required.';
        }),
      hidden: ({ document }) => document?.type !== 'phone',
    }),
    defineField({
      name: 'address',
      type: 'location',
      title: 'Address',
      validation: (Rule) =>
        Rule.custom((value, context) => {
          if (context.document?.type !== 'address') return true;
          return value ? true : 'An address is required.';
        }),
      hidden: ({ document }) => document?.type !== 'address',
    }),
    defineField({
      name: 'is_active',
      type: 'boolean',
      title: 'Is Active',
      description: 'Toggle to hide the resource from the website without deleting it.',
      initialValue: true,
    }),
  ],
  preview: {
    select: {
      title: 'title.en',
      type: 'type',
      is_active: 'is_active',
    },
    prepare({ title, type, is_active }: { title: string; type: string; is_active: boolean }) {
      return {
        title,
        subtitle: `${type} - ${is_active ? 'Active' : 'Hidden'}`,
        media: getResourceCardIcon(type as ResourceType),
      };
    },
  },
};
