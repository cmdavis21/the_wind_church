'use client';

import Bible from '@/components/icons/bible';
import Flag from '@/components/icons/flag';
import HandHoldingHeart from '@/components/icons/hand-holding-heart';
import Handshake from '@/components/icons/handshake';
import PeopleGroup from '@/components/icons/people-group';
import Seedling from '@/components/icons/seedling';
import {
  Button,
  TimelineBody,
  Timeline as TimelineComp,
  TimelineContent,
  TimelineItem,
  TimelinePoint,
  TimelineTime,
  TimelineTitle,
} from 'flowbite-react';
import Link from 'next/link';

const iconMap = {
  welcome: Handshake,
  understand: Bible,
  belong: PeopleGroup,
  cultivate: Seedling,
  serve: HandHoldingHeart,
  develop: Bible,
  lead: Flag,
};

type TimelineIcon = keyof typeof iconMap;

export interface TimelineProps {
  items: {
    icon?: TimelineIcon;
    brow: string;
    title: string;
    description: string;
    link?: {
      label: string;
      href: string;
    };
  }[];
}

const Timeline: React.FC<TimelineProps> = ({ items }) => {
  return (
    <TimelineComp>
      {items.map((item) => (
        <TimelineItem key={`timeline-${item.brow}-${item.title}`}>
          <TimelinePoint icon={item.icon ? iconMap[item.icon] : undefined} />
          <TimelineContent>
            <TimelineTime>{item.brow}</TimelineTime>
            <TimelineTitle>{item.title}</TimelineTitle>
            <TimelineBody>{item.description}</TimelineBody>
            {item.link && (
              <Link href={item.link.href}>
                <Button color="gray">{item.link.label}</Button>
              </Link>
            )}
          </TimelineContent>
        </TimelineItem>
      ))}
    </TimelineComp>
  );
};

export default Timeline;
