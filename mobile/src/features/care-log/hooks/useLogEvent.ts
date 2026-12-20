import { useMutation, useQueryClient } from '@tanstack/react-query';

import { logPlantEvent, type OwnerEventType } from '../../../api/events';
import { draftLine } from '../../../api/lines';
import { queryKeys } from '../../../api/queryKeys';

export function useLogEvent(plantId: string) {
  const queryClient = useQueryClient();
  const refreshGarden = () => queryClient.invalidateQueries({ queryKey: queryKeys.gardenAll });

  return useMutation({
    mutationFn: (type: OwnerEventType) => logPlantEvent({ plantId, type }),
    // Not returned or awaited: drafting takes seconds, and the log is already saved.
    onSuccess: ({ id }) => {
      void draftLine(id)
        // A draft is a bonus: without one the log still succeeded.
        .catch(() => undefined)
        .then(refreshGarden);
    },
  });
}
