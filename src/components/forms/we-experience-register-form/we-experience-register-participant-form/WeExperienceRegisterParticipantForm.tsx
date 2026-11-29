'use client';

import CirclePlus from '@/components/icons/circle-plus';
import Trash from '@/components/icons/trash';
import { WeExperienceRegistration } from '@/data/types';
import { Button } from 'flowbite-react';
import { useTranslations } from 'next-intl';
import React from 'react';
import { Control, FieldErrors, useFieldArray, UseFormRegister } from 'react-hook-form';
import TextInput from '../../inputs/text-input/TextInput';

interface WeExperienceRegisterParticipantFormProps {
  control: Control<WeExperienceRegistration, any>;
  register: UseFormRegister<WeExperienceRegistration>;
  errors: FieldErrors<WeExperienceRegistration>;
  isPending: boolean;
  isSuccess: boolean;
}

const WeExperienceRegisterParticipantForm: React.FC<WeExperienceRegisterParticipantFormProps> = ({
  control,
  register,
  errors,
  isPending,
  isSuccess,
}) => {
  const c = useTranslations('FormCommon');
  const t = useTranslations('WePathway');

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'participants',
  });

  return (
    <div className="sub-form-container-style">
      {fields.map((participant, index) => (
        <React.Fragment key={participant.id}>
          <div className="flex flex-wrap items-center justify-between gap-sm">
            <h6>
              {t.rich('form.participant.count', {
                count: index + 1,
                light: (chunks) => <span className="font-normal italic">{chunks}</span>,
              })}
            </h6>
            {index > 0 && (
              <Button size="xs" color="danger" onClick={() => remove(index)}>
                <Trash className="size-[16px] fill-white mr-1" />{' '}
                <span>{t('form.participant.remove')}</span>
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-xl">
            <TextInput
              required
              type="text"
              label={c('first.label')}
              disabled={isPending || isSuccess}
              {...register(`participants.${index}.first_name`)}
              error={
                errors.participants ? errors.participants?.[index]?.first_name?.message : undefined
              }
            />
            <TextInput
              required
              type="text"
              label={c('last.label')}
              disabled={isPending || isSuccess}
              {...register(`participants.${index}.last_name`)}
              error={
                errors.participants ? errors.participants?.[index]?.last_name?.message : undefined
              }
            />
            <TextInput
              required
              type="tel"
              label={c('phone.label')}
              disabled={isPending || isSuccess}
              {...register(`participants.${index}.phone`)}
              error={errors.participants ? errors.participants?.[index]?.phone?.message : undefined}
            />
            <TextInput
              required
              type="email"
              label={c('email.label')}
              disabled={isPending || isSuccess}
              {...register(`participants.${index}.email`)}
              error={errors.participants ? errors.participants?.[index]?.email?.message : undefined}
            />
          </div>
        </React.Fragment>
      ))}

      {fields.length < 7 && (
        <Button
          size="xs"
          color="navy"
          onClick={() =>
            append({
              first_name: '',
              last_name: '',
              phone: '',
              email: '',
            })
          }
        >
          <CirclePlus className="size-[16px] fill-white mr-1" />
          <span>{t('form.participant.add')}</span>
        </Button>
      )}
    </div>
  );
};

export default WeExperienceRegisterParticipantForm;
