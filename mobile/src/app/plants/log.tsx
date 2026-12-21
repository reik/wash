import { Link, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { CareLogForm } from '../../features/care-log/components/CareLogForm/CareLogForm';

export default function CareLogRoute() {
  const { t } = useTranslation();
  const { plantId, name } = useLocalSearchParams<{ plantId: string; name?: string }>();

  return (
    <SafeAreaView style={styles.container}>
      {/* dismissTo returns to the garden already open; a plain link would stack a second one. */}
      <Link href="/garden" dismissTo asChild>
        <Pressable accessibilityRole="link" style={styles.back}>
          <Text style={styles.backLabel}>{t('terms.back')}</Text>
        </Pressable>
      </Link>
      {name ? (
        <Text accessibilityRole="header" style={styles.title}>
          {t('garden.logEventFor', { name })}
        </Text>
      ) : null}
      <CareLogForm plantId={plantId} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fffdf8',
    padding: 24,
  },
  back: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  backLabel: { fontSize: 16, color: '#3b8660', fontWeight: '600' },
  title: { marginVertical: 16, fontSize: 24, fontWeight: '700', color: '#1f3d2b' },
});
