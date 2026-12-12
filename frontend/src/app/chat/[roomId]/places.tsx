import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Accuracy, getCurrentPositionAsync, requestForegroundPermissionsAsync } from 'expo-location';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { COLORS } from '../../../constants/theme';
import { ApiError } from '../../../services/api';
import { authErrorMessage } from '../../../services/auth-service';
import { getChatPlaces, submitChatLocation, type ChatPlaceRecommendations } from '../../../services/chat-service';

const DEFAULT_RADIUS_M = 1000;
const MAX_RADIUS_M = 3000;
const LOCATION_STATUS_POLL_MS = 3000;
const TRADE_PLACE_DEMO_MODE = true;
const DEMO_TRADE_PLACE = {
  name: '양벌리 마을회관',
  address: '경기 광주시 양촌안길 43-1',
};

export default function ChatPlacesScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  return <ChatPlaces key={roomId} roomId={Number(roomId)} />;
}

function ChatPlaces({ roomId }: { roomId: number }) {
  const validRoom = Number.isSafeInteger(roomId) && roomId > 0;
  const [result, setResult] = useState<ChatPlaceRecommendations>();
  const [loading, setLoading] = useState(validRoom);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string>();
  const [locationError, setLocationError] = useState<string>();
  const focused = useRef(false);
  const requestId = useRef(0);
  const locationPending = useRef(false);
  const showPlaces = TRADE_PLACE_DEMO_MODE
    ? Boolean(result?.mySubmitted && result.partnerSubmitted)
    : Boolean(result?.ready);

  const refresh = useCallback(async (showLoading = true) => {
    const id = ++requestId.current;
    if (showLoading) setLoading(true);
    setLoadError(undefined);
    try {
      let places = await getChatPlaces(roomId, DEFAULT_RADIUS_M);
      if (id !== requestId.current) return;
      if (!TRADE_PLACE_DEMO_MODE && places.ready && places.places.length === 0) {
        places = await getChatPlaces(roomId, MAX_RADIUS_M);
      }
      if (id === requestId.current) setResult(places);
    } catch (error) {
      if (id !== requestId.current) return;
      if (error instanceof ApiError && [401, 403, 404].includes(error.status ?? 0)) setResult(undefined);
      setLoadError(error instanceof ApiError && error.status === 401
        ? '로그인 후 거래 장소를 확인할 수 있어요.' : authErrorMessage(error));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [roomId]);

  useFocusEffect(useCallback(() => {
    if (!validRoom) return;
    focused.current = true;
    void refresh();
    return () => {
      focused.current = false;
      requestId.current++;
    };
  }, [refresh, validRoom]));

  useEffect(() => {
    if (!result?.mySubmitted || showPlaces || loading || submitting || loadError) return;
    const id = requestId.current;
    const timer = setTimeout(() => {
      if (focused.current && id === requestId.current && !locationPending.current) void refresh(false);
    }, LOCATION_STATUS_POLL_MS);
    return () => clearTimeout(timer);
  }, [loadError, loading, refresh, result, showPlaces, submitting]);

  const submitLocation = async () => {
    if (locationPending.current) return;
    locationPending.current = true;
    setSubmitting(true);
    setLocationError(undefined);
    try {
      const permission = await requestForegroundPermissionsAsync();
      if (!focused.current) return;
      if (!permission.granted) {
        setLocationError('기기 설정에서 위치 권한을 허용한 뒤 다시 시도해 주세요.');
        return;
      }
      const { coords } = await getCurrentPositionAsync({ accuracy: Accuracy.Balanced });
      if (!focused.current) return;
      await submitChatLocation(roomId, coords.latitude, coords.longitude);
      if (focused.current) await refresh();
    } catch (error) {
      if (focused.current) setLocationError(error instanceof ApiError ? authErrorMessage(error) :
        '현재 위치를 확인하지 못했어요. 기기의 위치 서비스가 켜져 있는지 확인해 주세요.');
    } finally {
      locationPending.current = false;
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="뒤로 가기" hitSlop={10} onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/chat');
        }}>
          <Ionicons name="arrow-back" size={23} color={COLORS.text} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.heading}>거래 장소 추천</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.note}>
          {TRADE_PLACE_DEMO_MODE
            ? '두 사람이 현재 위치를 각각 제출하면 시연용 거래 장소를 안내해요.'
            : '두 사람이 현재 위치를 각각 제출하면, 중간 지점 주변의 거래 장소를 추천해요.'}
        </Text>
        {!validRoom && <Text style={styles.note}>채팅방을 찾을 수 없어요.</Text>}
        {loading && !result && <ActivityIndicator color={COLORS.primary} accessibilityLabel="거래 장소 불러오는 중" />}
        {loadError && <Text accessibilityLiveRegion="polite" style={styles.note}>{loadError}</Text>}

        {result && (
          <>
            <View style={styles.statusCard}>
              <Text style={styles.status}>내 위치 {result.mySubmitted ? '제출 완료' : '제출 대기'}</Text>
              <Text style={styles.status}>상대 위치 {result.partnerSubmitted ? '제출 완료' : '제출 대기'}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityState={{ busy: submitting }} disabled={submitting || loading}
              style={[styles.submit, (submitting || loading) && styles.disabled]} onPress={submitLocation}>
              <Ionicons name="navigate-outline" size={17} color={COLORS.white} />
              <Text style={styles.submitLabel}>
                {submitting ? '위치 확인 중…' : result.mySubmitted ? '내 위치 다시 제출' : '내 위치 제출'}
              </Text>
            </Pressable>
            {locationError && <Text accessibilityLiveRegion="polite" style={styles.note}>{locationError}</Text>}
            {!showPlaces && result.mySubmitted && (
              <Text style={styles.note}>상대방이 위치를 제출하면 추천 장소가 자동으로 표시돼요.</Text>
            )}
            {showPlaces && (
              <View style={styles.results}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>추천 장소</Text>
                {TRADE_PLACE_DEMO_MODE ? (
                  <View style={styles.placeCard}>
                    <Ionicons name="location-outline" size={22} color={COLORS.primary} />
                    <View style={styles.placeContent}>
                      <Text style={styles.placeName}>{DEMO_TRADE_PLACE.name}</Text>
                      <Text style={styles.note}>{DEMO_TRADE_PLACE.address}</Text>
                      <Link style={styles.action} href={`https://map.kakao.com/link/search/${encodeURIComponent(DEMO_TRADE_PLACE.address)}`}>
                        지도에서 보기
                      </Link>
                    </View>
                  </View>
                ) : result.places.length > 0 ? result.places.map((place) => (
                  <View key={place.placeId} style={styles.placeCard}>
                    <Ionicons name={place.placeType === 'POLICE' ? 'shield-checkmark-outline' : 'videocam-outline'}
                      size={22} color={COLORS.primary} />
                    <View style={styles.placeContent}>
                      <Text style={styles.placeName}>{place.placeName}</Text>
                      {place.address && <Text style={styles.note}>{place.address}</Text>}
                      <Text style={styles.note}>{place.placeType === 'POLICE' ? '경찰관서' : 'CCTV 밀집 구역'} · 중간 지점에서 {Math.round(place.distanceM).toLocaleString('ko-KR')}m</Text>
                    </View>
                  </View>
                )) : (
                  <Text style={styles.note}>두 사람의 중간 지점에서 반경 {result.radiusM / 1000}km 안에 등록된 추천 장소가 없어요.</Text>
                )}
              </View>
            )}
          </>
        )}
        {(result || loadError) && (
          <Pressable accessibilityRole="button" disabled={loading || submitting} style={styles.secondary} onPress={() => void refresh()}>
            <Text style={styles.action}>{loading ? '불러오는 중…' : loadError ? '다시 시도' : '추천 새로고침'}</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18 },
  heading: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  content: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 24, gap: 14 },
  note: { color: COLORS.muted, fontSize: 13, lineHeight: 19 },
  statusCard: { padding: 14, gap: 6, borderRadius: 14, backgroundColor: COLORS.surface },
  status: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
  submit: {
    minHeight: 46, backgroundColor: COLORS.primary, borderRadius: 24,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
  },
  disabled: { opacity: 0.65 },
  submitLabel: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  results: { gap: 10, paddingTop: 4 },
  sectionTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  placeCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14, borderRadius: 14,
    backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border,
  },
  placeContent: { flex: 1, gap: 3 },
  placeName: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  action: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
});
