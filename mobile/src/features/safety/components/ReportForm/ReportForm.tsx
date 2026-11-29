import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { OptionChips } from '../../../../components/OptionChips';
import { REPORT_REASONS, type ReportReason, type ReportSubjectType } from '../../../../api/reports';
import { useReport } from '../../hooks/useReport';

interface ReportFormProps {
  reporterId: string;
  subjectType: ReportSubjectType;
  subjectId: string;
}

export function ReportForm({ reporterId, subjectType, subjectId }: ReportFormProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<ReportReason>('spam');
  const report = useReport();
  const options = REPORT_REASONS.map((value) => ({ value, label: t(`report.reasons.${value}`) }));

  return (
    <View style={styles.container}>
      <OptionChips label={t('report.title')} value={reason} onChange={setReason} options={options} />
      <Pressable
        accessibilityRole="button"
        onPress={() => report.mutate({ reporterId, subjectType, subjectId, reason })}
        style={styles.button}
      >
        <Text style={styles.buttonLabel}>{t('report.submit')}</Text>
      </Pressable>
      {report.isSuccess ? <Text style={styles.status}>{t('report.thanks')}</Text> : null}
      {report.error ? <Text style={styles.error}>{t(`report.${errorKey(report.error.message)}`)}</Text> : null}
    </View>
  );
}

function errorKey(message: string): 'alreadyReported' | 'failed' {
  return message === 'report.alreadyReported' ? 'alreadyReported' : 'failed';
}

const styles = StyleSheet.create({
  container: { width: '100%' },
  button: {
    alignItems: 'center',
    minHeight: 48,
    backgroundColor: '#3b8660',
    borderRadius: 12,
    paddingVertical: 12,
  },
  buttonLabel: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  status: { marginTop: 12, fontSize: 14, color: '#1f3d2b', textAlign: 'center' },
  error: { marginTop: 12, fontSize: 14, color: '#b00020', textAlign: 'center' },
});
