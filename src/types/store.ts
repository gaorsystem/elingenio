export type CategoryName =
  | 'Quesos frescos'
  | 'Quesos madurados'
  | 'Quesos innovadores'
  | 'Untables'
  | 'Láminas'
  | 'Yogures'
  | 'Griego y Kéfir'
  | 'Leche'
  | 'Mantequilla y manjar'
  | 'Trucha';

export type BadgeLabel = 'Premiado' | 'Nuevo' | 'Más vendido' | 'Sin azúcar añadida';

export type WholesaleGroupId =
  | 'frescos'
  | 'madurados'
  | 'yogures_1k'
  | 'yogures_250'
  | 'griego'
  | 'kefir'
  | 'leche'
  | 'mantequilla'
  | 'manjar';

export type OrderMode = 'MAYOR' | 'MENOR';
export type IgvOption = 'CON_IGV' | 'SIN_IGV';
export type VoucherType = 'Boleta' | 'Factura' | 'Sin comprobante';

export type OrderStatus =
  | 'Pendiente de Yape'
  | 'Pago verificado'
  | 'En preparación'
  | 'Enviado'
  | 'Entregado'
  | 'Cancelado';

export const ORDER_STATUSES: OrderStatus[] = [
  'Pendiente de Yape',
  'Pago verificado',
  'En preparación',
  'Enviado',
  'Entregado',
  'Cancelado',
];

export interface NutritionInfo {
  protein: string;
  fat: string;
  calcium: string;
}

export interface ProductVariant {
  id: string;
  presentation: string;
  priceSinIgv: number | null;
  priceConIgv: number | null;
  priceMenor: number | null;
  unitWeightKg: number;
  wholesaleGroup: WholesaleGroupId | null;
}

export interface ProductItem {
  id: string;
  name: string;
  category: CategoryName;
  image: string;
  badge?: BadgeLabel;
  awardNote?: string;
  shortDesc: string;
  fullDesc: string;
  uses: string[];
  shelfLife: string;
  packaging: string;
  registroSanitario?: string;
  pairings: string[];
  isUniquePrice?: boolean;
  nutrition: NutritionInfo;
  variants: ProductVariant[];
  active?: boolean;
  sortOrder?: number;
}

export interface OrderItemSnapshot {
  variantId: string;
  productName: string;
  presentation: string;
  quantity: number;
  unitPrice: number | null;
  lineTotal: number | null;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  orderMode: OrderMode;
  voucherType: VoucherType;
  rucNumber: string | null;
  notes: string | null;
  items: OrderItemSnapshot[];
  subtotal: number;
  shipping: number;
  total: number;
  hasConsultItems: boolean;
  status: OrderStatus;
  createdAt: string;
}

export interface StoreSettings {
  whatsappNumber: string;
  yapeNumber: string;
  yapeHolder: string;
  yapeQrImage: string | null;
  shippingCost: number;
  freeShippingThreshold: number;
}

export const CATEGORIES: ('Todos' | CategoryName)[] = [
  'Todos',
  'Quesos frescos',
  'Quesos madurados',
  'Quesos innovadores',
  'Untables',
  'Láminas',
  'Yogures',
  'Griego y Kéfir',
  'Leche',
  'Mantequilla y manjar',
  'Trucha',
];

export const PRODUCT_CATEGORIES: CategoryName[] = [
  'Quesos frescos',
  'Quesos madurados',
  'Quesos innovadores',
  'Untables',
  'Láminas',
  'Yogures',
  'Griego y Kéfir',
  'Leche',
  'Mantequilla y manjar',
  'Trucha',
];

export const WHOLESALE_RULES: Record<
  WholesaleGroupId,
  { label: string; min: number; unit: 'kg' | 'und' }
> = {
  frescos: { label: 'quesos frescos', min: 10, unit: 'kg' },
  madurados: { label: 'quesos madurados', min: 6, unit: 'kg' },
  yogures_1k: { label: 'yogures 1 kg', min: 20, unit: 'und' },
  yogures_250: { label: 'yogures 250 ml', min: 20, unit: 'und' },
  griego: { label: 'yogurt griego', min: 12, unit: 'und' },
  kefir: { label: 'kéfir', min: 12, unit: 'und' },
  leche: { label: 'leche fresca', min: 12, unit: 'und' },
  mantequilla: { label: 'mantequilla / ghee', min: 6, unit: 'und' },
  manjar: { label: 'manjar blanco', min: 6, unit: 'und' },
};

export function parseWeightKg(presentation: string): number {
  const lower = presentation.toLowerCase();
  const kgMatch = lower.match(/([\d.]+)\s*kg/);
  if (kgMatch) return parseFloat(kgMatch[1]);
  const gMatch = lower.match(/([\d.]+)\s*g/);
  if (gMatch) return parseFloat(gMatch[1]) / 1000;
  return 0;
}

export function getWholesaleGroup(
  category: CategoryName,
  name: string,
  presentation: string
): WholesaleGroupId | null {
  if (category === 'Quesos frescos' || category === 'Untables') return 'frescos';
  if (category === 'Quesos madurados' || category === 'Quesos innovadores' || category === 'Láminas') {
    return 'madurados';
  }
  if (category === 'Yogures') {
    return presentation.toLowerCase().includes('250') ? 'yogures_250' : 'yogures_1k';
  }
  if (category === 'Griego y Kéfir') {
    return name.toLowerCase().includes('kéfir') ? 'kefir' : 'griego';
  }
  if (category === 'Leche') return 'leche';
  if (category === 'Mantequilla y manjar') {
    return name.toLowerCase().includes('manjar') ? 'manjar' : 'mantequilla';
  }
  return null;
}

export function formatPrice(val: number): string {
  return `S/ ${val.toFixed(2)}`;
}

export function formatYapeDisplay(digits: string): string {
  const clean = digits.replace(/\D/g, '');
  if (clean.length === 9) {
    return `${clean.slice(0, 3)} ${clean.slice(3, 6)} ${clean.slice(6, 9)}`;
  }
  return digits;
}
