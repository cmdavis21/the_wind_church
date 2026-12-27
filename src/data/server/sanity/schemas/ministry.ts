import { defineField } from 'sanity';

export const MinistrySchema = {
  name: 'ministry',
  title: 'Ministries',
  type: 'document',
  fields: [
    defineField({
      name: 'name',
      title: 'Name',
      type: 'localizedString',
      validation: (rule) => rule.required().error('Enter the Ministry name.'),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      type: 'slug',
      options: { source: 'name.en' },
      validation: (rule) => rule.required().error('Generate the Ministry slug.'),
    }),
    defineField({
      name: 'scripture',
      title: 'Scripture',
      type: 'scripture',
    }),
    defineField({
      name: 'description',
      title: 'Description',
      type: 'localizedPortableText',
      description: 'Max 1-3 paragraphs.',
      validation: (rule) => rule.required().error('Write a description for the ministry.'),
    }),
    defineField({
      name: 'coordinators',
      title: 'Coordinators',
      type: 'array',
      of: [{ type: 'reference', to: [{ type: 'leader' }] }],
      validation: (rule) => rule.required().error("List the Ministry's coordinators."),
    }),
    defineField({
      name: 'coach',
      title: 'Coach',
      type: 'reference',
      to: [{ type: 'leader' }],
      validation: (rule) => rule.required().error("Add the Ministry's coach."),
    }),
    defineField({
      name: 'image',
      type: 'imageContent',
      title: 'Image',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'resources',
      title: 'Resources',
      type: 'array',
      of: [{ type: 'reference', to: [{ type: 'resource' }] }],
    }),
  ],
  preview: {
    select: {
      name: 'name.en',
      image: 'image.src',
    },
    prepare({ name, image }: { name: string; image?: any }) {
      return {
        title: name,
        media: image,
      };
    },
  },
};
