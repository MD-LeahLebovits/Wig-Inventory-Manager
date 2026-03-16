import { createContext, useContext, useState, useCallback, type ReactNode } from "react";

export interface OrderItem {
  id: string;
  name: string;
  size: string;
  color: string;
  quantity: string;
}

interface OrderContextValue {
  items: OrderItem[];
  addItem: (item: Omit<OrderItem, "id">) => void;
  updateQty: (id: string, quantity: string) => void;
  removeItem: (id: string) => void;
  clearOrder: () => void;
  isInOrder: (name: string, size: string, color: string) => boolean;
}

const OrderContext = createContext<OrderContextValue | null>(null);

export function OrderProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<OrderItem[]>([]);

  const addItem = useCallback((item: Omit<OrderItem, "id">) => {
    const id = `${item.name}||${item.size}||${item.color}`;
    setItems((prev) => {
      const existing = prev.find((i) => i.id === id);
      if (existing) {
        return prev.map((i) => i.id === id ? { ...i, quantity: item.quantity } : i);
      }
      return [...prev, { ...item, id }];
    });
  }, []);

  const updateQty = useCallback((id: string, quantity: string) => {
    setItems((prev) => prev.map((i) => i.id === id ? { ...i, quantity } : i));
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const clearOrder = useCallback(() => setItems([]), []);

  const isInOrder = useCallback((name: string, size: string, color: string) => {
    const id = `${name}||${size}||${color}`;
    return items.some((i) => i.id === id);
  }, [items]);

  return (
    <OrderContext.Provider value={{ items, addItem, updateQty, removeItem, clearOrder, isInOrder }}>
      {children}
    </OrderContext.Provider>
  );
}

export function useOrder() {
  const ctx = useContext(OrderContext);
  if (!ctx) throw new Error("useOrder must be used inside OrderProvider");
  return ctx;
}
