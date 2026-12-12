import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useListingPhotos } from '../components/listing-photos';
import ProductImage from '../components/product-image';
import { COLORS } from '../constants/theme';
import { ApiError } from '../services/api';
import { authErrorMessage, getCurrentUser } from '../services/auth-service';
import { getItem, type Item } from '../services/item-service';
import { authenticateListingPhoto, createListing, isListingCategory, updateListing, uploadListingImage, type ListingChanges } from '../services/listing-service';

const palette = {
  background: '#FAF7F2',
  surface: '#F0EAE1',
  border: '#E6DFD8',
  disabled: '#D3CFCA',
  disabledText: '#A9A49E',
};

export default function RegisterScreen() {
  const { editItemId } = useLocalSearchParams<{ editItemId?: string }>();
  return editItemId ? <EditListing key={editItemId} itemId={editItemId} /> : <ListingForm />;
}

function EditListing({ itemId }: { itemId: string }) {
  const [result, setResult] = useState<Item | { message: string; retry: boolean }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void Promise.all([getCurrentUser(), getItem(itemId)]).then(([session, item]) => {
      if (!active) return;
      if (!item) setResult({ message: '물품을 찾을 수 없어요.', retry: false });
      else if (String(item.sellerId) !== String(session.user.userId)) {
        setResult({ message: '등록한 판매자만 수정할 수 있어요.', retry: false });
      } else if (item.salesStatus === 'SOLD') {
        setResult({ message: '판매 완료된 물품은 수정할 수 없어요.', retry: false });
      } else setResult(item);
    }).catch((error) => {
      if (!active) return;
      if (error instanceof ApiError && error.status === 401) {
        setResult({ message: '로그인 후 물품을 수정할 수 있어요.', retry: false });
      } else setResult({ message: '물품 정보를 불러오지 못했어요.', retry: true });
    });
    return () => { active = false; };
  }, [itemId, attempt]);

  if (result && 'itemId' in result) return <ListingForm item={result} />;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <ListingHeader editing />
      <View style={styles.content}>
        {result ? (
          <>
            <Text style={styles.note}>{result.message}</Text>
            {result.retry && (
              <Pressable accessibilityRole="button" style={styles.retry} onPress={() => {
                setResult(undefined);
                setAttempt((current) => current + 1);
              }}>
                <Text style={styles.categoryValue}>다시 시도</Text>
              </Pressable>
            )}
          </>
        ) : <ActivityIndicator color={COLORS.primary} accessibilityLabel="매물 정보 불러오는 중" />}
      </View>
    </SafeAreaView>
  );
}

function ListingHeader({ editing, submitting = false }: { editing: boolean; submitting?: boolean }) {
  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="뒤로 가기" hitSlop={10}
        disabled={submitting}
        onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace(editing ? '/sales-history' : '/home');
        }}>
        <Ionicons name="arrow-back" size={23} color={COLORS.text} />
      </Pressable>
      <Text accessibilityRole="header" style={styles.heading}>{editing ? '매물 수정' : '매물 작성'}</Text>
    </View>
  );
}

