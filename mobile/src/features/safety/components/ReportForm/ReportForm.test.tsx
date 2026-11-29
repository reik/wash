import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';

import { SUPABASE_URL } from '../../../../api/config';
import { createI18n } from '../../../../i18n';
import { server } from '../../../../test/server';
import { ReportForm } from './ReportForm';

const REPORTER_ID = '22222222-2222-4222-8222-222222222222';
const SUBJECT_ID = '55555555-5555-4555-8555-555555555555';
const ENDPOINT = `${SUPABASE_URL}/rest/v1/reports`;

async function renderReportForm() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });

  await render(
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={createI18n('en')}>
        <ReportForm reporterId={REPORTER_ID} subjectType="photo" subjectId={SUBJECT_ID} />
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

describe('ReportForm', () => {
  it('should_show_thanks_when_report_is_sent', async () => {
    server.use(http.post(ENDPOINT, () => new HttpResponse(null, { status: 201 })));
    await renderReportForm();

    await fireEvent.press(screen.getByRole('radio', { name: 'Spam' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Send report' }));

    expect(await screen.findByText('Thanks. We will review this.')).toBeTruthy();
  });

  it('should_say_already_reported_when_the_same_item_was_reported', async () => {
    server.use(http.post(ENDPOINT, () => HttpResponse.json({ code: '23505', message: 'dup' }, { status: 409 })));
    await renderReportForm();

    await fireEvent.press(screen.getByRole('button', { name: 'Send report' }));

    expect(await screen.findByText('You already reported this.')).toBeTruthy();
  });
});
