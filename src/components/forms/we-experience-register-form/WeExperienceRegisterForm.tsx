'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { Button } from 'flowbite-react';
import React, { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import * as yup from 'yup';

import { WeExperienceRegistration, YesNo } from '@/data/types';

import PencilPaper from '@/components/icons/pencilPaper';

import AlertMessage from '@/components/alerts/alert-message/AlertMessage';
import Stars from '@/components/icons/stars';
import CenterTextSection from '@/components/sections/center-text-section/CenterTextSection';
import MediaBackgroundAndContent from '@/components/sections/media-background-and-content/MediaBackgroundAndContent';
import { useGetUpcomingWeExperienceEvent } from '@/data/client/sanity/events';
import { useCreateWeExperienceRegistration } from '@/data/client/sanity/we-experience-registration';
import { useScrollToOnStatus } from '@/data/client/use-scroll-to-on-status';
import { formatDateMMMddyyyy, formatTimeHmm } from '@/data/format-date';
import { isValidEmail, isValidPhone } from '@/data/utils';
import { useTranslations } from 'next-intl';
import RadioGroup from '../inputs/radio-group/RadioGroup';
import TextareaInput from '../inputs/textarea-input/TextareaInput';
import WeExperienceRegisterChildrenForm from './we-experience-register-children-form/WeExperienceRegisterChildrenForm';
import WeExperienceRegisterParticipantForm from './we-experience-register-participant-form/WeExperienceRegisterParticipantForm';

const schema = yup.object().shape({
  participants: yup
    .array()
    .of(
      yup.object().shape({
        first_name: yup.string().required('first.message'),
        last_name: yup.string().required('last.message'),
        email: yup
          .string()
          .email()
          .required('email.message')
          .test('email.test', (value) => isValidEmail(value)),
        phone: yup
          .string()
          .required('phone.message')
          .test('phone.test', (val) => isValidPhone(val)),
      })
    )
    .min(1, 'form.participant.message')
    .required('form.participant.message'),
  childcare_needed: yup.mixed<YesNo>().oneOf([YesNo.YES, YesNo.NO]).default(YesNo.NO),
  attending_children: yup.array().when('childcare_needed', {
    is: true,
    then: (schema) =>
      schema
        .of(
          yup.object().shape({
            first_name: yup.string().required('form.child.firstMessage'),
            last_name: yup.string().required('form.child.lastMessage'),
            age: yup.string().required('form.child.ageMessage'),
          })
        )
        .min(1, 'form.child.ageMessage'),
    otherwise: (schema) => schema.optional(),
  }),
  additional_notes: yup.string().max(500),
  event_data: yup.object().shape({
    id: yup.string().required(),
    name: yup.string().required(),
    start_date_time: yup.date().required(),
  }),
});

const WeExperienceRegisterForm = () => {
  const c = useTranslations('FormCommon');
  const t = useTranslations('WePathway');

  const { event } = useGetUpcomingWeExperienceEvent();
  const { mutate: submit, isPending, isSuccess, isError } = useCreateWeExperienceRegistration();

  const formRef = useRef<HTMLFormElement | null>(null);
  useScrollToOnStatus(formRef, isSuccess, isError);

  const {
    watch,
    control,
    register,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<WeExperienceRegistration>({
    mode: 'onSubmit',
    resolver: yupResolver(schema),
    defaultValues: {
      participants: [
        {
          first_name: '',
          last_name: '',
          phone: '',
          email: '',
        },
      ],
      childcare_needed: YesNo.NO,
      attending_children: undefined,
    },
  });

  useEffect(() => {
    if (!event) return;

    setValue('event_data', {
      id: event._id,
      name: event.name,
      start_date_time: event.start_date_time,
    });
  }, [event, setValue]);

  const childcareNeeded = watch('childcare_needed') === YesNo.YES;

  const registrationOpen =
    !!event?.event_access.registration_enabled &&
    (!event.event_access.registration_deadline ||
      new Date() < new Date(event.event_access.registration_deadline));

  const registrationClosed =
    !!event?.event_access.registration_enabled &&
    !!event.event_access.registration_deadline &&
    new Date() > new Date(event.event_access.registration_deadline);

  const onSubmit = (values: WeExperienceRegistration) => submit(values);

  if (registrationClosed || !registrationOpen) {
    return (
      <MediaBackgroundAndContent
        rounded
        background={{
          src: '/images/about/pastor-and-congregation.webp',
          alt: t('form.noRegister.alt'),
        }}
        content={
          <div className="flex flex-col items-center gap-sm">
            <h2>
              {registrationClosed ? t('form.closedRegister.title') : t('form.noRegister.title')}
            </h2>
            <h5 className="lg:max-w-[50%] text-center">
              {registrationClosed
                ? t('form.closedRegister.subtitle')
                : t('form.noRegister.subtitle')}
            </h5>
          </div>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-xl md:gap-xxl max-width-center">
      <CenterTextSection title={t('form.header.title')} description={t('form.header.subtitle')} />

      <div className="relative w-fit mx-auto px-lg py-md border border-brand-dark rounded-full bg-brand-primary/20">
        <Stars
          width={25}
          height={25}
          className="fill-brand-dark absolute -bottom-2 left-2 motion-safe:animate-pulse"
        />
        <h5 className="text-center font-bold text-brand-dark">
          WE Experience on {formatDateMMMddyyyy(event.start_date_time)} at{' '}
          {formatTimeHmm(event.start_date_time)}
        </h5>
        <Stars
          width={25}
          height={25}
          className="fill-brand-dark absolute top-0 -right-1 motion-safe:animate-pulse delay-100"
        />
      </div>

      <form ref={formRef} onSubmit={handleSubmit(onSubmit)} className="form-container-style">
        <div className="flex items-center gap-sm">
          <PencilPaper width={25} height={25} className="dark:fill-dark-primaryText" />
          <h4>{t('form.title')}</h4>
        </div>

        {isSuccess && (
          <AlertMessage
            type="success"
            title={t('form.success.title')}
            description={t('form.success.description')}
          />
        )}

        {isError && (
          <AlertMessage
            type="failure"
            title={c('error.title')}
            description={t('form.error.description')}
          />
        )}

        {/* PARTICIPANTS */}
        <WeExperienceRegisterParticipantForm
          control={control}
          register={register}
          errors={errors}
          isPending={isPending}
          isSuccess={isSuccess}
        />

        {/* CHILDCARE NEEDED */}
        <RadioGroup
          required
          name="childcare_needed"
          disabled={isPending || isSuccess}
          label={t('form.child.careLabel')}
          onChange={(val) => setValue('childcare_needed', val as YesNo)}
          error={errors.childcare_needed ? t(errors.childcare_needed.message!) : undefined}
          options={[
            { label: c('yes'), value: YesNo.YES },
            { label: c('no'), value: YesNo.NO },
          ]}
        />

        {/* ATTENDING CHILDREN */}
        {childcareNeeded && (
          <WeExperienceRegisterChildrenForm
            control={control}
            register={register}
            errors={errors}
            isPending={isPending}
            isSuccess={isSuccess}
          />
        )}

        {/* ADDITIONAL NOTES */}
        <TextareaInput
          disabled={isPending || isSuccess}
          label={t('form.notes.label')}
          placeholder={t('form.notes.placeholder')}
          error={errors.additional_notes ? t(errors.additional_notes.message!) : undefined}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
            setValue('additional_notes', e.target.value)
          }
        />

        {/* SUBMIT */}
        <Button
          pill
          size="lg"
          type="submit"
          color="primary"
          disabled={isPending || isSuccess || isError}
          className="w-full md:max-w-[35%] mx-auto mt-md"
        >
          {isPending
            ? c('submit.pending')
            : isSuccess || isError
              ? c('submit.sent')
              : c('submit.label')}
        </Button>
      </form>
    </div>
  );
};

export default WeExperienceRegisterForm;
