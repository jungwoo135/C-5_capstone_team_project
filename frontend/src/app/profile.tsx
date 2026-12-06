import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import BottomNavigation from '../components/BottomNavigation';
import HomeMenu from '../components/home-menu';
import ProfileIdentity from '../components/profile-identity';
import { COLORS } from '../constants/theme';
import { useRegistrationAccess } from '../hooks/use-registration-access';
import { authErrorMessage, logout } from '../services/auth-service';
import { DEFAULT_PROFILE_BIO, getLocalAvatarUri, getLocalProfile, type LocalProfileEdits } from '../services/local-profile-service';
import { getMyProfile, getMyWishlistCount } from '../services/profile-service';

const trades = [
  { label: '판매 내역', icon: 'cube-outline', count: 'sales', href: '/sales-history' },
  { label: '구매 내역', icon: 'bag-handle-outline', count: 'purchases', href: undefined },
  { label: '관심 물건', icon: 'heart-outline', count: 'wishlist', href: '/wishlist' },
] as const;

interface ProfileDetails {
  userId: number;
  attempt: number;
  profile?: Awaited<ReturnType<typeof getMyProfile>>;
  wishlistCount?: number;
  failed: boolean;
}

function goToLogin() {
  router.dismissAll();
  router.replace('/');
}

