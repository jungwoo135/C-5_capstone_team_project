import { useCallback, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { File } from 'expo-file-system';
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync, UIImagePickerPreferredAssetRepresentationMode } from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { usePhotoSearchResult } from '../../components/photo-search-result-context';
import { COLORS } from '../../constants/theme';
import { ApiError } from '../../services/api';
import { getCurrentUser } from '../../services/auth-service';
import type { ImageFormSource } from '../../services/image-form-data';
import { getListingCategories } from '../../services/listing-service';
import { PHOTO_SEARCH_DEMO_MODE, searchItemsByPhoto } from '../../services/photo-search-service';

const palette = {
  background: '#FAF7F2',
  surface: '#F0EAE1',
  accent: '#71445F',
  accentLight: '#EEE2E8',
  border: '#E6DFD8',
  disabled: '#E5DFDF',
  disabledText: '#968C95',
};

const sources = [
  { key: 'photo', label: '사진' },
  { key: 'file', label: '파일' },
] as const;

export default function ImageSearchScreen() {
  const { setResult } = usePhotoSearchResult();
  const [source, setSource] = useState<(typeof sources)[number]['key']>('photo');
  const [photo, setPhoto] = useState<ImageFormSource>();
  const [failedUri, setFailedUri] = useState<string>();
  const [error, setError] = useState<string>();
  const [loginRequired, setLoginRequired] = useState(false);
  const [picking, setPicking] = useState(false);
  const [searching, setSearching] = useState(false);
  const nativePickerOpen = useRef(false);
  const selectionId = useRef(0);
  const searchPending = useRef(false);
  const focused = useRef(false);
  const isFile = source === 'file';
  const previewFailed = Boolean(photo && photo.uri === failedUri);
  const previewUri = previewFailed ? undefined : photo?.uri;
  const busy = picking || searching;
  const canSearch = Boolean(photo) && !busy;

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));

  const pickImage = async () => {
    if (nativePickerOpen.current || searchPending.current) return;
    const isWeb = Platform.OS === 'web';
    const requestId = ++selectionId.current;
    // Some browsers leave the picker promise unresolved when it is canceled.
    if (!isWeb) {
      nativePickerOpen.current = true;
      setPicking(true);
    }
    setError(undefined);
    setLoginRequired(false);

    try {
      let picked: ImageFormSource | undefined;
      if (isFile && !isWeb) {
        const result = await File.pickFileAsync({ mimeTypes: ['image/*'] });
        if (!result.canceled) picked = { uri: result.result.uri, file: result.result };
      } else {
        if (!isWeb) {
          const permission = await requestCameraPermissionsAsync();
          if (!permission.granted) {
            setError(permission.canAskAgain
              ? '사진을 촬영하려면 카메라 접근을 허용해 주세요.'
              : '기기 설정에서 카메라 접근을 허용해 주세요.');
            return;
          }
        }
        const result = await (isFile ? launchImageLibraryAsync : launchCameraAsync)({
          mediaTypes: ['images'],
          quality: 0.8,
          preferredAssetRepresentationMode: UIImagePickerPreferredAssetRepresentationMode.Compatible,
        });
        if (!result.canceled) picked = result.assets[0];
      }
      if (picked?.uri && requestId === selectionId.current) {
        setFailedUri(undefined);
        setPhoto(picked);
      }
    } catch {
      if (requestId === selectionId.current) {
        setError(isFile ? '사진 파일을 열지 못했어요. 다시 선택해 주세요.' : '카메라를 열지 못했어요. 다시 시도해 주세요.');
      }
    } finally {
      if (!isWeb) {
        nativePickerOpen.current = false;
        setPicking(false);
      }
    }
  };

  const runSearch = async () => {
    if (!canSearch || !photo || searchPending.current || nativePickerOpen.current) return;
    selectionId.current++;
    searchPending.current = true;
    setSearching(true);
    setError(undefined);
    setLoginRequired(false);
    try {
      const session = await getCurrentUser();
      if (!focused.current) return;
      if (!session?.user) throw new ApiError('로그인 후 이용 가능합니다.', 401);
      const result = PHOTO_SEARCH_DEMO_MODE
        ? { candidates: [], items: [] }
        : await searchItemsByPhoto(photo).catch(async (searchError: unknown) => {
          if (!(searchError instanceof ApiError && (searchError.status === 502 || searchError.status === 503)) || !focused.current) {
            throw searchError;
          }
          const candidates = await getListingCategories();
          if (!candidates.length) throw searchError;
          return { candidates, items: [] };
        });
      if (focused.current) {
        setResult({ ...result, photoUri: photo.uri });
        router.push('/image-search-results');
      }
    } catch (requestError) {
      if (!focused.current) return;
      const needsLogin = requestError instanceof ApiError && requestError.status === 401;
      setLoginRequired(needsLogin);
      setError(needsLogin ? '로그인 후 사진으로 검색할 수 있어요.' : requestError instanceof ApiError
        ? requestError.detail ?? requestError.message
        : '사진 검색에 실패했어요. 다시 시도해 주세요.');
    } finally {
      searchPending.current = false;
      setSearching(false);
    }
  };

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
        <Text accessibilityRole="header" style={styles.headerTitle}>사진으로 찾기</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text accessibilityRole="header" style={styles.title}>검색할 물건을 촬영해주세요</Text>
        <Text style={styles.subtitle}>물건이 잘 보이도록 화면 안에 담아주세요.</Text>

        <View style={[styles.preview, previewUri && styles.selectedPreview]}>
          {previewUri ? (
            <Image key={previewUri} source={{ uri: previewUri }} style={StyleSheet.absoluteFill} resizeMode="contain"
              accessibilityLabel="선택한 사진 미리보기" onError={() => setFailedUri(previewUri)} />
          ) : (
            <>
              <View style={styles.previewIcon}>
                <MaterialCommunityIcons name="image-plus-outline" size={32} color={palette.accent} />
              </View>
              <Text style={styles.emptyTitle}>{previewFailed ? '사진 미리보기를 표시할 수 없어요' : '아직 선택한 사진이 없어요'}</Text>
              <Text style={styles.emptyDescription}>
                {previewFailed ? '선택한 사진으로 검색하거나 다른 사진을 골라 주세요.' : '물건을 직접 촬영하거나\n파일에서 사진을 선택해주세요.'}
              </Text>
            </>
          )}
        </View>

        <Pressable disabled={busy} accessibilityRole="button" accessibilityState={{ busy: picking, disabled: busy }}
          style={styles.capture} onPress={pickImage}>
          <View style={styles.captureIcon}>
            <Ionicons name={isFile ? 'folder-open-outline' : 'camera-outline'} size={34} color={COLORS.white} />
          </View>
          <Text style={styles.captureLabel}>{isFile ? '파일 선택' : '사진 촬영'}</Text>
        </Pressable>

        <View style={styles.sources} accessibilityRole="tablist">
          {sources.map(({ key, label }) => {
            const selected = source === key;
            return (
              <Pressable key={key} accessibilityRole="tab" disabled={busy} accessibilityState={{ selected, disabled: busy }}
                style={[styles.source, key === 'photo' && styles.firstSource, selected && styles.selectedSource]}
                onPress={() => {
                  if (selected) return;
                  selectionId.current++;
                  setSource(key);
                  setError(undefined);
                  setLoginRequired(false);
                }}>
                {selected && <Ionicons name="checkmark" size={17} color={COLORS.text} />}
                <Text style={[styles.sourceLabel, selected && styles.activeLabel]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        {error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
        {loginRequired && (
          <Pressable accessibilityRole="button" onPress={() => router.push('/')} style={styles.login}>
            <Text style={styles.loginLabel}>로그인 화면으로 이동</Text>
          </Pressable>
        )}
      </ScrollView>
      <View style={styles.footer}>
        <Pressable disabled={!canSearch} accessibilityRole="button" accessibilityState={{ busy: searching, disabled: !canSearch }}
          style={[styles.searchButton, !canSearch && styles.disabledButton]} onPress={runSearch}>
          <Text style={[styles.searchLabel, !canSearch && styles.disabledLabel]}>{searching ? '사진 검색 중…' : '사진으로 검색'}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18 },
  headerTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 12 },
  title: { color: COLORS.text, fontSize: 24, fontWeight: '800' },
  subtitle: { color: COLORS.muted, fontSize: 13, marginTop: 8 },
  preview: {
    width: '100%', aspectRatio: 364 / 360, maxHeight: 360, minHeight: 225,
    marginTop: 20, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed',
    borderColor: palette.border, backgroundColor: palette.surface,
    alignItems: 'center', justifyContent: 'center', padding: 16,
  },
  selectedPreview: { borderStyle: 'solid', overflow: 'hidden' },
  previewIcon: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: palette.accentLight,
    alignItems: 'center', justifyContent: 'center',
  },
  emptyTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800', textAlign: 'center', marginTop: 14 },
  emptyDescription: { color: COLORS.muted, fontSize: 13, lineHeight: 21, textAlign: 'center', marginTop: 14 },
  capture: { alignSelf: 'center', alignItems: 'center', gap: 8, marginTop: 18 },
  captureIcon: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: palette.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  captureLabel: { color: palette.accent, fontSize: 12 },
  sources: {
    width: '100%', maxWidth: 240, minHeight: 40, marginTop: 10, alignSelf: 'center',
    flexDirection: 'row', borderWidth: 1, borderColor: COLORS.muted, borderRadius: 20, overflow: 'hidden',
  },
  source: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  firstSource: { borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: COLORS.muted },
  selectedSource: { backgroundColor: palette.accentLight },
  sourceLabel: { color: COLORS.text, fontSize: 14 },
  activeLabel: { color: palette.accent },
  error: { color: palette.accent, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 10 },
  login: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  loginLabel: { color: palette.accent, fontWeight: '800' },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16 },
  searchButton: {
    minHeight: 48, borderRadius: 24, backgroundColor: palette.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  disabledButton: { backgroundColor: palette.disabled },
  searchLabel: { color: COLORS.white, fontSize: 14, fontWeight: '800' },
  disabledLabel: { color: palette.disabledText },
});
