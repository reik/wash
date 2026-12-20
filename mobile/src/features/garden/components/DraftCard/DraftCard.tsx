import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { WaitingDraft } from '../../../../api/lines';
import { useAnswerDraft, type AnswerNote } from '../../hooks/useDraftLines';

interface DraftCardProps {
  draft: WaitingDraft;
  plantName: string;
  onNote: (note: AnswerNote) => void;
}

export function DraftCard({ draft, plantName, onNote }: DraftCardProps) {
  const { t } = useTranslation();
  const answer = useAnswerDraft(onNote);
  const respond = (action: 'send' | 'keep_quiet') => answer.mutate({ lineId: draft.id, action });

  return (
    <View style={styles.card}>
      <Text style={styles.meta}>{t('draft.wantsToSay', { name: plantName })}</Text>
      <Text style={styles.line}>{t('draft.quoted', { line: draft.body })}</Text>
      {draft.eventType ? (
        <Text style={styles.meta}>{t('draft.because', { event: t(`garden.eventTypes.${draft.eventType}`) })}</Text>
      ) : null}
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          disabled={answer.isPending}
          onPress={() => respond('send')}
          style={[styles.send, answer.isPending && styles.pending]}
        >
          <Text style={styles.sendLabel}>{t('draft.send')}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={answer.isPending}
          onPress={() => respond('keep_quiet')}
          style={[styles.quiet, answer.isPending && styles.pending]}
        >
          <Text style={styles.quietLabel}>{t('draft.keepQuiet')}</Text>
        </Pressable>
      </View>
      {answer.error && answer.error.message !== 'draft.closed' ? (
        <Text style={styles.error}>{t(answer.error.message)}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#3b8660',
    backgroundColor: '#ffffff',
    gap: 8,
  },
  meta: { fontSize: 14, color: '#5d6b61' },
  line: { fontSize: 18, lineHeight: 26, color: '#1f3d2b' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 4 },
  send: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: '#3b8660',
  },
  sendLabel: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  quiet: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  quietLabel: { color: '#3b8660', fontSize: 16, fontWeight: '600' },
  pending: { opacity: 0.5 },
  error: { fontSize: 14, color: '#b00020' },
});
