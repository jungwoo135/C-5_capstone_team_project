import { useState } from 'react';
import { Stack } from 'expo-router';
import { PhotoSearchResultContext, type PhotoSearchDisplayResult } from '../../components/photo-search-result-context';

export default function PhotoSearchLayout() {
  const [result, setResult] = useState<PhotoSearchDisplayResult>();
  return (
    <PhotoSearchResultContext.Provider value={{ result, setResult }}>
      <Stack screenOptions={{ headerShown: false }} />
    </PhotoSearchResultContext.Provider>
  );
}
