import { defineField } from 'sanity';

export const PromoBannerSchema = {
  name: 'promoBanner',
  title: 'Promotional Banner',
  type: 'document',
  fields: [
    defineField({
      name: 'header',
      title: 'Header',
      description: 'Example: Upcoming Event!',
      type: 'localizedString',
    }),
    defineField({
      name: 'title',
      title: 'Title',
      description: 'Example: Worship Night — This Friday at 7 PM',
      type: 'localizedString',
    }),
    defineField({
      name: 'description',
      title: 'Description',
      description:
        'Example: Join us for a powerful night of worship and prayer as we seek God together.',
      type: 'localizedText',
    }),
    defineField({
      name: 'link',
      title: 'Link',
      type: 'link',
    }),
    defineField({
      name: 'image',
      type: 'imageContent',
      title: 'Image',
    }),
    defineField({
      name: 'video',
      type: 'file',
      title: 'Short Video',
    }),
  ],
  preview: {
    prepare() {
      return {
        title: 'Promotional Banner',
        subtitle: 'Display content in the Website Footer',
      };
    },
  },
};
