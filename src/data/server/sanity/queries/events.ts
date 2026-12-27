import { Locale } from '@/data/i18n/utils';
import { cache } from 'react';
import { Event, EventCategoryType, localizedFields, SanityLinkField } from '../../../types';
import { getLinkHref, getLocalizedValue } from '../utils';
import { SortOrder } from '../zeus';
import { SanityQuery } from '../zeus-chain';

const getAllEventsQuery = async () => {
  return await SanityQuery({
    allEvent: [
      {},
      {
        _id: true,
        name: localizedFields,
        start_date_time: true,
        end_date_time: true,
        categories: true,
        description: localizedFields,
        location: {
          name: true,
          address: true,
          city: true,
          state: true,
          zip: true,
          sublocation: true,
        },
        ministry: { name: localizedFields },
        organization: true,
        registration_enabled: true,
        registration_deadline: true,
        link: SanityLinkField,
        signup_instructions: localizedFields,
        cost: localizedFields,
        help_needed: localizedFields,
        additional_notes: localizedFields,
        image: { src: { asset: { url: true } }, alt: localizedFields },
      },
    ],
  }).then((e) => e.allEvent);
};

const getMinistryEventsQuery = async (_id: string) => {
  return await SanityQuery({
    allEvent: [
      { where: { ministry: { _id: { eq: _id } } } },
      {
        _id: true,
        name: localizedFields,
        start_date_time: true,
        end_date_time: true,
        categories: true,
        description: localizedFields,
        location: {
          name: true,
          address: true,
          city: true,
          state: true,
          zip: true,
          sublocation: true,
        },
        ministry: { name: localizedFields },
        organization: true,
        registration_enabled: true,
        registration_deadline: true,
        link: SanityLinkField,
        signup_instructions: localizedFields,
        cost: localizedFields,
        help_needed: localizedFields,
        additional_notes: localizedFields,
        image: { src: { asset: { url: true } }, alt: localizedFields },
      },
    ],
  }).then((e) => e.allEvent);
};

const getWeExperiencesQuery = async () => {
  return await SanityQuery({
    allEvent: [
      {
        where: { start_date_time: { gt: new Date().toISOString() } },
        sort: [{ start_date_time: SortOrder.ASC }],
      },
      {
        _id: true,
        name: localizedFields,
        start_date_time: true,
        end_date_time: true,
        categories: true,
        description: localizedFields,
        location: {
          name: true,
          address: true,
          city: true,
          state: true,
          zip: true,
          sublocation: true,
        },
        ministry: { name: localizedFields },
        organization: true,
        registration_enabled: true,
        registration_deadline: true,
        link: SanityLinkField,
        signup_instructions: localizedFields,
        cost: localizedFields,
        help_needed: localizedFields,
        additional_notes: localizedFields,
        image: { src: { asset: { url: true } }, alt: localizedFields },
      },
    ],
  }).then((e) => e.allEvent);
};

export const getAllEvents = cache(async (locale: Locale): Promise<Event[]> => {
  const events = await getAllEventsQuery();

  if (!events) return [];

  return events
    .map((event) => ({
      _id: event._id as string,
      name: getLocalizedValue(event.name, locale) ?? '',
      start_date_time: event.start_date_time as Date,
      end_date_time: event.end_date_time ? (event?.end_date_time as Date) : undefined,
      categories: (event.categories as EventCategoryType[]) ?? undefined,
      description: getLocalizedValue(event.description, locale) ?? '',
      location: {
        name: event.location?.name ?? '',
        address: event.location?.address ?? '',
        city: event.location?.city ?? '',
        state: event.location?.state ?? '',
        zip: event.location?.zip ?? '',
        sublocation: event.location?.sublocation ?? undefined,
      },
      coordinator: {
        ministry: event.ministry ? getLocalizedValue(event.ministry?.name, locale) : undefined,
        organization: event.organization
          ? event.organization
          : event.ministry && !event.organization
            ? undefined
            : 'The Wind Church',
      },
      event_access: {
        registration_enabled: event.registration_enabled as boolean,
        registration_deadline: event.registration_deadline
          ? (event?.registration_deadline as Date)
          : undefined,
        link: event.link
          ? {
              label: getLocalizedValue(event.link.label, locale) ?? '',
              href: getLinkHref(event.link),
              new_tab: event.link.new_tab as boolean,
            }
          : undefined,
        signup_instructions: getLocalizedValue(event.signup_instructions, locale) ?? undefined,
        cost: getLocalizedValue(event.cost, locale) ?? undefined,
      },
      help_needed: event.help_needed?.length
        ? event.help_needed.map((item) => getLocalizedValue(item, locale) ?? '')
        : undefined,
      additional_notes: getLocalizedValue(event.additional_notes, locale) ?? undefined,
      image: {
        src: event.image?.src?.asset?.url ?? '',
        alt: getLocalizedValue(event.image?.alt, locale) ?? '',
      },
    }))
    .sort((a, b) => new Date(a.start_date_time).getTime() - new Date(b.start_date_time!).getTime());
});

