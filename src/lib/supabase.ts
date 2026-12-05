import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  BadgeLabel,
  CategoryName,
  OrderItemSnapshot,
  OrderMode,
  OrderRecord,
  OrderStatus,
  ProductItem,
  StoreSettings,
  VoucherType,
} from '../types/store';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

// Almacenamiento en memoria para sesiones de Auth (sin usar localStorage ni sessionStorage)
const memoryAuthMap = new Map<string, string>();
const memoryAuthStorage = {
  getItem: (key: string) => memoryAuthMap.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memoryAuthMap.set(key, value);
  },
  removeItem: (key: string) => {
    memoryAuthMap.delete(key);
  },
};

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey && supabaseUrl.startsWith('https://'));
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: memoryAuthStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }
  return cachedClient;
}

export function isSafeAssetUrl(raw: string): boolean {
  const val = raw.trim();
  if (!val) return true;
  if (val.startsWith('/') && !val.startsWith('//')) return true;
  if (/^data:image\/(jpeg|jpg|png|webp|avif);base64,[a-zA-Z0-9+/=]+$/.test(val)) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

interface DbProductRow {
  id: string;
  name: string;
  category: string;
  image: string;
  badge: string | null;
  award_note: string | null;
  short_desc: string;
  full_desc: string;
  uses: string[] | null;
  shelf_life: string;
  packaging: string;
  registro_sanitario: string | null;
  pairings: string[] | null;
  is_unique_price: boolean;
  nutrition: { protein?: string; fat?: string; calcium?: string } | null;
  variants: ProductItem['variants'] | null;
  active: boolean;
  sort_order: number;
}

function mapDbProduct(row: DbProductRow): ProductItem {
  return {
    id: row.id,
    name: row.name,
    category: row.category as CategoryName,
    image: isSafeAssetUrl(row.image) ? row.image : '',
    badge: (row.badge as BadgeLabel | null) ?? undefined,
    awardNote: row.award_note ?? undefined,
    shortDesc: row.short_desc || '',
    fullDesc: row.full_desc || '',
    uses: Array.isArray(row.uses) ? row.uses : [],
    shelfLife: row.shelf_life || '',
    packaging: row.packaging || '',
    registroSanitario: row.registro_sanitario ?? undefined,
    pairings: Array.isArray(row.pairings) ? row.pairings : [],
    isUniquePrice: Boolean(row.is_unique_price),
    nutrition: {
      protein: row.nutrition?.protein ?? '0 g',
      fat: row.nutrition?.fat ?? '0 g',
      calcium: row.nutrition?.calcium ?? '0 mg',
    },
    variants: Array.isArray(row.variants) ? row.variants : [],
    active: row.active,
    sortOrder: row.sort_order ?? 0,
  };
}

function toDbProductRow(product: ProductItem, sortOrder: number) {
  return {
    id: product.id,
    name: product.name.trim(),
    category: product.category,
    image: isSafeAssetUrl(product.image) ? product.image.trim() : '',
    badge: product.badge ?? null,
    award_note: product.awardNote?.trim() || null,
    short_desc: product.shortDesc.trim(),
    full_desc: product.fullDesc.trim(),
    uses: product.uses,
    shelf_life: product.shelfLife.trim(),
    packaging: product.packaging.trim(),
    registro_sanitario: product.registroSanitario?.trim() || null,
    pairings: product.pairings,
    is_unique_price: Boolean(product.isUniquePrice),
    nutrition: product.nutrition,
    variants: product.variants,
    active: product.active !== false,
    sort_order: sortOrder,
  };
}

export async function checkIsAdminUser(): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { data, error } = await client.rpc('is_admin');
  if (error) return false;
  return Boolean(data);
}

export async function fetchLiveProducts(includeInactive = false): Promise<ProductItem[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  let query = client
    .from('products')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (!includeInactive) {
    query = query.eq('active', true);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }
  return ((data ?? []) as DbProductRow[]).map(mapDbProduct);
}

