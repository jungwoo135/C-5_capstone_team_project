
import React from 'react';
import {
  Pressable,
  View,
  Text,
  StyleSheet,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';

import { COLORS } from '../constants/theme';

interface TabItemProps {
  label: string;
  icon: 'home-outline' | 'chatbubble-outline' | 'location-outline' | 'person-outline';
  active?: boolean;
  onPress?: () => void;
}

function TabItem({
  label,
  icon,
  active = false,
  onPress,
}: TabItemProps) {
  return (
    <Pressable style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: active }}
      disabled={!onPress} onPress={onPress}>
      <View
        style={[
          styles.iconContainer,
          active && styles.activeIconContainer,
        ]}
      >
        <Ionicons
          name={active && icon === 'home-outline' ? 'home' : icon}
          size={25}
          color={COLORS.text}
        />
      </View>

      <Text
        style={[
          styles.label,
          active && styles.activeLabel,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export default function BottomNavigation({ onRegister, activeTab = 'home' }: {
  onRegister: () => void;
  activeTab?: 'home' | 'chat' | 'profile';
}) {
  return (
    <View style={styles.container}>
      <TabItem
        label="홈"
        icon="home-outline"
        active={activeTab === 'home'}
        onPress={() => router.navigate('/home')}
      />
      <TabItem
        label="채팅"
        icon="chatbubble-outline"
        active={activeTab === 'chat'}
        onPress={() => router.navigate('/chat')}
      />
      <View style={styles.registerSlot}>
        <Pressable accessibilityRole="button" accessibilityLabel="물건 등록"
          onPress={onRegister} style={styles.registerButton}>
          <Ionicons name="add" size={28} color={COLORS.white} />
        </Pressable>
      </View>
      <TabItem
        label="내 주변"
        icon="location-outline"
      />
      <TabItem
        label="프로필"
        icon="person-outline"
        active={activeTab === 'profile'}
        onPress={() => router.navigate('/profile')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 6,
    paddingBottom: 4,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  registerSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  registerButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
  },
  iconContainer: {
    width: 56,
    height: 34,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeIconContainer: {
    backgroundColor: COLORS.primaryLight,
  },
  label: {
    fontSize: 12,
    color: COLORS.muted,
  },
  activeLabel: {
    color: COLORS.primary,
    fontWeight: '600',
  },
});
