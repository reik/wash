import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

interface TermsCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  onReadTerms: () => void;
  error?: string;
}

export function TermsCheckbox({ checked, onChange, onReadTerms, error }: TermsCheckboxProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={t('auth.acceptTerms')}
        accessibilityState={{ checked }}
        onPress={() => onChange(!checked)}
        style={styles.row}
      >
        <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={24} color={checked ? '#3b8660' : '#5d6b61'} />
        <Text style={styles.label}>{t('auth.acceptTerms')}</Text>
      </Pressable>
      <Pressable accessibilityRole="link" accessibilityLabel={t('auth.readTerms')} onPress={onReadTerms} hitSlop={8}>
        <Text style={styles.link}>{t('auth.readTerms')}</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 10 },
  label: { flexShrink: 1, fontSize: 15, color: '#1f3d2b' },
  link: { marginLeft: 34, fontSize: 14, color: '#3b8660', textDecorationLine: 'underline' },
  error: { marginTop: 6, fontSize: 13, color: '#b00020' },
});
