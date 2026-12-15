import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../constants/theme';

export default function ProfileAvatar({ uri, large = false, compact = false }: {
  uri?: string;
  large?: boolean;
  compact?: boolean;
}) {
  const [failedUri, setFailedUri] = useState<string>();

  return (
    <View style={[styles.avatar, large && styles.largeAvatar, compact && styles.compactAvatar]}>
      {uri && uri !== failedUri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover"
          accessibilityLabel="프로필 사진" onError={() => setFailedUri(uri)} />
      ) : (
        <Text maxFontSizeMultiplier={compact ? 1.1 : undefined}
          style={[styles.label, large && styles.largeLabel, compact && styles.compactLabel]}>신중</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: 76, height: 76, borderRadius: 38, backgroundColor: COLORS.primaryLight,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  largeAvatar: { width: 88, height: 88, borderRadius: 44 },
  compactAvatar: { width: 40, height: 40, borderRadius: 20 },
  label: { color: COLORS.primary, fontSize: 28, fontWeight: '800' },
  largeLabel: { fontSize: 34 },
  compactLabel: { fontSize: 18 },
});
