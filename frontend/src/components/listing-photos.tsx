import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { ImagePickerAsset } from 'expo-image-picker';
import type { ListingCategory, UploadedListingImage } from '../services/listing-service';

interface PhotoAnalysis {
  photoUri: string;
  uploaded: UploadedListingImage;
  recommendation?: ListingCategory | null;
}

const ListingPhotos = createContext<{
  photos: ImagePickerAsset[];
  setPhotos: Dispatch<SetStateAction<ImagePickerAsset[]>>;
  analysis?: PhotoAnalysis;
  setAnalysis: Dispatch<SetStateAction<PhotoAnalysis | undefined>>;
} | null>(null);

export function ListingPhotosProvider({ children }: { children: ReactNode }) {
  const [photos, setPhotos] = useState<ImagePickerAsset[]>([]);
  const [analysis, setAnalysis] = useState<PhotoAnalysis>();
  return <ListingPhotos.Provider value={{ photos, setPhotos, analysis, setAnalysis }}>{children}</ListingPhotos.Provider>;
}

export function useListingPhotos() {
  const draft = useContext(ListingPhotos);
  if (!draft) throw new Error('ListingPhotosProvider is required');
  return draft;
}
