'use client';

import CirclePlus from '@/components/icons/circle-plus';
import Trash from '@/components/icons/trash';
import { WeExperienceRegistration } from '@/data/types';
import { Button } from 'flowbite-react';
import { useTranslations } from 'next-intl';
import React from 'react';
import { Control, FieldErrors, useFieldArray, UseFormRegister } from 'react-hook-form';
import SelectInput from '../../inputs/select-input/SelectInput';
import TextInput from '../../inputs/text-input/TextInput';

interface WeExperienceRegisterChildrenFormProps {
  control: Control<WeExperienceRegistration, any>;
  register: UseFormRegister<WeExperienceRegistration>;
  errors: FieldErrors<WeExperienceRegistration>;
  isPending: boolean;
  isSuccess: boolean;
}

const WeExperienceRegisterChildrenForm: React.FC<WeExperienceRegisterChildrenFormProps> = ({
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
    name: 'attending_children',
  });

  return (
    <div className="sub-form-container-style">
      {fields.map((child, index) => (
        <React.Fragment key={child.id}>
          <div className="flex flex-wrap items-center justify-between gap-sm">
            <h6>{t('form.child.count', { count: index + 1 })}</h6>
            {index > 0 && (
              <Button size="xs" color="danger" onClick={() => remove(index)}>
                <Trash className="size-[16px] fill-white mr-1" />{' '}
                <span>{t('form.child.remove')}</span>
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-xl">
            <TextInput
              required
              type="text"
              label={c('first.label')}
              disabled={isPending || isSuccess}
              {...register(`attending_children.${index}.first_name`)}
              error={
                errors.attending_children
                  ? errors.attending_children?.[index]?.first_name?.message
                  : undefined
              }
            />
            <TextInput
              required
              type="text"
              label={c('last.label')}
              disabled={isPending || isSuccess}
              {...register(`attending_children.${index}.last_name`)}
              error={
                errors.attending_children
                  ? errors.attending_children?.[index]?.last_name?.message
                  : undefined
              }
            />
            <SelectInput
              required
              label={t('form.child.age')}
              disabled={isPending || isSuccess}
              {...register(`attending_children.${index}.age`)}
              error={
                errors.attending_children
                  ? errors.attending_children[index]?.age?.message
                  : undefined
              }
              options={[
                { label: c('select'), value: '' },
                { label: t('form.child.infantAge'), value: '6-11 months' },
                ...Array.from({ length: 15 }, (_, i) => ({
                  label: String(i + 1),
                  value: String(i + 1),
                })),
              ]}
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
              age: '',
            })
          }
        >
          <CirclePlus className="size-[16px] fill-white mr-1" />
          <span>{t('form.child.add')}</span>
        </Button>
      )}
    </div>
  );
};

export default WeExperienceRegisterChildrenForm;