function ListingForm({ item }: { item?: Item }) {
  const [title, setTitle] = useState(item?.title ?? '');
  const [price, setPrice] = useState(item ? String(item.price) : '');
  const [description, setDescription] = useState(item?.content ?? '');
  const [submission, setSubmission] = useState<'saving' | 'authenticating'>();
  const [published, setPublished] = useState<{ id: string; photoAuth?: 'unverified' | 'unavailable' }>();
  const submitting = submission !== undefined;
  const [saveError, setSaveError] = useState<string>();
  const focused = useRef(false);
  const publishing = useRef(false);
  const { photos, setPhotos, analysis, setAnalysis } = useListingPhotos();
  const { category, categoryId } = useLocalSearchParams<{ category?: string; categoryId?: string }>();
  const cover = photos[0];
  const currentAnalysis = analysis?.photoUri === cover?.uri ? analysis : undefined;
  const pickedCategory = { categoryId: Number(categoryId), categoryName: category };
  const manualCategory = isListingCategory(pickedCategory) ? pickedCategory : undefined;
  const savedCategory = item?.categoryId ? { categoryId: item.categoryId, categoryName: item.categoryName } : undefined;
  const selectedCategory = manualCategory ?? (item ? savedCategory : currentAnalysis?.recommendation);
  const amount = Number(price);
  const invalidPrice = price.length > 0 && (!Number.isSafeInteger(amount) || amount < 0 || amount > 1_000_000_000);
  const trimmedTitle = title.trim();
  const trimmedDescription = description.trim();
  const changes: ListingChanges = {};
  if (item) {
    if (trimmedTitle !== item.title.trim()) changes.title = trimmedTitle;
    if (amount !== item.price) changes.price = amount;
    if (trimmedDescription !== (item.content ?? '').trim()) changes.content = trimmedDescription;
    if (manualCategory && manualCategory.categoryId !== item.categoryId) changes.categoryId = manualCategory.categoryId;
  }
  const canEdit = Object.keys(changes).length > 0 && changes.title !== '' && changes.content !== '';
  const canCreate = Boolean(cover && selectedCategory && trimmedTitle && trimmedDescription);
  const canSubmit = Boolean(price) && !invalidPrice && !submitting && (item ? canEdit : canCreate);

  useEffect(() => {
    if (item) return;
    return () => {
      setPhotos([]);
      setAnalysis(undefined);
    };
  }, [item, setPhotos, setAnalysis]);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    if (published) router.replace({ pathname: '/product/[id]', params: published });
    return () => { focused.current = false; };
  }, [published]));

  const submit = async () => {
    if (!canSubmit || publishing.current) return;
    publishing.current = true;
    setSubmission('saving');
    setSaveError(undefined);
    Keyboard.dismiss();
    let created = false;
    try {
      if (item) {
        await updateListing(item.itemId, changes);
        if (focused.current) router.dismissTo('/sales-history');
        return;
      }
      if (!cover || !selectedCategory) return;
      const uploaded = currentAnalysis?.uploaded ?? await uploadListingImage(cover);
      if (!focused.current) return;
      if (!currentAnalysis) setAnalysis({ photoUri: cover.uri, uploaded });
      const itemId = await createListing({
        categoryId: selectedCategory.categoryId,
        title: trimmedTitle,
        price: amount,
        content: trimmedDescription,
        itemImage: uploaded.url,
      });
      created = true;
      setSubmission('authenticating');
      const verified = await authenticateListingPhoto(itemId, uploaded.fileName).catch(() => undefined);
      const photoAuth = verified === false ? 'unverified' : verified === undefined ? 'unavailable' : undefined;
      setPublished({ id: String(itemId), photoAuth });
    } catch (error) {
      if (focused.current) {
        if (item) setSaveError(authErrorMessage(error));
        else Alert.alert('물건 등록', authErrorMessage(error));
      }
    } finally {
      if (!created) {
        publishing.current = false;
        setSubmission(undefined);
      }
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <ListingHeader editing={Boolean(item)} submitting={submitting} />

      <View style={styles.body}>
        <KeyboardAwareScrollView
          style={styles.body}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          bottomOffset={16}
        >
          {item ? (
            <ProductImage uri={item.itemImage} style={styles.photoPreview} />
          ) : (
            <Pressable accessibilityRole="button" style={styles.photo}
              accessibilityLabel={photos.length ? `사진 관리, 선택한 사진 ${photos.length}장` : '사진 추가'}
              disabled={submitting}
              onPress={() => router.push('/register-photos')}>
              {cover ? (
                <ProductImage uri={cover.uri} style={styles.photoPreview} />
              ) : (
                <>
                  <Ionicons name="camera-outline" size={23} color={COLORS.primary} />
                  <Text style={styles.photoLabel}>사진 추가</Text>
                </>
              )}
            </Pressable>
          )}

          <View style={styles.field}>
            <Text style={styles.label}>카테고리</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={selectedCategory?.categoryName || '카테고리 선택'}
              disabled={submitting}
              style={[styles.input, styles.category]}
              onPress={() => router.push({
                pathname: '/register-category',
                params: {
                  categoryId: selectedCategory ? String(selectedCategory.categoryId) : undefined,
                  editItemId: item ? String(item.itemId) : undefined,
                },
              })}>
              <Text style={selectedCategory ? styles.categoryValue : styles.placeholder}>
                {selectedCategory?.categoryName || '카테고리를 선택해 주세요'}
              </Text>
              {!item && !manualCategory && currentAnalysis?.recommendation && <Text style={styles.recommended}>AI 추천</Text>}
              <Ionicons name="chevron-forward" size={13} color={COLORS.muted} />
            </Pressable>
            {!item && !selectedCategory && currentAnalysis?.recommendation === null && (
              <Text style={styles.note}>AI 추천을 받지 못했어요. 카테고리를 직접 선택해 주세요.</Text>
            )}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>제목</Text>
            <TextInput style={styles.input} accessibilityLabel="제목"
              value={title} onChangeText={setTitle} maxLength={200} editable={!submitting}
              placeholder="판매할 물건의 이름을 적어 주세요" placeholderTextColor={COLORS.muted} />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>판매 가격</Text>
            <TextInput style={styles.input} accessibilityLabel="판매 가격"
              placeholder="가격을 입력해 주세요" placeholderTextColor={COLORS.muted}
              inputMode="numeric" value={price} editable={!submitting}
              onChangeText={(value) => setPrice(value.replace(/[^0-9]/g, ''))} />
            {invalidPrice && <Text style={styles.note}>가격은 0원부터 10억 원까지 입력할 수 있어요.</Text>}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>상품 설명</Text>
            <TextInput style={[styles.input, styles.description]} accessibilityLabel="상품 설명"
              value={description} onChangeText={setDescription} editable={!submitting}
              placeholder="상태와 사용감을 자세히 알려주세요." placeholderTextColor={COLORS.muted}
              multiline />
          </View>

          {!item && (
            <>
              <View style={styles.location}>
                <Ionicons name="location-outline" size={19} color={COLORS.primary} />
                <Text style={styles.note}>금광동 · 동네인증 대기</Text>
              </View>
              <Text style={styles.notice}>사진과 필수 정보를 입력한 뒤 등록할 수 있어요.</Text>
            </>
          )}
        </KeyboardAwareScrollView>

        <View style={styles.footer}>
          {saveError && <Text accessibilityLiveRegion="polite" style={styles.saveError}>{saveError}</Text>}
          <Pressable disabled={!canSubmit} accessibilityRole="button" onPress={submit}
            style={[styles.submit, !canSubmit && styles.submitDisabled]}>
            <Text style={[styles.submitLabel, !canSubmit && styles.submitLabelDisabled]}>
              {submission === 'authenticating' ? 'AI 사진 인증 중…' : item
                ? (submitting ? '저장 중…' : '저장하기') : (submitting ? '등록 중…' : '등록하기')}
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18 },
  heading: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  body: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16 },
  photo: {
    width: 88, height: 88, alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1, borderColor: palette.border, borderRadius: 16, backgroundColor: palette.surface,
  },
  photoLabel: { color: COLORS.primary, fontSize: 12 },
  photoPreview: { width: 86, height: 86, borderRadius: 15 },
  field: { marginTop: 14, gap: 7 },
  label: { color: COLORS.muted, fontSize: 13, fontWeight: '700' },
  input: {
    minHeight: 52, borderWidth: 1, borderColor: palette.border, borderRadius: 10,
    backgroundColor: COLORS.white, paddingHorizontal: 12, color: COLORS.text, fontSize: 14,
  },
  category: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  categoryValue: { color: COLORS.text, fontSize: 14 },
  recommended: { color: COLORS.primary, fontSize: 12, fontWeight: '700', marginHorizontal: 4 },
  placeholder: { color: COLORS.muted, fontSize: 14 },
  description: { minHeight: 100, paddingTop: 12, paddingBottom: 12, textAlignVertical: 'top' },
  location: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12 },
  note: { color: COLORS.muted, fontSize: 12 },
  retry: { alignSelf: 'flex-start', paddingVertical: 12 },
  saveError: { color: COLORS.primary, fontSize: 13, marginBottom: 8 },
  notice: { color: COLORS.muted, fontSize: 12, marginTop: 16 },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 },
  submit: {
    minHeight: 48, alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.primary, borderRadius: 24,
  },
  submitDisabled: { backgroundColor: palette.disabled },
  submitLabel: { color: COLORS.white, fontSize: 14, fontWeight: '800' },
  submitLabelDisabled: { color: palette.disabledText },
});
