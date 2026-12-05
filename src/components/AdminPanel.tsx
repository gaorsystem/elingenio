import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Trash2,
  TrendingUp,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import {
  deleteDemoOrder,
  getDemoOrders,
  getDemoProducts,
  getDemoSettings,
  readImageFileAsDataUrl,
  saveDemoProducts,
  saveDemoSettings,
  updateDemoOrderStatus,
} from '../lib/demoStore';
import {
  bulkSeedProducts,
  checkIsAdminUser,
  deleteOrderRecord,
  deleteProductRecord,
  fetchLiveProducts,
  fetchOrders,
  fetchStoreSettings,
  getSupabaseClient,
  isSafeAssetUrl,
  isSupabaseConfigured,
  saveStoreSettings,
  toggleProductActive,
  updateOrderStatus,
  uploadStoreImage,
  upsertProductRecord,
} from '../lib/supabase';
import {
  CATEGORIES,
  ORDER_STATUSES,
  PRODUCT_CATEGORIES,
  formatPrice,
  getWholesaleGroup,
  parseWeightKg,
  type BadgeLabel,
  type CategoryName,
  type OrderRecord,
  type OrderStatus,
  type ProductItem,
  type ProductVariant,
  type StoreSettings,
} from '../types/store';

interface AdminPanelProps {
  logoUrl: string;
  defaultProducts: ProductItem[];
  defaultSettings: StoreSettings;
  onBackToStore: () => void;
  onCatalogSynced: (products: ProductItem[]) => void;
  onSettingsUpdated: (settings: StoreSettings) => void;
}

interface EditableVariantRow {
  id: string;
  presentation: string;
  priceSinIgv: string;
  priceConIgv: string;
  priceMenor: string;
}

interface ProductFormState {
  id: string;
  name: string;
  category: CategoryName;
  image: string;
  badge: '' | BadgeLabel;
  awardNote: string;
  shortDesc: string;
  fullDesc: string;
  usesText: string;
  shelfLife: string;
  packaging: string;
  registroSanitario: string;
  pairingsText: string;
  isUniquePrice: boolean;
  active: boolean;
  sortOrder: number;
  protein: string;
  fat: string;
  calcium: string;
  variants: EditableVariantRow[];
}

