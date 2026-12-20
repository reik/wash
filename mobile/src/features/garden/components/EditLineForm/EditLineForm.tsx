import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useAnswerDraft } from '../../hooks/useDraftLines';

// respond-line's cap (supabase/functions/respond-line/handler.ts).
const MAX_LENGTH = 120;

interface EditLineFormProps {
  lineId: string;
  plantName: string;
  /** The waiting draft, to start from. */
  line: string;
}

function leave() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/garden');
  }
}

export function EditLineForm({ lineId, plantName, line }: EditLineFormProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(line);
  const answer = useAnswerDraft();
  const body = text.trim();
  // Code points, as the server counts. TextInput's maxLength counts UTF-16
  // units and would cut an emoji line short.
  const length = [...body].length;
  const tooLong = length > MAX_LENGTH;
  const blocked = answer.isPending || tooLong || body === '';

  const change = (next: string) => {
    setText(next);
    answer.reset();
  };
  // Passed to mutate, not to the hook, so that leaving by Cancel while the
  // answer is on its way does not go back a second time.
  const send = () =>
    answer.mutate(
      { lineId, action: 'edit', body },
      {
        onSuccess: leave,
        onError: (error) => {
          if (error.message === 'draft.closed') {
            leave();
          }
        },
      },
    );

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        {t('draft.editTitle', { name: plantName })}
      </Text>
      <Text style={styles.label}>{t('draft.lineLabel')}</Text>
      <TextInput
        accessibilityLabel={t('draft.lineLabel')}
        multiline
        // The words sent are the words on screen when Send was pressed.
        editable={!answer.isPending}
        onChangeText={change}
        style={styles.field}
        value={text}
      />
      <Text style={[styles.count, tooLong && styles.over]}>{`${length} / ${MAX_LENGTH}`}</Text>
      <Text style={styles.hint}>{t('draft.hint')}</Text>
      {answer.error && answer.error.message !== 'draft.closed' ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {t(answer.error.message)}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        disabled={blocked}
        onPress={send}
        style={[styles.send, blocked && styles.blocked]}
      >
        <Text style={styles.sendLabel}>{t('draft.send')}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={leave} style={styles.cancel}>
        <Text style={styles.cancelLabel}>{t('draft.cancel')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' },
  title: { marginBottom: 20, fontSize: 24, fontWeight: '700', color: '#1f3d2b' },
  label: { marginBottom: 8, fontSize: 14, fontWeight: '600', color: '#1f3d2b' },
  field: {
    minHeight: 96,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#3b8660',
    backgroundColor: '#ffffff',
    fontSize: 18,
    lineHeight: 26,
    color: '#1f3d2b',
    textAlignVertical: 'top',
  },
  count: { marginTop: 6, textAlign: 'right', fontSize: 12, color: '#5d6b61' },
  over: { color: '#b00020' },
  hint: { marginBottom: 20, fontSize: 14, color: '#5d6b61' },
  error: { marginBottom: 12, fontSize: 14, color: '#b00020', textAlign: 'center' },
  send: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#3b8660',
  },
  blocked: { opacity: 0.5 },
  sendLabel: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  cancel: { alignItems: 'center', justifyContent: 'center', minHeight: 44, marginTop: 8 },
  cancelLabel: { color: '#3b8660', fontSize: 16, fontWeight: '600' },
});
