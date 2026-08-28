import { StyleSheet, Text, View } from 'react-native';

import './global.css';

export default function App() {
  return (
    <View style={styles.container}>
      <Text>Registered styles: {String(globalThis.__REGISTERED_STYLES__)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
