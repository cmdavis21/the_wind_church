import { SanityLeaderCategories } from '@/data/types';
import { defineField } from 'sanity';

export const LeaderSchema = {
  name: 'leader',
  title: 'Leaders',
  type: 'document',
  fields: [
    defineField({
      name: 'contact',
      title: 'Contact',
      type: 'reference',
      to: [{ type: 'contact' }],
    }),
    defineField({
      name: 'position',
      title: 'Position',
      type: 'localizedString',
      validation: (rule) => rule.required().error("Enter the Leader's position."),
    }),
    defineField({
      name: 'category',
      title: 'Category',
      type: 'string',
      options: { list: [...SanityLeaderCategories] },
      validation: (rule) => rule.required().error('You must select a category.'),
    }),
    defineField({
      name: 'description',
      title: 'Personal Introduction',
      type: 'localizedText',
      description: 'Max 3-7 sentences',
    }),
    defineField({
      name: 'image',
      type: 'image',
      title: 'Image',
      validation: (rule) => rule.required().error('Add a profile picture of the leader.'),
    }),
    defineField({
      name: 'video',
      type: 'file',
      title: 'Video',
      description: 'Max 5-seconds',
    }),
  ],
  preview: {
    select: {
      first_name: 'contact.first_name',
      last_name: 'contact.last_name',
      position: 'position.en',
      image: 'image',
    },
    prepare({
      first_name,
      last_name,
      position,
      image,
    }: {
      first_name: string;
      last_name: string;
      position: string;
      image?: { asset: any };
    }) {
      return {
        title: `${first_name} ${last_name}`,
        subtitle: position || '',
        media: image || (
          <span>
            {first_name.charAt(0).toUpperCase()}
            {last_name.charAt(0).toUpperCase()}
          </span>
        ),
      };
    },
  },
};
