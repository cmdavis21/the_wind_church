import { ACCESSIBILITY_REQUEST_KEY, AccessibilityRequest, FORM_TYPES } from '@/data/types';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { WEBSITE_URL } from '../env.client';

export const useCreateAccessibilityRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: AccessibilityRequest) => {
      const res = await fetch('/api/sanity/accessibility-request', {
        method: 'POST',
        body: JSON.stringify(data),
      });

      if (!res.ok) throw new Error(`${ACCESSIBILITY_REQUEST_KEY} ERROR`);

      return res.json();
    },
    mutationKey: [ACCESSIBILITY_REQUEST_KEY],
    onSuccess: async (d, v) => {
      queryClient.invalidateQueries({ queryKey: [ACCESSIBILITY_REQUEST_KEY] });

      await fetch('/api/aws/email', {
        method: 'POST',
        body: JSON.stringify({
          formType: FORM_TYPES.ACCESSIBILITY_REQUEST,
          payload: {
            firstName: v.first_name,
            lastName: `${v.last_name.charAt(0)}.`,
            link: `${WEBSITE_URL}/studio/structure/forms;${FORM_TYPES.ACCESSIBILITY_REQUEST};${d._id}`,
          },
        }),
      });
    },
  });
};
