import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

interface AuthSwitchLinkProps {
  href: '/sign-in' | '/sign-up';
  label: string;
}

/** Moves between sign-in and sign-up without stacking one on the other. */
export function AuthSwitchLink({ href, label }: AuthSwitchLinkProps) {
  return (
    <Link href={href} replace asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={label} style={styles.pressable}>
        <Text style={styles.label}>{label}</Text>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  pressable: { alignItems: 'center', justifyContent: 'center', minHeight: 44, marginTop: 12 },
  label: { fontSize: 15, color: '#3b8660', fontWeight: '600' },
});