export const getMinistryEvents = cache(async (locale: Locale, _id?: string): Promise<Event[]> => {
  if (!_id) return [];

  const events = await getMinistryEventsQuery(_id);

  if (!events) return [];

  return events
    .filter((event) => event !== undefined)
    .map((event) => ({
      _id: event._id as string,
      name: getLocalizedValue(event.name, locale) ?? '',
      start_date_time: event.start_date_time as Date,
      end_date_time: event.end_date_time ? (event?.end_date_time as Date) : undefined,
      categories: (event.categories as EventCategoryType[]) ?? undefined,
      description: getLocalizedValue(event.description, locale) ?? '',
      location: {
        name: event.location?.name ?? '',
        address: event.location?.address ?? '',
        city: event.location?.city ?? '',
        state: event.location?.state ?? '',
        zip: event.location?.zip ?? '',
        sublocation: event.location?.sublocation ?? undefined,
      },
      coordinator: {
        ministry: event.ministry ? getLocalizedValue(event.ministry?.name, locale) : undefined,
        organization: event.organization
          ? event.organization
          : event.ministry && !event.organization
            ? undefined
            : 'The Wind Church',
      },
      event_access: {
        registration_enabled: event.registration_enabled as boolean,
        registration_deadline: event.registration_deadline
          ? (event?.registration_deadline as Date)
          : undefined,
        link: event.link
          ? {
              label: getLocalizedValue(event.link.label, locale) ?? '',
              href: getLinkHref(event.link),
              new_tab: event.link.new_tab as boolean,
            }
          : undefined,
        signup_instructions: getLocalizedValue(event.signup_instructions, locale) ?? undefined,
        cost: getLocalizedValue(event.cost, locale) ?? undefined,
      },
      help_needed: event.help_needed?.length
        ? event.help_needed.map((item) => getLocalizedValue(item, locale) ?? '')
        : undefined,
      additional_notes: getLocalizedValue(event.additional_notes, locale) ?? undefined,
      image: {
        src: event.image?.src?.asset?.url ?? '',
        alt: getLocalizedValue(event.image?.alt, locale) ?? '',
      },
    }))
    .sort(
      (a, b) => new Date(a.start_date_time!).getTime() - new Date(b.start_date_time!).getTime()
    );
});

export const getUpcomingWeExperience = cache(async (locale: Locale): Promise<Event | undefined> => {
  const events = await getWeExperiencesQuery();

  if (!events) return undefined;

  const found = events.find((event) => event.categories?.includes('we-experience'));

  if (!found) return undefined;

  return {
    _id: found._id as string,
    name: getLocalizedValue(found.name, locale) ?? '',
    start_date_time: found.start_date_time as Date,
    end_date_time: found.end_date_time ? (found.end_date_time as Date) : undefined,
    categories: (found.categories as EventCategoryType[]) ?? undefined,
    description: getLocalizedValue(found.description, locale) ?? '',
    location: {
      name: found.location?.name ?? '',
      address: found.location?.address ?? '',
      city: found.location?.city ?? '',
      state: found.location?.state ?? '',
      zip: found.location?.zip ?? '',
      sublocation: found.location?.sublocation ?? undefined,
    },
    coordinator: {
      ministry: found.ministry ? getLocalizedValue(found.ministry?.name, locale) : undefined,
      organization: found.organization
        ? found.organization
        : found.ministry && !found.organization
          ? undefined
          : 'The Wind Church',
    },
    event_access: {
      registration_enabled: found.registration_enabled as boolean,
      registration_deadline: found.registration_deadline
        ? (found.registration_deadline as Date)
        : undefined,
      link: found.link
        ? {
            label: getLocalizedValue(found.link.label, locale) ?? '',
            href: getLinkHref(found.link),
            new_tab: found.link.new_tab as boolean,
          }
        : undefined,
      signup_instructions: getLocalizedValue(found.signup_instructions, locale) ?? undefined,
      cost: getLocalizedValue(found.cost, locale) ?? undefined,
    },
    help_needed: found.help_needed?.length
      ? found.help_needed.map((item) => getLocalizedValue(item, locale) ?? '')
      : undefined,
    additional_notes: getLocalizedValue(found.additional_notes, locale) ?? undefined,
    image: {
      src: found.image?.src?.asset?.url ?? '',
      alt: getLocalizedValue(found.image?.alt, locale) ?? '',
    },
  };
});
