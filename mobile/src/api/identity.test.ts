import { http, HttpResponse } from 'msw';

import { server } from '../test/server';
import { SUPABASE_URL } from './config';
import { correctPlantIdentity } from './identity';

const ENDPOINT = `${SUPABASE_URL}/rest/v1/rpc/correct_plant_identity`;
const PLANT_ID = '11111111-1111-4111-8111-111111111111';

describe('correctPlantIdentity', () => {
  it('should_send_name_and_taxon_as_function_arguments', async () => {
    let sentBody: unknown = null;
    server.use(
      http.post(ENDPOINT, async ({ request }) => {
        sentBody = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await correctPlantIdentity({
      plantId: PLANT_ID,
      commonName: 'Monstera',
      family: 'Araceae',
      order: 'Alismatales',
      className: 'Liliopsida',
      category: 'foliage',
    });

    expect(sentBody).toEqual({
      p_plant_id: PLANT_ID,
      p_common_name: 'Monstera',
      p_species_id: null,
      p_family: 'Araceae',
      p_order: 'Alismatales',
      p_class: 'Liliopsida',
      p_category: 'foliage',
    });
  });

  it('should_throw_when_the_correction_is_rejected', async () => {
    server.use(http.post(ENDPOINT, () => HttpResponse.json({ message: 'not allowed' }, { status: 403 })));

    await expect(
      correctPlantIdentity({ plantId: PLANT_ID, commonName: 'Monstera' }),
    ).rejects.toThrow('identity.failed');
  });
});
