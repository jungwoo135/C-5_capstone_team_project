import { useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import ProductImage from '../../components/product-image';
import ScreenHeader from '../../components/screen-header';
import { COLORS } from '../../constants/theme';
import { ApiError } from '../../services/api';
import { REVIEW_TEXT_LIMIT, submitTradeReview, type ReviewScore } from '../../services/trade-service';

const criteria = [
  { id: 'mannerScore', title: '매너 · 서로 존중하며 거래했나요?' },
  { id: 'commScore', title: '소통 · 필요한 안내가 충분했나요?' },
  { id: 'timeScore', title: '시간 약속 · 약속을 잘 지켰나요?' },
] as const;

const scoreOptions = [1, 2, 3, 4, 5] as const;
type Criterion = typeof criteria[number]['id'];
type ReviewResult = Awaited<ReturnType<typeof submitTradeReview>>;
type ReviewParams = { itemId: string; role?: string; itemTitle?: string; itemPrice?: string; itemImage?: string };

export default function TradeReviewScreen() {
  const params = useLocalSearchParams<ReviewParams>();
  return <TradeReviewForm key={`${params.itemId}:${params.role}`} {...params} />;
}

function TradeReviewForm({ itemId, role, itemTitle, itemPrice, itemImage }: ReviewParams) {
  const [scores, setScores] = useState<Partial<Record<Criterion, ReviewScore>>>({});
  const [reviewText, setReviewText] = useState('');
  const [result, setResult] = useState<ReviewResult>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const submitting = useRef(false);
  const price = itemPrice?.trim() ? Number(itemPrice) : NaN;
  const id = Number(itemId);
  const validTrade = Number.isSafeInteger(id) && id > 0 && (role === 'SELLER' || role === 'BUYER');
  const { mannerScore, commScore, timeScore } = scores;
  const canSubmit = validTrade && Boolean(mannerScore && commScore && timeScore) && !pending;

  const submit = async () => {
    if (!validTrade || !mannerScore || !commScore || !timeScore || submitting.current || result) return;
    Keyboard.dismiss();
    submitting.current = true;
    setPending(true);
    setError(undefined);
    try {
      setResult(await submitTradeReview({ itemId: id, memberTypeCode: role, mannerScore, commScore, timeScore, reviewText }));
    } catch (requestError) {
      submitting.current = false;
      setError(requestError instanceof ApiError && requestError.status === 401
        ? '로그인 후 다시 시도해 주세요.'
        : (requestError instanceof ApiError ? requestError.detail : undefined) ?? '평가를 저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setPending(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: '거래 평가' }} />
      <StatusBar style="dark" />
      <ScreenHeader title="거래 평가" fallbackHref="/profile" />
      <KeyboardAvoidingView style={styles.body} behavior="padding" automaticOffset>
        <ScrollView contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <View style={styles.intro}>
            <Text style={styles.badge}>거래 완료</Text>
            <Text accessibilityRole="header" style={styles.heading}>오늘의 이웃은 어땠나요?</Text>
            <View style={styles.product}>
              <ProductImage uri={itemImage} style={styles.thumbnail} />
              <View style={styles.productCopy}>
                <Text style={styles.itemTitle} numberOfLines={2}>{itemTitle?.trim() || '거래 물건'}</Text>
                {Number.isFinite(price) && <Text style={styles.price}>{price.toLocaleString('ko-KR')}원</Text>}
              </View>
            </View>
          </View>

          {validTrade && !result && criteria.map(({ id, title }) => (
            <View key={id} style={styles.field}>
              <Text style={styles.label}>{title}</Text>
              <View accessibilityRole="radiogroup" accessibilityLabel={title} style={styles.scoreRow}>
                {scoreOptions.map((score) => {
                  const selected = scores[id] === score;
                  return (
                    <Pressable key={score} accessibilityRole="radio" accessibilityLabel={`${score}점`} disabled={pending}
                      accessibilityState={{ checked: selected, disabled: pending }} style={[styles.score, selected && styles.selectedScore]}
                      onPress={() => setScores((current) => ({ ...current, [id]: score }))}>
                      <Text style={[styles.scoreLabel, selected && styles.selectedLabel]}>{score}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}

          {validTrade && !result && (
            <View style={styles.field}>
              <Text style={styles.label}>한 줄 후기 · 선택</Text>
              <TextInput accessibilityLabel="한 줄 후기" returnKeyType="done" style={styles.input}
                value={reviewText} onChangeText={setReviewText} maxLength={REVIEW_TEXT_LIMIT} editable={!pending} />
            </View>
          )}
          {!validTrade && <Text style={styles.feedback}>거래 정보를 확인할 수 없어요.</Text>}
          {result && (
            <Text style={styles.feedback} accessibilityLiveRegion="polite">
              {result === 'saved' ? '평가가 저장됐어요. 상대방의 신뢰 점수에 반영됐어요.' : '이미 평가를 남긴 거래예요.'}
            </Text>
          )}
        </ScrollView>

        <View style={styles.footer}>
          {error && <Text style={styles.feedback} accessibilityRole="alert" accessibilityLiveRegion="polite">{error}</Text>}
          {result ? (
            <Pressable accessibilityRole="button" style={styles.submit} onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace('/profile');
            }}>
              <Text style={styles.submitLabel}>확인</Text>
            </Pressable>
          ) : (
            <Pressable accessibilityRole="button" disabled={!canSubmit} accessibilityState={{ busy: pending, disabled: !canSubmit }}
              style={[styles.submit, !canSubmit && styles.disabledSubmit]} onPress={submit}>
              <Text style={[styles.submitLabel, !canSubmit && styles.disabledLabel]}>
                {pending ? '평가 저장 중…' : '평가 제출하기'}
              </Text>
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  body: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 20, gap: 21 },
  intro: { gap: 11 },
  badge: {
    alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 5,
    borderRadius: 16, backgroundColor: COLORS.primaryLight, color: COLORS.primary, fontSize: 12, fontWeight: '700',
  },
  heading: { color: COLORS.text, fontSize: 26, fontWeight: '800' },
  product: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12,
    borderRadius: 16, backgroundColor: COLORS.surface,
  },
  thumbnail: { width: 64, height: 64, borderRadius: 13, backgroundColor: COLORS.primaryLight },
  productCopy: { flex: 1, gap: 4 },
  itemTitle: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  price: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  field: { gap: 9 },
  label: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  scoreRow: { flexDirection: 'row', gap: 8 },
  score: {
    flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, backgroundColor: COLORS.white,
  },
  selectedScore: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  scoreLabel: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  selectedLabel: { color: COLORS.primary, fontWeight: '800' },
  input: {
    minHeight: 46, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 10, backgroundColor: COLORS.white, color: COLORS.text, fontSize: 14,
  },
  feedback: { color: COLORS.primary, fontSize: 14, lineHeight: 21 },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24, gap: 8 },
  submit: {
    minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: COLORS.primary,
  },
  disabledSubmit: { backgroundColor: COLORS.surface },
  submitLabel: { color: COLORS.white, fontSize: 15, fontWeight: '800' },
  disabledLabel: { color: COLORS.muted },
});
