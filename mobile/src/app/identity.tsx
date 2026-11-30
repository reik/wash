import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { IdentityCorrectionForm } from '../features/identity';

export default function IdentityRoute() {
  const { plantId } = useLocalSearchParams<{ plantId: string }>();

  return (
    <View style={styles.container}>
      <IdentityCorrectionForm plantId={plantId} />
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
});
