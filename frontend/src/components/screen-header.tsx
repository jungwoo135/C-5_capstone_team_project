import type { ReactNode } from 'react';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { COLORS } from '../constants/theme';

export default function ScreenHeader({ title, fallbackHref, trailing }: {
  title: string;
  fallbackHref: Href;
  trailing?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="뒤로 가기" hitSlop={10}
        onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace(fallbackHref);
        }}>
        <Ionicons name="arrow-back" size={23} color={COLORS.text} />
      </Pressable>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18 },
  title: { flexShrink: 1, color: COLORS.text, fontSize: 20, fontWeight: '800' },
  trailing: { marginLeft: 'auto' },
});
