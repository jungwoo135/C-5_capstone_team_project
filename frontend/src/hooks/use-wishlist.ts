import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ApiError } from '../services/api';
import type { Item } from '../services/item-service';
import { getMyWishlist, toggleWishlistItem, type WishlistItem } from '../services/wishlist-service';

interface WishlistState {
  items?: WishlistItem[];
  loading: boolean;
  error?: 'guest' | 'network';
}

export function useWishlist(enabled = true) {
  const [state, setState] = useState<WishlistState>({ loading: true });
  const [changingId, setChangingId] = useState<string>();
  const changing = useRef(false);
  const focused = useRef(false);
  const requestId = useRef(0);

  const refresh = useCallback(() => {
    if (!focused.current) return;
    const id = ++requestId.current;
    setState((previous) => ({ items: previous.items, loading: true }));
    void getMyWishlist().then(
      (items) => { if (id === requestId.current) setState({ items, loading: false }); },
      (error) => {
        if (id !== requestId.current) return;
        if (error instanceof ApiError && error.status === 401) setState({ loading: false, error: 'guest' });
        else setState((previous) => ({ items: previous.items, loading: false, error: 'network' }));
      }
    );
  }, []);

  useFocusEffect(useCallback(() => {
    if (!enabled) return;
    focused.current = true;
    refresh();
    return () => {
      focused.current = false;
      requestId.current++;
    };
  }, [enabled, refresh]));

  const toggle = async (itemId: Item['itemId']) => {
    if (!focused.current || state.loading || state.error || changing.current) return;
    const id = String(itemId);
    changing.current = true;
    setChangingId(id);
    try {
      const wished = await toggleWishlistItem(itemId);
      if (!focused.current) return;
      if (wished) {
        refresh();
      } else {
        setState((previous) => ({ ...previous, items: previous.items?.filter((item) => String(item.itemId) !== id) }));
      }
    } catch (error) {
      if (!focused.current) return;
      // A failed response may arrive after the server has already toggled the item.
      refresh();
      throw error;
    } finally {
      changing.current = false;
      setChangingId(undefined);
    }
  };

  return { ...state, changingId, refresh, toggle };
}
