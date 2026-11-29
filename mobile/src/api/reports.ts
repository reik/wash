import { supabase } from './supabase';

export const REPORT_REASONS = ['sexual', 'violent', 'hateful', 'harassment', 'spam', 'other'] as const;
export const REPORT_SUBJECT_TYPES = ['photo', 'line', 'plant', 'profile'] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];
export type ReportSubjectType = (typeof REPORT_SUBJECT_TYPES)[number];

export interface FileReportInput {
  reporterId: string;
  subjectType: ReportSubjectType;
  subjectId: string;
  reason: ReportReason;
}

const UNIQUE_VIOLATION = '23505';

/**
 * Files a report about one item. Reasons are fixed options, so no free text is
 * sent. Reporting the same item twice is refused by the database.
 */
export async function fileReport({ reporterId, subjectType, subjectId, reason }: FileReportInput): Promise<void> {
  const { error } = await supabase.from('reports').insert({
    reporter_id: reporterId,
    subject_type: subjectType,
    subject_id: subjectId,
    reason,
  });

  if (error) {
    throw new Error(error.code === UNIQUE_VIOLATION ? 'report.alreadyReported' : 'report.failed');
  }
}
