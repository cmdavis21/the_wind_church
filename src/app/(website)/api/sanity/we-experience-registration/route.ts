import { SanityClient } from '@/data/server/sanity/client';
import { createContactClient } from '@/data/server/sanity/mutations/contact-signup';
import { FullContact } from '@/data/types';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const data = await req.json();

    const contactIds = await Promise.all(
      data.participants.map((participant: FullContact) => createContactClient(participant))
    );

    const children =
      data.attending_children.length > 0
        ? data.attending_children.map((ac: any) => `${ac.first_name} ${ac.last_name}, ${ac.age}`)
        : undefined;

    const result = await SanityClient.create({
      _type: 'weExperienceRegistration',
      participants: contactIds.map((id) => ({
        _type: 'reference',
        _ref: id,
      })),
      childcare_needed: data.childcare_needed,
      attending_children: children,
      additional_notes: data.additional_notes,
      event_name: data.event_data.name,
      event_id: data.event_data.id,
      event_date: data.event_data.start_date_time,
    });

    return NextResponse.json(result);
  } catch (err: any) {
    console.error(err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
