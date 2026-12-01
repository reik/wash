import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';

import { SUPABASE_URL } from '../../../../api/config';
import { createI18n } from '../../../../i18n';
import { server } from '../../../../test/server';
import { IdentityCorrectionForm } from './IdentityCorrectionForm';

const PLANT_ID = '11111111-1111-4111-8111-111111111111';
const ENDPOINT = `${SUPABASE_URL}/rest/v1/rpc/correct_plant_identity`;

async function renderForm() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  await render(
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={createI18n('en')}>
        <IdentityCorrectionForm plantId={PLANT_ID} />
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

describe('IdentityCorrectionForm', () => {
  it('should_show_name_error_when_common_name_is_empty', async () => {
    await renderForm();

    await fireEvent.press(screen.getByRole('button', { name: 'Save correction' }));

    expect(await screen.findByText('Give the plant a common name')).toBeTruthy();
  });

  it('should_confirm_when_correction_is_saved', async () => {
    server.use(http.post(ENDPOINT, () => new HttpResponse(null, { status: 204 })));
    await renderForm();

    await fireEvent.changeText(screen.getByLabelText('Common name'), 'Monstera');
    await fireEvent.press(screen.getByRole('button', { name: 'Save correction' }));

    expect(await screen.findByText('Correction saved. It now shows as yours.')).toBeTruthy();
  });

  it('should_show_failure_when_the_correction_is_rejected', async () => {
    server.use(http.post(ENDPOINT, () => HttpResponse.json({ message: 'not allowed' }, { status: 403 })));
    await renderForm();

    await fireEvent.changeText(screen.getByLabelText('Common name'), 'Monstera');
    await fireEvent.press(screen.getByRole('button', { name: 'Save correction' }));

    expect(await screen.findByText('Something went wrong. Please try again.')).toBeTruthy();
  });
});
