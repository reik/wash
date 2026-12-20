import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useGardenLines, type AnswerNote } from '../../hooks/useDraftLines';
import { useGarden } from '../../hooks/useGarden';
import { DraftCard } from '../DraftCard/DraftCard';
import { PlantCard } from '../PlantCard/PlantCard';

const NOTE_MS = 3000;

export function GardenList() {
  const { t } = useTranslation();
  const garden = useGarden();
  const plants = garden.data ?? [];
  const lines = useGardenLines(plants.map((plant) => plant.plantId));
  const [note, setNote] = useState<AnswerNote | null>(null);

  useEffect(() => {
    if (note === null) {
      return undefined;
    }
    const timer = setTimeout(() => setNote(null), NOTE_MS);
    return () => clearTimeout(timer);
  }, [note]);

  if (garden.error) {
    return <Text style={styles.error}>{t('garden.failed')}</Text>;
  }

  if (garden.data !== undefined && garden.data.length === 0) {
    return <Text style={styles.empty}>{t('garden.empty')}</Text>;
  }

  return (
    <ScrollView contentContainerStyle={styles.list}>
      <Text style={styles.title}>{t('garden.title')}</Text>
      {note ? (
        <Text accessibilityLiveRegion="polite" style={styles.note}>
          {t(`draft.${note}`)}
        </Text>
      ) : null}
      {lines.error ? <Text style={styles.error}>{t(lines.error.message)}</Text> : null}
      <View style={styles.cards}>
        {lines.data?.drafts.map((draft) => (
          <DraftCard
            key={draft.id}
            draft={draft}
            plantName={plants.find((plant) => plant.plantId === draft.plantId)?.name ?? ''}
            onNote={setNote}
          />
        ))}
        {plants.map((plant) => (
          <PlantCard key={plant.plantId} plant={plant} said={lines.data?.said[plant.plantId]} />
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { padding: 24, gap: 16, backgroundColor: '#fffdf8', flexGrow: 1 },
  title: { fontSize: 24, fontWeight: '700', color: '#1f3d2b' },
  cards: { gap: 12 },
  note: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#e3f1e8',
    fontSize: 14,
    color: '#1f3d2b',
  },
  empty: { padding: 24, fontSize: 16, color: '#1f3d2b', textAlign: 'center' },
  error: { padding: 24, fontSize: 14, color: '#b00020', textAlign: 'center' },
});
