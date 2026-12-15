import { createContext, useContext } from 'react';
import type { PhotoSearchResult } from '../services/photo-search-service';

export type PhotoSearchDisplayResult = PhotoSearchResult & { photoUri: string };

export const PhotoSearchResultContext = createContext<{
  result: PhotoSearchDisplayResult | undefined;
  setResult: (result: PhotoSearchDisplayResult) => void;
} | null>(null);

export function usePhotoSearchResult() {
  const context = useContext(PhotoSearchResultContext);
  if (!context) throw new Error('Photo search result provider is required');
  return context;
}
