import PeopleGroup from '@/components/icons/people-group';
import User from '@/components/icons/user';
import { formatDateMMMddyyyy } from '@/data/format-date';
import { defineField } from 'sanity';

export const WeExperienceRegistrationSchema = {
  name: 'weExperienceRegistration',
  title: 'We Experience Registration',
  type: 'document',
  fieldsets: [
    {
      name: 'event_data',
      title: 'Event Data',
      options: { collapsible: true, collapsed: false },
    },
  ],
  fields: [
    defineField({
      name: 'participants',
      title: 'Participants',
      type: 'array',
      of: [{ type: 'reference', to: [{ type: 'contact' }] }],
      readOnly: true,
    }),
    defineField({
      name: 'childcare_needed',
      title: 'Childcare Needed',
      type: 'string',
      readOnly: true,
    }),
    defineField({
      name: 'attending_children',
      title: 'Attending Children',
      type: 'array',
      of: [{ type: 'string' }],
      readOnly: true,
    }),
    defineField({
      name: 'additional_notes',
      title: 'Additional Notes',
      type: 'text',
      readOnly: true,
    }),
    defineField({
      name: 'event_name',
      type: 'string',
      title: 'Event Name',
      fieldset: 'event_data',
      readOnly: true,
    }),
    defineField({
      name: 'event_date',
      type: 'datetime',
      title: 'Event Date',
      fieldset: 'event_data',
      readOnly: true,
    }),
    defineField({
      name: 'event_id',
      type: 'string',
      title: 'Event Sanity.io Document ID',
      fieldset: 'event_data',
      readOnly: true,
    }),
  ],
  preview: {
    select: {
      participants: 'participants',
      event_date: 'event_date',
    },
    prepare({ participants, event_date }: { participants: any; event_date: string }) {
      const count = participants.length;
      return {
        title: count >= 2 ? `${count} Persons` : '1 Person',
        subtitle: `Expected ${formatDateMMMddyyyy(event_date)}`,
        media: count >= 2 ? <PeopleGroup /> : <User />,
      };
    },
  },
};
