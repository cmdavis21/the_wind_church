import { StructureResolver } from 'sanity/structure';

import Bullhorn from '@/components/icons/bullhorn';
import Calendar from '@/components/icons/calendar';

import PencilPaper from '@/components/icons/pencilPaper';

import Bible from '@/components/icons/bible';
import FileIcon from '@/components/icons/file';
import Gift from '@/components/icons/gift';
import Globe from '@/components/icons/globe';
import Handshake from '@/components/icons/handshake';
import ImageIcon from '@/components/icons/image';
import PeopleGroup from '@/components/icons/people-group';
import PersonGraduate from '@/components/icons/person-graduate';
import PersonPraying from '@/components/icons/person-praying';
import Question from '@/components/icons/question';
import User from '@/components/icons/user';
import Wrenchs from '@/components/icons/wrench';

type docAttributes = {
  id: string;
  title: string;
  icon: React.FC<React.SVGAttributes<unknown>>;
};

const singleUseDocsWithIcons: docAttributes[] = [
  { id: 'promoBanner', title: 'Promotional Banner', icon: Bullhorn },
];

const websiteDocsWithIcons: docAttributes[] = [
  { id: 'event', title: 'Events', icon: Calendar },
  { id: 'ministry', title: 'Ministries', icon: PeopleGroup },
  { id: 'leader', title: 'Leaders', icon: User },
  { id: 'deepDive', title: 'Christian Life Development', icon: Bible },
  { id: 'testimonial', title: 'Testimonials', icon: Bullhorn },
  { id: 'resource', title: 'Resource Center', icon: FileIcon },
];

const formsDocsWithIcons: docAttributes[] = [
  { id: 'prayerRequest', title: 'Prayer Requests', icon: PersonPraying },
  { id: 'eventRental', title: 'Event Rental Inquiries', icon: Calendar },
  { id: 'giftAssessment', title: 'Gift Assessments', icon: Gift },
  { id: 'ministryConnection', title: 'Ministry Connection', icon: Handshake },
  { id: 'weExperienceRegistration', title: 'WE Experience Registration', icon: PersonGraduate },
  { id: 'visitorFeedback', title: 'Visitor Feedback', icon: Bullhorn },
  { id: 'nextGenGuardianInquiry', title: 'Next Gen Guardian Inquiry', icon: Question },
  { id: 'accessibilityRequest', title: 'Accessibility Requests', icon: Wrenchs },
];

export const sanityStudioStructure: StructureResolver = (S) =>
  S.list()
    .title('Content Management Hub')
    .items([
      // CONTACTS
      S.listItem()
        .title('Contacts')
        .icon(User)
        .child(S.documentTypeList('contact').title('Contacts')),

      // WEBSITE CM
      S.listItem()
        .title('Website')
        .icon(Globe)
        .child(
          S.list()
            .title('Website')
            .items([
              ...websiteDocsWithIcons.map(({ id, title, icon }) =>
                S.listItem().title(title).icon(icon).child(S.documentTypeList(id).title(title))
              ),
              ...singleUseDocsWithIcons.map(({ id, title, icon }) =>
                S.listItem()
                  .title(title)
                  .icon(icon)
                  .child(S.document().title(title).schemaType(id).documentId(id))
              ),
              S.divider(),
              S.listItem()
                .title('Uploaded Media')
                .icon(ImageIcon)
                .child(
                  S.list()
                    .title('Uploaded Media')
                    .items([
                      S.listItem()
                        .title('Images')
                        .icon(ImageIcon)
                        .child(S.documentTypeList('sanity.imageAsset').title('Images')),
                      S.listItem()
                        .title('Files & Videos')
                        .icon(FileIcon)
                        .child(S.documentTypeList('sanity.fileAsset').title('Files & Videos')),
                    ])
                ),
            ])
        ),

      // FORMS
      S.listItem()
        .title('Forms')
        .icon(PencilPaper)
        .child(
          S.list()
            .title('Forms')
            .items(
              formsDocsWithIcons.map(({ id, title, icon }) =>
                S.listItem().title(title).icon(icon).child(S.documentTypeList(id).title(title))
              )
            )
        ),

      // fallback for uncategorized document types
      ...S.documentTypeListItems().filter(
        (item) =>
          ![
            'contact',
            ...websiteDocsWithIcons.map((w) => w.id),
            ...singleUseDocsWithIcons.map((s) => s.id),
            ...formsDocsWithIcons.map((f) => f.id),
          ].includes(item.getId()!)
      ),
    ]);