export async function upsertProductRecord(product: ProductItem, sortOrder = 0): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado.');

  const row = toDbProductRow(product, sortOrder);
  const { error } = await client.from('products').upsert(row, { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

export async function bulkSeedProducts(products: ProductItem[]): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado.');

  const rows = products.map((p, idx) => toDbProductRow(p, idx));
  const { error } = await client.from('products').upsert(rows, { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

export async function toggleProductActive(id: string, active: boolean): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado.');

  const { error } = await client.from('products').update({ active }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteProductRecord(id: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado.');

  const { error } = await client.from('products').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function uploadStoreImage(
  file: File,
  folder: 'products' | 'yape' = 'products'
): Promise<string> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado.');

  if (!ALLOWED_IMAGE_MIME.includes(file.type)) {
    throw new Error('Formato no válido. Sube una imagen JPG, PNG, WebP o AVIF.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('La imagen supera el máximo permitido de 5 MB.');
  }

  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const randomTag = Math.random().toString(36).slice(2, 8);
  const filePath = `${folder}/${Date.now()}_${randomTag}.${ext || 'jpg'}`;

  const { error: uploadError } = await client.storage
    .from('product-images')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = client.storage.from('product-images').getPublicUrl(filePath);
  return data.publicUrl;
}

export function generateOrderCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `ING-${y}${m}${d}-${rand}`;
}

export async function createOrderRecord(payload: {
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
}): Promise<{ orderCode: string; saved: boolean }> {
  const orderCode = generateOrderCode();
  const client = getSupabaseClient();
  if (!client) return { orderCode, saved: false };

  // Insert sin .select() para respetar RLS donde pedidos son solo lectura de admin
  const { error } = await client.from('orders').insert({
    order_code: orderCode,
    customer_name: payload.customerName.trim(),
    customer_phone: payload.customerPhone.trim(),
    customer_address: payload.customerAddress.trim(),
    order_mode: payload.orderMode,
    voucher_type: payload.voucherType,
    ruc_number: payload.rucNumber?.trim() || null,
    notes: payload.notes?.trim() || null,
    items: payload.items,
    subtotal: Number(payload.subtotal.toFixed(2)),
    shipping: Number(payload.shipping.toFixed(2)),
    total: Number(payload.total.toFixed(2)),
    has_consult_items: payload.hasConsultItems,
    status: 'Pendiente de Yape',
  });

  if (error) {
    return { orderCode, saved: false };
  }
  return { orderCode, saved: true };
}

interface DbOrderRow {
  id: string;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  order_mode: OrderMode;
  voucher_type: VoucherType;
  ruc_number: string | null;
  notes: string | null;
  items: OrderItemSnapshot[];
  subtotal: number;
  shipping: number;
  total: number;
  has_consult_items: boolean;
  status: OrderStatus;
  created_at: string;
}

export async function fetchOrders(): Promise<OrderRecord[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado.');

  const { data, error } = await client
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) throw new Error(error.message);

  return ((data ?? []) as DbOrderRow[]).map((row) => ({
    id: row.id,
    orderCode: row.order_code,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerAddress: row.customer_address,
    orderMode: row.order_mode,
    voucherType: row.voucher_type,
    rucNumber: row.ruc_number,
    notes: row.notes,
    items: Array.isArray(row.items) ? row.items : [],
    subtotal: Number(row.subtotal ?? 0),
    shipping: Number(row.shipping ?? 0),
    total: Number(row.total ?? 0),
    hasConsultItems: Boolean(row.has_consult_items),
    status: row.status,
    createdAt: row.created_at,
  }));
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado.');

  const { error } = await client.from('orders').update({ status }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteOrderRecord(id: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado.');

  const { error } = await client.from('orders').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

interface DbSettingsRow {
  whatsapp_number: string;
  yape_number: string;
  yape_holder: string;
  yape_qr_image: string | null;
  shipping_cost: number;
  free_shipping_threshold: number;
}

export async function fetchStoreSettings(): Promise<StoreSettings | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client
    .from('store_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (error || !data) return null;

  const row = data as DbSettingsRow;
  return {
    whatsappNumber: row.whatsapp_number,
    yapeNumber: row.yape_number,
    yapeHolder: row.yape_holder,
    yapeQrImage: row.yape_qr_image && isSafeAssetUrl(row.yape_qr_image) ? row.yape_qr_image : null,
    shippingCost: Number(row.shipping_cost ?? 25),
    freeShippingThreshold: Number(row.free_shipping_threshold ?? 700),
  };
}

export async function saveStoreSettings(settings: StoreSettings): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase no está configurado.');

  const { error } = await client.from('store_settings').upsert(
    {
      id: 1,
      whatsapp_number: settings.whatsappNumber.replace(/\D/g, ''),
      yape_number: settings.yapeNumber.replace(/\D/g, ''),
      yape_holder: settings.yapeHolder.trim(),
      yape_qr_image:
        settings.yapeQrImage && isSafeAssetUrl(settings.yapeQrImage)
          ? settings.yapeQrImage.trim()
          : null,
      shipping_cost: Math.max(0, Number(settings.shippingCost)),
      free_shipping_threshold: Math.max(0, Number(settings.freeShippingThreshold)),
    },
    { onConflict: 'id' }
  );

  if (error) throw new Error(error.message);
}
