import { http, HttpResponse } from 'msw';

import { server } from '../test/server';
import { SUPABASE_URL } from './config';
import { fileReport } from './reports';

const ENDPOINT = `${SUPABASE_URL}/rest/v1/reports`;
const SUBJECT_ID = '55555555-5555-4555-8555-555555555555';
const REPORTER_ID = '22222222-2222-4222-8222-222222222222';

describe('fileReport', () => {
  it('should_send_reporter_subject_and_reason_when_filing', async () => {
    let sentBody: unknown = null;
    server.use(
      http.post(ENDPOINT, async ({ request }) => {
        sentBody = await request.json();
        return new HttpResponse(null, { status: 201 });
      }),
    );

    await fileReport({ reporterId: REPORTER_ID, subjectType: 'photo', subjectId: SUBJECT_ID, reason: 'spam' });

    expect(sentBody).toEqual({
      reporter_id: REPORTER_ID,
      subject_type: 'photo',
      subject_id: SUBJECT_ID,
      reason: 'spam',
    });
  });

  it('should_throw_already_reported_when_the_same_item_is_reported_twice', async () => {
    server.use(
      http.post(ENDPOINT, () =>
        HttpResponse.json({ code: '23505', message: 'duplicate key' }, { status: 409 }),
      ),
    );

    await expect(
      fileReport({ reporterId: REPORTER_ID, subjectType: 'photo', subjectId: SUBJECT_ID, reason: 'spam' }),
    ).rejects.toThrow('report.alreadyReported');
  });

  it('should_throw_failed_when_the_database_rejects_the_report', async () => {
    server.use(http.post(ENDPOINT, () => HttpResponse.json({ message: 'denied' }, { status: 403 })));

    await expect(
      fileReport({ reporterId: REPORTER_ID, subjectType: 'line', subjectId: SUBJECT_ID, reason: 'other' }),
    ).rejects.toThrow('report.failed');
  });
});
