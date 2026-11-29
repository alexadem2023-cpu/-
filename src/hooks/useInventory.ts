import {useEffect, useState} from 'react';
import {subscribeToInventory, subscribeToStockMovements} from '../services/inventoryService';
import {InventoryItem, StockMovement} from '../types/models';

export function useInventory(cafeId: string | undefined, enabled: boolean) {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !cafeId) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToInventory(
      cafeId,
      (list) => {
        setItems(list);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [cafeId, enabled]);

  return {items, loading, error};
}

export function useStockMovements(cafeId: string | undefined, enabled: boolean) {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !cafeId) {
      setMovements([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToStockMovements(
      cafeId,
      (list) => {
        setMovements(list);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [cafeId, enabled]);

  return {movements, loading, error};
}
