import { defineField, defineType } from 'sanity';

export const AccessibilityRequestSchema = defineType({
  name: 'accessibilityRequest',
  title: 'Accessibility Requests',
  type: 'document',
  fields: [
    defineField({
      name: 'contact',
      title: 'Contact',
      type: 'reference',
      to: [{ type: 'contact' }],
      readOnly: true,
    }),
    defineField({
      name: 'page_url',
      title: 'Page URL',
      type: 'url',
      readOnly: true,
    }),
    defineField({
      name: 'description',
      title: 'Issue Description',
      type: 'text',
      readOnly: true,
    }),
    defineField({
      name: 'assistance_requested',
      title: 'Assistance Requested',
      type: 'string',
      readOnly: true,
    }),
    defineField({
      name: 'status',
      title: 'Status',
      type: 'string',
      options: {
        list: [
          { title: 'New', value: 'new' },
          { title: 'In Review', value: 'reviewing' },
          { title: 'Resolved', value: 'resolved' },
        ],
      },
      initialValue: 'new',
    }),
  ],
  preview: {
    select: {
      title: 'description',
      status: 'status',
      created: '_createdAt',
    },
    prepare({ title, status }) {
      return {
        title: title ? `${title.trim(25)}...` : 'Accessibility Request',
        subtitle: status.toUpperCase() || 'New',
      };
    },
  },
});
