import { Controller } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { PLANT_CATEGORIES } from '../../../../api/identity';
import { OptionChips } from '../../../../components/OptionChips';
import { TextField } from '../../../../components/TextField';
import { useCorrectIdentityForm } from '../../hooks/useCorrectIdentityForm';

interface IdentityCorrectionFormProps {
  plantId: string;
}

export function IdentityCorrectionForm({ plantId }: IdentityCorrectionFormProps) {
  const { t } = useTranslation();
  const { form, submit, correct } = useCorrectIdentityForm(plantId);
  const { control, formState } = form;
  const categoryOptions = PLANT_CATEGORIES.map((value) => ({ value, label: t(`identity.categories.${value}`) }));

  return (
    <View style={styles.container}>
      <Controller
        control={control}
        name="commonName"
        render={({ field }) => (
          <TextField
            label={t('identity.commonName')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={formState.errors.commonName ? t(formState.errors.commonName.message ?? '') : undefined}
          />
        )}
      />
      <Controller
        control={control}
        name="family"
        render={({ field }) => (
          <TextField label={t('identity.family')} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} />
        )}
      />
      <Controller
        control={control}
        name="category"
        render={({ field }) => (
          <OptionChips label={t('identity.category')} value={field.value} onChange={field.onChange} options={categoryOptions} />
        )}
      />
      <Pressable accessibilityRole="button" onPress={() => void submit()} style={styles.button}>
        <Text style={styles.buttonLabel}>{t('identity.save')}</Text>
      </Pressable>
      {correct.isSuccess ? <Text style={styles.status}>{t('identity.saved')}</Text> : null}
      {correct.error ? <Text style={styles.error}>{t('identity.failed')}</Text> : null}
    </View>
  );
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
