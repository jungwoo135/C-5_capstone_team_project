import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { ImagePickerAsset } from 'expo-image-picker';

const ListingPhotos = createContext<{
  photos: ImagePickerAsset[];
  setPhotos: Dispatch<SetStateAction<ImagePickerAsset[]>>;
} | null>(null);

export function ListingPhotosProvider({ children }: { children: ReactNode }) {
  const [photos, setPhotos] = useState<ImagePickerAsset[]>([]);
  return <ListingPhotos.Provider value={{ photos, setPhotos }}>{children}</ListingPhotos.Provider>;
}

export function useListingPhotos() {
  const draft = useContext(ListingPhotos);
  if (!draft) throw new Error('ListingPhotosProvider is required');
  return draft;
}
