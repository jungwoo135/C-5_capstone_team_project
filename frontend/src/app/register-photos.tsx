import { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useListingPhotos } from '../components/listing-photos';
import ProductImage from '../components/product-image';
import { COLORS } from '../constants/theme';
import { authErrorMessage } from '../services/auth-service';
import { classifyListingImage, uploadListingImage } from '../services/listing-service';

const palette = {
  background: '#FAF7F2',
  surface: '#F0EAE1',
  accent: '#71445F',
  disabled: '#E5E1DC',
  disabledText: '#969393',
};

const photoKey = (photo: ImagePicker.ImagePickerAsset) => photo.assetId ?? photo.uri;

function goBackToListing() {
  if (router.canGoBack()) router.back();
  else router.replace('/register');
}

export default function RegisterPhotosScreen() {
  const { photos, setPhotos, analysis, setAnalysis } = useListingPhotos();
  const [picking, setPicking] = useState(false);
  const [processing, setProcessing] = useState<'uploading' | 'classifying'>();
  const focused = useRef(false);
  const finishing = useRef(false);
  const busy = picking || Boolean(processing);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));

  const addPhotos = async () => {
    if (busy) return;
    setPicking(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.8,
        preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      });
      if (result.canceled || !focused.current) return;
      setPhotos((current) => {
        const keys = new Set(current.map(photoKey));
        const additions = result.assets.filter((asset) => {
          const key = photoKey(asset);
          if (keys.has(key)) return false;
          keys.add(key);
          return true;
        });
        return [...current, ...additions];
      });
    } catch {
      Alert.alert('사진 추가', '사진을 불러오지 못했어요. 다시 시도해 주세요.');
    } finally {
      setPicking(false);
    }
  };

  const finishPhotos = async () => {
    const photo = photos[0];
    if (!photo || busy || finishing.current) return;
    finishing.current = true;
    const cached = analysis?.photoUri === photo.uri ? analysis : undefined;
    try {
      if (cached?.recommendation) {
        goBackToListing();
        return;
      }
      setProcessing(cached ? 'classifying' : 'uploading');
      const uploaded = cached?.uploaded ?? await uploadListingImage(photo);
      if (!focused.current) return;

      setAnalysis({ photoUri: photo.uri, uploaded });
      setProcessing('classifying');
      const recommendation = await classifyListingImage(uploaded.fileName).catch(() => null);
      if (!focused.current) return;
      setAnalysis({ photoUri: photo.uri, uploaded, recommendation });
      goBackToListing();
    } catch (error) {
      if (focused.current) Alert.alert('사진 업로드', authErrorMessage(error));
    } finally {
      finishing.current = false;
      if (focused.current) setProcessing(undefined);
    }
  };

  const movePhoto = (key: string, destination: number) => {
    setPhotos((current) => {
      const index = current.findIndex((photo) => photoKey(photo) === key);
      if (index < 0 || destination < 0 || destination >= current.length || index === destination) return current;
      const next = [...current];
      const [photo] = next.splice(index, 1);
      next.splice(destination, 0, photo);
      return next;
    });
  };

  const hasPhotos = photos.length > 0;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="뒤로 가기" hitSlop={10}
          disabled={Boolean(processing)} onPress={goBackToListing}>
          <Ionicons name="arrow-back" size={23} color={COLORS.text} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.heading}>사진 관리</Text>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={styles.content}>
        {hasPhotos && (
          <>
            <Text accessibilityRole="header" style={styles.title}>물건이 잘 보이는 사진</Text>
            <Text style={styles.subtitle}>사진을 눌러 대표 사진을 정할 수 있어요.</Text>
            {photos.map((photo, index) => {
              const key = photoKey(photo);
              return (
                <View key={key} style={styles.photo}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`사진 ${index + 1}, 대표 사진으로 지정`}
                    accessibilityState={{ selected: index === 0 }} disabled={busy} onPress={() => movePhoto(key, 0)}>
                    <ProductImage uri={photo.uri} style={styles.preview} />
                  </Pressable>
                  <View style={styles.photoActions}>
                    {index === 0 ? (
                      <Text style={styles.badge}>대표 사진 · 선택됨</Text>
                    ) : <Text style={styles.photoLabel}>사진 {index + 1}</Text>}
                    <View style={styles.photoButtons}>
                      {index > 0 && (
                        <Pressable accessibilityRole="button" accessibilityLabel={`사진 ${index + 1} 앞으로 이동`}
                          disabled={busy} style={styles.iconButton} onPress={() => movePhoto(key, index - 1)}>
                          <Ionicons name="chevron-up" size={20} color={palette.accent} />
                        </Pressable>
                      )}
                      {index < photos.length - 1 && (
                        <Pressable accessibilityRole="button" accessibilityLabel={`사진 ${index + 1} 뒤로 이동`}
                          disabled={busy} style={styles.iconButton} onPress={() => movePhoto(key, index + 1)}>
                          <Ionicons name="chevron-down" size={20} color={palette.accent} />
                        </Pressable>
                      )}
                      <Pressable accessibilityRole="button" accessibilityLabel={`사진 ${index + 1} 삭제`}
                        disabled={busy} style={styles.iconButton} onPress={() => setPhotos((current) =>
                          current.filter((entry) => photoKey(entry) !== key))}>
                        <Ionicons name="trash-outline" size={23} color={palette.accent} />
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            })}
          </>
        )}

        <Pressable accessibilityRole="button" disabled={busy} style={styles.addPhoto} onPress={addPhotos}>
          <Ionicons name="camera-outline" size={24} color={palette.accent} />
          <Text style={styles.addLabel}>{picking ? '사진 선택 중…' : '사진 추가'}</Text>
        </Pressable>

        {hasPhotos && (
          <View style={styles.summary}>
            <Text style={styles.summaryTitle}>선택한 사진 {photos.length}장</Text>
            <Text style={styles.summaryNote}>첫 번째 사진을 대표 사진으로 사용해요.</Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable accessibilityRole="button" disabled={!hasPhotos || busy} onPress={finishPhotos}
          style={[styles.complete, !hasPhotos && styles.completeDisabled]}>
          <Text style={[styles.completeLabel, !hasPhotos && styles.completeLabelDisabled]}>
            {processing === 'uploading' ? '사진 업로드 중…' :
              processing === 'classifying' ? 'AI 카테고리 확인 중…' : '사진 선택 완료'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18 },
  heading: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  body: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 16 },
  title: { color: COLORS.text, fontSize: 25, fontWeight: '800' },
  subtitle: { color: COLORS.muted, fontSize: 14, marginTop: 10 },
  photo: { marginTop: 16 },
  preview: { width: '100%', aspectRatio: 364 / 270, borderRadius: 16, backgroundColor: palette.surface },
  photoActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  photoButtons: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  badge: {
    color: palette.accent, backgroundColor: COLORS.primaryLight, fontSize: 12, fontWeight: '800',
    borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5,
  },
  photoLabel: { color: COLORS.muted, fontSize: 12 },
  addPhoto: {
    minHeight: 88, flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12,
    backgroundColor: palette.surface, borderRadius: 16, paddingHorizontal: 16,
  },
  addLabel: { color: COLORS.text, fontSize: 14 },
  summary: { padding: 16, gap: 8, marginTop: 16, backgroundColor: palette.surface, borderRadius: 16 },
  summaryTitle: { color: palette.accent, fontSize: 14, fontWeight: '800' },
  summaryNote: { color: COLORS.muted, fontSize: 12 },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 },
  complete: {
    minHeight: 48, alignItems: 'center', justifyContent: 'center',
    backgroundColor: palette.accent, borderRadius: 24,
  },
  completeDisabled: { backgroundColor: palette.disabled },
  completeLabel: { color: COLORS.white, fontSize: 14, fontWeight: '800' },
  completeLabelDisabled: { color: palette.disabledText },
});
