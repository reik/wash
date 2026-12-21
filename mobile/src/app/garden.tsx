import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GardenList } from '../features/garden/components/GardenList/GardenList';

export default function GardenRoute() {
  return (
    <SafeAreaView style={styles.screen}>
      <GardenList />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fffdf8' },
});
