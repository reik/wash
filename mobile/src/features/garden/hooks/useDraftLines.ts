import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { answerDraft, fetchGardenLines, type AnswerDraftInput } from '../../../api/lines';
import { queryKeys } from '../../../api/queryKeys';

export type AnswerNote = 'sent' | 'closed';

export function useGardenLines(plantIds: string[]) {
  return useQuery({
    queryKey: queryKeys.gardenLines(plantIds),
    queryFn: () => fetchGardenLines(plantIds),
    enabled: plantIds.length > 0,
  });
}

/**
 * Sends a draft or keeps it quiet, then reads the garden again. `onNote` is told
 * first, because the refresh removes the card that asked.
 */
export function useAnswerDraft(onNote: (note: AnswerNote) => void) {
  const queryClient = useQueryClient();
  // Returned so the mutation stays pending, and its buttons disabled, until the card is gone.
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.gardenAll });

  return useMutation({
    mutationFn: (input: AnswerDraftInput) => answerDraft(input),
    onSuccess: (_, { action }) => {
      if (action === 'send') {
        onNote('sent');
      }
      return refresh();
    },
    onError: (error) => {
      if (error.message === 'draft.closed') {
        onNote('closed');
        return refresh();
      }
      return undefined;
    },
  });
}