export default function ProfileScreen() {
  const { user, openRegistration } = useRegistrationAccess();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [details, setDetails] = useState<ProfileDetails>();
  const [localProfile, setLocalProfile] = useState<{ userId: number; edits: LocalProfileEdits }>();
  const [attempt, setAttempt] = useState(0);
  const userId = user?.userId;

  useFocusEffect(useCallback(() => {
    if (userId === undefined) return;
    let active = true;
    void getLocalProfile(userId).then((edits) => {
      if (active) setLocalProfile({ userId, edits });
    }, () => undefined);
    void Promise.allSettled([getMyProfile(), getMyWishlistCount()]).then(([profile, wishlist]) => {
      if (!active) return;
      setDetails((previous) => ({
        ...(previous?.userId === userId ? previous : undefined),
        userId,
        attempt,
        ...(profile.status === 'fulfilled' ? { profile: profile.value } : {}),
        ...(wishlist.status === 'fulfilled' ? { wishlistCount: wishlist.value } : {}),
        failed: profile.status === 'rejected' || wishlist.status === 'rejected',
      }));
    });
    return () => { active = false; };
  }, [userId, attempt]));

  const currentDetails = user && details?.userId === user.userId ? details : undefined;
  const counts = {
    sales: currentDetails?.profile?.itemCount,
    purchases: currentDetails?.profile?.purchaseCount,
    wishlist: currentDetails?.wishlistCount,
  };
  const edits = user && localProfile?.userId === user.userId ? localProfile.edits : undefined;
  const regionName = user ? edits?.neighborhood?.regionName ?? currentDetails?.profile?.regionName ?? user.regionName : undefined;
  const bio = edits?.bio ?? DEFAULT_PROFILE_BIO;

  const signOut = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      goToLogin();
    } catch (error) {
      Alert.alert('로그아웃', authErrorMessage(error));
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="메뉴 열기" hitSlop={10}
          onPress={() => setMenuOpen(true)}>
          <Ionicons name="menu" size={25} color={COLORS.text} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.heading}>프로필</Text>
        <Pressable disabled accessibilityRole="button" style={styles.settings}>
          <Text style={styles.actionText}>설정</Text>
        </Pressable>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={styles.content}>
        {user === undefined ? (
          <View style={styles.accountCard}><Text style={styles.muted}>로그인 상태 확인 중…</Text></View>
        ) : user ? (
          <>
            <ProfileIdentity nickname={edits?.nickname ?? user.nickname} subtitle={user.email}
              imageUri={getLocalAvatarUri(user.userId, edits?.avatar)} />
            {bio ? <Text style={styles.intro}>{bio}</Text> : null}
            <View style={styles.accountCard}>
              <Text style={styles.actionText}>인증 상태</Text>
            </View>
            <View style={styles.actions}>
              <Pressable disabled={loggingOut} accessibilityRole="button" style={styles.secondaryButton}
                onPress={() => router.push('/profile-edit')}>
                <Text style={styles.actionText}>프로필 수정</Text>
              </Pressable>
              <Pressable disabled={loggingOut} accessibilityRole="button" style={styles.secondaryButton}
                onPress={signOut}>
                <Text style={styles.actionText}>{loggingOut ? '로그아웃 중…' : '로그아웃'}</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <View style={styles.accountCard}>
            <Text style={styles.guestTitle}>로그인하고 신중을 시작해요</Text>
            <Text style={styles.muted}>로그인하면 내 프로필과 거래 내역을 이용할 수 있어요.</Text>
            <Pressable accessibilityRole="button" style={styles.loginButton} onPress={goToLogin}>
              <Text style={styles.loginLabel}>로그인 화면으로 이동</Text>
            </Pressable>
          </View>
        )}

        <Text accessibilityRole="header" style={styles.sectionTitle}>나의 거래</Text>
        <View style={styles.tradeCards}>
          {trades.map(({ label, icon, count, href }) => (
            <Pressable key={label} style={styles.tradeCard}
              accessibilityRole="button" disabled={!user || !href}
              onPress={href ? () => router.push(href) : undefined}>
              <View style={styles.tradeCardHeader}>
                <Ionicons name={icon} size={24} color={COLORS.primary} />
                {counts[count] !== undefined && (
                  <Text style={styles.tradeCount}>{counts[count].toLocaleString('ko-KR')}</Text>
                )}
              </View>
              <Text style={styles.tradeLabel}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {currentDetails?.failed && currentDetails.attempt === attempt && (
          <Pressable accessibilityRole="button" style={styles.retry}
            onPress={() => setAttempt((current) => current + 1)}>
            <Text style={styles.actionText}>프로필 정보 다시 불러오기</Text>
          </Pressable>
        )}
        <Text accessibilityRole="header" style={styles.sectionTitle}>나의 동네</Text>
        <ProfileRow label="내 동네 관리" icon="location-outline" value={regionName} />
        <ProfileRow label="받은 거래 후기" icon="chatbox-outline" last />

        <Text accessibilityRole="header" style={styles.sectionTitle}>도움과 소식</Text>
        <ProfileRow label="공지사항" icon="megaphone-outline" />
        <ProfileRow label="자주 묻는 질문 · 문의하기" icon="help-circle-outline" last />
      </ScrollView>
      <BottomNavigation activeTab="profile" onRegister={openRegistration} />
      {menuOpen && (
        <HomeMenu onClose={() => setMenuOpen(false)} onPhotoSearch={() => {
          setMenuOpen(false);
          router.push('/image-search');
        }} />
      )}
    </SafeAreaView>
  );
}

function ProfileRow({ label, icon, value, last = false }: {
  label: string;
  icon: 'location-outline' | 'chatbox-outline' | 'megaphone-outline' | 'help-circle-outline';
  value?: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, !last && styles.divider]}>
      <Ionicons name={icon} size={21} color={COLORS.primary} />
      <Text style={styles.rowLabel}>{label}</Text>
      {value ? <Text style={styles.rowValue} numberOfLines={1}>{value}</Text> : null}
      <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF7F2' },
  header: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18 },
  heading: { color: COLORS.text, fontSize: 26, fontWeight: '800', flex: 1 },
  settings: {
    minHeight: 40, paddingHorizontal: 18, borderRadius: 13, backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  body: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 6, paddingBottom: 24 },
  intro: { color: COLORS.muted, fontSize: 12, marginTop: 8, marginBottom: 8 },
  muted: { color: COLORS.muted, fontSize: 13 },
  accountCard: {
    padding: 13, gap: 8, backgroundColor: COLORS.surface, borderRadius: 13,
    borderWidth: 1, borderColor: COLORS.border,
  },
  guestTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  loginButton: {
    minHeight: 40, marginTop: 4, alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.primary, borderRadius: 12,
  },
  loginLabel: { color: COLORS.white, fontSize: 14, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  secondaryButton: {
    minHeight: 40, flex: 1, backgroundColor: COLORS.surface, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  actionText: { color: COLORS.primary, fontSize: 13, fontWeight: '800' },
  sectionTitle: { color: COLORS.text, fontSize: 19, fontWeight: '800', marginTop: 16, marginBottom: 9 },
  tradeCards: { flexDirection: 'row', gap: 9 },
  tradeCard: { flex: 1, minHeight: 104, gap: 10, padding: 12, borderRadius: 13, backgroundColor: COLORS.surface },
  tradeCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 4 },
  tradeCount: { color: COLORS.primary, fontSize: 21, fontWeight: '800', flexShrink: 1 },
  tradeLabel: { color: COLORS.text, fontSize: 14, fontWeight: '800' },
  retry: { alignSelf: 'flex-start', paddingVertical: 10 },
  row: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowLabel: { color: COLORS.text, fontSize: 14, fontWeight: '600', flex: 1 },
  rowValue: { color: COLORS.muted, fontSize: 12, maxWidth: '50%' },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
});
