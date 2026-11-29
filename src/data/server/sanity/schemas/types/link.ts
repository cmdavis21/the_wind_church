import { PageRoutes } from '@/data/page-routes';
import { defineField, defineType } from 'sanity';

export const LinkSchema = defineType({
  name: 'link',
  title: 'Link',
  type: 'object',
  options: { collapsed: true, collapsible: true },
  fields: [
    defineField({
      name: 'label',
      type: 'localizedString',
      title: 'Link Label',
      validation: (rule) => rule.required().error('Example: Learn More'),
    }),
    defineField({
      name: 'type',
      title: 'Link Type',
      type: 'string',
      options: {
        list: [
          { title: 'Internal Page', value: 'page' },
          { title: 'External URL', value: 'url' },
          { title: 'Email', value: 'email' },
          { title: 'Phone', value: 'phone' },
        ],
      },
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'page',
      type: 'string',
      title: 'Page',
      options: {
        list: [
          { title: 'About', value: PageRoutes.about },
          { title: 'Pastor Singletary', value: PageRoutes.aboutPastor },
          { title: 'Bookstore', value: PageRoutes.bookstore },
          { title: 'Church Rental', value: PageRoutes.churchRental },
          { title: 'Christian Life Development', value: PageRoutes.deepDive },
          { title: 'Events', value: PageRoutes.events },
          { title: 'Feedback', value: PageRoutes.feedback },
          { title: 'Gallery', value: PageRoutes.gallery },
          { title: 'Gift Assessment', value: PageRoutes.giftAssessment },
          { title: 'Give', value: PageRoutes.give },
          { title: 'Ministries', value: PageRoutes.ministries },
          { title: 'New Here', value: PageRoutes.newHere },
          { title: 'Next Gen', value: PageRoutes.nextGen },
          { title: 'Prayer Requests', value: PageRoutes.prayerRequests },
          { title: 'PushPay', value: PageRoutes.pushpay },
          { title: 'Resource Center', value: PageRoutes.resourceCenter },
          { title: 'RightNow Media', value: PageRoutes.rightnowMedia },
          { title: 'Salvation', value: PageRoutes.salvation },
          { title: 'Sermons', value: PageRoutes.sermons },
          { title: 'We Pathway', value: PageRoutes.wePathway },
          { title: 'Wind Leaders', value: PageRoutes.windLeaders },
        ],
      },
      hidden: ({ parent }) => parent?.type !== 'page',
    }),
    defineField({
      name: 'url',
      type: 'url',
      title: 'External URL',
      description: 'Example: https://example.com',
      hidden: ({ parent }) => parent?.type !== 'url',
    }),
    defineField({
      name: 'email',
      title: 'Email',
      type: 'string',
      validation: (Rule) =>
        Rule.custom((value, context) => {
          const parent = context.parent as { type?: 'page' | 'url' | 'email' | 'phone' };
          if (parent.type !== 'email') return true;

          return value
            ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
              ? true
              : 'Enter a valid email.'
            : 'Email is required.';
        }),
      hidden: ({ parent }) => parent?.type !== 'email',
    }),
    defineField({
      name: 'phone',
      title: 'Phone',
      type: 'string',
      validation: (Rule) =>
        Rule.custom((value, context) => {
          const parent = context.parent as { type?: 'page' | 'url' | 'email' | 'phone' };
          if (parent.type !== 'phone') return true;
          return value ? true : 'Phone number required.';
        }),
      hidden: ({ parent }) => parent?.type !== 'phone',
    }),
    defineField({
      name: 'new_tab',
      title: 'Open In New Tab',
      type: 'boolean',
      initialValue: false,
    }),
  ],
  validation: (Rule) =>
    Rule.custom((value) => {
      if (!value) return true;

      switch (value.type) {
        case 'page':
          return value.page ? true : 'Select a page.';

        case 'url':
          return value.url ? true : 'Enter a URL.';

        case 'email':
          return value.email ? true : 'Enter an email address.';

        case 'phone':
          return value.phone ? true : 'Enter a phone number.';

        default:
          return 'Select a link type.';
      }
    }),
  preview: {
    select: {
      label: 'label.en',
      type: 'type',
      page: 'page',
      url: 'url',
      email: 'email',
      phone: 'phone',
    },
    prepare({ label, type, page, url, email, phone }) {
      const target = page || url || email || phone;

      return {
        title: label || 'Link',
        subtitle: `${type}: ${target ?? ''}`,
      };
    },
  },
});
