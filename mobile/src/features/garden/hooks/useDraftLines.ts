import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { answerDraft, fetchGardenLines, type AnswerDraftInput } from '../../../api/lines';
import { queryKeys } from '../../../api/queryKeys';

export type AnswerNote = 'sent' | 'closed';

/** The note lives in the query cache so that the edit screen can leave one for the garden. */
export function useAnswerNote() {
  const queryClient = useQueryClient();
  const { data: note } = useQuery<AnswerNote | null>({
    queryKey: queryKeys.answerNote,
    queryFn: () => null,
    initialData: null,
    staleTime: Infinity,
  });
  const clear = useCallback(() => queryClient.setQueryData(queryKeys.answerNote, null), [queryClient]);

  return { note, clear };
}

export function useGardenLines(plantIds: string[]) {
  return useQuery({
    queryKey: queryKeys.gardenLines(plantIds),
    queryFn: () => fetchGardenLines(plantIds),
    enabled: plantIds.length > 0,
  });
}

/**
 * Answers a draft, then reads the garden again. The note is left first, because
 * the refresh removes the card that asked.
 */
export function useAnswerDraft() {
  const queryClient = useQueryClient();
  const leaveNote = (note: AnswerNote) => queryClient.setQueryData(queryKeys.answerNote, note);
  // Returned so the mutation stays pending, and its buttons disabled, until the card is gone.
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.gardenAll });

  return useMutation({
    mutationFn: (input: AnswerDraftInput) => answerDraft(input),
    onSuccess: (_, { action }) => {
      if (action !== 'keep_quiet') {
        leaveNote('sent');
      }
      return refresh();
    },
    onError: (error) => {
      if (error.message === 'draft.closed') {
        leaveNote('closed');
        return refresh();
      }
      return undefined;
    },
  });
}
