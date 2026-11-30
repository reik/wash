import { z } from 'zod';

import { PLANT_CATEGORIES } from '../../api/identity';

export const correctIdentitySchema = z.object({
  commonName: z.string().trim().min(1, { error: 'validation.commonNameRequired' }).max(80, {
    error: 'validation.commonNameTooLong',
  }),
  family: z.string().trim().max(60),
  category: z.enum(PLANT_CATEGORIES),
});

export type CorrectIdentityFormValues = z.infer<typeof correctIdentitySchema>;
