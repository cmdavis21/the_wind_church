import { formatDateMMMddyyyy } from '@/data/format-date';
import { SanityEventCategories } from '@/data/types';
import { defineField } from 'sanity';

export const EventSchema = {
  name: 'event',
  title: 'Events',
  type: 'document',
  fieldsets: [
    {
      name: 'event_time',
      title: 'Event Times',
      options: { collapsible: true, collapsed: false },
    },
    {
      name: 'event_coordinator',
      title: 'Event Coordinator',
      options: { collapsible: true, collapsed: true },
    },
    {
      name: 'event_access',
      title: 'Event Access',
      options: { collapsible: true, collapsed: false },
    },
    {
      name: 'image_content',
      title: 'Image Content',
      options: { collapsible: true, collapsed: false },
    },
  ],
  fields: [
    defineField({
      name: 'name',
      title: 'Name',
      type: 'localizedString',
      validation: (rule) => rule.required().error('Enter the event name.'),
    }),
    defineField({
      name: 'description',
      title: 'Description',
      type: 'localizedText',
      description: 'Describe the event.',
      validation: (rule) => rule.required().error('Describe the event.'),
    }),
    defineField({
      name: 'start_date_time',
      title: 'Start Date and Time',
      type: 'datetime',
      options: {
        dateFormat: 'YYYY-MM-DD',
        timeFormat: 'HH:mm',
        timeStep: 15,
        allowTimeZoneSwitch: true,
      },
      fieldset: 'event_time',
      validation: (rule) => rule.required().error('Enter the event start time.'),
    }),
    defineField({
      name: 'end_date_time',
      title: 'End Date and Time (Optional)',
      type: 'datetime',
      options: {
        dateFormat: 'YYYY-MM-DD',
        timeFormat: 'HH:mm',
        timeStep: 15,
        allowTimeZoneSwitch: true,
      },
      fieldset: 'event_time',
      validation: (Rule) =>
        Rule.custom((endTime, context) => {
          const startTime = context.document?.start_date_time;

          if (typeof startTime === 'string' && typeof endTime === 'string') {
            if (Date.parse(endTime) < Date.parse(startTime)) {
              return 'End time must occur after start time.';
            }
          }

          return true;
        }),
    }),
    defineField({
      name: 'categories',
      title: 'Categories',
      type: 'array',
      validation: (Rule) => Rule.max(3),
      of: [
        defineField({
          name: 'category',
          type: 'string',
          options: { list: [...SanityEventCategories] },
        }),
      ],
    }),
    defineField({
      name: 'image',
      type: 'image',
      title: 'Image',
      fieldset: 'image_content',
      validation: (rule) => rule.required().error('Add an image.'),
    }),
    defineField({
      name: 'image_alt',
      type: 'localizedString',
      title: 'Image Alt',
      fieldset: 'image_content',
      validation: (Rule) =>
        Rule.custom((value, context) => {
          if (!context.document?.image) return true;
          if (typeof value === 'object' && value !== null && 'en' in value && value.en) return true;
          return 'Alt text is required when an image is provided.';
        }),
    }),
    defineField({
      name: 'location',
      type: 'location',
      title: 'Location',
      validation: (Rule) => Rule.required().error('Where is the event happening?'),
    }),
    defineField({
      name: 'ministry',
      title: 'Ministry',
      type: 'reference',
      to: [{ type: 'ministry' }],
      fieldset: 'event_coordinator',
    }),
    defineField({
      name: 'organization',
      type: 'string',
      title: 'Organization',
      fieldset: 'event_coordinator',
    }),
    defineField({
      name: 'registration_enabled',
      type: 'boolean',
      title: 'Enable',
      fieldset: 'event_access',
      initialValue: false,
    }),
    defineField({
      name: 'registration_deadline',
      type: 'datetime',
      title: 'Registration Deadline',
      fieldset: 'event_access',
      hidden: ({ document }) => !document?.registration_enabled,
    }),
    defineField({
      name: 'cost',
      type: 'localizedString',
      title: 'Cost',
      description: 'Example: $40.00 per Adult ticket.',
      fieldset: 'event_access',
      hidden: ({ document }) => !document?.registration_enabled,
    }),
    defineField({
      name: 'link',
      title: 'Link',
      type: 'link',
      fieldset: 'event_access',
      hidden: ({ document }) => !document?.registration_enabled,
    }),
    defineField({
      name: 'signup_instructions',
      type: 'localizedText',
      title: 'Signup Instructions',
      fieldset: 'event_access',
      hidden: ({ document }) => !document?.registration_enabled,
    }),
    defineField({
      name: 'help_needed',
      type: 'array',
      title: 'Help Needed',
      description: 'Example: 5 Game Facilitators.',
      of: [{ type: 'localizedString' }],
    }),
    defineField({
      name: 'additional_notes',
      type: 'localizedText',
      title: 'Additional Notes',
      description: 'Further notes or instructions.',
    }),
  ],
  preview: {
    select: {
      name: 'name.en',
      start_date: 'start_date_time',
      image: 'image',
    },
    prepare({
      name,
      start_date,
      image,
    }: {
      name: string;
      start_date: Date;
      image?: { asset: any };
    }) {
      return {
        title: name,
        subtitle: formatDateMMMddyyyy(start_date),
        media: image,
      };
    },
  },
};
