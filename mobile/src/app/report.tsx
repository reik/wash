import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { queryKeys } from '../api/queryKeys';
import { getSessionUserId } from '../api/session';
import { REPORT_SUBJECT_TYPES, type ReportSubjectType } from '../api/reports';
import { ReportForm } from '../features/safety';

function isSubjectType(value: string | undefined): value is ReportSubjectType {
  return value !== undefined && (REPORT_SUBJECT_TYPES as readonly string[]).includes(value);
}

export default function ReportRoute() {
  const { t } = useTranslation();
  const { subjectType, subjectId } = useLocalSearchParams<{ subjectType: string; subjectId: string }>();
  const { data: reporterId } = useQuery({
    queryKey: queryKeys.sessionUserId,
    queryFn: getSessionUserId,
  });

  if (!isSubjectType(subjectType)) {
    return (
      <View style={styles.container}>
        <Text style={styles.notice}>{t('report.failed')}</Text>
      </View>
    );
  }

  if (!reporterId) {
    return (
      <View style={styles.container}>
        <Text style={styles.notice}>{t('auth.required')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ReportForm reporterId={reporterId} subjectType={subjectType} subjectId={subjectId} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: '#fffdf8',
    padding: 24,
  },
  notice: { fontSize: 16, color: '#1f3d2b', textAlign: 'center' },
});
