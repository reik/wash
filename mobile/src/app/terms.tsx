import { router, useCanGoBack } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

export default function TermsRoute() {
  const { t } = useTranslation();
  const canGoBack = useCanGoBack();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}>
      {canGoBack ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t('terms.back')} onPress={() => router.back()} style={styles.back}>
          <Text style={styles.backLabel}>{t('terms.back')}</Text>
        </Pressable>
      ) : null}
      <Text accessibilityRole="header" style={styles.title}>
        {t('terms.title')}
      </Text>
      <Text style={styles.body}>{t('terms.placeholder')}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fffdf8' },
  content: { paddingHorizontal: 24, paddingBottom: 24 },
  back: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  backLabel: { fontSize: 16, color: '#3b8660', fontWeight: '600' },
  title: { marginVertical: 16, fontSize: 24, fontWeight: '700', color: '#1f3d2b' },
  body: { fontSize: 16, lineHeight: 24, color: '#1f3d2b' },
});