function createEmptyProductForm(nextSortOrder: number): ProductFormState {
  return {
    id: `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    category: 'Quesos madurados',
    image: '',
    badge: '',
    awardNote: '',
    shortDesc: '',
    fullDesc: '',
    usesText: 'Desayunos, Piqueos',
    shelfLife: '60 días refrigerado',
    packaging: 'Al vacío',
    registroSanitario: '',
    pairingsText: '',
    isUniquePrice: false,
    active: true,
    sortOrder: nextSortOrder,
    protein: '24.5 g',
    fat: '26.5 g',
    calcium: '720 mg',
    variants: [
      {
        id: `var_${Date.now()}`,
        presentation: '500 g',
        priceSinIgv: '',
        priceConIgv: '',
        priceMenor: '',
      },
    ],
  };
}

function productToFormState(p: ProductItem, fallbackOrder: number): ProductFormState {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    image: p.image,
    badge: p.badge ?? '',
    awardNote: p.awardNote ?? '',
    shortDesc: p.shortDesc,
    fullDesc: p.fullDesc,
    usesText: p.uses.join(', '),
    shelfLife: p.shelfLife,
    packaging: p.packaging,
    registroSanitario: p.registroSanitario ?? '',
    pairingsText: p.pairings.join(', '),
    isUniquePrice: Boolean(p.isUniquePrice),
    active: p.active !== false,
    sortOrder: p.sortOrder ?? fallbackOrder,
    protein: p.nutrition?.protein ?? '0 g',
    fat: p.nutrition?.fat ?? '0 g',
    calcium: p.nutrition?.calcium ?? '0 mg',
    variants:
      p.variants.length > 0
        ? p.variants.map((v) => ({
            id: v.id,
            presentation: v.presentation,
            priceSinIgv: v.priceSinIgv !== null ? String(v.priceSinIgv) : '',
            priceConIgv: v.priceConIgv !== null ? String(v.priceConIgv) : '',
            priceMenor: v.priceMenor !== null ? String(v.priceMenor) : '',
          }))
        : [
            {
              id: `var_${Date.now()}`,
              presentation: '1 unidad',
              priceSinIgv: '',
              priceConIgv: '',
              priceMenor: '',
            },
          ],
  };
}

function parseNullableNumber(val: string): number | null {
  const clean = val.trim();
  if (!clean) return null;
  const num = Number(clean);
  if (Number.isNaN(num) || num < 0) return null;
  return Number(num.toFixed(2));
}

function statusBadgeStyle(status: OrderStatus): string {
  switch (status) {
    case 'Pendiente de Yape':
      return 'bg-[#FEF7E0] text-[#9A6E04] border-[#D4A017]/40';
    case 'Pago verificado':
      return 'bg-[#EFF6FF] text-[#1E3A8A] border-[#1E3A8A]/25';
    case 'En preparación':
      return 'bg-[#FAF5FC] text-[#742284] border-[#742284]/25';
    case 'Enviado':
      return 'bg-[#ECFEFF] text-[#0E7490] border-[#0E7490]/25';
    case 'Entregado':
      return 'bg-[#ECFDF5] text-[#2F6F16] border-[#5FA82E]/35';
    case 'Cancelado':
      return 'bg-red-50 text-red-700 border-red-200';
  }
}

function buildCustomerPhoneWa(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('51') && digits.length >= 11) return digits;
  if (digits.length === 9 && digits.startsWith('9')) return `51${digits}`;
  return digits;
}

export function AdminPanel({
  logoUrl,
  defaultProducts,
  defaultSettings,
  onBackToStore,
  onCatalogSynced,
  onSettingsUpdated,
}: AdminPanelProps) {
  const configured = isSupabaseConfigured();
  const [authChecking, setAuthChecking] = useState(configured);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [loginEmail, setLoginEmail] = useState('gaorsystem@gmail.com');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'products' | 'orders' | 'settings'>('products');
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Productos
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [prodSearch, setProdSearch] = useState('');
  const [prodCategory, setProdCategory] = useState<'Todos' | CategoryName>('Todos');
  const [editingForm, setEditingForm] = useState<ProductFormState | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [seedingCatalog, setSeedingCatalog] = useState(false);
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);

  // Pedidos
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [orderFilter, setOrderFilter] = useState<'Todos' | OrderStatus>('Todos');
  const [orderSearch, setOrderSearch] = useState('');
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);

  // Configuración
  const [settingsForm, setSettingsForm] = useState<StoreSettings>(defaultSettings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);

  const showStatus = useCallback((type: 'ok' | 'err', text: string) => {
    setBannerMsg({ type, text });
  }, []);

  useEffect(() => {
    if (!bannerMsg) return;
    const t = setTimeout(() => setBannerMsg(null), 4000);
    return () => clearTimeout(t);
  }, [bannerMsg]);

  const loadAdminData = useCallback(async () => {
    setLoadingProducts(true);
    setLoadingOrders(true);
    try {
      if (!configured) {
        const demoProds = getDemoProducts(defaultProducts);
        const demoOrds = getDemoOrders();
        const demoSets = getDemoSettings(defaultSettings);
        setProducts(demoProds);
        onCatalogSynced(demoProds.filter((p) => p.active !== false));
        setOrders(demoOrds);
        setSettingsForm(demoSets);
        onSettingsUpdated(demoSets);
        return;
      }

      const [dbProducts, dbOrders, dbSettings] = await Promise.all([
        fetchLiveProducts(true),
        fetchOrders(),
        fetchStoreSettings(),
      ]);
      const list = dbProducts ?? [];
      setProducts(list);
      onCatalogSynced(list.filter((p) => p.active !== false));
      setOrders(dbOrders);
      if (dbSettings) {
        setSettingsForm(dbSettings);
        onSettingsUpdated(dbSettings);
      }
    } catch (err) {
      showStatus(
        'err',
        err instanceof Error ? err.message : 'No se pudieron cargar los datos del panel.'
      );
    } finally {
      setLoadingProducts(false);
      setLoadingOrders(false);
    }
  }, [configured, defaultProducts, defaultSettings, onCatalogSynced, onSettingsUpdated, showStatus]);

  useEffect(() => {
    if (!configured) {
      setUserEmail('gaorsystem@gmail.com');
      setIsAdmin(true);
      setAuthChecking(false);
      void loadAdminData();
      return;
    }

    const client = getSupabaseClient();
    if (!client) {
      setAuthChecking(false);
      return;
    }

    let mounted = true;

    const verifySession = async () => {
      try {
        const {
          data: { session },
        } = await client.auth.getSession();
        if (!mounted) return;
        if (!session?.user) {
          setUserEmail(null);
          setIsAdmin(false);
          return;
        }
        setUserEmail(session.user.email ?? null);
        const ok = await checkIsAdminUser();
        if (!mounted) return;
        setIsAdmin(ok);
        if (ok) {
          await loadAdminData();
        }
      } finally {
        if (mounted) setAuthChecking(false);
      }
    };

    verifySession();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange(async (_event, session) => {
      if (!mounted) return;
      if (!session?.user) {
        setUserEmail(null);
        setIsAdmin(false);
        return;
      }
      setUserEmail(session.user.email ?? null);
      const ok = await checkIsAdminUser();
      if (!mounted) return;
      setIsAdmin(ok);
      if (ok) {
        await loadAdminData();
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [configured, loadAdminData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client) return;

    setAuthError(null);
    setLoginLoading(true);
    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });
      if (error) {
        setAuthError('Correo o contraseña incorrectos.');
        return;
      }
      if (data.user) {
        setUserEmail(data.user.email ?? null);
        const ok = await checkIsAdminUser();
        setIsAdmin(ok);
        if (!ok) {
          setAuthError('Esta cuenta no tiene permisos de administrador.');
        } else {
          await loadAdminData();
        }
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (!configured) {
      onBackToStore();
      return;
    }
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    setUserEmail(null);
    setIsAdmin(false);
    setLoginPassword('');
  };

  const handleSeedInitialCatalog = async () => {
    setSeedingCatalog(true);
    try {
      if (!configured) {
        const seeded = defaultProducts.map((p, idx) => ({
          ...p,
          active: true,
          sortOrder: idx,
        }));
        saveDemoProducts(seeded);
        setProducts(seeded);
        onCatalogSynced(seeded);
        showStatus('ok', `Catálogo actualizado (${seeded.length} productos).`);
        return;
      }
      await bulkSeedProducts(defaultProducts);
      await loadAdminData();
      showStatus('ok', `Catálogo sincronizado (${defaultProducts.length} productos guardados).`);
    } catch (err) {
      showStatus(
        'err',
        err instanceof Error ? err.message : 'Error al importar catálogo inicial.'
      );
    } finally {
      setSeedingCatalog(false);
    }
  };

  const handleUploadProductPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingForm) return;
    setUploadingPhoto(true);
    try {
      const publicUrl = configured
        ? await uploadStoreImage(file, 'products')
        : await readImageFileAsDataUrl(file);
      setEditingForm((prev) => (prev ? { ...prev, image: publicUrl } : prev));
      showStatus('ok', 'Imagen cargada correctamente.');
    } catch (err) {
      showStatus('err', err instanceof Error ? err.message : 'No se pudo subir la imagen.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingForm) return;

    if (!editingForm.name.trim()) {
      showStatus('err', 'Ingresa el nombre del producto.');
      return;
    }
    if (!isSafeAssetUrl(editingForm.image)) {
      showStatus('err', 'La URL de la imagen debe iniciar con https:// o /.');
      return;
    }

    const cleanVariants: ProductVariant[] = editingForm.variants
      .filter((v) => v.presentation.trim().length > 0)
      .map((v, idx) => ({
        id: v.id || `${editingForm.id}__${idx}__${Date.now()}`,
        presentation: v.presentation.trim(),
        priceSinIgv: parseNullableNumber(v.priceSinIgv),
        priceConIgv: parseNullableNumber(v.priceConIgv),
        priceMenor: parseNullableNumber(v.priceMenor),
        unitWeightKg: parseWeightKg(v.presentation),
        wholesaleGroup: getWholesaleGroup(
          editingForm.category,
          editingForm.name,
          v.presentation
        ),
      }));

    if (cleanVariants.length === 0) {
      showStatus('err', 'Agrega al menos una presentación (ej. 500 g o 1 unidad).');
      return;
    }

    const item: ProductItem = {
      id: editingForm.id,
      name: editingForm.name.trim(),
      category: editingForm.category,
      image: editingForm.image.trim(),
      badge: editingForm.badge || undefined,
      awardNote: editingForm.awardNote.trim() || undefined,
      shortDesc: editingForm.shortDesc.trim(),
      fullDesc: editingForm.fullDesc.trim() || editingForm.shortDesc.trim(),
      uses: editingForm.usesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      shelfLife: editingForm.shelfLife.trim() || '25 días refrigerado',
      packaging: editingForm.packaging.trim() || 'Al vacío',
      registroSanitario: editingForm.registroSanitario.trim() || undefined,
      pairings: editingForm.pairingsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      isUniquePrice: editingForm.isUniquePrice,
      active: editingForm.active,
      sortOrder: editingForm.sortOrder,
      nutrition: {
        protein: editingForm.protein.trim() || '0 g',
        fat: editingForm.fat.trim() || '0 g',
        calcium: editingForm.calcium.trim() || '0 mg',
      },
      variants: cleanVariants,
    };

    setSavingProduct(true);
    try {
      if (!configured) {
        const exists = products.some((p) => p.id === item.id);
        const nextProducts = exists
          ? products.map((p) => (p.id === item.id ? item : p))
          : [item, ...products];
        saveDemoProducts(nextProducts);
        setProducts(nextProducts);
        onCatalogSynced(nextProducts.filter((p) => p.active !== false));
        setEditingForm(null);
        showStatus('ok', 'Producto guardado y publicado en la tienda.');
        return;
      }

      await upsertProductRecord(item, editingForm.sortOrder);
      setEditingForm(null);
      await loadAdminData();
      showStatus('ok', 'Producto guardado y publicado en la tienda.');
    } catch (err) {
      showStatus('err', err instanceof Error ? err.message : 'Error al guardar el producto.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleActive = async (p: ProductItem) => {
    const nextActive = p.active === false;
    try {
      if (!configured) {
        const nextProducts = products.map((item) =>
          item.id === p.id ? { ...item, active: nextActive } : item
        );
        saveDemoProducts(nextProducts);
        setProducts(nextProducts);
        onCatalogSynced(nextProducts.filter((item) => item.active !== false));
        showStatus(
          'ok',
          nextActive ? `${p.name} ahora es visible en la tienda.` : `${p.name} ocultado del catálogo.`
        );
        return;
      }

      await toggleProductActive(p.id, nextActive);
      await loadAdminData();
      showStatus(
        'ok',
        nextActive ? `${p.name} ahora es visible en la tienda.` : `${p.name} ocultado del catálogo.`
      );
    } catch (err) {
      showStatus('err', err instanceof Error ? err.message : 'Error al cambiar visibilidad.');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      if (!configured) {
        const nextProducts = products.filter((item) => item.id !== id);
        saveDemoProducts(nextProducts);
        setProducts(nextProducts);
        onCatalogSynced(nextProducts.filter((item) => item.active !== false));
        setConfirmDeleteProdId(null);
        showStatus('ok', 'Producto eliminado del catálogo.');
        return;
      }

      await deleteProductRecord(id);
      setConfirmDeleteProdId(null);
      await loadAdminData();
      showStatus('ok', 'Producto eliminado.');
    } catch (err) {
      showStatus('err', err instanceof Error ? err.message : 'No se pudo eliminar el producto.');
    }
  };

  const handleOrderStatusChange = async (orderId: string, status: OrderStatus) => {
    try {
      if (!configured) {
        const updated = updateDemoOrderStatus(orderId, status);
        setOrders(updated);
        showStatus('ok', `Estado actualizado a "${status}".`);
        return;
      }

      await updateOrderStatus(orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
      showStatus('ok', `Estado actualizado a "${status}".`);
    } catch (err) {
      showStatus('err', err instanceof Error ? err.message : 'No se pudo actualizar el pedido.');
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      if (!configured) {
        const updated = deleteDemoOrder(orderId);
        setOrders(updated);
        setConfirmDeleteOrderId(null);
        showStatus('ok', 'Pedido eliminado.');
        return;
      }

      await deleteOrderRecord(orderId);
      setConfirmDeleteOrderId(null);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      showStatus('ok', 'Pedido eliminado.');
    } catch (err) {
      showStatus('err', err instanceof Error ? err.message : 'No se pudo eliminar el pedido.');
    }
  };

  const handleUploadYapeQr = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQr(true);
    try {
      const publicUrl = configured
        ? await uploadStoreImage(file, 'yape')
        : await readImageFileAsDataUrl(file);
      setSettingsForm((prev) => ({ ...prev, yapeQrImage: publicUrl }));
      showStatus('ok', 'QR de Yape cargado. Presiona "Guardar configuración" para publicar.');
    } catch (err) {
      showStatus('err', err instanceof Error ? err.message : 'Error al subir imagen QR.');
    } finally {
      setUploadingQr(false);
      e.target.value = '';
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (settingsForm.yapeQrImage && !isSafeAssetUrl(settingsForm.yapeQrImage)) {
      showStatus('err', 'URL del QR inválida.');
      return;
    }
    setSavingSettings(true);
    try {
      if (!configured) {
        saveDemoSettings(settingsForm);
        onSettingsUpdated(settingsForm);
        showStatus('ok', 'Configuración guardada y aplicada en la tienda.');
        return;
      }

      await saveStoreSettings(settingsForm);
      onSettingsUpdated(settingsForm);
      showStatus('ok', 'Configuración guardada y aplicada a la tienda.');
    } catch (err) {
      showStatus('err', err instanceof Error ? err.message : 'Error al guardar configuración.');
    } finally {
      setSavingSettings(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (prodCategory !== 'Todos' && p.category !== prodCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.variants.some((v) => v.presentation.toLowerCase().includes(q))
      );
    });
  }, [products, prodSearch, prodCategory]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter !== 'Todos' && o.status !== orderFilter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.customerAddress.toLowerCase().includes(q)
      );
    });
  }, [orders, orderFilter, orderSearch]);

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'Pendiente de Yape').length,
    [orders]
  );

  const visibleProductsCount = useMemo(
    () => products.filter((p) => p.active !== false).length,
    [products]
  );

  const activeSalesTotal = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'Cancelado')
        .reduce((acc, o) => acc + (Number(o.total) || 0), 0),
    [orders]
  );

  // Pantalla de verificación inicial (solo en producción autenticada)
  if (configured && authChecking) {
    return (
      <div className="min-h-screen bg-[#FBF9F4] flex flex-col items-center justify-center p-6 text-center">
        <img src={logoUrl} alt="El Ingenio" className="h-14 w-auto mb-4" />
        <p className="text-sm font-medium text-[#1E3A8A]">Verificando sesión de administrador...</p>
      </div>
    );
  }

  // Pantalla de inicio de sesión Admin (en producción autenticada)
  if (configured && (!userEmail || !isAdmin)) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#0F1F4B] to-[#1E3A8A] flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <img src={logoUrl} alt="El Ingenio del Valle Azul" className="h-14 w-auto mx-auto" />
            <h1 className="font-display text-2xl font-bold text-[#1E3A8A]">
              Panel Administrativo
            </h1>
            <p className="text-xs text-[#64748B]">
              Acceso exclusivo para gestionar productos, fotos, precios y pedidos.
            </p>
          </div>

          {userEmail && !isAdmin ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs text-red-700">
                La cuenta <strong>{userEmail}</strong> no tiene permisos de administrador asignados.
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full min-h-[44px] rounded-xl bg-[#1E3A8A] text-white text-sm font-semibold cursor-pointer"
              >
                Cerrar sesión e intentar con otra cuenta
              </button>
            </div>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E3A8A] mb-1">
                  Correo administrador
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/20 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E3A8A] mb-1">
                  Contraseña
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/20 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label="Mostrar u ocultar contraseña"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-[#1E3A8A] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full min-h-[46px] rounded-xl bg-[#1E3A8A] hover:bg-[#172D6B] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <Lock className="w-4 h-4" />
                <span>{loginLoading ? 'Ingresando...' : 'Ingresar al panel'}</span>
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={onBackToStore}
            className="w-full py-2.5 rounded-xl border border-[#1E3A8A]/15 text-xs font-semibold text-[#1E3A8A] hover:bg-[#F3EFE6] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver a la tienda</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBF9F4] text-[#172554] pb-16">
      {/* Header Admin */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#1E3A8A]/10">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src={logoUrl} alt="El Ingenio" className="h-9 sm:h-11 w-auto shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <div className="font-display text-sm sm:text-lg font-bold text-[#1E3A8A] truncate">
                  Panel de Gestión · El Ingenio
                </div>
                {!configured && (
                  <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-[#ECFDF5] border border-[#5FA82E]/30 text-[10px] font-bold text-[#2F6F16] whitespace-nowrap">
                    Catálogo en vivo
                  </span>
                )}
              </div>
              <div className="text-[10px] sm:text-xs text-[#64748B] truncate">
                {userEmail || 'Administración comercial'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToStore}
              className="px-3 py-1.5 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold hover:bg-[#172D6B] flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Ver tienda</span>
            </button>
            {configured && (
              <button
                type="button"
                onClick={handleSignOut}
                className="px-3 py-1.5 rounded-xl bg-[#1E3A8A]/8 text-[#1E3A8A] text-xs font-semibold hover:bg-red-50 hover:text-red-700 flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            )}
          </div>
        </div>

        {/* Pestañas de navegación Admin */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pb-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'products'
                ? 'bg-[#1E3A8A] text-white'
                : 'bg-[#F3EFE6] text-[#475569] hover:text-[#1E3A8A]'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Productos ({products.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-[#1E3A8A] text-white'
                : 'bg-[#F3EFE6] text-[#475569] hover:text-[#1E3A8A]'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Pedidos ({orders.length})</span>
            {pendingOrdersCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-[#D4A017] text-[#172554] text-[10px] font-bold">
                {pendingOrdersCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-[#1E3A8A] text-white'
                : 'bg-[#F3EFE6] text-[#475569] hover:text-[#1E3A8A]'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Configuración & Yape</span>
          </button>
        </div>
      </header>

      {/* Banner de notificaciones */}
      {bannerMsg && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4">
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 border ${
              bannerMsg.type === 'ok'
                ? 'bg-[#ECFDF5] border-[#5FA82E]/35 text-[#2F6F16]'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            <span>{bannerMsg.text}</span>
            <button
              type="button"
              onClick={() => setBannerMsg(null)}
              className="p-1 cursor-pointer"
              aria-label="Cerrar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-3 sm:px-6 pt-5 space-y-5">
        {/* Resumen ejecutivo para vista de negocio */}
        <section
          aria-label="Resumen comercial"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
        >
          <div className="bg-white rounded-2xl border border-[#1E3A8A]/10 p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#64748B]">
              <span>Productos activos</span>
              <Package className="w-4 h-4 text-[#1E3A8A]" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-[#1E3A8A] tabular-nums">
              {visibleProductsCount}{' '}
              <span className="text-xs font-sans font-medium text-[#64748B]">
                / {products.length} total
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#1E3A8A]/10 p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#64748B]">
              <span>Pedidos registrados</span>
              <ShoppingBag className="w-4 h-4 text-[#D4A017]" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-[#1E3A8A] tabular-nums flex items-baseline gap-2">
              <span>{orders.length}</span>
              {pendingOrdersCount > 0 && (
                <span className="text-[11px] font-sans font-semibold text-[#9A6E04]">
                  {pendingOrdersCount} por verificar
                </span>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#1E3A8A]/10 p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#64748B]">
              <span>Ventas acumuladas</span>
              <TrendingUp className="w-4 h-4 text-[#5FA82E]" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-[#2F6F16] tabular-nums">
              {formatPrice(activeSalesTotal)}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#1E3A8A]/10 p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#64748B]">
              <span>Envío gratis desde</span>
              <Truck className="w-4 h-4 text-[#1E3A8A]" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-[#1E3A8A] tabular-nums">
              {formatPrice(settingsForm.freeShippingThreshold)}
            </div>
          </div>
        </section>

        {/* ================================================================ */}
        {/* TAB 1: PRODUCTOS                                                 */}
        {/* ================================================================ */}
        {activeTab === 'products' && (
          <>
            <div className="bg-white rounded-2xl border border-[#1E3A8A]/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#1E3A8A]/50 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={prodSearch}
                    onChange={(e) => setProdSearch(e.target.value)}
                    placeholder="Buscar producto o presentación..."
                    className="w-full min-h-[42px] pl-9 pr-3 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25"
                  />
                </div>
                <select
                  value={prodCategory}
                  onChange={(e) => setProdCategory(e.target.value as 'Todos' | CategoryName)}
                  className="min-h-[42px] px-3 text-xs sm:text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl font-medium"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {configured && (
                  <button
                    type="button"
                    onClick={handleSeedInitialCatalog}
                    disabled={seedingCatalog}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D4A017]/50 bg-[#FEF7E0] hover:bg-[#FDE68A]/70 text-[#9A6E04] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{seedingCatalog ? 'Importando...' : 'Importar catálogo base'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setEditingForm(createEmptyProductForm(products.length))}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#5FA82E] hover:bg-[#4F8E25] text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nuevo producto</span>
                </button>
              </div>
            </div>

            {loadingProducts ? (
              <div className="bg-white rounded-2xl p-10 text-center text-sm text-[#64748B]">
                Cargando catálogo de productos...
              </div>
            ) : products.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#1E3A8A]/10 p-8 sm:p-10 text-center space-y-4">
                <Package className="w-10 h-10 text-[#1E3A8A]/35 mx-auto" />
                <div>
                  <h2 className="font-display text-xl font-bold text-[#1E3A8A]">
                    No hay productos cargados aún
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475569] mt-1 max-w-md mx-auto">
                    Importa automáticamente todos tus quesos, yogures, lácteos y cortes de trucha con un clic o crea uno nuevo.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSeedInitialCatalog}
                  disabled={seedingCatalog}
                  className="px-5 py-3 rounded-xl bg-[#1E3A8A] text-white text-sm font-bold cursor-pointer"
                >
                  {seedingCatalog ? 'Importando catálogo...' : `Cargar ${defaultProducts.length} productos ahora`}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredProducts.map((p, idx) => (
                  <div
                    key={p.id}
                    className={`bg-white rounded-2xl border p-4 flex flex-col gap-3 shadow-xs ${
                      p.active === false ? 'border-slate-300 opacity-75' : 'border-[#1E3A8A]/12'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-20 h-16 rounded-xl overflow-hidden bg-[#F3EFE6] shrink-0">
                        {p.image ? (
                          <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-400">
                            <Package className="w-6 h-6" />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#5FA82E] truncate">
                            {p.category}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              p.active === false
                                ? 'bg-slate-200 text-slate-600'
                                : 'bg-[#ECFDF5] text-[#2F6F16]'
                            }`}
                          >
                            {p.active === false ? 'Oculto' : 'Visible'}
                          </span>
                        </div>
                        <h3 className="font-display text-base font-bold text-[#1E3A8A] leading-snug line-clamp-2">
                          {p.name}
                        </h3>
                        <p className="text-[11px] text-[#64748B] mt-0.5">
                          {p.variants.length}{' '}
                          {p.variants.length === 1 ? 'presentación' : 'presentaciones'}
                        </p>
                      </div>
                    </div>

                    {/* Resumen rápido de precios */}
                    <div className="bg-[#FBF9F4] rounded-xl p-2.5 space-y-1 text-[11px]">
                      {p.variants.slice(0, 3).map((v) => (
                        <div key={v.id} className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#172554]">{v.presentation}</span>
                          <span className="text-[#475569] tabular-nums">
                            Menor: {v.priceMenor !== null ? formatPrice(v.priceMenor) : 'Consultar'} ·
                            Mayor: {v.priceConIgv !== null ? formatPrice(v.priceConIgv) : 'Cotizar'}
                          </span>
                        </div>
                      ))}
                      {p.variants.length > 3 && (
                        <div className="text-[10px] text-[#64748B]">
                          +{p.variants.length - 3} presentaciones más
                        </div>
                      )}
                    </div>

                    {/* Acciones */}
                    <div className="mt-auto pt-2 border-t border-[#1E3A8A]/10 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(p)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#1E3A8A]/15 text-[11px] font-semibold text-[#475569] hover:text-[#1E3A8A] cursor-pointer"
                      >
                        {p.active === false ? 'Mostrar' : 'Ocultar'}
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingForm(productToFormState(p, idx))}
                          className="px-3 py-1.5 rounded-lg bg-[#1E3A8A] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>

                        {confirmDeleteProdId === p.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Sí
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProdId(null)}
                              className="px-2 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProdId(p.id)}
                            aria-label={`Eliminar ${p.name}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ================================================================ */}
        {/* TAB 2: PEDIDOS                                                   */}
        {/* ================================================================ */}
        {activeTab === 'orders' && (
          <>
            <div className="bg-white rounded-2xl border border-[#1E3A8A]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#1E3A8A]/50 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Buscar por código, cliente, teléfono o distrito..."
                    className="w-full min-h-[42px] pl-9 pr-3 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl focus:outline-none"
                  />
                </div>
                <select
                  value={orderFilter}
                  onChange={(e) => setOrderFilter(e.target.value as 'Todos' | OrderStatus)}
                  className="min-h-[42px] px-3 text-xs sm:text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl font-medium"
                >
                  <option value="Todos">Todos los estados</option>
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={loadAdminData}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Actualizar</span>
              </button>
            </div>

            {loadingOrders ? (
              <div className="bg-white rounded-2xl p-10 text-center text-sm text-[#64748B]">
                Cargando pedidos...
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#1E3A8A]/10 p-10 text-center space-y-2">
                <ShoppingBag className="w-10 h-10 text-[#1E3A8A]/30 mx-auto" />
                <p className="font-display text-lg font-bold text-[#1E3A8A]">
                  Sin pedidos registrados todavía
                </p>
                <p className="text-xs text-[#64748B]">
                  Cada pedido que confirmen los clientes en la tienda aparecerá aquí automáticamente.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((order) => {
                  const waPhone = buildCustomerPhoneWa(order.customerPhone);
                  return (
                    <div
                      key={order.id}
                      className="bg-white rounded-2xl border border-[#1E3A8A]/12 p-4 sm:p-5 shadow-xs space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#1E3A8A]/10">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-bold text-[#1E3A8A]">
                              {order.orderCode}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border ${statusBadgeStyle(
                                order.status
                              )}`}
                            >
                              {order.status}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-[#F3EFE6] text-[#172554] text-[10px] font-bold">
                              {order.orderMode}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#64748B] mt-1">
                            {new Date(order.createdAt).toLocaleString('es-PE')}
                          </div>
                        </div>

                        <div className="text-left sm:text-right">
                          <div className="text-lg font-bold text-[#1E3A8A] tabular-nums">
                            {order.hasConsultItems && order.subtotal === 0
                              ? 'Por confirmar'
                              : `${formatPrice(order.total)}${
                                  order.hasConsultItems ? ' + cotiz.' : ''
                                }`}
                          </div>
                          <div className="text-[11px] text-[#64748B]">
                            {order.voucherType}
                            {order.rucNumber ? ` · RUC ${order.rucNumber}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="bg-[#FBF9F4] rounded-xl p-3 space-y-1">
                          <div className="font-semibold text-[#1E3A8A]">Cliente y entrega</div>
                          <div>
                            <strong>Nombre:</strong> {order.customerName}
                          </div>
                          <div>
                            <strong>Teléfono:</strong> {order.customerPhone}
                          </div>
                          <div>
                            <strong>Dirección:</strong> {order.customerAddress}
                          </div>
                          {order.notes && (
                            <div>
                              <strong>Notas:</strong> {order.notes}
                            </div>
                          )}
                        </div>

                        <div className="bg-[#FBF9F4] rounded-xl p-3 space-y-1">
                          <div className="font-semibold text-[#1E3A8A]">Productos</div>
                          {order.items.map((it, i) => (
                            <div key={i} className="flex justify-between gap-2">
                              <span>
                                {it.quantity} × {it.productName} ({it.presentation})
                              </span>
                              <span className="font-semibold tabular-nums shrink-0">
                                {it.lineTotal !== null ? formatPrice(it.lineTotal) : 'Consultar'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-semibold text-[#475569]">Estado:</label>
                          <select
                            value={order.status}
                            onChange={(e) =>
                              handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                            }
                            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-[#FBF9F4] border border-[#1E3A8A]/20 rounded-xl"
                          >
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex items-center gap-2">
                          {waPhone && (
                            <a
                              href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
                                `Hola ${order.customerName}, te escribimos de El Ingenio del Valle Azul sobre tu pedido ${order.orderCode}.`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#1EB857] text-white text-xs font-bold flex items-center gap-1.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Escribir al cliente</span>
                            </a>
                          )}

                          {confirmDeleteOrderId === order.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteOrder(order.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
                              >
                                Eliminar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteOrderId(null)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOrderId(order.id)}
                              aria-label="Eliminar pedido"
                              className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* ================================================================ */}
        {/* TAB 3: CONFIGURACIÓN & QR DE YAPE                                */}
        {/* ================================================================ */}
        {activeTab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="max-w-2xl bg-white rounded-2xl border border-[#1E3A8A]/12 p-5 sm:p-7 space-y-5 shadow-xs"
          >
            <div>
              <h2 className="font-display text-xl font-bold text-[#1E3A8A]">
                Datos de contacto, envío y Yape
              </h2>
              <p className="text-xs text-[#64748B] mt-1">
                Cualquier cambio aquí se refleja automáticamente en la tienda online y en el checkout.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E3A8A] mb-1">
                  WhatsApp pedidos (51 + número)
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.whatsappNumber}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, whatsappNumber: e.target.value }))
                  }
                  className="w-full min-h-[42px] px-3.5 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E3A8A] mb-1">
                  Número Yape (9 dígitos)
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.yapeNumber}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, yapeNumber: e.target.value }))
                  }
                  className="w-full min-h-[42px] px-3.5 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#1E3A8A] mb-1">
                  Titular de la cuenta Yape
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.yapeHolder}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, yapeHolder: e.target.value }))
                  }
                  className="w-full min-h-[42px] px-3.5 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E3A8A] mb-1">
                  Costo de envío estándar (S/)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  required
                  value={settingsForm.shippingCost}
                  onChange={(e) =>
                    setSettingsForm((s) => ({
                      ...s,
                      shippingCost: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full min-h-[42px] px-3.5 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E3A8A] mb-1">
                  Envío gratis desde (S/)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  required
                  value={settingsForm.freeShippingThreshold}
                  onChange={(e) =>
                    setSettingsForm((s) => ({
                      ...s,
                      freeShippingThreshold: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full min-h-[42px] px-3.5 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl"
                />
              </div>
            </div>

            {/* Subida de imagen QR oficial de Yape */}
            <div className="rounded-xl bg-[#FAF5FC] border border-[#742284]/25 p-4 space-y-3">
              <div className="text-xs font-bold text-[#5F1D6D]">Imagen QR oficial de Yape</div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                {settingsForm.yapeQrImage ? (
                  <img
                    src={settingsForm.yapeQrImage}
                    alt="QR Yape"
                    className="w-24 h-24 rounded-xl object-contain bg-white border border-[#742284]/25 p-1"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-xl bg-white border border-dashed border-[#742284]/35 flex items-center justify-center text-[11px] text-[#742284]/70 text-center p-2">
                    Sin QR subido
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <label className="min-h-[40px] px-4 py-2 rounded-xl bg-[#742284] hover:bg-[#5F1D6D] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>{uploadingQr ? 'Subiendo QR...' : 'Subir imagen QR'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleUploadYapeQr}
                      className="hidden"
                    />
                  </label>

                  {settingsForm.yapeQrImage && (
                    <button
                      type="button"
                      onClick={() => setSettingsForm((s) => ({ ...s, yapeQrImage: null }))}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-semibold cursor-pointer"
                    >
                      Quitar QR
                    </button>
                  )}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[46px] px-6 py-3 rounded-xl bg-[#1E3A8A] hover:bg-[#172D6B] disabled:opacity-60 text-white text-sm font-bold flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <Save className="w-4 h-4" />
              <span>{savingSettings ? 'Guardando...' : 'Guardar configuración'}</span>
            </button>
          </form>
        )}
      </main>

      {/* ================================================================== */}
      {/* MODAL CREAR / EDITAR PRODUCTO                                      */}
      {/* ================================================================== */}
      {editingForm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Editar producto"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingForm(null)}
        >
          <div
            className="w-full sm:max-w-2xl max-h-[92dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[#1E3A8A]/15"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-white px-5 py-4 border-b border-[#1E3A8A]/10 flex items-center justify-between gap-3">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#1E3A8A]">
                {products.some((p) => p.id === editingForm.id)
                  ? `Editar: ${editingForm.name || 'Producto'}`
                  : 'Nuevo producto'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingForm(null)}
                aria-label="Cerrar modal"
                className="p-2 rounded-xl text-[#1E3A8A] hover:bg-[#F3EFE6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-5 space-y-4">
              {/* Foto + Subida directa a Supabase Storage */}
              <div className="rounded-xl bg-[#FBF9F4] border border-[#1E3A8A]/12 p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="w-28 h-24 rounded-xl overflow-hidden bg-[#F3EFE6] border border-[#1E3A8A]/10 shrink-0">
                  {editingForm.image ? (
                    <img
                      src={editingForm.image}
                      alt="Vista previa"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <ImagePlus className="w-7 h-7" />
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3.5 py-2 rounded-xl bg-[#1E3A8A] hover:bg-[#172D6B] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingPhoto ? 'Subiendo foto...' : 'Subir foto real'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        onChange={handleUploadProductPhoto}
                        className="hidden"
                      />
                    </label>
                    <span className="text-[11px] text-[#64748B]">JPG, PNG o WebP (máx. 5 MB)</span>
                  </div>
                  <input
                    type="text"
                    value={editingForm.image}
                    onChange={(e) =>
                      setEditingForm((prev) => (prev ? { ...prev, image: e.target.value } : prev))
                    }
                    placeholder="O pega la URL de la imagen (https://...)"
                    className="w-full min-h-[38px] px-3 text-xs bg-white border border-[#1E3A8A]/15 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#1E3A8A] mb-1">
                    Nombre del producto *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingForm.name}
                    onChange={(e) =>
                      setEditingForm((prev) => (prev ? { ...prev, name: e.target.value } : prev))
                    }
                    className="w-full min-h-[42px] px-3 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E3A8A] mb-1">
                    Categoría
                  </label>
                  <select
                    value={editingForm.category}
                    onChange={(e) =>
                      setEditingForm((prev) =>
                        prev ? { ...prev, category: e.target.value as CategoryName } : prev
                      )
                    }
                    className="w-full min-h-[42px] px-3 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl"
                  >
                    {PRODUCT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E3A8A] mb-1">
                    Etiqueta destacada
                  </label>
                  <select
                    value={editingForm.badge}
                    onChange={(e) =>
                      setEditingForm((prev) =>
                        prev ? { ...prev, badge: e.target.value as '' | BadgeLabel } : prev
                      )
                    }
                    className="w-full min-h-[42px] px-3 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl"
                  >
                    <option value="">Sin etiqueta</option>
                    <option value="Premiado">Premiado</option>
                    <option value="Más vendido">Más vendido</option>
                    <option value="Nuevo">Nuevo</option>
                    <option value="Sin azúcar añadida">Sin azúcar añadida</option>
                  </select>
                </div>

                <div className="sm:col-span-2 flex flex-wrap items-center gap-5 pt-1">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#172554] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingForm.active}
                      onChange={(e) =>
                        setEditingForm((prev) =>
                          prev ? { ...prev, active: e.target.checked } : prev
                        )
                      }
                      className="w-4 h-4 accent-[#5FA82E]"
                    />
                    <span>Visible en la tienda</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-semibold text-[#172554] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingForm.isUniquePrice}
                      onChange={(e) =>
                        setEditingForm((prev) =>
                          prev ? { ...prev, isUniquePrice: e.target.checked } : prev
                        )
                      }
                      className="w-4 h-4 accent-[#1E3A8A]"
                    />
                    <span>Precio único (como trucha)</span>
                  </label>
                </div>
              </div>

              {/* Presentaciones y precios */}
              <div className="rounded-xl border border-[#1E3A8A]/15 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1E3A8A]">
                    Presentaciones y precios (S/)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingForm((prev) =>
                        prev
                          ? {
                              ...prev,
                              variants: [
                                ...prev.variants,
                                {
                                  id: `var_${Date.now()}_${prev.variants.length}`,
                                  presentation: '',
                                  priceSinIgv: '',
                                  priceConIgv: '',
                                  priceMenor: '',
                                },
                              ],
                            }
                          : prev
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#1E3A8A]/10 text-[#1E3A8A] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Presentación</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {editingForm.variants.map((v, vIdx) => (
                    <div
                      key={v.id}
                      className="grid grid-cols-12 gap-2 items-center bg-[#FBF9F4] p-2 rounded-xl"
                    >
                      <input
                        type="text"
                        placeholder="Ej. 1 kg"
                        value={v.presentation}
                        onChange={(e) =>
                          setEditingForm((prev) => {
                            if (!prev) return prev;
                            const next = [...prev.variants];
                            next[vIdx] = { ...next[vIdx], presentation: e.target.value };
                            return { ...prev, variants: next };
                          })
                        }
                        className="col-span-12 sm:col-span-3 min-h-[36px] px-2.5 text-xs bg-white border border-[#1E3A8A]/15 rounded-lg"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Menor"
                        value={v.priceMenor}
                        onChange={(e) =>
                          setEditingForm((prev) => {
                            if (!prev) return prev;
                            const next = [...prev.variants];
                            next[vIdx] = { ...next[vIdx], priceMenor: e.target.value };
                            return { ...prev, variants: next };
                          })
                        }
                        className="col-span-4 sm:col-span-3 min-h-[36px] px-2 text-xs bg-white border border-[#1E3A8A]/15 rounded-lg"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Mayor c/IGV"
                        value={v.priceConIgv}
                        onChange={(e) =>
                          setEditingForm((prev) => {
                            if (!prev) return prev;
                            const next = [...prev.variants];
                            next[vIdx] = { ...next[vIdx], priceConIgv: e.target.value };
                            return { ...prev, variants: next };
                          })
                        }
                        className="col-span-4 sm:col-span-2 min-h-[36px] px-2 text-xs bg-white border border-[#1E3A8A]/15 rounded-lg"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Mayor s/IGV"
                        value={v.priceSinIgv}
                        onChange={(e) =>
                          setEditingForm((prev) => {
                            if (!prev) return prev;
                            const next = [...prev.variants];
                            next[vIdx] = { ...next[vIdx], priceSinIgv: e.target.value };
                            return { ...prev, variants: next };
                          })
                        }
                        className="col-span-3 sm:col-span-3 min-h-[36px] px-2 text-xs bg-white border border-[#1E3A8A]/15 rounded-lg"
                      />
                      <button
                        type="button"
                        disabled={editingForm.variants.length <= 1}
                        onClick={() =>
                          setEditingForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  variants: prev.variants.filter((_, idx) => idx !== vIdx),
                                }
                              : prev
                          )
                        }
                        className="col-span-1 flex justify-center text-slate-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                        aria-label="Quitar presentación"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <p className="text-[10px] text-[#64748B]">
                    Deja vacío un precio para mostrar &quot;Consultar precio&quot;.
                  </p>
                </div>
              </div>

              {/* Descripciones y Tabla Nutricional */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1E3A8A] mb-1">
                    Descripción corta
                  </label>
                  <input
                    type="text"
                    value={editingForm.shortDesc}
                    onChange={(e) =>
                      setEditingForm((prev) =>
                        prev ? { ...prev, shortDesc: e.target.value } : prev
                      )
                    }
                    className="w-full min-h-[40px] px-3 text-xs sm:text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E3A8A] mb-1">
                    Descripción completa
                  </label>
                  <textarea
                    rows={3}
                    value={editingForm.fullDesc}
                    onChange={(e) =>
                      setEditingForm((prev) =>
                        prev ? { ...prev, fullDesc: e.target.value } : prev
                      )
                    }
                    className="w-full p-3 text-xs sm:text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1E3A8A] mb-1">
                      Proteínas (por 100g)
                    </label>
                    <input
                      type="text"
                      value={editingForm.protein}
                      onChange={(e) =>
                        setEditingForm((prev) =>
                          prev ? { ...prev, protein: e.target.value } : prev
                        )
                      }
                      className="w-full min-h-[38px] px-2.5 text-xs bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1E3A8A] mb-1">
                      Grasas (por 100g)
                    </label>
                    <input
                      type="text"
                      value={editingForm.fat}
                      onChange={(e) =>
                        setEditingForm((prev) => (prev ? { ...prev, fat: e.target.value } : prev))
                      }
                      className="w-full min-h-[38px] px-2.5 text-xs bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1E3A8A] mb-1">
                      Calcio (por 100g)
                    </label>
                    <input
                      type="text"
                      value={editingForm.calcium}
                      onChange={(e) =>
                        setEditingForm((prev) =>
                          prev ? { ...prev, calcium: e.target.value } : prev
                        )
                      }
                      className="w-full min-h-[38px] px-2.5 text-xs bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1E3A8A] mb-1">
                      Vida útil
                    </label>
                    <input
                      type="text"
                      value={editingForm.shelfLife}
                      onChange={(e) =>
                        setEditingForm((prev) =>
                          prev ? { ...prev, shelfLife: e.target.value } : prev
                        )
                      }
                      className="w-full min-h-[38px] px-2.5 text-xs bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1E3A8A] mb-1">
                      Envase
                    </label>
                    <input
                      type="text"
                      value={editingForm.packaging}
                      onChange={(e) =>
                        setEditingForm((prev) =>
                          prev ? { ...prev, packaging: e.target.value } : prev
                        )
                      }
                      className="w-full min-h-[38px] px-2.5 text-xs bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1E3A8A] mb-1">
                      Usos (separados por coma)
                    </label>
                    <input
                      type="text"
                      value={editingForm.usesText}
                      onChange={(e) =>
                        setEditingForm((prev) =>
                          prev ? { ...prev, usesText: e.target.value } : prev
                        )
                      }
                      className="w-full min-h-[38px] px-2.5 text-xs bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1E3A8A] mb-1">
                      Combínalo con (separados por coma)
                    </label>
                    <input
                      type="text"
                      value={editingForm.pairingsText}
                      onChange={(e) =>
                        setEditingForm((prev) =>
                          prev ? { ...prev, pairingsText: e.target.value } : prev
                        )
                      }
                      className="w-full min-h-[38px] px-2.5 text-xs bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              <div className="sticky bottom-0 bg-white pt-3 pb-safe sm:pb-2 border-t border-[#1E3A8A]/10 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingForm(null)}
                  className="px-4 py-2.5 rounded-xl border border-[#1E3A8A]/20 text-xs font-semibold text-[#1E3A8A] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingProduct || uploadingPhoto}
                  className="px-5 py-2.5 rounded-xl bg-[#5FA82E] hover:bg-[#4F8E25] disabled:opacity-60 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{savingProduct ? 'Guardando...' : 'Guardar producto'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
