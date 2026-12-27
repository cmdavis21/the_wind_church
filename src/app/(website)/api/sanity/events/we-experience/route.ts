import { Locale } from '@/data/i18n/utils';
import { getUpcomingWeExperience } from '@/data/server/sanity/queries/events';
import { GET_WE_EXPERIENCE_EVENT } from '@/data/types';
import { getLocale } from 'next-intl/server';
import { NextResponse } from 'next/server';

// Prevent Next.js from attempting to statically render this route.
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const locale = (await getLocale()) as Locale;
    const events = await getUpcomingWeExperience(locale);
    return NextResponse.json(events);
  } catch (err) {
    console.error(`${GET_WE_EXPERIENCE_EVENT} ERROR`, err);
    return NextResponse.json({ error: `${GET_WE_EXPERIENCE_EVENT} ERROR` }, { status: 500 });
  }
}
