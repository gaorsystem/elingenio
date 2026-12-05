import type { OrderRecord, OrderStatus, ProductItem, StoreSettings } from '../types/store';

const DEMO_PRODUCTS_KEY = 'ingenio_demo_products_v1';
const DEMO_ORDERS_KEY = 'ingenio_demo_orders_v1';
const DEMO_SETTINGS_KEY = 'ingenio_demo_settings_v1';

const INITIAL_DEMO_ORDERS: OrderRecord[] = [
  {
    id: 'demo_ord_1',
    orderCode: 'ING-20261205-4812',
    customerName: 'María Fernanda Quispe',
    customerPhone: '984 512 309',
    customerAddress: 'Av. José Pardo 640, Miraflores, Lima',
    orderMode: 'MENOR',
    voucherType: 'Boleta',
    rucNumber: null,
    notes: 'Entregar por la tarde, por favor avisar 15 min antes.',
    items: [
      {
        variantId: 'demo_v1',
        productName: 'Queso Gourmet Ingenio (trucha ahumada y romero)',
        presentation: '300 g',
        quantity: 1,
        unitPrice: null,
        lineTotal: null,
      },
      {
        variantId: 'demo_v2',
        productName: 'Filete de trucha',
        presentation: '1 kg',
        quantity: 2,
        unitPrice: 40,
        lineTotal: 80,
      },
    ],
    subtotal: 80,
    shipping: 25,
    total: 105,
    hasConsultItems: true,
    status: 'Pendiente de Yape',
    createdAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
  },
  {
    id: 'demo_ord_2',
    orderCode: 'ING-20261205-3904',
    customerName: 'Restaurante El Mirador del Mantaro',
    customerPhone: '964 218 770',
    customerAddress: 'Calle Real 1120, Huancayo',
    orderMode: 'MAYOR',
    voucherType: 'Factura',
    rucNumber: '20604589123',
    notes: 'Despacho en cadena de frío para cocina.',
    items: [
      {
        variantId: 'demo_v3',
        productName: 'Queso Paria',
        presentation: '1 kg',
        quantity: 6,
        unitPrice: 38.94,
        lineTotal: 233.64,
      },
      {
        variantId: 'demo_v4',
        productName: 'Queso Gouda',
        presentation: '1 kg',
        quantity: 6,
        unitPrice: 38.94,
        lineTotal: 233.64,
      },
      {
        variantId: 'demo_v5',
        productName: 'Leche fresca (botella de vidrio)',
        presentation: '1 L',
        quantity: 12,
        unitPrice: 8,
        lineTotal: 96,
      },
      {
        variantId: 'demo_v6',
        productName: 'Trucha ahumada',
        presentation: '1 kg',
        quantity: 3,
        unitPrice: 70,
        lineTotal: 210,
      },
    ],
    subtotal: 773.28,
    shipping: 0,
    total: 773.28,
    hasConsultItems: false,
    status: 'Pago verificado',
    createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'demo_ord_3',
    orderCode: 'ING-20261204-7251',
    customerName: 'Carlos Mendoza Rojas',
    customerPhone: '991 340 812',
    customerAddress: 'Jr. Caminos del Inca 455, Santiago de Surco, Lima',
    orderMode: 'MAYOR',
    voucherType: 'Sin comprobante',
    rucNumber: null,
    notes: null,
    items: [
      {
        variantId: 'demo_v7',
        productName: 'Queso fresco pasteurizado',
        presentation: '900 g',
        quantity: 12,
        unitPrice: 21,
        lineTotal: 252,
      },
      {
        variantId: 'demo_v8',
        productName: 'Yogurt Probiótico Fresa',
        presentation: '1 kg',
        quantity: 20,
        unitPrice: 7.5,
        lineTotal: 150,
      },
    ],
    subtotal: 402,
    shipping: 25,
    total: 427,
    hasConsultItems: false,
    status: 'En preparación',
    createdAt: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'demo_ord_4',
    orderCode: 'ING-20261204-1198',
    customerName: 'Bodega Orgánica Valle Verde',
    customerPhone: '977 885 114',
    customerAddress: 'Av. Conquistadores 890, San Isidro, Lima',
    orderMode: 'MAYOR',
    voucherType: 'Factura',
    rucNumber: '20551234987',
    notes: 'Recibe encargado de almacén hasta las 5:00 p.m.',
    items: [
      {
        variantId: 'demo_v9',
        productName: 'Yogurt Probiótico Arándano',
        presentation: '1 kg',
        quantity: 20,
        unitPrice: 8.8,
        lineTotal: 176,
      },
      {
        variantId: 'demo_v10',
        productName: 'Kéfir Natural (botella de vidrio)',
        presentation: '1 L',
        quantity: 12,
        unitPrice: 18.5,
        lineTotal: 222,
      },
      {
        variantId: 'demo_v11',
        productName: 'Mantequilla Ghee (frasco de vidrio)',
        presentation: '250 g',
        quantity: 6,
        unitPrice: 20.06,
        lineTotal: 120.36,
      },
    ],
    subtotal: 518.36,
    shipping: 25,
    total: 543.36,
    hasConsultItems: false,
    status: 'Entregado',
    createdAt: new Date(Date.now() - 30 * 60 * 60 * 1000).toISOString(),
  },
];

