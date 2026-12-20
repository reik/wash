import { Redirect, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardAvoidingScreen } from '../../components/KeyboardAvoidingScreen';
import { EditLineForm } from '../../features/garden/components/EditLineForm/EditLineForm';

export default function EditLineRoute() {
  const { lineId, name, line } = useLocalSearchParams<{ lineId: string; name: string; line: string }>();

  // A reload or a stray link can arrive without a draft to edit.
  if (!lineId || !line) {
    return <Redirect href="/garden" />;
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingScreen>
        {/* Fills the shared screen, which would otherwise centre the form. */}
        <View style={styles.top}>
          <EditLineForm lineId={lineId} plantName={name} line={line} />
        </View>
      </KeyboardAvoidingScreen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fffdf8' },
  top: { flexGrow: 1, width: '100%' },
});
