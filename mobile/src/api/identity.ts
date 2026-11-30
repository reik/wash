import { supabase } from './supabase';

export const PLANT_CATEGORIES = [
  'foliage',
  'flowering',
  'succulent',
  'cactus',
  'fern',
  'herb',
  'tree',
  'other',
] as const;

export type PlantCategory = (typeof PLANT_CATEGORIES)[number];

export interface CorrectPlantIdentityInput {
  plantId: string;
  /** A typed name. Leave out when picking a species from the list. */
  commonName?: string;
  speciesId?: string;
  family?: string;
  order?: string;
  className?: string;
  category?: PlantCategory;
}

/**
 * Records the owner's own identification of a plant. The database marks it as
 * the owner's (owner_correction or owner_pick) and clears the model's confidence.
 */
export async function correctPlantIdentity(input: CorrectPlantIdentityInput): Promise<void> {
  const { error } = await supabase.rpc('correct_plant_identity', {
    p_plant_id: input.plantId,
    p_common_name: input.commonName ?? null,
    p_species_id: input.speciesId ?? null,
    p_family: input.family ?? null,
    p_order: input.order ?? null,
    p_class: input.className ?? null,
    p_category: input.category ?? null,
  });

  if (error) {
    throw new Error('identity.failed');
  }
}