export function getDemoProducts(defaults: ProductItem[]): ProductItem[] {
  try {
    const raw = sessionStorage.getItem(DEMO_PRODUCTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as ProductItem[];
      }
    }
  } catch {
    // Usar catálogo base por defecto
  }
  return defaults.map((p, idx) => ({ ...p, active: p.active !== false, sortOrder: idx }));
}

export function saveDemoProducts(products: ProductItem[]): void {
  try {
    sessionStorage.setItem(DEMO_PRODUCTS_KEY, JSON.stringify(products));
  } catch {
    // Ignorar límite de sesión si ocurre
  }
}

export function getDemoSettings(defaults: StoreSettings): StoreSettings {
  try {
    const raw = sessionStorage.getItem(DEMO_SETTINGS_KEY);
    if (raw) {
      return { ...defaults, ...JSON.parse(raw) } as StoreSettings;
    }
  } catch {
    // Ignorar error de lectura
  }
  return defaults;
}

export function saveDemoSettings(settings: StoreSettings): void {
  try {
    sessionStorage.setItem(DEMO_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignorar error de guardado
  }
}

export function getDemoOrders(): OrderRecord[] {
  try {
    const raw = sessionStorage.getItem(DEMO_ORDERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as OrderRecord[];
    }
  } catch {
    // Usar pedidos de muestra
  }
  return INITIAL_DEMO_ORDERS;
}

export function saveDemoOrders(orders: OrderRecord[]): void {
  try {
    sessionStorage.setItem(DEMO_ORDERS_KEY, JSON.stringify(orders));
  } catch {
    // Ignorar error de guardado
  }
}

export function addDemoOrder(order: OrderRecord): void {
  const existing = getDemoOrders();
  saveDemoOrders([order, ...existing]);
}

export function updateDemoOrderStatus(id: string, status: OrderStatus): OrderRecord[] {
  const next = getDemoOrders().map((o) => (o.id === id ? { ...o, status } : o));
  saveDemoOrders(next);
  return next;
}

export function deleteDemoOrder(id: string): OrderRecord[] {
  const next = getDemoOrders().filter((o) => o.id !== id);
  saveDemoOrders(next);
  return next;
}

const ALLOWED_DEMO_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const MAX_DEMO_IMAGE_BYTES = 5 * 1024 * 1024;

export function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!ALLOWED_DEMO_IMAGE_MIME.includes(file.type)) {
      reject(new Error('Formato no válido. Sube una imagen JPG, PNG, WebP o AVIF.'));
      return;
    }
    if (file.size > MAX_DEMO_IMAGE_BYTES) {
      reject(new Error('La imagen supera el máximo permitido de 5 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('No se pudo leer la imagen seleccionada.'));
      }
    };
    reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
    reader.readAsDataURL(file);
  });
}
