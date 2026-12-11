// حالة الطلب في المتصفح: مكان واحد يُقرأ منه ويُعدَّل، ويُحفظ في localStorage حتى لا يضيع عند التحديث.
// كل جزء من الصفحة "يشترك" ليُعاد رسمه عند أي تغيير.
import settings from '../config/settings.json';
import { canApplyChange } from '../lib/fill.js';
import { activeMember, emptyOrder, sanitizeOrder } from '../lib/order.js';
import type { Order } from '../lib/types';

type Listener = (order: Order) => void;

export type OrderStore = {
  get(): Order;
  /** يطبّق تغييراً. مع respectLimit يُرفض التغيير إذا جعل اللوحة الحالية تتجاوز الحد الأقصى. يرجع true عند النجاح. */
  update(change: (order: Order) => Order, options?: { respectLimit?: boolean }): boolean;
  subscribe(listener: Listener): void;
  /** إعادة رسم كل الأجزاء بالحالة الحالية */
  refresh(): void;
};

export function createOrderStore(storageKey: string, knownImageCodes: Set<string>): OrderStore {
  const listeners: Listener[] = [];
  let order = load();

  function load(): Order {
    try {
      const saved = localStorage.getItem(storageKey);
      return sanitizeOrder(saved ? JSON.parse(saved) : null, settings, knownImageCodes);
    } catch {
      return emptyOrder();
    }
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(order));
    } catch {
      // التخزين غير متاح (مثل التصفح الخاص) — الموقع يعمل بدون حفظ
    }
  }

  function notify() {
    for (const listener of listeners) listener(order);
  }

  return {
    get: () => order,
    update(change, { respectLimit = false } = {}) {
      const next = change(order);
      if (next === order) return false;
      if (respectLimit && !canApplyChange(activeMember(order).design, activeMember(next).design, settings)) return false;
      order = next;
      save();
      notify();
      return true;
    },
    subscribe(listener) {
      listeners.push(listener);
    },
    refresh: notify,
  };
}
