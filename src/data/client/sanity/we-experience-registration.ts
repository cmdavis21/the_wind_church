import { FORM_TYPES, WE_EXPERIENCE_KEY, WeExperienceRegistration } from '@/data/types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { WEBSITE_URL } from '../env.client';

export const useCreateWeExperienceRegistration = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: WeExperienceRegistration) => {
      const res = await fetch('/api/sanity/we-experience-registration', {
        method: 'POST',
        body: JSON.stringify(data),
      });

      if (!res.ok) throw new Error(`${WE_EXPERIENCE_KEY} ERROR`);

      return res.json();
    },
    mutationKey: [WE_EXPERIENCE_KEY],
    onSuccess: async (d, v) => {
      queryClient.invalidateQueries({ queryKey: [WE_EXPERIENCE_KEY] });

      await fetch('/api/aws/email', {
        method: 'POST',
        body: JSON.stringify({
          formType: FORM_TYPES.WE_EXPERIENCE,
          payload: {
            firstName: v.participants[0].first_name,
            lastName: `${v.participants[0].last_name.charAt(0)}.`,
            link: `${WEBSITE_URL}/studio/structure/forms;${FORM_TYPES.WE_EXPERIENCE};${d._id}`,
          },
        }),
      });
    },
  });
};
