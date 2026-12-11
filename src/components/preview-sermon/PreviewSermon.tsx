'use client';

import { useYouTubeSnippet } from '@/data/client/use-youtube-snippet';
import { PageRoutes } from '@/data/page-routes';
import { FallbackSermonSnippet, YouTubeSermonSnippet } from '@/data/types';
import { Tooltip } from 'flowbite-react';
import Link from 'next/link';
import React, { useState } from 'react';
import AnimativeFillButton from '../buttons/animative-fill-button/AnimativeFillButton';
import VolumeHigh from '../icons/volume-high';
import VolumeXmark from '../icons/volume-xmark';

export interface PreviewSermonProps {
  data?: YouTubeSermonSnippet | FallbackSermonSnippet;
}

const PreviewSermon: React.FC<PreviewSermonProps> = ({ data }) => {
  if (!data) return null; // if no youtube and no s3, return nothing

  const isFallback = data.kind === 'fallback';

  const videoId = isFallback ? undefined : data.videoId;
  const duration = isFallback ? undefined : data.duration;
  const yt = !isFallback && videoId && duration ? useYouTubeSnippet(videoId, duration) : null;
  const toggleSound = yt?.toggleSound;
  const isMuted = yt?.isMuted ?? true;

  const [mute, setMute] = useState(true); // for fallback video
  const isActuallyMuted = isFallback ? mute : isMuted;

  return (
    <div className="relative w-full h-[600px] lg:h-screen bg-light-gray dark:bg-dark-gray">
      {/* VIDEO */}
      {isFallback ? (
        <video
          loop
          autoPlay
          playsInline
          muted={mute}
          poster={data.poster}
          className="w-full h-full object-cover bg-black/90 pointer-events-none"
        >
          <source src={data.url} type="video/mp4" />
        </video>
      ) : (
        <div className="relative w-full h-[600px] lg:h-screen overflow-hidden pointer-events-none">
          <div id="sermon-snippet" className="absolute inset-0 w-full h-full" />
        </div>
      )}

      <div className="absolute bottom-0 left-0 max-width px-padding w-full px-padding py-xl lg:py-3xl text-center lg:text-left flex flex-col gap-md lg:gap-lg bg-gradient-to-t from-black">
        <div className="flex gap-md items-center">
          {/* BADGE */}
          <h6 className="text-white bg-white/20 rounded-full px-md py-xs">Latest Sermon</h6>

          {/* SOUND CONTROL */}
          <button
            type="button"
            className="border-0 outline-none group"
            onClick={() => {
              if (isFallback) {
                setMute(!mute);
              } else if (toggleSound) toggleSound();
            }}
          >
            <Tooltip content={isActuallyMuted ? 'Listen to Sermon' : 'Silence Sermon'}>
              <div className="group-hover:opacity-75">
                {isActuallyMuted ? (
                  <VolumeXmark className="size-[30px] lg:size-[40px] fill-white" />
                ) : (
                  <VolumeHigh className="size-[30px] lg:size-[40px] fill-white" />
                )}
              </div>
            </Tooltip>
          </button>
        </div>

        {/* TITLE */}
        {!isFallback && <h3 className="text-white font-semibold text-left">{data.title}</h3>}

        {/* CTAS */}
        <div className="flex gap-md sm:gap-lg items-center">
          {!isFallback && (
            <Link href={data.link} target="_blank">
              <AnimativeFillButton>
                <span className="text-sm md:text-lg">Watch Full Video</span>
              </AnimativeFillButton>
            </Link>
          )}
          <Link href={PageRoutes.sermons}>
            <AnimativeFillButton variant="outline">
              <span className="text-sm md:text-lg">View Sermons</span>
            </AnimativeFillButton>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default PreviewSermon;
