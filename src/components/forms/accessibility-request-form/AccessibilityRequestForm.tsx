'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { Button } from 'flowbite-react';
import React, { useRef } from 'react';
import { useForm } from 'react-hook-form';
import * as yup from 'yup';

import PencilPaper from '@/components/icons/pencilPaper';
import { AccessibilityRequest, YesNo } from '@/data/types';

import AlertMessage from '@/components/alerts/alert-message/AlertMessage';
import { useCreateAccessibilityRequest } from '@/data/client/sanity/accessibility-request';
import { useScrollToOnStatus } from '@/data/client/use-scroll-to-on-status';
import { isValidEmail } from '@/data/utils';
import { useTranslations } from 'next-intl';
import RadioGroup from '../inputs/radio-group/RadioGroup';
import TextInput from '../inputs/text-input/TextInput';
import TextareaInput from '../inputs/textarea-input/TextareaInput';

const schema = yup.object().shape({
  first_name: yup.string().required('first.message'),
  last_name: yup.string().required('last.message'),
  email: yup
    .string()
    .email()
    .required('email.message')
    .test('email.test', (value) => isValidEmail(value)),
  page_url: yup.string().optional().default(undefined),
  description: yup.string().required('form.description.message'),
  assistance_requested: yup
    .string()
    .oneOf([YesNo.YES, YesNo.NO])
    .default(YesNo.NO)
    .required('select'),
});

const AccessibilityRequestForm = () => {
  const c = useTranslations('FormCommon');
  const t = useTranslations('Legal.accessibility');

  const { mutate: submitRequest, isPending, isSuccess, isError } = useCreateAccessibilityRequest();

  const formRef = useRef<HTMLFormElement | null>(null);
  useScrollToOnStatus(formRef, isSuccess, isError);

  const {
    register,
    handleSubmit,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<AccessibilityRequest>({
    mode: 'onSubmit',
    resolver: yupResolver(schema),
  });

  const onSubmit = (values: AccessibilityRequest) => submitRequest(values);

  return (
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
          description={c('error.description')}
        />
      )}

      {/* Names */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-xl">
        <TextInput
          required
          type="text"
          label={c('first.label')}
          {...register('first_name')}
          disabled={isPending || isSuccess}
          error={errors.first_name ? c(errors.first_name.message!) : undefined}
        />
        <TextInput
          required
          type="text"
          label={c('last.label')}
          {...register('last_name')}
          disabled={isPending || isSuccess}
          error={errors.last_name ? c(errors.last_name.message!) : undefined}
        />
      </div>

      {/* Contact */}
      <TextInput
        required
        type="email"
        {...register('email')}
        label={c('email.label')}
        disabled={isPending || isSuccess}
        error={errors.email ? c(errors.email.message!) : undefined}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-xl">
        {/* Page URL */}
        <TextInput
          type="text"
          {...register('page_url')}
          className="md:col-span-2"
          label={t('form.url.label')}
          disabled={isPending || isSuccess}
          error={errors.page_url ? c(errors.page_url.message!) : undefined}
        />

        {/* Assistance Required */}
        <RadioGroup
          required
          name="assistance_requested"
          defaultValue={YesNo.NO}
          disabled={isPending || isSuccess}
          label={t('form.assistance.label')}
          onChange={(val) => setValue('assistance_requested', val as YesNo)}
          options={[
            { label: c('yes'), value: YesNo.YES },
            { label: c('no'), value: YesNo.NO },
          ]}
          error={errors.assistance_requested ? c(errors.assistance_requested.message!) : undefined}
        />
      </div>

      {/* Description */}
      <TextareaInput
        required
        label={t('form.description.label')}
        disabled={isPending || isSuccess}
        placeholder={t('form.description.placeholder')}
        error={errors.description ? t(errors.description.message!) : undefined}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
          setValue('description', e.target.value);
          if (e.target.value !== '') clearErrors('description');
        }}
      />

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
  );
};

export default AccessibilityRequestForm;
