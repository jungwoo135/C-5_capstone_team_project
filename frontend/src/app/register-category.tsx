import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { COLORS } from '../constants/theme';
import { getListingCategories, type ListingCategory } from '../services/listing-service';

export default function RegisterCategoryScreen() {
  const { categoryId, editItemId } = useLocalSearchParams<{ categoryId?: string; editItemId?: string }>();
  const [selectedId, setSelectedId] = useState(Number(categoryId));
  const [categories, setCategories] = useState<ListingCategory[] | 'error'>();
  const [attempt, setAttempt] = useState(0);
  const selection = Array.isArray(categories) ? categories.find((category) => category.categoryId === selectedId) : undefined;

  useEffect(() => {
    let active = true;
    void getListingCategories().then(
      (result) => { if (active) setCategories(result); },
      () => { if (active) setCategories('error'); }
    );
    return () => { active = false; };
  }, [attempt]);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="뒤로 가기" hitSlop={10}
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace({ pathname: '/register', params: { editItemId } });
          }}>
          <Ionicons name="arrow-back" size={23} color={COLORS.text} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.heading}>카테고리 선택</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>어떤 물건인가요?</Text>
        <Text style={styles.subtitle}>물건에 맞는 카테고리를 선택해 주세요.</Text>
        <View style={styles.groups} accessibilityRole="radiogroup">
          {categories === undefined ? (
            <ActivityIndicator color={COLORS.primary} accessibilityLabel="카테고리 불러오는 중" />
          ) : categories === 'error' || categories.length === 0 ? (
            <>
              <Text style={styles.note}>카테고리를 불러오지 못했어요.</Text>
              <Pressable style={styles.row} accessibilityRole="button" onPress={() => {
                setCategories(undefined);
                setAttempt((current) => current + 1);
              }}>
                <Text style={styles.retry}>다시 시도</Text>
              </Pressable>
            </>
          ) : categories.map((category) => {
            const checked = category.categoryId === selectedId;
            return (
              <Pressable key={category.categoryId} style={[styles.row, checked && styles.selected]}
                accessibilityRole="radio" accessibilityState={{ checked }}
                onPress={() => setSelectedId(category.categoryId)}>
                <Text style={styles.rowLabel}>{category.categoryName}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.note}>선택한 분류는 {editItemId ? '매물 수정' : '매물 작성'} 화면에 반영돼요.</Text>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable accessibilityRole="button" disabled={!selection}
          style={[styles.confirm, !selection && styles.disabled]}
          onPress={() => {
            if (!selection) return;
            router.dismissTo({
              pathname: '/register',
              params: { categoryId: String(selection.categoryId), category: selection.categoryName, editItemId },
            });
          }}>
          <Text style={styles.confirmLabel}>이 카테고리로 선택</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF7F2' },
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18 },
  heading: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 16 },
  title: { color: COLORS.text, fontSize: 25, fontWeight: '800' },
  subtitle: { color: COLORS.muted, fontSize: 14, marginTop: 10 },
  groups: { marginTop: 16 },
  row: {
    minHeight: 56, borderBottomWidth: 1, borderBottomColor: '#E6DFD8',
    justifyContent: 'center', paddingHorizontal: 12,
  },
  rowLabel: { color: COLORS.text, fontSize: 14 },
  selected: { backgroundColor: '#EEE2E8', borderRadius: 12, borderBottomColor: 'transparent' },
  retry: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
  note: { color: COLORS.muted, fontSize: 12, marginTop: 18 },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 },
  confirm: {
    minHeight: 48, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#71445F', borderRadius: 24,
  },
  disabled: { backgroundColor: '#A79AA1' },
  confirmLabel: { color: COLORS.white, fontSize: 14, fontWeight: '800' },
});
