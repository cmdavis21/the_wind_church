'use client';

import { useMutation } from '@tanstack/react-query';

interface DeleteResponse {
  success: boolean;
  message: string;
  deletedIds: string[];
}

export const useDeleteSanityDocuments = () => {
  return useMutation<DeleteResponse, Error, string[]>({
    mutationKey: ['delete-sanity-documents'],

    mutationFn: async (docIds) => {
      const res = await fetch('/api/sanity/delete', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ docIds }),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Failed to delete documents');

      return data;
    },
  });
};
