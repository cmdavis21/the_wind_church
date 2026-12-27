import { defineField, defineType } from 'sanity';

export const ImageSchema = defineType({
  name: 'imageContent',
  title: 'Image',
  type: 'object',
  options: { collapsed: false, collapsible: true },
  fields: [
    defineField({
      name: 'src',
      type: 'image',
      title: 'Src',
    }),
    defineField({
      name: 'alt',
      type: 'localizedString',
      title: 'Alt',
      validation: (Rule) =>
        Rule.custom((value, context) => {
          if (!context.document?.image) return true;
          if (typeof value === 'object' && value !== null && 'en' in value && value.en) return true;
          return 'Alt text is required when an image is provided.';
        }),
    }),
  ],
});
