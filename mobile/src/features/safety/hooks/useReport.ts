import { useMutation } from '@tanstack/react-query';

import { fileReport, type FileReportInput } from '../../../api/reports';

export function useReport() {
  return useMutation({
    mutationFn: (input: FileReportInput) => fileReport(input),
  });
}
