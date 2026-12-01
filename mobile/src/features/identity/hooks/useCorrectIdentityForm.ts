import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';

import { correctPlantIdentity } from '../../../api/identity';
import { correctIdentitySchema, type CorrectIdentityFormValues } from '../schemas';

export function useCorrectIdentityForm(plantId: string) {
  const form = useForm<CorrectIdentityFormValues>({
    resolver: zodResolver(correctIdentitySchema),
    defaultValues: { commonName: '', family: '', category: 'foliage' },
  });

  const correct = useMutation({
    mutationFn: (values: CorrectIdentityFormValues) =>
      correctPlantIdentity({
        plantId,
        commonName: values.commonName,
        family: values.family || undefined,
        category: values.category,
      }),
  });

  const submit = form.handleSubmit((values) => correct.mutate(values));

  return { form, submit, correct };
}
