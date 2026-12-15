import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import Constants from 'expo-constants';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import ProfileAvatar from '../components/profile-avatar';
import ScreenHeader from '../components/screen-header';
import { COLORS } from '../constants/theme';
import { useRegistrationAccess } from '../hooks/use-registration-access';
import { authErrorMessage, logout } from '../services/auth-service';
import { getLocalAvatarUri, getLocalProfile, type LocalProfileEdits } from '../services/local-profile-service';

const appVersion = Constants.expoConfig?.version;

export default function SettingsScreen() {
  const { user } = useRegistrationAccess();
  const userId = user?.userId;
  const [localProfile, setLocalProfile] = useState<{ userId: number; edits: LocalProfileEdits }>();
  const [loggingOut, setLoggingOut] = useState(false);
  const logoutInProgress = useRef(false);

  useEffect(() => {
    if (userId === undefined) return;
    let active = true;
    void getLocalProfile(userId).then((edits) => {
      if (active) setLocalProfile({ userId, edits });
    }, () => undefined);
    return () => { active = false; };
  }, [userId]);

  const edits = userId === localProfile?.userId ? localProfile?.edits : undefined;
  const nickname = edits?.nickname ?? user?.nickname ?? (user === undefined ? '계정 확인 중…' : '게스트');
  const regionName = edits?.neighborhood?.regionName ?? user?.regionName;

  const signOut = async () => {
    if (!user || logoutInProgress.current) return;
    logoutInProgress.current = true;
    setLoggingOut(true);
    try {
      await logout();
      router.dismissAll();
      router.replace('/');
    } catch (error) {
      logoutInProgress.current = false;
      setLoggingOut(false);
      Alert.alert('로그아웃', authErrorMessage(error));
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: '설정' }} />
      <StatusBar style="dark" />
      <ScreenHeader title="설정" fallbackHref="/profile" />

      <ScrollView style={styles.body} contentContainerStyle={styles.content}>
        <View style={styles.accountCard}>
          <ProfileAvatar compact uri={user ? getLocalAvatarUri(user.userId, edits?.avatar) : undefined} />
          <View style={styles.accountCopy}>
            <Text style={styles.nickname}>{nickname}</Text>
            {regionName ? <Text style={styles.caption}>{regionName}</Text> : null}
          </View>
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>알림</Text>
          <SettingsRow label="채팅 · 거래 알림" notification />
          <SettingsRow label="관심 물건 소식" notification />
        </View>
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>개인정보 · 보안</Text>
          <SettingsRow label="개인정보 관리" />
          <SettingsRow label="차단한 이웃 관리" />
        </View>
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>계정</Text>
          <SettingsRow label="계정 · 인증 관리" />
          <SettingsRow label="내 동네 관리" value={regionName} />
        </View>
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>도움과 안내</Text>
          <SettingsRow label="이용약관" />
          <SettingsRow label="개인정보 처리방침" />
        </View>
        {appVersion ? <Text style={styles.caption}>신중 {appVersion}</Text> : null}
      </ScrollView>

      {user && (
        <View style={styles.footer}>
          <Pressable accessibilityRole="button" accessibilityState={{ busy: loggingOut, disabled: loggingOut }}
            disabled={loggingOut} style={styles.logout} onPress={signOut}>
            <Text style={styles.logoutLabel}>{loggingOut ? '로그아웃 중…' : '로그아웃'}</Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

function SettingsRow({ label, value, notification = false }: { label: string; value?: string; notification?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      {notification ? (
        <View style={styles.notification}>
          <View style={styles.dot} />
          <Text style={styles.notificationLabel}>미설정</Text>
        </View>
      ) : (
        <>
          {value ? <Text style={[styles.caption, styles.rowValue]} numberOfLines={1}>{value}</Text> : null}
          <Ionicons name="chevron-forward" size={16} color={COLORS.primary} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  body: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 16, gap: 12 },
  accountCard: {
    minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12,
    borderRadius: 13, backgroundColor: COLORS.surface,
  },
  accountCopy: { flex: 1, gap: 3 },
  nickname: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  caption: { color: COLORS.muted, fontSize: 11 },
  section: { paddingTop: 2 },
  sectionTitle: { color: COLORS.primary, fontSize: 12, fontWeight: '800', marginBottom: 2 },
  row: {
    minHeight: 51, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border,
  },
  rowLabel: { flex: 1, color: COLORS.text, fontSize: 14 },
  rowValue: { maxWidth: '40%' },
  notification: {
    minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12,
    borderRadius: 16, backgroundColor: COLORS.primaryLight,
  },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: COLORS.primary },
  notificationLabel: { color: COLORS.primary, fontSize: 11, fontWeight: '700' },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 },
  logout: {
    minHeight: 44, borderRadius: 24, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center',
  },
  logoutLabel: { color: COLORS.primary, fontSize: 14, fontWeight: '800' },
});
