import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../constants/theme';

export default function ProfileAvatar({ uri, large = false }: { uri?: string; large?: boolean }) {
  const [failedUri, setFailedUri] = useState<string>();

  return (
    <View style={[styles.avatar, large && styles.largeAvatar]}>
      {uri && uri !== failedUri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover"
          accessibilityLabel="프로필 사진" onError={() => setFailedUri(uri)} />
      ) : <Text style={[styles.label, large && styles.largeLabel]}>신중</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: 76, height: 76, borderRadius: 38, backgroundColor: COLORS.primaryLight,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  largeAvatar: { width: 88, height: 88, borderRadius: 44 },
  label: { color: COLORS.primary, fontSize: 28, fontWeight: '800' },
  largeLabel: { fontSize: 34 },
});
