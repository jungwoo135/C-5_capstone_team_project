import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import ProductCard from '../../components/ProductCard';
import ProfileIdentity from '../../components/profile-identity';
import { COLORS } from '../../constants/theme';
import { useRegistrationAccess } from '../../hooks/use-registration-access';
import { authErrorMessage } from '../../services/auth-service';
import { getSellerItems, type Item } from '../../services/item-service';
import { blockSeller, getSellerProfile } from '../../services/seller-service';

export default function SellerProfileRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sellerId = typeof id === 'string' && /^[1-9][0-9]*$/.test(id) ? id : '';
  return <SellerProfileScreen key={sellerId} sellerId={sellerId} />;
}

function SellerProfileScreen({ sellerId }: { sellerId: string }) {
  const { user } = useRegistrationAccess(Boolean(sellerId));
  const [seller, setSeller] = useState<Awaited<ReturnType<typeof getSellerProfile>> | 'error'>();
  const [items, setItems] = useState<Item[] | 'error'>();
  const [attempt, setAttempt] = useState(0);
  const [blockState, setBlockState] = useState<'idle' | 'pending' | 'blocked'>('idle');
  const blocking = useRef(false);
  const isFocused = useIsFocused();

  useEffect(() => {
    if (!sellerId || !isFocused) return;
    let active = true;

    void getSellerProfile(sellerId).then(
      (profile) => { if (active) setSeller(profile); },
      () => { if (active) setSeller('error'); }
    );
    return () => { active = false; };
  }, [sellerId, attempt, isFocused]);

  useEffect(() => {
    if (!sellerId || !isFocused) return;
    let active = true;
    void getSellerItems(sellerId).then(
      (products) => { if (active) setItems(products); },
      () => { if (active) setItems('error'); }
    );
    return () => { active = false; };
  }, [sellerId, attempt, isFocused]);

  const retry = () => {
    if (seller === 'error') setSeller(undefined);
    if (items === 'error') setItems(undefined);
    setAttempt((current) => current + 1);
  };

  const isOwnProfile = user != null && String(user.userId) === sellerId;
  const confirmBlock = () => {
    if (isOwnProfile || blockState !== 'idle') return;
    if (!user) {
      Alert.alert('로그인 후 이용 가능합니다');
      return;
    }
    Alert.alert('판매자 차단', '이 판매자를 차단할까요?', [
      { text: '취소', style: 'cancel' },
      {
        text: '차단',
        style: 'destructive',
        onPress: async () => {
          if (blocking.current) return;
          blocking.current = true;
          setBlockState('pending');
          try {
            await blockSeller(sellerId);
            setBlockState('blocked');
          } catch (error) {
            setBlockState('idle');
            Alert.alert('판매자 차단', authErrorMessage(error));
          } finally {
            blocking.current = false;
          }
        },
      },
    ]);
  };

  const profile = seller && seller !== 'error' ? seller : null;
  const products = profile && Array.isArray(items) ? items : [];

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="뒤로 가기" hitSlop={10}
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/home');
          }}>
          <Ionicons name="arrow-back" size={23} color={COLORS.text} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.heading}>판매자 프로필</Text>
      </View>
      <FlatList
        data={products}
        numColumns={2}
        keyExtractor={(item) => String(item.itemId)}
        renderItem={({ item }) => <ProductCard product={item} />}
        columnWrapperStyle={styles.productRow}
        contentContainerStyle={styles.content}
        ListHeaderComponent={profile ? (
          <>
            <ProfileIdentity nickname={profile.nickname} subtitle={profile.regionName} />
            {typeof profile.trustScore === 'number' && (
              <Text style={styles.trust}>신뢰 점수 {profile.trustScore}</Text>
            )}
            <View style={styles.accountCard}>
              <Text style={styles.actionText}>인증 상태</Text>
              <Text style={styles.muted}>본인·동네 인증 정보를 확인할 수 없어요.</Text>
            </View>
            {!isOwnProfile && (
              <Pressable style={styles.blockButton} accessibilityRole="button"
                disabled={user === undefined || blockState !== 'idle'} onPress={confirmBlock}>
                <Ionicons name="ban-outline" size={17} color={COLORS.primary} />
                <Text style={styles.actionText}>
                  {blockState === 'blocked' ? '차단됨' : blockState === 'pending' ? '차단 중…' : '판매자 차단'}
                </Text>
              </Pressable>
            )}
            <Text accessibilityRole="header" style={styles.sectionTitle}>판매 물품</Text>
          </>
        ) : undefined}
        ListEmptyComponent={
          !sellerId || seller === null ? <Text style={styles.muted}>판매자를 찾을 수 없어요.</Text> :
          seller === 'error' || (profile && items === 'error') ? (
            <View style={styles.emptyState}>
              <Text style={styles.muted}>
                {seller === 'error' ? '판매자 정보를 불러오지 못했어요.' : '판매 물품을 불러오지 못했어요.'}
              </Text>
              <Pressable accessibilityRole="button" onPress={retry}>
                <Text style={styles.actionText}>다시 시도</Text>
              </Pressable>
            </View>
          ) : !profile || items === undefined ? (
            <ActivityIndicator color={COLORS.primary} accessibilityLabel="판매자 정보 불러오는 중" />
          ) : <Text style={styles.muted}>등록한 판매 물품이 없어요.</Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF7F2' },
  header: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18 },
  heading: { color: COLORS.text, fontSize: 22, fontWeight: '800' },
  content: { paddingHorizontal: 24, paddingTop: 6, paddingBottom: 24 },
  trust: { color: COLORS.primary, fontSize: 13, fontWeight: '700', marginTop: 10 },
  accountCard: {
    padding: 13, gap: 8, marginTop: 12, backgroundColor: COLORS.surface, borderRadius: 13,
    borderWidth: 1, borderColor: COLORS.border,
  },
  muted: { color: COLORS.muted, fontSize: 13 },
  actionText: { color: COLORS.primary, fontSize: 13, fontWeight: '800' },
  blockButton: {
    minHeight: 40, flexDirection: 'row', gap: 6, marginTop: 8,
    alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface, borderRadius: 12,
  },
  sectionTitle: { color: COLORS.text, fontSize: 19, fontWeight: '800', marginTop: 18, marginBottom: 12 },
  productRow: { justifyContent: 'space-between', marginBottom: 16 },
  emptyState: { gap: 10 },
});
