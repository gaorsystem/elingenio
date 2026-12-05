import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Award,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Fish,
  Heart,
  Info,
  LayoutGrid,
  Lock,
  Mail,
  MapPin,
  Medal,
  MessageCircle,
  Minus,
  Package,
  Phone,
  Plus,
  QrCode,
  Search,
  Share,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Trash2,
  Truck,
  Utensils,
  WifiOff,
  X,
} from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { addDemoOrder, getDemoProducts, getDemoSettings } from './lib/demoStore';
import {
  createOrderRecord,
  fetchLiveProducts,
  fetchStoreSettings,
  isSupabaseConfigured,
} from './lib/supabase';
import {
  CATEGORIES,
  WHOLESALE_RULES,
  formatPrice,
  formatYapeDisplay,
  getWholesaleGroup,
  parseWeightKg,
  type BadgeLabel,
  type CategoryName,
  type IgvOption,
  type NutritionInfo,
  type OrderItemSnapshot,
  type OrderMode,
  type ProductItem,
  type ProductVariant,
  type StoreSettings,
  type VoucherType,
  type WholesaleGroupId,
} from './types/store';

const DEFAULT_SETTINGS: StoreSettings = {
  whatsappNumber: '51983334986',
  yapeNumber: '983334986',
  yapeHolder: 'El Ingenio del Valle Azul',
  yapeQrImage: null,
  shippingCost: 25,
  freeShippingThreshold: 700,
};

// ============================================================================
// IMÁGENES POR CATEGORÍA (reemplaza cualquier URL aquí o por producto)
// ============================================================================
const LOGO_URL = '/logo-ingenio.png';

const IMAGES = {
  introValley: '/src/assets/images/valle_ingenio_huancayo_1795720418395.jpg',
  hero: '/src/assets/images/hero_valle_azul_1795714396353.jpg',
  frescos: '/src/assets/images/quesos_frescos_1795714395995.jpg',
  madurados: '/src/assets/images/quesos_madurados_1795714397182.jpg',
  azulVino: '/src/assets/images/queso_azul_vino_gourmet_1795719839298.jpg',
  laminas: '/src/assets/images/laminas_queso_artesanal_1795719839701.jpg',
  tabla: '/src/assets/images/tabla_quesos_artesanal_1795714398333.jpg',
  yogures: '/src/assets/images/yogures_kefir_lacteos_1795714397661.jpg',
  kefir: '/src/assets/images/kefir_griego_probiotico_1795719838372.jpg',
  leche: '/src/assets/images/leche_fresca_vidrio_1795719837473.jpg',
  mantequilla: '/src/assets/images/mantequilla_manjar_artesanal_1795719837742.jpg',
  trucha: '/src/assets/images/trucha_andina_1795714398529.jpg',
};

/**
 * ============================================================================
 * ARREGLO EDITABLE DE PRODUCTOS Y PRECIOS
 * Formato: [categoría, producto, presentación, precio_sin_igv, precio_con_igv, precio_menor]
 * - Deja precio_menor en null para mostrar "Consultar precio" en modo MENOR.
 * - Deja precio_sin_igv y precio_con_igv en null para productos por cotizar.
 * ============================================================================
 */
type RawProductTuple = [
  CategoryName,
  string,
  string,
  number | null,
  number | null,
  number | null
];

const PRODUCT_ENTRIES: RawProductTuple[] = [
  // QUESOS FRESCOS
  ['Quesos frescos', 'Queso fresco pasteurizado', '900 g', 21.0, 23.01, null],
  ['Quesos frescos', 'Queso fresco pasteurizado', '450 g', 10.5, 11.68, null],
  ['Quesos frescos', 'Queso prensado', '1 kg', 24.0, 28.32, null],
  ['Quesos frescos', 'Queso prensado', '500 g', 12.0, 14.0, null],
  ['Quesos frescos', 'Queso prensado con orégano', '1 kg', 25.0, 29.5, null],
  ['Quesos frescos', 'Queso prensado con orégano', '500 g', 12.5, 14.8, null],
  ['Quesos frescos', 'Mozzarella', '1 kg', 28.0, 33.0, null],
  ['Quesos frescos', 'Mozzarella', '500 g', 14.0, 16.5, null],
  ['Quesos frescos', 'Mantecoso', '300 g', 8.0, 9.5, null],

  // UNTABLES
  ['Untables', 'Rollo francés finas hierbas', '160 g', 8.5, 10.0, null],
  ['Untables', 'Rollo francés con trucha ahumada y romero', '150 g', 8.5, 10.0, null],

  // QUESOS MADURADOS
  ['Quesos madurados', 'Queso Paria', '1 kg', 33.0, 38.94, null],
  ['Quesos madurados', 'Queso Paria', '500 g', 17.0, 20.0, null],
  ['Quesos madurados', 'Queso Paria', '300 g', 11.0, 13.0, null],
  ['Quesos madurados', 'Queso Gouda', '1 kg', 33.0, 38.94, null],
  ['Quesos madurados', 'Queso Gouda', '500 g', 17.0, 20.0, null],
  ['Quesos madurados', 'Queso Gouda', '300 g', 11.0, 13.0, null],
  ['Quesos madurados', 'Queso Dambo', '1 kg', 33.0, 38.94, null],
  ['Quesos madurados', 'Queso Dambo', '500 g', 17.0, 20.0, null],
  ['Quesos madurados', 'Queso Dambo', '300 g', 11.0, 13.0, null],
  ['Quesos madurados', 'Queso Andino', '1 kg', 33.0, 38.94, null],
  ['Quesos madurados', 'Queso Andino', '500 g', 17.0, 20.0, null],
  ['Quesos madurados', 'Queso Andino', '300 g', 11.0, 13.0, null],
  ['Quesos madurados', 'Paria ahumado en frío', '1 kg', 37.0, 39.0, null],
  ['Quesos madurados', 'Paria ahumado en frío', '300 g', 12.0, 14.0, null],
  ['Quesos madurados', 'Parmesano', '250 g', 13.0, 15.0, null],
  ['Quesos madurados', 'Queso Edam', '300 g', null, null, null],
  ['Quesos madurados', 'Queso Edam', '500 g', null, null, null],
  ['Quesos madurados', 'Queso Azul', '300 g', null, null, null],
  ['Quesos madurados', 'Queso Azul', '500 g', null, null, null],

  // QUESOS INNOVADORES
  ['Quesos innovadores', 'Queso Gourmet Ingenio (trucha ahumada y romero)', '1 kg', 40.0, 47.0, null],
  ['Quesos innovadores', 'Queso Gourmet Ingenio (trucha ahumada y romero)', '500 g', 20.0, 23.0, null],
  ['Quesos innovadores', 'Queso Gourmet Ingenio (trucha ahumada y romero)', '300 g', 13.0, 15.5, null],
  ['Quesos innovadores', 'Paria al vino tinto', '1 kg', 38.0, 44.84, null],
  ['Quesos innovadores', 'Paria al vino tinto', '300 g', 12.0, 14.0, null],
  ['Quesos innovadores', 'Paria finas hierbas', '1 kg', 36.0, 41.3, null],
  ['Quesos innovadores', 'Paria finas hierbas', '500 g', 18.0, 21.0, null],
  ['Quesos innovadores', 'Queso con vino', '300 g', null, null, null],
  ['Quesos innovadores', 'Queso con vino', '500 g', null, null, null],
  ['Quesos innovadores', 'Paria con quinua', '300 g', null, null, null],
  ['Quesos innovadores', 'Paria con quinua', '500 g', null, null, null],

  // LÁMINAS (200 g)
  ['Láminas', 'Láminas de Queso Paria', '200 g', null, null, null],
  ['Láminas', 'Láminas de Queso Gouda', '200 g', null, null, null],
  ['Láminas', 'Láminas de Queso Dambo', '200 g', null, null, null],
  ['Láminas', 'Láminas de Queso Andino', '200 g', null, null, null],
  ['Láminas', 'Láminas de Queso Edam', '200 g', null, null, null],

  // YOGURT PROBIÓTICO 1 kg y 250 ml
  ['Yogures', 'Yogurt Probiótico Fresa', '1 kg', 7.5, 8.8, null],
  ['Yogures', 'Yogurt Probiótico Fresa', '250 ml', 1.9, 2.2, null],
  ['Yogures', 'Yogurt Probiótico Frutos rojos', '1 kg', 7.5, 8.8, null],
  ['Yogures', 'Yogurt Probiótico Frutos rojos', '250 ml', 1.9, 2.2, null],
  ['Yogures', 'Yogurt Probiótico Arándano', '1 kg', 7.5, 8.8, null],
  ['Yogures', 'Yogurt Probiótico Arándano', '250 ml', 1.9, 2.2, null],
  ['Yogures', 'Yogurt Probiótico Lúcuma', '1 kg', 7.5, 8.8, null],
  ['Yogures', 'Yogurt Probiótico Lúcuma', '250 ml', 1.9, 2.2, null],
  ['Yogures', 'Yogurt Probiótico Higos con linaza', '1 kg', 7.5, 8.8, null],
  ['Yogures', 'Yogurt Probiótico Kiwi', '1 kg', 7.5, 8.8, null],
  ['Yogures', 'Yogurt Probiótico Piña', '1 kg', 7.5, 8.8, null],
  ['Yogures', 'Yogurt Probiótico Pitahaya', '1 kg', 7.5, 8.8, null],
  ['Yogures', 'Yogurt Probiótico Natural', '1 kg', 7.0, 8.3, null],
  ['Yogures', 'Yogurt Probiótico Maracumango con chía', '1 kg', 8.0, 9.4, null],
  ['Yogures', 'Yogurt Probiótico Café', '1 kg', 8.0, 9.4, null],
  ['Yogures', 'Yogurt Probiótico Cushuro', '1 kg', 8.0, 9.4, null],
  ['Yogures', 'Yogurt Probiótico Resveratrol', '1 kg', 8.0, 9.4, null],
  ['Yogures', 'Yogurt Probiótico Guanábana', '250 ml', 1.9, 2.2, null],
  ['Yogures', 'Yogurt Probiótico Guanábana', '1 kg', null, null, null],
  ['Yogures', 'Yogurt Probiótico Quinua con maca negra', '1 kg', null, null, null],

  // GRIEGO Y KÉFIR
  ['Griego y Kéfir', 'Yogurt Griego Natural', '500 g', 10.0, 11.8, null],
  ['Griego y Kéfir', 'Yogurt Griego Natural', '1 kg', 16.0, 18.5, null],
  ['Griego y Kéfir', 'Yogurt Griego Natural', '420 ml', null, null, null],
  ['Griego y Kéfir', 'Kéfir Natural (botella de vidrio)', '1 L', 16.0, 18.5, null],
  ['Griego y Kéfir', 'Kéfir Natural (botella de vidrio)', '300 ml', null, null, null],
  ['Griego y Kéfir', 'Kéfir Fuente de Resveratrol', '1 L', null, null, null],
  ['Griego y Kéfir', 'Kéfir Fuente de Resveratrol', '300 ml', null, null, null],

  // LECHE
  ['Leche', 'Leche fresca (botella de vidrio)', '1 L', 7.0, 8.0, null],
  ['Leche', 'Leche fresca (bolsa con boquilla)', '1 L', 4.5, 5.31, null],

  // MANTEQUILLA Y MANJAR
  ['Mantequilla y manjar', 'Mantequilla artesanal', '200 g', 7.5, 8.85, null],
  ['Mantequilla y manjar', 'Mantequilla en vidrio', '200 g', null, null, null],
  ['Mantequilla y manjar', 'Mantequilla Ghee (frasco de vidrio)', '250 g', 17.0, 20.06, null],
  ['Mantequilla y manjar', 'Mantequilla Ghee (frasco de vidrio)', '200 g', null, null, null],
  ['Mantequilla y manjar', 'Mantequilla Ghee (frasco de vidrio)', '720 g', null, null, null],
  ['Mantequilla y manjar', 'Manjar blanco artesanal', '200 g', 6.5, 7.67, null],

  // TRUCHA (precio único)
  ['Trucha', 'Filete de trucha', '1 kg', 40.0, 40.0, 40.0],
  ['Trucha', 'Trozos de trucha', '1 kg', 42.0, 42.0, 42.0],
  ['Trucha', 'Corte mariposa de trucha', '1 kg', 28.0, 28.0, 28.0],
  ['Trucha', 'Trucha entera', '3 unidades', 16.0, 16.0, 16.0],
  ['Trucha', 'Trucha ahumada', '1 kg', 70.0, 70.0, 70.0],
  ['Trucha', 'Ahumado de paiche', 'Empaque al vacío', null, null, null],
];

// ============================================================================
// METADATOS Y DESCRIPCIONES DEL CATÁLOGO
// ============================================================================

interface ProductDetailMeta {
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
  nutrition?: NutritionInfo;
}

const PRODUCT_META: Record<string, ProductDetailMeta> = {
  'Queso fresco pasteurizado': {
    image: IMAGES.frescos,
    badge: 'Más vendido',
    shortDesc: 'Suave, blanco y nutritivo, elaborado con leche 100% de pastoreo libre.',
    fullDesc:
      'Obtenido a partir de leche de vaca pasteurizada del Valle del Mantaro. Su consistencia pastosa, color blanco puro y bajo nivel de sal conservan suero natural rico en proteínas de alto valor biológico y calcio de fácil asimilación.',
    uses: ['Desayunos', 'Comidas', 'Cremas'],
    shelfLife: '25 días refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A4209418N/ KAAODE',
    pairings: ['Leche fresca (botella de vidrio)', 'Manjar blanco artesanal'],
  },
  'Queso prensado': {
    image: IMAGES.frescos,
    shortDesc: 'Textura compacta con mínimo suero y sabor lácteo delicado.',
    fullDesc:
      'Elaborado con leche de vaca pasteurizada semidescremada. Al prensarse suavemente logra una textura firme y limpia al corte, ideal tanto para el desayuno tradicional como para preparaciones calientes.',
    uses: ['Desayunos', 'Comidas', 'Cremas'],
    shelfLife: '25 días refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A4203913N/ KAAODE',
    pairings: ['Mantequilla artesanal', 'Yogurt Probiótico Fresa'],
  },
  'Queso prensado con orégano': {
    image: IMAGES.frescos,
    shortDesc: 'Queso fresco prensado aromatizado con finas hojas de orégano andino.',
    fullDesc:
      'Nuestro queso prensado semidescremado enriquecido con aromáticas hojas de orégano seleccionado. Aporta frescura herbal y propiedades digestivas naturales.',
    uses: ['Desayunos', 'Fritos', 'Piqueos'],
    shelfLife: '25 días refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A4209618N/ KAAODE',
    pairings: ['Queso Paria', 'Rollo francés finas hierbas'],
  },
  Mozzarella: {
    image: IMAGES.frescos,
    badge: 'Premiado',
    awardNote: '3er puesto · Concurso de Quesos 2026',
    shortDesc: 'Textura elástica y fundido uniforme, premiado a nivel nacional.',
    fullDesc:
      'Elaborado con leche fresca de vaca de libre pastoreo. Su sabor suave y excelente capacidad de estirado y dorado lo convierten en el favorito para pizzas artesanales, lasañas, sándwiches calientes y ensaladas caprese.',
    uses: ['Pizzas', 'Sándwiches', 'Ensaladas'],
    shelfLife: '1 mes refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A6301720N/KAAODE',
    pairings: ['Parmesano', 'Queso Gouda'],
  },
  Mantecoso: {
    image: IMAGES.frescos,
    shortDesc: 'Untuoso, cremoso y con el carácter tradicional del queso de altura.',
    fullDesc:
      'Queso a base de leche pasteurizada de textura generosamente cremosa y sabor ligeramente intenso, clásico de la sierra central peruana. Se derrite con facilidad sobre panes crocantes y papas nativas.',
    uses: ['Desayunos', 'Piqueos', 'Sándwiches'],
    shelfLife: '90 días refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A6400221N/KAAODE',
    pairings: ['Manjar blanco artesanal', 'Yogurt Probiótico Lúcuma'],
  },
  'Rollo francés finas hierbas': {
    image: IMAGES.tabla,
    badge: 'Premiado',
    awardNote: '1er lugar · Quesarte 2026',
    shortDesc: 'Queso gourmet suave para untar, cubierto con hierbas aromáticas.',
    fullDesc:
      'Queso gourmet untable de textura aterciopelada y notas lácticas ligeramente ácidas, cubierto por una mezcla selecta de orégano, romero, tomillo y albahaca. Campeón en tablas de queso.',
    uses: ['Piqueos', 'Ensaladas', 'Comidas'],
    shelfLife: '1 mes refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A6600323N/KAAODE',
    pairings: ['Queso con vino', 'Queso Paria'],
  },
  'Rollo francés con trucha ahumada y romero': {
    image: IMAGES.tabla,
    badge: 'Nuevo',
    shortDesc: 'Crema untable artesanal con trozos de trucha ahumada del río Ingenio.',
    fullDesc:
      'Fusión de queso crema artesanal con delicada trucha ahumada de nuestros ríos andinos y romero fresco. Equilibrio elegante entre notas marinas, ahumadas y herbales para canapés y galletas.',
    uses: ['Piqueos', 'Ensaladas', 'Aperitivos'],
    shelfLife: '1 mes refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A4863524N/ KAELIG',
    pairings: ['Trucha ahumada', 'Queso Gouda'],
  },
  'Queso Paria': {
    image: IMAGES.madurados,
    badge: 'Premiado',
    awardNote: '1er puesto · Categoría Peruano Especial 2026',
    shortDesc: 'El clásico queso peruano semimaduro, ganador del 1er puesto 2026.',
    fullDesc:
      'Queso 100% peruano con maduración de 15 a 45 días. Textura semidura de corteza firme, color amarillo pálido y sabor equilibrado que brilla tanto en loncheras y tablas como dorado a la plancha.',
    uses: ['Fritos', 'Comidas', 'Piqueos'],
    shelfLife: '3 meses refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A4804224N/ KAAODE',
    pairings: ['Queso Gouda', 'Queso con vino'],
  },
  'Queso Gouda': {
    image: IMAGES.madurados,
    badge: 'Más vendido',
    shortDesc: 'Suave, cremoso y amarillo dorado, perfecto para fundir y picar.',
    fullDesc:
      'Inspirado en la tradición holandesa y madurado entre 15 y 45 días en Ingenio. Su sabor amable y textura elástica son ideales para gratinados, sándwiches calientes y tablas de degustación.',
    uses: ['Sándwich', 'Comidas', 'Piqueos'],
    shelfLife: '3 meses refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A6301620N/ KAAODE',
    pairings: ['Queso Paria', 'Paria al vino tinto'],
  },
  'Queso Dambo': {
    image: IMAGES.madurados,
    badge: 'Premiado',
    awardNote: '3er puesto · Categoría Internacional 2026',
    shortDesc: 'Semiduro de tradición danesa, cremoso, firme y versátil.',
    fullDesc:
      'Madurado de 20 a 45 días para alcanzar una pasta suave, firme y ligeramente mantecosa. Ganador del 3er puesto Internacional Semimadurado 2026 y 1er lugar Quesarte 2026.',
    uses: ['Fritos', 'Sándwich', 'Piqueos'],
    shelfLife: '6 meses refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A5200924N/ KAAODE',
    pairings: ['Queso Andino', 'Queso Azul'],
  },
  'Queso Andino': {
    image: IMAGES.madurados,
    badge: 'Premiado',
    awardNote: '3er puesto · Categoría Andino 2026',
    shortDesc: 'Cremoso de corta maduración con textura lisa y sabor amable.',
    fullDesc:
      'Nuestro homenaje a la quesería de montaña: textura lisa, corte limpio y notas dulces lácticas gracias a su maduración controlada de 15 a 45 días.',
    uses: ['Desayunos', 'Fritos', 'Piqueos'],
    shelfLife: '6 meses refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A5201024N/ KAAODE',
    pairings: ['Queso Paria', 'Mantequilla artesanal'],
  },
  'Paria ahumado en frío': {
    image: IMAGES.azulVino,
    badge: 'Premiado',
    awardNote: '1er lugar · Quesarte 2026 & Innovación',
    shortDesc: 'Corteza dorada con aroma a humo natural que realza su sabor.',
    fullDesc:
      'Sometido a un paciente ahumado en frío que impregna su exterior con un tono ámbar dorado y un perfume profundo sin resecar su interior suave y jugoso.',
    uses: ['Ensaladas', 'Fritos', 'Piqueos'],
    shelfLife: '6 meses refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A4863624N/KAELIG',
    pairings: ['Queso Gourmet Ingenio (trucha ahumada y romero)', 'Queso con vino'],
  },
  Parmesano: {
    image: IMAGES.madurados,
    badge: 'Premiado',
    awardNote: '2do puesto · Internacional Madurado 2026',
    shortDesc: 'Madurado 180 días, pasta granulada y sabor intenso umami.',
    fullDesc:
      'Estacionado durante 6 meses para desarrollar cristales naturales y un aroma profundo. Rállalo sobre pastas, risottos o sírvelo en lascas con miel y nueces.',
    uses: ['Ensaladas', 'Pastas', 'Piqueos'],
    shelfLife: '1 año refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A5206520N/ KAAODE',
    pairings: ['Mozzarella', 'Queso Azul'],
  },
  'Queso Edam': {
    image: IMAGES.madurados,
    shortDesc: 'Semimaduro suave de notas ligeramente dulces y pasta firme.',
    fullDesc:
      'Elaborado con leche pasteurizada de vaca, se distingue por su color amarillo pálido, textura cremosa al corte y dulzor delicado para sándwiches y tablas.',
    uses: ['Sándwiches', 'Tablas', 'Gratinados'],
    shelfLife: '6 meses refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A4822226N/KAELIG',
    pairings: ['Queso Gouda', 'Láminas de Queso Paria'],
  },
  'Queso Azul': {
    image: IMAGES.azulVino,
    badge: 'Premiado',
    awardNote: '1er puesto · Internacional Semi Madurado 2026',
    shortDesc: 'Vetas azul verdosas, textura cremosa y carácter gourmet intenso.',
    fullDesc:
      'Campeón en el Concurso de Quesos 2026. Pasta cremosa marmolada con vetas nobles que aportan un sabor profundo y elegante en tablas, salsas y ensaladas con peras o nueces.',
    uses: ['Ensaladas', 'Salsas', 'Piqueos'],
    shelfLife: '6 meses refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A4829225N/KAELIG',
    pairings: ['Queso Paria', 'Queso con vino'],
  },
  'Queso Gourmet Ingenio (trucha ahumada y romero)': {
    image: IMAGES.tabla,
    badge: 'Premiado',
    awardNote: 'Medalla de Oro · Expo Queijo Brasil 2026',
    shortDesc: 'Nuestra creación insignia premiada en Brasil: queso madurado con trucha y romero.',
    fullDesc:
      'Galardonado con Oro en Expo Queijo Brasil 2026 y 1er lugar en Quesarte 2026. Combina la frescura herbal del romero con trozos delicados de trucha ahumada del Valle Azul.',
    uses: ['Sándwich', 'Comidas', 'Piqueos'],
    shelfLife: '6 meses refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A4863524N/KAELIG',
    pairings: ['Queso Paria', 'Queso Azul'],
  },
  'Paria al vino tinto': {
    image: IMAGES.azulVino,
    badge: 'Más vendido',
    shortDesc: 'Notas frutadas de vino tinto integradas en nuestro Paria tradicional.',
    fullDesc:
      'Queso semimadurado macerado con vino tinto selecto que tiñe su corteza de tonos borgoña y suma un bouquet sofisticado ideal para maridajes nocturnos.',
    uses: ['Tablas', 'Pastas', 'Piqueos'],
    shelfLife: '6 meses refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A4827725N/ KAELIG',
    pairings: ['Queso Gouda', 'Queso Azul'],
  },
  'Paria finas hierbas': {
    image: IMAGES.madurados,
    shortDesc: 'Paria tradicional enriquecido con hierbas aromáticas frescas.',
    fullDesc:
      'Nuestro queso Paria de leche pasteurizada infusionado con finas hierbas seleccionadas que aportan aroma campestre y frescura en cada bocado.',
    uses: ['Ensaladas', 'Desayunos', 'Piqueos'],
    shelfLife: '6 meses refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A4822426N/KAELIG',
    pairings: ['Queso Dambo', 'Rollo francés finas hierbas'],
  },
  'Queso con vino': {
    image: IMAGES.azulVino,
    badge: 'Premiado',
    awardNote: '1er lugar · Tablas de Queso Quesarte 2026',
    shortDesc: 'Maduración prolongada de 180 días con delicadas notas de vino.',
    fullDesc:
      'Queso semimadurado de corteza borgoña con 180 días de maduración. Su pasta firme y aroma a frutos rojos lo convierten en el protagonista de cualquier tabla.',
    uses: ['Ensaladas', 'Pastas', 'Piqueos'],
    shelfLife: '1 año refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A4827725N/ KAELIG',
    pairings: ['Queso Paria', 'Queso Gourmet Ingenio (trucha ahumada y romero)'],
  },
  'Paria con quinua': {
    image: IMAGES.madurados,
    badge: 'Nuevo',
    shortDesc: 'Fusión andina de queso Paria artesanal con quinua perlada.',
    fullDesc:
      'Queso Paria enriquecido con granos seleccionados de quinua andina que brindan una textura única, suave sabor tostado y mayor aporte nutricional.',
    uses: ['Ensaladas', 'Desayunos', 'Piqueos'],
    shelfLife: '6 meses refrigerado',
    packaging: 'Al vacío',
    registroSanitario: 'A4822126N/KAELIG',
    pairings: ['Queso Andino', 'Yogurt Probiótico Quinua con maca negra'],
  },
  'Láminas de Queso Paria': {
    image: IMAGES.laminas,
    shortDesc: 'Prácticas láminas listas de nuestro premiado Queso Paria.',
    fullDesc: 'Corte uniforme en láminas de 200 g listas para sándwiches, hamburguesas artesanales y enrollados rápidos.',
    uses: ['Sándwich', 'Enrollados', 'Horneados'],
    shelfLife: '3 meses refrigerado',
    packaging: 'Al vacío 200 g',
    registroSanitario: 'A4804224N/ KAAODE',
    pairings: ['Leche fresca (botella de vidrio)', 'Mantequilla artesanal'],
  },
  'Láminas de Queso Gouda': {
    image: IMAGES.laminas,
    shortDesc: 'Láminas cremosas de Gouda para fundir al instante.',
    fullDesc: 'Láminas de 200 g de Queso Gouda semimaduro, ideales para desayunos calientes, tostadas y gratinados.',
    uses: ['Sándwich', 'Enrollados', 'Horneados'],
    shelfLife: '3 meses refrigerado',
    packaging: 'Al vacío 200 g',
    registroSanitario: 'A6301620N/ KAAODE',
    pairings: ['Queso Fresco pasteurizado', 'Yogurt Probiótico Fresa'],
  },
  'Láminas de Queso Dambo': {
    image: IMAGES.laminas,
    shortDesc: 'Láminas suaves y elásticas de Queso Dambo premiado.',
    fullDesc: 'Presentación práctica en láminas de 200 g con toda la cremosidad y versatilidad del Dambo artesanal.',
    uses: ['Sándwich', 'Enrollados', 'Horneados'],
    shelfLife: '6 meses refrigerado',
    packaging: 'Al vacío 200 g',
    registroSanitario: 'A5200924N/ KAAODE',
    pairings: ['Queso Paria', 'Kéfir Natural (botella de vidrio)'],
  },
  'Láminas de Queso Andino': {
    image: IMAGES.laminas,
    shortDesc: 'Láminas de textura lisa y suave sabor andino.',
    fullDesc: 'Corte fino de 200 g listo para loncheras escolares, croissants rellenos y preparaciones al horno.',
    uses: ['Sándwich', 'Enrollados', 'Horneados'],
    shelfLife: '6 meses refrigerado',
    packaging: 'Al vacío 200 g',
    registroSanitario: 'A5201024N/ KAAODE',
    pairings: ['Manjar blanco artesanal', 'Yogurt Probiótico Lúcuma'],
  },
  'Láminas de Queso Edam': {
    image: IMAGES.laminas,
    shortDesc: 'Láminas firmes de Queso Edam con sutil dulzor lácteo.',
    fullDesc: 'Práctico empaque de 200 g de Queso Edam laminado al vacío para mantener frescura y elasticidad.',
    uses: ['Sándwich', 'Enrollados', 'Horneados'],
    shelfLife: '6 meses refrigerado',
    packaging: 'Al vacío 200 g',
    registroSanitario: 'A4822226N/KAELIG',
    pairings: ['Trucha ahumada', 'Mantequilla artesanal'],
  },
  'Yogurt Probiótico Natural': {
    image: IMAGES.kefir,
    badge: 'Sin azúcar añadida',
    shortDesc: 'Deslactosado, parcialmente descremado y sin azúcar añadida.',
    fullDesc:
      'Yogurt probiótico con cultivos vivos saludables que fortalecen la flora intestinal. Base cremosa ideal para bowls con fruta fresca, granola o salsas saludables.',
    uses: ['Desayunos', 'Bowls', 'Postres'],
    shelfLife: '30 días refrigerado',
    packaging: 'Botella 1 kg',
    registroSanitario: 'A8905325N/KAELIG',
    pairings: ['Manjar blanco artesanal', 'Yogurt Griego Natural'],
  },
  'Yogurt Griego Natural': {
    image: IMAGES.kefir,
    badge: 'Sin azúcar añadida',
    shortDesc: 'Alta concentración proteica, textura extra espesa y notas cítricas.',
    fullDesc:
      'Obtenido al retirar el suero de leche para lograr una textura densa y cremosa. Rico en proteínas, vitaminas y minerales que fortalecen huesos y promueven la digestión.',
    uses: ['Desayunos', 'Repostería', 'Postres'],
    shelfLife: '30 días refrigerado',
    packaging: 'Envase plástico',
    registroSanitario: 'A8100223N/KAAODE',
    pairings: ['Yogurt Probiótico Arándano', 'Mantequilla Ghee (frasco de vidrio)'],
  },
  'Kéfir Natural (botella de vidrio)': {
    image: IMAGES.kefir,
    badge: 'Sin azúcar añadida',
    shortDesc: '30 cepas de probióticos y prebióticos vivos, 0% azúcar añadida.',
    fullDesc:
      'Leche fermentada con granos auténticos de kéfir y 30 cepas distintas. Regenera la flora intestinal, aporta calcio y vitamina K2, y ayuda a equilibrar la digestión sin aditivos.',
    uses: ['Ayunas', 'Batidos', 'Salud digestiva'],
    shelfLife: '30 días refrigerado',
    packaging: 'Botella de vidrio',
    registroSanitario: 'A8706424N/KAELIG',
    pairings: ['Yogurt Griego Natural', 'Leche fresca (botella de vidrio)'],
  },
  'Kéfir Fuente de Resveratrol': {
    image: IMAGES.kefir,
    badge: 'Nuevo',
    shortDesc: '30 cepas probióticas combinadas con resveratrol antioxidante natural.',
    fullDesc:
      'Une los beneficios digestivos del kéfir tradicional con resveratrol presente en uvas y moras para proteger la salud cardiovascular y combatir el estrés oxidativo.',
    uses: ['Desayunos', 'Salud cardiovascular', 'Antioxidante'],
    shelfLife: '30 días refrigerado',
    packaging: 'Botella de vidrio',
    registroSanitario: 'A8702226N/KAELIG',
    pairings: ['Yogurt Probiótico Resveratrol', 'Queso Paria'],
  },
  'Leche fresca (botella de vidrio)': {
    image: IMAGES.leche,
    badge: 'Más vendido',
    shortDesc: '100% leche pura de vacas de libre pastoreo en botella retornable.',
    fullDesc:
      'Leche fresca pasteurizada del día en botella de vidrio que preserva intacto su sabor cremoso de campo y nutrientes esenciales.',
    uses: ['Desayunos', 'Café', 'Repostería'],
    shelfLife: '7 días refrigerada',
    packaging: 'Botella de vidrio 1 L',
    pairings: ['Queso fresco pasteurizado', 'Manjar blanco artesanal'],
  },
  'Leche fresca (bolsa con boquilla)': {
    image: IMAGES.leche,
    shortDesc: 'Práctica presentación familiar de leche fresca pasteurizada.',
    fullDesc:
      'La misma leche pura de pastoreo libre en envase económico con boquilla dosificadora para un vertido limpio y seguro.',
    uses: ['Desayunos', 'Licuados', 'Postres'],
    shelfLife: '7 días refrigerada',
    packaging: 'Bolsa con boquilla 1 L',
    pairings: ['Queso prensado', 'Mantequilla artesanal'],
  },
  'Mantequilla artesanal': {
    image: IMAGES.mantequilla,
    shortDesc: 'Crema de leche pasteurizada con toque de sal de Maras.',
    fullDesc:
      'De color amarillo natural y consistencia sólida untable, elaborada con crema de leche fresca y fina sal rosada de Maras.',
    uses: ['Desayunos', 'Masas', 'Repostería'],
    shelfLife: '1 mes refrigerada',
    packaging: 'Envase 200 g',
    registroSanitario: 'A7202720N/KAAODE',
    pairings: ['Queso fresco pasteurizado', 'Manjar blanco artesanal'],
  },
  'Mantequilla en vidrio': {
    image: IMAGES.mantequilla,
    badge: 'Nuevo',
    shortDesc: 'Nuestra mantequilla con sal de Maras en frasco de vidrio.',
    fullDesc:
      'Nueva presentación en frasco de vidrio hermético que conserva mejor el aroma lácteo de nuestra mantequilla artesanal con sal de Maras.',
    uses: ['Desayunos', 'Hornear', 'Cocina gourmet'],
    shelfLife: '1 mes refrigerada',
    packaging: 'Frasco de vidrio 200 g',
    registroSanitario: 'A7202720N/KAAODE',
    pairings: ['Leche fresca (botella de vidrio)', 'Queso Andino'],
  },
  'Mantequilla Ghee (frasco de vidrio)': {
    image: IMAGES.mantequilla,
    shortDesc: 'Mantequilla clarificada sin sal ni lactosa, resistente a altas temperaturas.',
    fullDesc:
      'Purificada artesanalmente eliminando agua y sólidos lácteos. Posee sabor intenso a avellana tostada, larga estabilidad y alto punto de humeo para saltear y hornear.',
    uses: ['Saltear', 'Hornear', 'Café keto'],
    shelfLife: '6 meses',
    packaging: 'Frasco de vidrio',
    registroSanitario: 'A7605624N/KAELIG',
    pairings: ['Kéfir Natural (botella de vidrio)', 'Filete de trucha'],
  },
  'Manjar blanco artesanal': {
    image: IMAGES.mantequilla,
    badge: 'Más vendido',
    shortDesc: 'Elaborado con pura leche y panela hasta lograr el punto perfecto.',
    fullDesc:
      'Dulce tradicional cocinado lentamente con leche pura de Ingenio y panela orgánica hasta obtener una textura sedosa y acaramelada.',
    uses: ['Desayunos', 'Postres', 'Alfajores'],
    shelfLife: '1 mes refrigerado',
    packaging: 'Envase 200 g',
    registroSanitario: 'A9202920N/KAAODE',
    pairings: ['Queso fresco pasteurizado', 'Mantequilla artesanal'],
  },
  'Filete de trucha': {
    image: IMAGES.trucha,
    isUniquePrice: true,
    shortDesc: 'Filetes limpios sin espinas de trucha arcoíris de aguas frías.',
    fullDesc:
      'Trucha arcoíris (Oncorhynchus mykiss) criada en aguas cristalinas de Ingenio, Huancayo. Rica en Omega 3, alta en proteínas (15.7 g / 100 g) y baja en grasas.',
    uses: ['Plancha', 'Horno', 'Ceviche'],
    shelfLife: 'Empaque al vacío refrigerado',
    packaging: 'Al vacío 1 kg',
    pairings: ['Mantequilla Ghee (frasco de vidrio)', 'Queso Gourmet Ingenio (trucha ahumada y romero)'],
  },
  'Trozos de trucha': {
    image: IMAGES.trucha,
    isUniquePrice: true,
    shortDesc: 'Cortes selectos en trozos listos para guisos, chicharrones o parrilla.',
    fullDesc: 'Trozos frescos de trucha arcoíris empacados al vacío para conservar firmeza, color vibrante y frescura andina.',
    uses: ['Guisos', 'Chicharrón', 'Salteados'],
    shelfLife: 'Empaque al vacío refrigerado',
    packaging: 'Al vacío 1 kg',
    pairings: ['Queso Paria', 'Mantequilla artesanal'],
  },
  'Corte mariposa de trucha': {
    image: IMAGES.trucha,
    isUniquePrice: true,
    shortDesc: 'Corte clásico abierto ideal para parrilla o horno con hierbas.',
    fullDesc: 'Trucha fresca abierta en corte mariposa, lista para sazonar con ajo, limón, mantequilla y hierbas aromáticas.',
    uses: ['Parrilla', 'Horno', 'Plancha'],
    shelfLife: 'Empaque al vacío refrigerado',
    packaging: 'Al vacío 1 kg',
    pairings: ['Mantequilla artesanal', 'Queso prensado con orégano'],
  },
  'Trucha entera': {
    image: IMAGES.trucha,
    isUniquePrice: true,
    shortDesc: 'Pack de 3 truchas frescas limpias empacadas al vacío.',
    fullDesc: 'Truchas enteras evisceradas de crianza sostenible en Ingenio, perfectas para fritura crocante o al horno familiar.',
    uses: ['Frita', 'Al horno', 'Caldos'],
    shelfLife: 'Empaque al vacío refrigerado',
    packaging: 'Al vacío (3 und)',
    pairings: ['Queso fresco pasteurizado', 'Yogurt Probiótico Natural'],
  },
  'Trucha ahumada': {
    image: IMAGES.trucha,
    badge: 'Más vendido',
    isUniquePrice: true,
    shortDesc: 'Láminas gourmet de trucha ahumada listas para servir.',
    fullDesc: 'Proceso delicado de ahumado artesanal que resalta la jugosidad y notas marinas de la trucha andina. Lista para tostas, ensaladas y tablas.',
    uses: ['Piqueos', 'Pastas', 'Ensaladas'],
    shelfLife: 'Empaque al vacío refrigerado',
    packaging: 'Al vacío 1 kg',
    pairings: ['Rollo francés finas hierbas', 'Queso Azul'],
  },
  'Ahumado de paiche': {
    image: IMAGES.trucha,
    badge: 'Nuevo',
    isUniquePrice: true,
    shortDesc: 'Corte amazónico ahumado artesanalmente de textura firme y delicada.',
    fullDesc: 'Láminas seleccionadas de paiche ahumado empacadas al vacío. Ideal para entradas frías, tiraditos gourmet y tablas marinas.',
    uses: ['Piqueos', 'Tiraditos', 'Ensaladas'],
    shelfLife: 'Empaque al vacío refrigerado',
    packaging: 'Al vacío',
    pairings: ['Queso Gourmet Ingenio (trucha ahumada y romero)', 'Rollo francés finas hierbas'],
  },
};

function getProductMeta(name: string, category: CategoryName): ProductDetailMeta {
  if (PRODUCT_META[name]) return PRODUCT_META[name];

  // Metadatos dinámicos para los sabores de Yogurt Probiótico
  const isNewFlavor =
    name.includes('Higos') ||
    name.includes('Maracumango') ||
    name.includes('Café') ||
    name.includes('Cushuro') ||
    name.includes('Quinua');

  const shortMap: Record<string, string> = {
    'Yogurt Probiótico Fresa': 'Clásico yogurt frutado deslactosado endulzado con stevia y panela.',
    'Yogurt Probiótico Frutos rojos': 'Mezcla antioxidante de berries andinos con cultivos probióticos.',
    'Yogurt Probiótico Arándano': 'Fresco, ligero y rico en antioxidantes naturales.',
    'Yogurt Probiótico Lúcuma': 'Cremoso sabor peruano con el dulzor suave de la lúcuma.',
    'Yogurt Probiótico Higos con linaza': 'Fuente natural de Omega 3 y 6 que mejora la digestión.',
    'Yogurt Probiótico Kiwi': 'Notas cítricas refrescantes ricas en vitamina C y probióticos.',
    'Yogurt Probiótico Piña': 'Tropical, ligero y digestivo, endulzado con stevia y panela.',
    'Yogurt Probiótico Pitahaya': 'Fruta exótica refrescante con fibra natural y cultivos vivos.',
    'Yogurt Probiótico Maracumango con chía': 'Fusión tropical de maracuyá y mango con semillas de chía.',
    'Yogurt Probiótico Café': 'Aromático toque de café tostado en base láctea probiótica.',
    'Yogurt Probiótico Cushuro': 'Súper alimento andino fuente natural de calcio y antioxidantes.',
    'Yogurt Probiótico Resveratrol': 'Frutos morados enriquecidos con resveratrol antioxidante.',
    'Yogurt Probiótico Guanábana': 'Textura aterciopelada con pulpa natural de guanábana.',
    'Yogurt Probiótico Quinua con maca negra': 'Energía andina natural con quinua y maca negra.',
  };

  return {
    image: category === 'Yogures' ? IMAGES.yogures : IMAGES.madurados,
    badge: isNewFlavor ? 'Nuevo' : name.includes('Fresa') || name.includes('Lúcuma') ? 'Más vendido' : undefined,
    shortDesc:
      shortMap[name] ||
      'Yogurt probiótico parcialmente descremado, pasteurizado y deslactosado, endulzado con stevia y panela.',
    fullDesc:
      'Nuestro exquisito Yogurt Frutado Probiótico es parcialmente descremado, pasteurizado y deslactosado, endulzado naturalmente con stevia y panela. Contiene bacterias benéficas que refuerzan el sistema inmune y digestivo.',
    uses: ['Desayunos', 'Loncheras', 'Batidos'],
    shelfLife: '30 días refrigerado (2° a 6° C)',
    packaging: 'Botella sellada',
    pairings: ['Yogurt Griego Natural', 'Queso Paria'],
  };
}

function getProductNutrition(name: string, category: CategoryName): NutritionInfo {
  const lower = name.toLowerCase();

  if (lower.includes('ghee')) {
    return { protein: '0.0 g', fat: '99.5 g', calcium: '0 mg' };
  }
  if (lower.includes('mantequilla')) {
    return { protein: '0.9 g', fat: '81.0 g', calcium: '24 mg' };
  }
  if (lower.includes('manjar')) {
    return { protein: '6.8 g', fat: '7.5 g', calcium: '245 mg' };
  }
  if (category === 'Trucha') {
    if (lower.includes('ahumad')) {
      return { protein: '23.5 g', fat: '6.2 g', calcium: '45 mg' };
    }
    return { protein: '20.8 g', fat: '4.8 g', calcium: '52 mg' };
  }
  if (category === 'Leche') {
    return { protein: '3.3 g', fat: '3.6 g', calcium: '120 mg' };
  }
  if (category === 'Griego y Kéfir') {
    if (lower.includes('griego')) {
      return { protein: '9.5 g', fat: '4.2 g', calcium: '115 mg' };
    }
    return { protein: '3.5 g', fat: '3.0 g', calcium: '120 mg' };
  }
  if (category === 'Yogures') {
    if (lower.includes('natural')) {
      return { protein: '3.9 g', fat: '2.0 g', calcium: '135 mg' };
    }
    return { protein: '3.6 g', fat: '2.2 g', calcium: '125 mg' };
  }
  if (category === 'Untables') {
    return { protein: '15.5 g', fat: '26.0 g', calcium: '380 mg' };
  }
  if (lower.includes('parmesano')) {
    return { protein: '35.8 g', fat: '25.8 g', calcium: '1184 mg' };
  }
  if (lower.includes('azul')) {
    return { protein: '21.4 g', fat: '28.7 g', calcium: '528 mg' };
  }
  if (lower.includes('mozzarella')) {
    return { protein: '22.2 g', fat: '22.4 g', calcium: '505 mg' };
  }
  if (lower.includes('mantecoso')) {
    return { protein: '21.0 g', fat: '25.5 g', calcium: '620 mg' };
  }
  if (category === 'Quesos frescos') {
    return { protein: '18.5 g', fat: '20.0 g', calcium: '560 mg' };
  }
  if (lower.includes('edam') || lower.includes('gouda') || lower.includes('dambo')) {
    return { protein: '25.0 g', fat: '27.4 g', calcium: '700 mg' };
  }
  return { protein: '24.5 g', fat: '26.5 g', calcium: '720 mg' };
}

// ============================================================================
// NORMALIZACIÓN DEL CATÁLOGO BASE
// ============================================================================
function buildProducts(): ProductItem[] {
  const map = new Map<string, ProductItem>();

  PRODUCT_ENTRIES.forEach(([category, name, presentation, priceSinIgv, priceConIgv, priceMenor], idx) => {
    const key = `${category}__${name}`;
    const variant: ProductVariant = {
      id: `${key}__${presentation}__${idx}`,
      presentation,
      priceSinIgv,
      priceConIgv,
      priceMenor,
      unitWeightKg: parseWeightKg(presentation),
      wholesaleGroup: getWholesaleGroup(category, name, presentation),
    };

    if (!map.has(key)) {
      const meta = getProductMeta(name, category);
      map.set(key, {
        id: key,
        name,
        category,
        image: meta.image,
        badge: meta.badge,
        awardNote: meta.awardNote,
        shortDesc: meta.shortDesc,
        fullDesc: meta.fullDesc,
        uses: meta.uses,
        shelfLife: meta.shelfLife,
        packaging: meta.packaging,
        registroSanitario: meta.registroSanitario,
        pairings: meta.pairings,
        isUniquePrice: meta.isUniquePrice,
        nutrition: meta.nutrition ?? getProductNutrition(name, category),
        variants: [variant],
      });
    } else {
      map.get(key)!.variants.push(variant);
    }
  });

  return Array.from(map.values());
}

const DEFAULT_PRODUCTS: ProductItem[] = buildProducts();

// ============================================================================
// DATOS DE PREMIOS Y PREGUNTAS FRECUENTES
// ============================================================================
interface AwardItem {
  medal: 'Oro' | 'Plata' | 'Bronce';
  rank: string;
  product: string;
  event: string;
  category: string;
}

const AWARDS: AwardItem[] = [
  {
    medal: 'Oro',
    rank: 'Medalla de Oro',
    product: 'Queso Gourmet Ingenio',
    event: 'Expo Queijo Brasil 2026',
    category: 'Internacional Semi Madurado · Trucha ahumada y romero',
  },
  {
    medal: 'Oro',
    rank: '1er Puesto',
    product: 'Queso Paria',
    event: 'Concurso de Quesos 2026',
    category: 'Categoría Peruano Especial',
  },
  {
    medal: 'Oro',
    rank: '1er Puesto',
    product: 'Queso Azul',
    event: 'Concurso de Quesos 2026',
    category: 'Categoría Internacional Semi Madurado',
  },
  {
    medal: 'Oro',
    rank: '1er Lugar',
    product: 'Queso con Vino & Rollo Francés',
    event: 'Quesarte 2026',
    category: 'Concurso Nacional de Tablas de Queso · Productores',
  },
  {
    medal: 'Plata',
    rank: '2do Puesto',
    product: 'Queso Parmesano',
    event: 'Concurso de Quesos 2026',
    category: 'Categoría Internacional Madurado',
  },
  {
    medal: 'Bronce',
    rank: '3er Puesto',
    product: 'Andino, Mozzarella y Dambo',
    event: 'Concurso de Quesos 2026',
    category: 'Categorías Andino, Mozzarella e Internacional',
  },
];

const FAQS = [
  {
    q: '¿Cuál es el tiempo de entrega de los pedidos?',
    a: 'La entrega se realiza entre 2 a 4 días hábiles desde la confirmación de tu pedido por WhatsApp, en cadena de frío controlada directo desde nuestra planta en Ingenio, Huancayo.',
  },
  {
    q: '¿Cuáles son los pedidos mínimos en modo MAYOR?',
    a: 'Quesos frescos, prensados y aromatizados: 10 kg combinados. Quesos madurados e innovadores: 6 kg combinados. Yogures probióticos (1 kg o 250 ml): 20 unidades. Kéfir, Yogurt Griego y Leche fresca: 12 unidades c/u. Mantequilla/Ghee y Manjar blanco: 6 unidades c/u.',
  },
  {
    q: '¿Cómo funciona el envío gratis y el costo de delivery?',
    a: 'El costo de envío estándar es de S/ 25.00. Por compras mayores a S/ 700.00 el envío es completamente gratis.',
  },
  {
    q: '¿Qué tipos de comprobante emiten?',
    a: 'Puedes elegir Boleta de Venta o Factura electrónica (con IGV incluido) ingresando tu RUC, o en pedidos mayoristas seleccionar la opción "Sin comprobante (sin IGV)".',
  },
  {
    q: '¿Qué pasa con los productos que dicen "Consultar precio"?',
    a: 'Puedes agregarlos igual a tu pedido o cotizarlos directamente por WhatsApp. Nuestro equipo te responderá de inmediato con la tarifa actualizada según volumen y presentación.',
  },
];

// ============================================================================
// TIPOS Y UTILIDADES DEL CARRITO (EN MEMORIA DE SESIÓN)
// ============================================================================
interface CartItem {
  variantId: string;
  productId: string;
  productName: string;
  category: CategoryName;
  presentation: string;
  image: string;
  quantity: number;
  priceSinIgv: number | null;
  priceConIgv: number | null;
  priceMenor: number | null;
  isUniquePrice?: boolean;
  unitWeightKg: number;
  wholesaleGroup: WholesaleGroupId | null;
}

const SESSION_CART_KEY = 'ingenio_valle_azul_session_cart_v1';

function readSessionCart(): CartItem[] {
  try {
    const raw = sessionStorage.getItem(SESSION_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSessionCart(items: CartItem[]) {
  try {
    sessionStorage.setItem(SESSION_CART_KEY, JSON.stringify(items));
  } catch {
    // Ignorar si sessionStorage no está disponible
  }
}

function formatQtyMeasure(val: number, unit: 'kg' | 'und'): string {
  if (unit === 'und') return `${Math.ceil(val)} und`;
  const rounded = Math.round(val * 100) / 100;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(2).replace(/\.?0+$/, '')} kg`;
}

function resolveUnitPrice(
  item: {
    priceSinIgv: number | null;
    priceConIgv: number | null;
    priceMenor: number | null;
    isUniquePrice?: boolean;
  },
  mode: OrderMode,
  igvOption: IgvOption = 'CON_IGV'
): number | null {
  if (item.isUniquePrice) {
    return item.priceConIgv ?? item.priceSinIgv ?? item.priceMenor;
  }
  if (mode === 'MENOR') {
    return item.priceMenor;
  }
  return igvOption === 'CON_IGV' ? item.priceConIgv : item.priceSinIgv;
}

// ============================================================================
// COMPONENTE DE IMAGEN RESILIENTE CON FALLBACK
// ============================================================================
function ProductImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F3EFE6] to-[#E5DEC9] text-[#1E3A8A]/70 p-4 text-center ${className}`}
      >
        <Package className="w-8 h-8 mb-2 opacity-60" />
        <span className="text-xs font-medium leading-tight">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}

// ============================================================================
// COMPONENTE LIMPIO DE TABLA NUTRICIONAL (POR 100 g)
// ============================================================================
function NutritionTable({ nutrition }: { nutrition: NutritionInfo }) {
  const rows = [
    { label: 'Proteínas', value: nutrition.protein },
    { label: 'Grasas totales', value: nutrition.fat },
    { label: 'Calcio', value: nutrition.calcium },
  ];

  return (
    <div className="mt-5 rounded-xl border border-[#1E3A8A]/12 bg-[#FBF9F4] overflow-hidden">
      <div className="px-4 py-2.5 bg-[#1E3A8A]/[0.04] border-b border-[#1E3A8A]/10 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#1E3A8A]">
          Tabla Nutricional
        </span>
        <span className="text-[11px] font-medium text-[#5FA82E]">
          Valores por 100 g
        </span>
      </div>

      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-[#1E3A8A]/10 text-[#64748B]">
            <th scope="col" className="py-2 px-4 font-medium">
              Nutriente
            </th>
            <th scope="col" className="py-2 px-4 font-medium text-right">
              Por 100 g
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#1E3A8A]/8">
          {rows.map((row) => (
            <tr key={row.label} className="bg-white/75">
              <td className="py-2.5 px-4 font-medium text-[#334155]">
                {row.label}
              </td>
              <td className="py-2.5 px-4 text-right font-bold text-[#1E3A8A] tabular-nums">
                {row.value}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="px-4 py-2 text-[10px] text-[#64748B] border-t border-[#1E3A8A]/8 bg-white/40">
        * Valores nutricionales referenciales promedio por cada 100 g de producto.
      </div>
    </div>
  );
}

// ============================================================================
// HOOKS Y COMPONENTES PWA (INSTALACIÓN Y ESTADO OFFLINE)
// ============================================================================
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const checkStandalone = () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    setIsInstalled(checkStandalone());

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

type QRTargetMode = 'store' | 'whatsapp';

function getStoreBaseUrl(): string {
  if (typeof window === 'undefined') return 'https://elingeniodelvalleazul.pe';
  return window.location.origin;
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function downloadBusinessQRPoster(
  mode: QRTargetMode,
  whatsappNumber: string,
  yapeDisplay: string
) {
  const storeUrl = getStoreBaseUrl();
  const targetUrl = mode === 'store' ? storeUrl : `https://wa.me/${whatsappNumber}`;
  const headline =
    mode === 'store' ? 'ESCANEA Y PIDE ONLINE' : 'ESCANEA Y ESCRÍBENOS POR WHATSAPP';
  const subline =
    mode === 'store'
      ? 'Catálogo virtual · Instala nuestra App'
      : 'Pedidos por mayor y menor al instante';

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1380;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Fondo crema cálido + marco dorado
  ctx.fillStyle = '#FBF9F4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Cabecera azul profundo del Valle Azul
  const grad = ctx.createLinearGradient(0, 0, 1080, 390);
  grad.addColorStop(0, '#0F1F4B');
  grad.addColorStop(1, '#1E3A8A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 370);

  // Franja dorada decorativa
  ctx.fillStyle = '#D4A017';
  ctx.fillRect(0, 366, 1080, 12);

  // Logo oficial en cabecera si carga
  const logoImg = await loadImageElement(LOGO_URL);
  if (logoImg) {
    const maxW = 290;
    const maxH = 190;
    const ratio = Math.min(maxW / logoImg.width, maxH / logoImg.height);
    const drawW = logoImg.width * ratio;
    const drawH = logoImg.height * ratio;
    ctx.drawImage(logoImg, (1080 - drawW) / 2, 42, drawW, drawH);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('El Ingenio del Valle Azul', 540, 286);

  ctx.fillStyle = '#F7D774';
  ctx.font = '600 24px sans-serif';
  ctx.fillText('QUESOS PREMIADOS · YOGURES · TRUCHA DE HUANCAYO', 540, 332);

  // Tarjeta blanca contenedora del QR
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = 'rgba(30, 58, 138, 0.16)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(170, 445, 740, 740, 44);
  ctx.fill();
  ctx.stroke();

  // QR real de alta corrección
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, targetUrl, {
    width: 620,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#172554',
      light: '#FFFFFF',
    },
  });
  ctx.drawImage(qrCanvas, 230, 480, 620, 620);

  // Pie de tarjeta QR
  ctx.fillStyle = '#1E3A8A';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(headline, 540, 1145);

  ctx.fillStyle = '#5FA82E';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(subline, 540, 1245);

  ctx.fillStyle = '#475569';
  ctx.font = '500 24px sans-serif';
  ctx.fillText(`WhatsApp y Yape: ${yapeDisplay} · Ingenio, Huancayo`, 540, 1292);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 20px sans-serif';
  ctx.fillText(targetUrl, 540, 1335);

  const link = document.createElement('a');
  link.download =
    mode === 'store'
      ? 'QR-Tienda-El-Ingenio-del-Valle-Azul.png'
      : 'QR-WhatsApp-El-Ingenio-del-Valle-Azul.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function BusinessQRCard({
  compact = false,
  whatsappNumber,
  yapeDisplay,
}: {
  compact?: boolean;
  whatsappNumber: string;
  yapeDisplay: string;
}) {
  const [qrMode, setQrMode] = useState<QRTargetMode>('store');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [linkCopied, setLinkCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const storeUrl = getStoreBaseUrl();
  const activeUrl = qrMode === 'store' ? storeUrl : `https://wa.me/${whatsappNumber}`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(activeUrl, {
      width: 512,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#172554',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [activeUrl]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(activeUrl);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2400);
    } catch {
      const temp = document.createElement('input');
      temp.value = activeUrl;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2400);
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'El Ingenio del Valle Azul',
          text: 'Descubre nuestros quesos premiados, yogures probióticos y trucha de Huancayo.',
          url: activeUrl,
        });
        return;
      } catch {
        // Usuario canceló o no soportado; fallback a copiar
      }
    }
    await handleCopyLink();
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadBusinessQRPoster(qrMode, whatsappNumber, yapeDisplay);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#1E3A8A]/12 shadow-sm p-4 sm:p-6">
      {/* Selector de destino del QR */}
      <div className="grid grid-cols-2 p-1 bg-[#F3EFE6] rounded-xl mb-4">
        <button
          type="button"
          onClick={() => setQrMode('store')}
          className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            qrMode === 'store'
              ? 'bg-[#1E3A8A] text-white shadow-xs'
              : 'text-[#475569] hover:text-[#1E3A8A]'
          }`}
        >
          QR Catálogo y App
        </button>
        <button
          type="button"
          onClick={() => setQrMode('whatsapp')}
          className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            qrMode === 'whatsapp'
              ? 'bg-[#25D366] text-white shadow-xs'
              : 'text-[#475569] hover:text-[#1E3A8A]'
          }`}
        >
          QR WhatsApp directo
        </button>
      </div>

      {/* Tarjeta visual escaneable */}
      <div className="rounded-2xl bg-gradient-to-b from-[#0F1F4B] to-[#1E3A8A] p-4 sm:p-5 text-center text-white shadow-md">
        <img
          src={LOGO_URL}
          alt="El Ingenio del Valle Azul"
          className="h-10 sm:h-12 w-auto object-contain mx-auto mb-3 drop-shadow"
        />

        <div className="bg-white rounded-2xl p-3 inline-flex items-center justify-center shadow-inner mx-auto">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={
                qrMode === 'store'
                  ? 'Código QR de la tienda online El Ingenio del Valle Azul'
                  : 'Código QR de WhatsApp El Ingenio del Valle Azul'
              }
              className={`${compact ? 'w-44 h-44 sm:w-48 sm:h-48' : 'w-48 h-48 sm:w-52 sm:h-52'} object-contain`}
            />
          ) : (
            <div className="w-44 h-44 flex items-center justify-center text-[#1E3A8A]/40">
              <QrCode className="w-12 h-12" />
            </div>
          )}
        </div>

        <p className="mt-3 text-xs sm:text-sm font-semibold text-[#F7D774]">
          {qrMode === 'store'
            ? 'Escanea con tu cámara para abrir la tienda'
            : 'Escanea para escribirnos por WhatsApp'}
        </p>
        <p className="mt-1 text-[11px] text-white/75 truncate max-w-xs mx-auto">
          {activeUrl}
        </p>
      </div>

      {/* Acciones de descarga, copia y compartir */}
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading || !qrDataUrl}
          className="sm:col-span-3 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#172D6B] disabled:opacity-60 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
        >
          <Download className="w-4 h-4" />
          <span>{downloading ? 'Generando afiche QR...' : 'Descargar QR listo para imprimir (PNG)'}</span>
        </button>

        <button
          type="button"
          onClick={handleCopyLink}
          className={`sm:col-span-2 min-h-[40px] py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            linkCopied
              ? 'bg-[#5FA82E] border-[#5FA82E] text-white'
              : 'bg-[#FBF9F4] border-[#1E3A8A]/15 text-[#1E3A8A] hover:bg-[#F3EFE6]'
          }`}
        >
          {linkCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{linkCopied ? '¡Enlace copiado!' : 'Copiar enlace del negocio'}</span>
        </button>

        <button
          type="button"
          onClick={handleShare}
          className="min-h-[40px] py-2 px-3 rounded-xl border border-[#1E3A8A]/15 bg-[#FBF9F4] hover:bg-[#F3EFE6] text-[#1E3A8A] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Share className="w-3.5 h-3.5" />
          <span>Compartir</span>
        </button>
      </div>
    </div>
  );
}

function PWAInstallButton({
  pwa,
  onOpenModal,
}: {
  pwa: ReturnType<typeof usePWAInstall>;
  onOpenModal: (tab: 'install' | 'qr') => void;
}) {
  if (pwa.isInstalled) return null;

  const handleClick = async () => {
    if (pwa.isInstallable) {
      const accepted = await pwa.install();
      if (!accepted) onOpenModal('install');
      return;
    }
    onOpenModal('install');
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      title="Descargar o instalar la App en tu celular"
      className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[34px] rounded-lg bg-[#5FA82E] hover:bg-[#4F8E25] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs active:scale-[0.97]"
    >
      <Download className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">Instalar App</span>
      <span className="sm:hidden">App</span>
    </button>
  );
}

function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-14 sm:top-16 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 rounded-xl bg-[#B45309] px-3.5 py-2 text-xs font-medium text-white shadow-lg whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Sin conexión — Catálogo guardado disponible</span>
    </div>
  );
}

// ============================================================================
// SPLASH SCREEN ESTILO DISNEY+ / NETFLIX CON VACA LECHERA ANIMADA Y LOGO
// ============================================================================
function AnimatedDairyCow({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`animate-cow-stride ${className}`}
      aria-hidden="true"
    >
      {/* Cola animada */}
      <path
        d="M11 20C7 21 5 25 6.5 29"
        stroke="#F8FAFC"
        strokeWidth="2.2"
        strokeLinecap="round"
        className="animate-cow-tail"
      />
      <circle cx="6.5" cy="29.5" r="1.6" fill="#0F172A" className="animate-cow-tail" />

      {/* Patas traseras y delanteras animadas */}
      <rect x="14" y="29" width="3.8" height="11" rx="1.6" fill="#E2E8F0" className="animate-cow-leg-b" />
      <rect x="20" y="29" width="3.8" height="11" rx="1.6" fill="#FFFFFF" className="animate-cow-leg-a" />
      <rect x="36" y="29" width="3.8" height="11" rx="1.6" fill="#E2E8F0" className="animate-cow-leg-b" />
      <rect x="42" y="29" width="3.8" height="11" rx="1.6" fill="#FFFFFF" className="animate-cow-leg-a" />

      {/* Ubre lechera */}
      <ellipse cx="29" cy="30.5" rx="4.5" ry="3" fill="#FBCFE8" />

      {/* Cuerpo Holstein blanco con manchas negras */}
      <rect x="11" y="14" width="36" height="17" rx="8.5" fill="#FFFFFF" />
      <path
        d="M17 15.5C21 15 24 18 23 22C22 25 17 24.5 15.5 21.5C14.5 19.5 15 16 17 15.5Z"
        fill="#0F172A"
      />
      <path
        d="M31 14.5C36 14.5 39 17.5 37.5 20.5C36 23 31.5 22 30 19C29 17 29.5 14.5 31 14.5Z"
        fill="#0F172A"
      />
      <circle cx="26.5" cy="26" r="2.6" fill="#0F172A" />

      {/* Cuello y cabeza mirando hacia adelante */}
      <path d="M41 14L49 9L54 16L45 23Z" fill="#FFFFFF" />
      {/* Orejas y cuernitos */}
      <ellipse cx="47.5" cy="10.5" rx="3" ry="1.6" transform="rotate(-22 47.5 10.5)" fill="#0F172A" />
      <path d="M49.5 8.5C50 6.5 51.5 6 52.5 6.8" stroke="#D4A017" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M54 8.5C54.8 6.5 56 6.2 57 7" stroke="#D4A017" strokeWidth="1.8" strokeLinecap="round" />

      {/* Cabeza */}
      <rect x="47" y="8" width="12.5" height="11.5" rx="4.8" fill="#FFFFFF" />
      <path d="M48 9.5C50.5 8.5 52.5 10.5 51.5 13C50.5 14.5 48 13.5 47.5 11.5Z" fill="#0F172A" />
      <circle cx="55" cy="12.2" r="1.2" fill="#0F172A" />

      {/* Hocico rosado */}
      <rect x="50.5" y="15.2" width="9.5" height="5.2" rx="2.6" fill="#FBCFE8" />
      <circle cx="53.5" cy="17.6" r="0.8" fill="#9D174D" />
      <circle cx="57" cy="17.6" r="0.8" fill="#9D174D" />

      {/* Cencerro dorado */}
      <circle cx="46.5" cy="21" r="2.2" fill="#D4A017" />
    </svg>
  );
}

function SplashParticlesCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 48 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.9 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -(0.18 + Math.random() * 0.45),
      phase: Math.random() * Math.PI * 2,
      speed: 0.02 + Math.random() * 0.03,
      gold: i % 4 !== 0,
    }));

    let rafId = 0;
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.phase += p.speed;

        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        const alpha = 0.2 + ((Math.sin(p.phase) + 1) * 0.5) * 0.65;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.gold
          ? `rgba(247, 215, 116, ${alpha.toFixed(3)})`
          : `rgba(134, 217, 87, ${(alpha * 0.8).toFixed(3)})`;
        ctx.shadowBlur = p.r * 5;
        ctx.shadowColor = p.gold ? 'rgba(212, 160, 23, 0.85)' : 'rgba(95, 168, 46, 0.7)';
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full"
    />
  );
}

function SplashScreen({ onFinish }: { onFinish: () => void }) {
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reducedMotion ? 650 : 5500;
    const start = performance.now();
    let rafId = 0;
    let exitTimer: ReturnType<typeof setTimeout> | undefined;

    const tick = (now: number) => {
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / duration);
      const easeInOut =
        ratio < 0.5 ? 2 * ratio * ratio : 1 - Math.pow(-2 * ratio + 2, 2) / 2;
      const blended = ratio * 0.35 + easeInOut * 0.65;
      setProgress(Math.round(blended * 100));

      if (ratio < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setExiting(true);
        exitTimer = setTimeout(() => {
          onFinishRef.current();
        }, 800);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (exitTimer) clearTimeout(exitTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const handleSkip = () => {
    if (exiting) return;
    setProgress(100);
    setExiting(true);
    setTimeout(() => onFinishRef.current(), 380);
  };

  // Recorrido sincronizado en px sobre pista de 260px (ancho vaca ~46px)
  const cowOffsetPx = (progress / 100) * 214;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cargando El Ingenio del Valle Azul"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 select-none overflow-hidden transition-all duration-800 ease-[cubic-bezier(0.22,1,0.36,1)] bg-[#06102B] ${
        exiting ? 'opacity-0 scale-[1.08] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Fondo fotográfico real del Valle de Ingenio, Huancayo con paneo cinematográfico */}
      <img
        src={IMAGES.introValley}
        alt=""
        aria-hidden="true"
        className="animate-splash-kenburns pointer-events-none absolute inset-0 w-full h-full object-cover object-center will-change-transform"
      />

      {/* Viñeta atmosférica para mantener el valle visible y resaltar el escudo y la vaca */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_46%,rgba(11,24,61,0.28)_0%,rgba(6,16,43,0.58)_62%,rgba(4,9,26,0.82)_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#04091A]/45 via-transparent to-[#04091A]/80"
      />

      {/* Motor de partículas doradas y rocío del valle en Canvas HiDPI */}
      <SplashParticlesCanvas />

      {/* Resplandor solar giratorio detrás del escudo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[340px] h-[340px] sm:w-[480px] sm:h-[480px] rounded-full animate-splash-sun opacity-60"
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0deg, rgba(212,160,23,0.22) 15deg, transparent 32deg, transparent 72deg, rgba(247,215,116,0.18) 88deg, transparent 108deg, transparent 144deg, rgba(212,160,23,0.22) 160deg, transparent 180deg, transparent 216deg, rgba(95,168,46,0.14) 232deg, transparent 252deg, transparent 288deg, rgba(212,160,23,0.22) 304deg, transparent 324deg)',
          maskImage: 'radial-gradient(circle, black 28%, transparent 70%)',
          WebkitMaskImage: 'radial-gradient(circle, black 28%, transparent 70%)',
        }}
      />

      {/* Botón discreto Saltar en esquina superior derecha */}
      <button
        type="button"
        onClick={handleSkip}
        className="absolute top-4 right-4 z-30 px-3 py-1.5 rounded-lg text-[11px] font-medium text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
      >
        Saltar
      </button>

      {/* Centro cinematográfico: Arco cometa + Escudo oficial 3D sin caja */}
      <div className="relative z-20 flex flex-col items-center">
        {/* Arco luminoso doble estilo Disney+ con estrella cometa */}
        <svg
          viewBox="0 0 360 120"
          fill="none"
          aria-hidden="true"
          className="w-72 sm:w-96 -mb-10 sm:-mb-12 relative z-20 pointer-events-none overflow-visible"
        >
          <defs>
            <linearGradient id="disneyCometCore" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#5FA82E" stopOpacity="0.1" />
              <stop offset="35%" stopColor="#D4A017" stopOpacity="0.85" />
              <stop offset="75%" stopColor="#FEF08A" stopOpacity="1" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
            </linearGradient>
            <filter id="cometGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Estela difusa dorada */}
          <path
            d="M22 106 C 95 8, 265 8, 338 102"
            stroke="#D4A017"
            strokeOpacity="0.35"
            strokeWidth="10"
            strokeLinecap="round"
            filter="url(#cometGlow)"
            className="animate-splash-arc"
          />
          {/* Trazo nítido cometa */}
          <path
            id="disneyArcPath"
            d="M22 106 C 95 8, 265 8, 338 102"
            stroke="url(#disneyCometCore)"
            strokeWidth="3.2"
            strokeLinecap="round"
            filter="url(#cometGlow)"
            className="animate-splash-arc"
          />
          {/* Orbe cometa brillante recorriendo el arco */}
          <circle r="5" fill="#FFFFFF" filter="url(#cometGlow)">
            <animateMotion
              dur="3.2s"
              repeatCount="1"
              fill="freeze"
              keyPoints="0;1"
              keyTimes="0;1"
              calcMode="spline"
              keySplines="0.22 1 0.36 1"
            >
              <mpath href="#disneyArcPath" />
            </animateMotion>
            <animate
              attributeName="opacity"
              values="0;1;1;0.15"
              keyTimes="0;0.1;0.85;1"
              dur="3.2s"
              fill="freeze"
            />
          </circle>
        </svg>

        {/* Escudo oficial flotante sin recuadro blanco + destello diagonal enmascarado */}
        <div className="relative animate-splash-logo">
          <img
            src={LOGO_URL}
            alt="El Ingenio del Valle Azul"
            className="w-56 sm:w-72 h-auto object-contain drop-shadow-[0_24px_55px_rgba(212,160,23,0.45)]"
          />
          {/* Reflejo metálico estrictamente recortado a la forma del escudo */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
            style={{
              maskImage: `url(${LOGO_URL})`,
              WebkitMaskImage: `url(${LOGO_URL})`,
              maskSize: 'contain',
              WebkitMaskSize: 'contain',
              maskRepeat: 'no-repeat',
              WebkitMaskRepeat: 'no-repeat',
              maskPosition: 'center',
              WebkitMaskPosition: 'center',
            }}
          >
            <div className="animate-splash-shine absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent" />
          </div>
        </div>

        {/* Pista minimalista visual: solo vaca lechera caminando sobre línea láser dorada */}
        <div className="mt-10 w-[260px]">
          <div className="relative h-9 mb-1 overflow-visible">
            <div
              className="absolute bottom-0 left-0 will-change-transform"
              style={{ transform: `translate3d(${cowOffsetPx}px, 0, 0)` }}
            >
              <AnimatedDairyCow className="w-12 h-8 drop-shadow-[0_6px_14px_rgba(0,0,0,0.6)]" />
            </div>
          </div>

          <div className="relative h-[3px] w-full rounded-full bg-white/15 overflow-visible">
            <div
              className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#5FA82E] via-[#D4A017] to-[#FEF08A] shadow-[0_0_16px_rgba(247,215,116,0.9)] will-change-transform"
              style={{ transform: `scaleX(${progress / 100})` }}
            />
          </div>

          <div className="mt-2.5 flex justify-center">
            <span className="text-[11px] font-medium tracking-widest text-[#F7D774]/85 tabular-nums">
              {progress}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================
export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') === '/admin' : false
  );
  const [showSplash, setShowSplash] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') !== '/admin' : true
  );

  const [catalogProducts, setCatalogProducts] = useState<ProductItem[]>(DEFAULT_PRODUCTS);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);

  const [mode, setMode] = useState<OrderMode>('MENOR');
  const [selectedCategory, setSelectedCategory] = useState<'Todos' | CategoryName>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'name'>('featured');
  const [activeMobileTab, setActiveMobileTab] = useState<'catalogo' | 'premios' | 'tabla'>('catalogo');

  const [cart, setCart] = useState<CartItem[]>(() => readSessionCart());
  const [cartOpen, setCartOpen] = useState(false);
  const [cartStep, setCartStep] = useState<'cart' | 'checkout' | 'confirmed'>('cart');
  const [cartHopping, setCartHopping] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [activeProduct, setActiveProduct] = useState<ProductItem | null>(null);
  const [modalVariantIdx, setModalVariantIdx] = useState(0);
  const [modalQty, setModalQty] = useState(1);

  const [selectedVariants, setSelectedVariants] = useState<Record<string, number>>({});
  const [cardQuantities, setCardQuantities] = useState<Record<string, number>>({});
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Formulario de envío y pago por Yape
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [voucherType, setVoucherType] = useState<VoucherType>('Boleta');
  const [rucNumber, setRucNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [yapeCopied, setYapeCopied] = useState(false);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [lastOrderCode, setLastOrderCode] = useState<string | null>(null);
  const [confirmedWhatsAppUrl, setConfirmedWhatsAppUrl] = useState<string | null>(null);

  const pwa = usePWAInstall();
  const [appModalTab, setAppModalTab] = useState<'install' | 'qr' | null>(null);
  const [installBannerDismissed, setInstallBannerDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('ingenio_install_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });

  const dismissInstallBanner = () => {
    setInstallBannerDismissed(true);
    try {
      sessionStorage.setItem('ingenio_install_banner_dismissed', '1');
    } catch {
      // Ignorar si sessionStorage no está disponible
    }
  };

  const handleInstallAction = async () => {
    if (pwa.isInstallable) {
      const ok = await pwa.install();
      if (ok) return;
    }
    setAppModalTab('install');
  };

  const catalogRef = useRef<HTMLElement | null>(null);

  const yapeDisplay = useMemo(
    () => formatYapeDisplay(storeSettings.yapeNumber),
    [storeSettings.yapeNumber]
  );

  // Navegación SPA entre tienda ('/') y panel admin ('/admin')
  useEffect(() => {
    const onPopState = () => {
      const admin = window.location.pathname.replace(/\/+$/, '') === '/admin';
      setIsAdminRoute(admin);
      if (admin) setShowSplash(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = (path: '/' | '/admin') => {
    if (typeof window !== 'undefined' && window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    const admin = path === '/admin';
    setIsAdminRoute(admin);
    if (admin) setShowSplash(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Cargar catálogo y configuración en vivo (Supabase o modo demo en sesión)
  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setCatalogProducts(
        getDemoProducts(DEFAULT_PRODUCTS).filter((p) => p.active !== false)
      );
      setStoreSettings(getDemoSettings(DEFAULT_SETTINGS));
      return;
    }

    let mounted = true;
    (async () => {
      try {
        const [liveProducts, liveSettings] = await Promise.all([
          fetchLiveProducts(false),
          fetchStoreSettings(),
        ]);
        if (!mounted) return;
        if (liveProducts && liveProducts.length > 0) {
          setCatalogProducts(liveProducts);
        }
        if (liveSettings) {
          setStoreSettings(liveSettings);
        }
      } catch {
        // Mantener respaldo local si aún no hay datos remotos
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // En MAYOR el comprobante "Sin comprobante" usa la tarifa sin IGV solo al confirmar en checkout;
  // en catálogo siempre se muestran precios finales.
  const effectiveCartIgvOption: IgvOption =
    mode === 'MAYOR' && voucherType === 'Sin comprobante' ? 'SIN_IGV' : 'CON_IGV';

  useEffect(() => {
    writeSessionCart(cart);
  }, [cart]);

  useEffect(() => {
    if (mode === 'MENOR' && voucherType === 'Sin comprobante') {
      setVoucherType('Boleta');
    }
  }, [mode, voucherType]);

  const triggerCartHop = (msg: string) => {
    setCartHopping(false);
    requestAnimationFrame(() => setCartHopping(true));
    setToastMessage(msg);
    setTimeout(() => setCartHopping(false), 450);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 2400);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const scrollToCatalog = (nextMode?: OrderMode) => {
    if (nextMode) setMode(nextMode);
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleVoucherChange = (next: VoucherType) => {
    setVoucherType(next);
  };

  // Filtrado y ordenamiento de productos
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = catalogProducts.filter((p) => {
      if (selectedCategory !== 'Todos' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.shortDesc.toLowerCase().includes(q) ||
        p.variants.some((v) => v.presentation.toLowerCase().includes(q))
      );
    });

    const getComparablePrice = (p: ProductItem): number | null => {
      const idx = selectedVariants[p.id] ?? 0;
      const v = p.variants[idx] ?? p.variants[0];
      return resolveUnitPrice(
        { ...v, isUniquePrice: p.isUniquePrice },
        mode,
        'CON_IGV'
      );
    };

    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    }
    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => {
        const pa = getComparablePrice(a);
        const pb = getComparablePrice(b);
        if (pa === null && pb === null) return 0;
        if (pa === null) return 1;
        if (pb === null) return -1;
        return pa - pb;
      });
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => {
        const pa = getComparablePrice(a);
        const pb = getComparablePrice(b);
        if (pa === null && pb === null) return 0;
        if (pa === null) return 1;
        if (pb === null) return -1;
        return pb - pa;
      });
    }
    return list;
  }, [catalogProducts, selectedCategory, searchQuery, sortBy, selectedVariants, mode]);

  // Acciones del carrito
  const addToCart = (product: ProductItem, variantIdx: number, qty: number) => {
    const variant = product.variants[variantIdx] ?? product.variants[0];
    if (!variant || qty < 1) return;

    setCart((prev) => {
      const existingIdx = prev.findIndex((i) => i.variantId === variant.id);
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: next[existingIdx].quantity + qty,
        };
        return next;
      }
      return [
        ...prev,
        {
          variantId: variant.id,
          productId: product.id,
          productName: product.name,
          category: product.category,
          presentation: variant.presentation,
          image: product.image,
          quantity: qty,
          priceSinIgv: variant.priceSinIgv,
          priceConIgv: variant.priceConIgv,
          priceMenor: variant.priceMenor,
          isUniquePrice: product.isUniquePrice,
          unitWeightKg: variant.unitWeightKg,
          wholesaleGroup: variant.wholesaleGroup,
        },
      ];
    });

    triggerCartHop(`${qty} × ${product.name} (${variant.presentation})`);
  };

  const addCheeseBoardCombo = () => {
    const comboNames = [
      'Queso Paria',
      'Queso Gouda',
      'Queso Azul',
      'Queso con vino',
      'Queso Gourmet Ingenio (trucha ahumada y romero)',
    ];
    comboNames.forEach((name) => {
      const prod = catalogProducts.find((p) => p.name === name);
      if (prod) {
        const idx300 = prod.variants.findIndex((v) => v.presentation.includes('300'));
        addToCart(prod, idx300 >= 0 ? idx300 : 0, 1);
      }
    });
    setCartOpen(true);
  };

  const updateCartQuantity = (variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.variantId === variantId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (variantId: string) => {
    setCart((prev) => prev.filter((item) => item.variantId !== variantId));
  };

  const totalUnitsInCart = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  // Totales y mínimos mayoristas
  const cartSummary = useMemo(() => {
    let subtotal = 0;
    let hasConsultItems = false;

    const groupTotals: Partial<Record<WholesaleGroupId, number>> = {};

    cart.forEach((item) => {
      const unitPrice = resolveUnitPrice(item, mode, effectiveCartIgvOption);
      if (unitPrice === null) {
        hasConsultItems = true;
      } else {
        subtotal += unitPrice * item.quantity;
      }

      if (item.wholesaleGroup) {
        const rule = WHOLESALE_RULES[item.wholesaleGroup];
        const increment =
          rule.unit === 'kg' ? item.unitWeightKg * item.quantity : item.quantity;
        groupTotals[item.wholesaleGroup] =
          (groupTotals[item.wholesaleGroup] ?? 0) + increment;
      }
    });

    const wholesaleProgress = (Object.keys(groupTotals) as WholesaleGroupId[]).map((gid) => {
      const rule = WHOLESALE_RULES[gid];
      const current = groupTotals[gid] ?? 0;
      const missing = Math.max(0, rule.min - current);
      const pct = Math.min(100, (current / rule.min) * 100);
      return {
        id: gid,
        label: rule.label,
        min: rule.min,
        unit: rule.unit,
        current,
        missing,
        pct,
        met: missing <= 0.001,
      };
    });

    const isFreeShipping = subtotal > storeSettings.freeShippingThreshold;
    const shipping = cart.length === 0 ? 0 : isFreeShipping ? 0 : storeSettings.shippingCost;
    const total = subtotal + shipping;
    const missingForFreeShipping = Math.max(0, storeSettings.freeShippingThreshold - subtotal);
    const freeShippingPct =
      storeSettings.freeShippingThreshold > 0
        ? Math.min(100, (subtotal / storeSettings.freeShippingThreshold) * 100)
        : 100;

    return {
      subtotal,
      shipping,
      total,
      hasConsultItems,
      isFreeShipping,
      missingForFreeShipping,
      freeShippingPct,
      wholesaleProgress,
    };
  }, [cart, mode, effectiveCartIgvOption, storeSettings]);

  const openCartAtStep = (step: 'cart' | 'checkout' = 'cart') => {
    setFormError(null);
    setCartStep(step);
    setCartOpen(true);
  };

  const copyYapeNumber = async () => {
    try {
      await navigator.clipboard.writeText(storeSettings.yapeNumber);
      setYapeCopied(true);
      setTimeout(() => setYapeCopied(false), 2600);
    } catch {
      const temp = document.createElement('input');
      temp.value = storeSettings.yapeNumber;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
      setYapeCopied(true);
      setTimeout(() => setYapeCopied(false), 2600);
    }
  };

  const buildWhatsAppUrl = (orderCode?: string): string => {
    const lines = cart.map((item) => {
      const unitPrice = resolveUnitPrice(item, mode, effectiveCartIgvOption);
      const lineTotal = unitPrice !== null ? formatPrice(unitPrice * item.quantity) : 'Consultar precio';
      return `• ${item.quantity} x ${item.productName} ${item.presentation} — ${lineTotal}`;
    });

    const voucherSummary =
      voucherType === 'Factura' && rucNumber.trim()
        ? `Factura (RUC: ${rucNumber.trim()})`
        : voucherType;

    const subtotalStr = cartSummary.hasConsultItems
      ? cartSummary.subtotal === 0
        ? 'Por confirmar'
        : `${formatPrice(cartSummary.subtotal)} (+ por confirmar)`
      : formatPrice(cartSummary.subtotal);

    const shippingStr =
      cartSummary.shipping === 0 ? 'Gratis' : formatPrice(cartSummary.shipping);

    const totalStr = cartSummary.hasConsultItems
      ? cartSummary.subtotal === 0
        ? 'Por confirmar'
        : `${formatPrice(cartSummary.total)} (+ por confirmar)`
      : formatPrice(cartSummary.total);

    const paymentLine = cartSummary.hasConsultItems
      ? `Pago: Yape al ${yapeDisplay} (En breve me envían el precio confirmado de mi pedido para enviar el pago)`
      : `Pago: Yape al ${yapeDisplay} (En breve envío el pago o captura del pago)`;

    const headerLine = orderCode
      ? `Hola El Ingenio, quiero confirmar mi pedido ${orderCode} (${mode}):`
      : `Hola El Ingenio, quiero confirmar este pedido (${mode}):`;

    const msgParts = [
      headerLine,
      ...lines,
      `Subtotal: ${subtotalStr}`,
      `Envío: ${shippingStr}`,
      `TOTAL: ${totalStr}`,
      paymentLine,
      `Nombre: ${customerName.trim() || 'Por confirmar'} | Teléfono: ${
        customerPhone.trim() || 'Por confirmar'
      } | Dirección: ${customerAddress.trim() || 'Por confirmar'} | Comprobante: ${voucherSummary}`,
    ];

    if (notes.trim()) {
      msgParts.push(`Observaciones: ${notes.trim()}`);
    }

    return `https://wa.me/${storeSettings.whatsappNumber}?text=${encodeURIComponent(msgParts.join('\n'))}`;
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingOrder) return;

    if (cart.length === 0) {
      setFormError('Agrega al menos un producto antes de confirmar tu pedido.');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim() || !customerAddress.trim()) {
      setFormError('Por favor completa tu nombre, teléfono y dirección o distrito.');
      return;
    }
    if (voucherType === 'Factura' && rucNumber.trim().length !== 11) {
      setFormError('Ingresa un número de RUC válido de 11 dígitos para Factura.');
      return;
    }
    setFormError(null);
    setIsSubmittingOrder(true);

    let generatedCode: string | undefined;
    try {
      const orderItems: OrderItemSnapshot[] = cart.map((item) => {
        const unitPrice = resolveUnitPrice(item, mode, effectiveCartIgvOption);
        return {
          variantId: item.variantId,
          productName: item.productName,
          presentation: item.presentation,
          quantity: item.quantity,
          unitPrice,
          lineTotal: unitPrice !== null ? Number((unitPrice * item.quantity).toFixed(2)) : null,
        };
      });

      const res = await createOrderRecord({
        customerName,
        customerPhone,
        customerAddress,
        orderMode: mode,
        voucherType,
        rucNumber: voucherType === 'Factura' ? rucNumber.trim() : null,
        notes: notes.trim() || null,
        items: orderItems,
        subtotal: cartSummary.subtotal,
        shipping: cartSummary.shipping,
        total: cartSummary.total,
        hasConsultItems: cartSummary.hasConsultItems,
      });
      if (!isSupabaseConfigured()) {
        addDemoOrder({
          id: `demo_${Date.now()}`,
          orderCode: res.orderCode,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerAddress: customerAddress.trim(),
          orderMode: mode,
          voucherType,
          rucNumber: voucherType === 'Factura' ? rucNumber.trim() : null,
          notes: notes.trim() || null,
          items: orderItems,
          subtotal: cartSummary.subtotal,
          shipping: cartSummary.shipping,
          total: cartSummary.total,
          hasConsultItems: cartSummary.hasConsultItems,
          status: 'Pendiente de Yape',
          createdAt: new Date().toISOString(),
        });
      }
      generatedCode = res.orderCode;
      setLastOrderCode(res.orderCode);
    } catch {
      // No bloquear WhatsApp si la red falla
    } finally {
      setIsSubmittingOrder(false);
    }

    const waUrl = buildWhatsAppUrl(generatedCode);
    setConfirmedWhatsAppUrl(waUrl);
    setCartStep('confirmed');
    const link = document.createElement('a');
    link.href = waUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
  };

  const openModal = (product: ProductItem) => {
    setActiveProduct(product);
    setModalVariantIdx(selectedVariants[product.id] ?? 0);
    setModalQty(1);
  };

  const openPairingProduct = (targetName: string) => {
    const found = catalogProducts.find((p) => p.name === targetName);
    if (found) openModal(found);
  };

  const badgeStyle = (badge: BadgeLabel) => {
    switch (badge) {
      case 'Premiado':
        return 'bg-[#FEF7E0] text-[#9A6E04] border border-[#D4A017]/35';
      case 'Nuevo':
        return 'bg-[#ECFDF5] text-[#2F6F16] border border-[#5FA82E]/30';
      case 'Más vendido':
        return 'bg-[#EFF6FF] text-[#1E3A8A] border border-[#1E3A8A]/20';
      case 'Sin azúcar añadida':
        return 'bg-[#F3EFE6] text-[#475569] border border-[#1E3A8A]/15';
    }
  };

  const getCategoryThumb = (cat: 'Todos' | CategoryName): string => {
    switch (cat) {
      case 'Quesos frescos':
      case 'Untables':
        return IMAGES.frescos;
      case 'Quesos madurados':
        return IMAGES.madurados;
      case 'Quesos innovadores':
        return IMAGES.azulVino;
      case 'Láminas':
        return IMAGES.laminas;
      case 'Yogures':
        return IMAGES.yogures;
      case 'Griego y Kéfir':
        return IMAGES.kefir;
      case 'Leche':
        return IMAGES.leche;
      case 'Mantequilla y manjar':
        return IMAGES.mantequilla;
      case 'Trucha':
        return IMAGES.trucha;
      default:
        return IMAGES.hero;
    }
  };

  const navigateMobileSection = (tab: 'catalogo' | 'premios' | 'tabla') => {
    setActiveMobileTab(tab);
    const id = tab === 'catalogo' ? 'catalogo' : tab === 'premios' ? 'premios' : 'tabla-quesos';
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (isAdminRoute) {
    return (
      <AdminPanel
        logoUrl={LOGO_URL}
        defaultProducts={DEFAULT_PRODUCTS}
        defaultSettings={DEFAULT_SETTINGS}
        onBackToStore={() => navigateTo('/')}
        onCatalogSynced={(syncedProducts) => {
          const activeOnly = syncedProducts.filter((p) => p.active !== false);
          if (activeOnly.length > 0) {
            setCatalogProducts(activeOnly);
          }
        }}
        onSettingsUpdated={(updated) => setStoreSettings(updated)}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F4] text-[#172554] overflow-x-hidden pb-[calc(74px+env(safe-area-inset-bottom))] md:pb-0">
      {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}

      {/* ================================================================ */}
      {/* HEADER FIJO (COMPACTO EN MÓVIL COMO TOP APP BAR)                 */}
      {/* ================================================================ */}
      <header className="sticky top-0 z-40 h-[52px] sm:h-16 bg-white/95 backdrop-blur-md border-b border-[#1E3A8A]/10">
        <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-6">
          {/* Logo oficial */}
          <a
            href="#inicio-movil"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label="El Ingenio del Valle Azul — Inicio"
            className="flex items-center whitespace-nowrap shrink-0 group py-1"
          >
            <img
              src={LOGO_URL}
              alt="El Ingenio del Valle Azul"
              className="h-9 sm:h-12 w-auto object-contain shrink-0 transition-transform duration-200 group-hover:scale-[1.02]"
            />
          </a>

          {/* Buscador (Desktop inline) */}
          <div className="hidden md:flex flex-1 max-w-sm relative">
            <Search className="w-4 h-4 text-[#1E3A8A]/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (e.target.value && selectedCategory !== 'Todos') {
                  setSelectedCategory('Todos');
                }
              }}
              placeholder="Buscar quesos, yogures, trucha..."
              aria-label="Buscar productos"
              className="w-full pl-9 pr-4 py-1.5 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-lg text-[#172554] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A]"
            />
          </div>

          {/* Controles derechos */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setAppModalTab('qr')}
              title="Código QR del negocio"
              aria-label="Código QR del negocio"
              className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 min-h-[34px] rounded-lg border border-[#1E3A8A]/20 bg-[#FBF9F4] hover:bg-[#F3EFE6] text-[#1E3A8A] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">QR</span>
            </button>

            <PWAInstallButton pwa={pwa} onOpenModal={setAppModalTab} />

            {/* Toggle MAYOR / MENOR visible */}
            <div
              role="group"
              aria-label="Modo de compra"
              className="flex items-center p-0.5 bg-[#F3EFE6] border border-[#1E3A8A]/15 rounded-lg"
            >
              <button
                type="button"
                onClick={() => setMode('MAYOR')}
                className={`px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'MAYOR'
                    ? 'bg-[#1E3A8A] text-white shadow-sm'
                    : 'text-[#1E3A8A]/70 hover:text-[#1E3A8A]'
                }`}
              >
                MAYOR
              </button>
              <button
                type="button"
                onClick={() => setMode('MENOR')}
                className={`px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'MENOR'
                    ? 'bg-[#5FA82E] text-white shadow-sm'
                    : 'text-[#1E3A8A]/70 hover:text-[#1E3A8A]'
                }`}
              >
                MENOR
              </button>
            </div>

            {/* Botón de carrito en header */}
            <button
              type="button"
              onClick={() => openCartAtStep('cart')}
              aria-label={`Abrir canasta (${totalUnitsInCart} productos)`}
              className={`relative flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[36px] sm:min-h-[40px] rounded-xl bg-[#1E3A8A] hover:bg-[#172D6B] text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                cartHopping ? 'animate-cart-hop' : ''
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Canasta</span>
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-md bg-[#D4A017] text-[#172554] font-bold text-xs tabular-nums">
                {totalUnitsInCart}
              </span>
            </button>
          </div>
        </div>
      </header>

      <OfflineIndicator />

      {/* ================================================================ */}
      {/* VISTA MÓVIL TIPO APP: BUSCADOR + BANNER COMPACTO + CHIPS         */}
      {/* ================================================================ */}
      <section id="inicio-movil" className="md:hidden px-3 pt-3 space-y-3">
        {/* Buscador siempre a la mano en móvil */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#1E3A8A]/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (e.target.value && selectedCategory !== 'Todos') {
                setSelectedCategory('Todos');
              }
            }}
            placeholder="¿Qué queso, yogurt o trucha buscas?"
            aria-label="Buscar productos"
            className="w-full h-11 pl-10 pr-9 text-sm bg-white border border-[#1E3A8A]/15 rounded-2xl shadow-xs text-[#172554] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 p-1"
              aria-label="Limpiar búsqueda"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Banner nativo de descarga de App en móvil */}
        {!pwa.isInstalled && !installBannerDismissed && (
          <div className="rounded-2xl bg-gradient-to-r from-[#1E3A8A] to-[#0F1F4B] text-white p-2.5 pl-3 flex items-center justify-between gap-2.5 shadow-sm border border-[#D4A017]/25">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/pwa-192x192.png"
                alt="Ícono App El Ingenio"
                className="w-10 h-10 rounded-xl shrink-0 border border-white/15 shadow-xs"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold leading-tight truncate">
                  App El Ingenio
                </div>
                <div className="text-[10px] text-white/75 truncate">
                  Acceso directo, sin navegador y offline
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleInstallAction}
                className="px-3 py-1.5 rounded-xl bg-[#D4A017] hover:bg-[#C08E12] text-[#172554] text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                Descargar
              </button>
              <button
                type="button"
                onClick={dismissInstallBanner}
                aria-label="Ocultar aviso de instalación"
                className="p-1.5 text-white/60 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Banner compacto estilo tarjeta de app con contraste mejorado */}
        <div className="relative rounded-2xl overflow-hidden h-48 shadow-md">
          <img
            src={IMAGES.hero}
            alt="Valle Azul de Ingenio, Huancayo"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#070E24]/95 via-[#0F1F4B]/65 to-[#0F1F4B]/15"
          />
          <div className="relative z-10 h-full p-4 flex flex-col justify-end text-white">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#F7D774] mb-1">
              <Medal className="w-3.5 h-3.5" />
              <span>Oro Expo Queijo Brasil 2026 · HACCP</span>
            </div>
            <h1 className="font-display text-xl font-bold leading-tight [text-wrap:balance]">
              Quesos premiados, directo del Valle Azul
            </h1>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollToCatalog('MAYOR')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  mode === 'MAYOR'
                    ? 'bg-[#D4A017] text-[#172554] shadow-sm'
                    : 'bg-[#0F1F4B]/80 border border-white/25 text-white backdrop-blur-xs'
                }`}
              >
                Por Mayor
              </button>
              <button
                type="button"
                onClick={() => scrollToCatalog('MENOR')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  mode === 'MENOR'
                    ? 'bg-[#5FA82E] text-white shadow-sm'
                    : 'bg-[#0F1F4B]/80 border border-white/25 text-white backdrop-blur-xs'
                }`}
              >
                Por Menor
              </button>
            </div>
          </div>
        </div>

        {/* Franja rápida de confianza en scroll horizontal móvil */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#1E3A8A]/10 text-[11px] font-medium text-[#1E3A8A] whitespace-nowrap shrink-0">
            <Award className="w-3.5 h-3.5 text-[#D4A017]" />
            <span>1er lugar Quesarte 2026</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#1E3A8A]/10 text-[11px] font-medium text-[#1E3A8A] whitespace-nowrap shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 text-[#5FA82E]" />
            <span>Certificación HACCP</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#1E3A8A]/10 text-[11px] font-medium text-[#1E3A8A] whitespace-nowrap shrink-0">
            <Truck className="w-3.5 h-3.5 text-[#1E3A8A]" />
            <span>Envío gratis &gt; S/ {storeSettings.freeShippingThreshold}</span>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* HERO A PANTALLA COMPLETA (SOLO DESKTOP/TABLET >= md)             */}
      {/* ================================================================ */}
      <section
        id="inicio"
        className="hidden md:flex relative min-h-[82vh] items-center overflow-hidden"
      >
        <img
          src={IMAGES.hero}
          alt="Valle verde de Ingenio en Huancayo con vacas lecheras en libre pastoreo"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0F1F4B]/90 via-[#0F1F4B]/55 to-transparent"
        />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-6 lg:px-8 py-20">
          <div className="max-w-2xl text-white">
            <p className="text-sm font-medium tracking-wider uppercase text-[#F7D774] mb-3">
              Ingenio, Huancayo · Junín, Perú
            </p>
            <h1 className="font-display text-5xl lg:text-6xl font-bold leading-[1.1] tracking-tight [text-wrap:balance] mb-5">
              Quesos premiados, directo del Valle Azul
            </h1>
            <p className="text-base lg:text-lg text-white/90 leading-relaxed mb-8 max-w-xl">
              Lácteos artesanales de vacas en libre pastoreo, yogures probióticos de 30 cepas y trucha arcoíris de aguas andinas, entregados en cadena de frío directo a tu mesa o negocio.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => scrollToCatalog('MAYOR')}
                className="px-6 py-3.5 rounded-xl bg-[#D4A017] hover:bg-[#C08E12] text-[#172554] font-semibold text-base shadow-lg transition-all hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
              >
                Comprar por mayor
              </button>
              <button
                type="button"
                onClick={() => scrollToCatalog('MENOR')}
                className="px-6 py-3.5 rounded-xl bg-white/95 hover:bg-white text-[#1E3A8A] font-semibold text-base shadow-lg transition-all hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
              >
                Comprar por menor
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* FRANJA DE CONFIANZA (DESKTOP >= md)                              */}
      {/* ================================================================ */}
      <section aria-label="Certificaciones y logros" className="hidden md:block bg-[#1E3A8A] text-white border-y border-white/10">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-center gap-3">
              <Medal className="w-5 h-5 text-[#D4A017] shrink-0" />
              <span className="text-sm font-medium">
                Ganador Expo Queijo Brasil 2026 (Oro)
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Award className="w-5 h-5 text-[#D4A017] shrink-0" />
              <span className="text-sm font-medium">
                1er lugar Quesarte 2026
              </span>
            </div>
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-[#86D957] shrink-0" />
              <span className="text-sm font-medium">
                Certificación HACCP
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-[#86D957] shrink-0" />
              <span className="text-sm font-medium">
                Leche 100% de vacas de pastoreo libre
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Contenedor flexible para poner Catálogo primero en móvil y Premios primero en desktop */}
      <div className="flex flex-col flex-1">
        {/* ============================================================== */}
        {/* SECCIÓN: NUESTROS PREMIOS                                      */}
        {/* ============================================================== */}
        <section id="premios" className="order-2 md:order-1 scroll-mt-14 sm:scroll-mt-16 py-10 sm:py-16 bg-[#F3EFE6]/70 border-y border-[#1E3A8A]/10">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-6 sm:mb-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#5FA82E] mb-1">
                  Calidad que nos hace ganadores
                </p>
                <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#1E3A8A] [text-wrap:balance]">
                  Nuestros premios 2026
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#475569] max-w-md">
                Reconocidos en Brasil y en los concursos nacionales de quesos madurados e innovadores por nuestra maduración y leche de altura.
              </p>
            </div>

            {/* Tarjeta protagonista editorial: Medalla de Oro Expo Queijo Brasil 2026 */}
            <div className="mb-4 sm:mb-6 rounded-2xl overflow-hidden bg-gradient-to-br from-[#1E3A8A] via-[#152B68] to-[#0B183D] text-white border border-[#D4A017]/50 shadow-lg grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-5 relative min-h-[190px] sm:min-h-[240px] bg-[#0B183D]">
                <ProductImage
                  src={IMAGES.tabla}
                  alt="Queso Gourmet Ingenio ganador Medalla de Oro en Expo Queijo Brasil 2026"
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#0B183D]/85 via-[#0B183D]/20 to-transparent"
                />
                <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-gradient-to-r from-[#F6D365] to-[#D4A017] text-[#172554] text-xs font-bold shadow-md">
                  <Medal className="w-4 h-4" />
                  <span>Oro Internacional 2026</span>
                </div>
              </div>

              <div className="lg:col-span-7 p-5 sm:p-8 flex flex-col justify-center">
                <p className="text-xs font-semibold uppercase tracking-widest text-[#F7D774] mb-1.5">
                  Expo Queijo Brasil 2026 · Internacional Semi Madurado
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-bold leading-tight [text-wrap:balance] mb-2.5">
                  Queso Gourmet Ingenio (Trucha ahumada y romero)
                </h3>
                <p className="text-xs sm:text-sm text-white/85 leading-relaxed max-w-xl mb-5">
                  Nuestra creación insignia del Valle Azul conquistó el jurado internacional en Brasil y el 1er lugar en Quesarte 2026 gracias a su maduración artesanal y fusión con trucha ahumada de nuestros ríos.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const star = catalogProducts.find((p) =>
                        p.name.includes('Queso Gourmet Ingenio')
                      );
                      if (star) openModal(star);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#D4A017] hover:bg-[#C08E12] text-[#172554] text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                  >
                    Ver producto ganador
                  </button>
                  <span className="text-xs text-white/70">
                    Presentaciones: 300 g · 500 g · 1 kg
                  </span>
                </div>
              </div>
            </div>

            {/* Menciones y podios nacionales 2026 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
              {AWARDS.slice(1).map((award, idx) => {
                const medalColor =
                  award.medal === 'Oro'
                    ? 'from-[#F6D365] to-[#D4A017] text-[#172554]'
                    : award.medal === 'Plata'
                    ? 'from-[#E2E8F0] to-[#94A3B8] text-[#0F172A]'
                    : 'from-[#F59E0B]/80 to-[#B45309] text-white';

                return (
                  <div
                    key={idx}
                    className="bg-white rounded-2xl p-4 border border-[#1E3A8A]/10 shadow-xs hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 flex sm:flex-col items-start gap-3"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl bg-gradient-to-br ${medalColor} flex items-center justify-center shrink-0 shadow-xs`}
                      aria-hidden="true"
                    >
                      <Medal className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-[#9A6E04]">
                        {award.rank} · <span className="text-[#64748B] font-normal">{award.event}</span>
                      </div>
                      <h3 className="font-display text-base font-bold text-[#1E3A8A] leading-snug mt-0.5">
                        {award.product}
                      </h3>
                      <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                        {award.category}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ============================================================== */}
        {/* CATÁLOGO INTERACTIVO DE PRODUCTOS                              */}
        {/* ============================================================== */}
        <main id="catalogo" ref={catalogRef} className="order-1 md:order-2 scroll-mt-14 sm:scroll-mt-16 py-5 sm:py-14 flex-1">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
            {/* Encabezado y controles de modo / factura / orden */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 sm:gap-5 mb-4 sm:mb-6">
              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-widest text-[#5FA82E] mb-0.5 sm:mb-1.5">
                    Catálogo 2026
                  </p>
                  <h2 className="font-display text-xl sm:text-4xl font-bold text-[#1E3A8A] [text-wrap:balance]">
                    Nuestros productos
                  </h2>
                  <p className="hidden sm:block text-sm text-[#475569] mt-1">
                    {mode === 'MAYOR'
                      ? 'Modo Mayorista activo · Precios por volumen con mínimos por categoría'
                      : 'Modo Minorista activo · Compra libre sin mínimo de kilos ni unidades'}
                  </p>
                </div>

                {/* Orden compacto en móvil */}
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc' | 'name')
                  }
                  aria-label="Ordenar productos"
                  className="lg:hidden px-2.5 py-2 text-xs bg-white border border-[#1E3A8A]/15 rounded-xl text-[#172554] font-medium focus:outline-none cursor-pointer shrink-0"
                >
                  <option value="featured">Destacados</option>
                  <option value="price_asc">Menor precio</option>
                  <option value="price_desc">Mayor precio</option>
                  <option value="name">A - Z</option>
                </select>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
                {/* Ordenar por precio en desktop */}
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc' | 'name')
                  }
                  aria-label="Ordenar productos"
                  className="hidden lg:block px-3.5 py-2 text-sm bg-white border border-[#1E3A8A]/15 rounded-xl text-[#172554] font-medium focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 cursor-pointer"
                >
                  <option value="featured">Orden: Destacados</option>
                  <option value="price_asc">Precio: Menor a mayor</option>
                  <option value="price_desc">Precio: Mayor a menor</option>
                  <option value="name">Nombre: A - Z</option>
                </select>
              </div>
            </div>

            {/* Barra de categorías con mini-fotos y scroll horizontal nativo */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-4 sm:mb-6 border-b border-[#1E3A8A]/10 snap-x">
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`snap-start flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-2xl text-xs sm:text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#1E3A8A] text-white shadow-sm'
                        : 'bg-white text-[#475569] border border-[#1E3A8A]/12 hover:border-[#1E3A8A]/35 hover:text-[#1E3A8A]'
                    }`}
                  >
                    <img
                      src={getCategoryThumb(cat)}
                      alt=""
                      aria-hidden="true"
                      className="w-6 h-6 rounded-full object-cover shrink-0 bg-[#F3EFE6]"
                    />
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>

            {/* Aviso compacto de mínimos mayoristas */}
            {mode === 'MAYOR' && (
              <div className="mb-4 sm:mb-7 rounded-2xl bg-white border border-[#1E3A8A]/12 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-start sm:items-center gap-2.5 text-[11px] sm:text-sm text-[#334155]">
                  <Info className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5 sm:mt-0" />
                  <span>
                    <strong className="text-[#1E3A8A]">Mínimos mayoristas:</strong> Frescos 10 kg · Madurados 6 kg · Yogures 20 und · Griego/Kéfir/Leche 12 und · Mantequilla/Manjar 6 und.
                  </span>
                </div>
                <span className="text-[11px] sm:text-xs font-semibold text-[#5FA82E] whitespace-nowrap">
                  Envío gratis &gt; S/ {storeSettings.freeShippingThreshold}
                </span>
              </div>
            )}

            {/* Grid de Productos: 2 columnas en móvil tipo App, 3 columnas en desktop */}
            {filteredProducts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#1E3A8A]/10 p-10 text-center">
                <p className="font-display text-lg sm:text-xl text-[#1E3A8A] font-semibold mb-2">
                  No encontramos productos para "{searchQuery}"
                </p>
                <p className="text-xs sm:text-sm text-[#475569] mb-5">
                  Prueba con otro término o revisa todas las categorías disponibles.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('Todos');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] text-white text-sm font-medium hover:bg-[#172D6B] transition-colors cursor-pointer"
                >
                  Ver todo el catálogo
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-6 lg:gap-7">
                {filteredProducts.map((product) => {
                  const selectedIdx = selectedVariants[product.id] ?? 0;
                  const activeVariant = product.variants[selectedIdx] ?? product.variants[0];
                  const qty = cardQuantities[product.id] ?? 1;
                  const inCartItem = cart.find((i) => i.variantId === activeVariant.id);

                  const currentPrice = resolveUnitPrice(
                    { ...activeVariant, isUniquePrice: product.isUniquePrice },
                    mode,
                    'CON_IGV'
                  );

                  const mayorSinIgvPrice =
                    mode === 'MAYOR' && !product.isUniquePrice ? activeVariant.priceSinIgv : null;

                  const whatsappQuoteHref = `https://wa.me/${storeSettings.whatsappNumber}?text=${encodeURIComponent(
                    `Hola El Ingenio, quisiera consultar el precio (${mode}) de: ${product.name} (${activeVariant.presentation}).`
                  )}`;

                  return (
                    <article
                      key={product.id}
                      className="group h-full bg-white rounded-2xl border border-[#1E3A8A]/10 shadow-xs hover:shadow-lg transition-all duration-200 hover:-translate-y-0.5 flex flex-col overflow-hidden"
                    >
                      {/* Imagen 4:3 */}
                      <button
                        type="button"
                        onClick={() => openModal(product)}
                        className="relative aspect-[4/3] w-full overflow-hidden bg-[#F3EFE6] text-left cursor-pointer shrink-0"
                      >
                        <ProductImage
                          src={product.image}
                          alt={`${product.name} — El Ingenio del Valle Azul`}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        {product.badge && (
                          <span
                            className={`absolute top-2 left-2 sm:top-3 sm:left-3 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg text-[10px] sm:text-[11px] font-semibold shadow-xs ${badgeStyle(
                              product.badge
                            )}`}
                          >
                            {product.badge}
                          </span>
                        )}
                        {inCartItem && (
                          <span className="absolute top-2 right-2 sm:top-3 sm:right-3 px-2 py-0.5 rounded-lg bg-[#5FA82E] text-white text-[10px] sm:text-xs font-bold shadow-sm tabular-nums">
                            ×{inCartItem.quantity}
                          </span>
                        )}
                      </button>

                      {/* Contenido uniforme para cuadrícula simétrica en móvil */}
                      <div className="p-2.5 sm:p-5 flex-1 flex flex-col">
                        <div className="text-[10px] sm:text-xs text-[#5FA82E] font-medium truncate mb-0.5">
                          {product.category}
                        </div>

                        <button
                          type="button"
                          onClick={() => openModal(product)}
                          className="text-left cursor-pointer min-h-[2.45rem] sm:min-h-[3.25rem]"
                        >
                          <h3 className="font-display text-sm sm:text-xl font-bold text-[#1E3A8A] leading-snug line-clamp-2 group-hover:text-[#5FA82E] transition-colors">
                            {product.name}
                          </h3>
                        </button>

                        <p className="hidden sm:line-clamp-2 text-xs sm:text-sm text-[#475569] mt-1.5 leading-relaxed">
                          {product.shortDesc}
                        </p>

                        {/* Selector de presentación en una sola fila en móvil para alinear tarjetas */}
                        <div className="mt-2 sm:mt-4">
                          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5">
                            {product.variants.map((v, vIdx) => {
                              const isSelected = vIdx === selectedIdx;
                              return (
                                <button
                                  key={v.id}
                                  type="button"
                                  onClick={() =>
                                    setSelectedVariants((prev) => ({ ...prev, [product.id]: vIdx }))
                                  }
                                  className={`px-2 py-1 sm:px-2.5 rounded-lg text-[10px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                    isSelected
                                      ? 'bg-[#1E3A8A] text-white'
                                      : 'bg-[#FBF9F4] text-[#334155] border border-[#1E3A8A]/15 hover:border-[#1E3A8A]/40'
                                  }`}
                                >
                                  {v.presentation}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Precio + Controles */}
                        <div className="mt-auto pt-2.5 sm:pt-4 border-t border-[#1E3A8A]/10 flex flex-col gap-2 sm:gap-3">
                          <div className="flex items-baseline justify-between gap-2">
                            <div className="min-w-0">
                              {currentPrice !== null ? (
                                <div className="flex items-baseline gap-1.5 flex-wrap">
                                  <span className="text-base sm:text-xl font-bold text-[#1E3A8A] tabular-nums">
                                    {formatPrice(currentPrice)}
                                  </span>
                                  {mode === 'MAYOR' && !product.isUniquePrice && (
                                    <span className="text-[10px] sm:text-[11px] text-[#64748B]">
                                      Incl. IGV
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs sm:text-base font-semibold text-[#B45309]">
                                  Consultar precio
                                </span>
                              )}

                              {mayorSinIgvPrice !== null && (
                                <p className="hidden sm:block text-[11px] text-[#64748B] tabular-nums mt-0.5">
                                  Sin IGV: {formatPrice(mayorSinIgvPrice)}
                                </p>
                              )}
                            </div>

                            {/* Stepper de cantidad desktop */}
                            <div className="hidden sm:flex items-center border border-[#1E3A8A]/20 rounded-xl bg-[#FBF9F4]">
                              <button
                                type="button"
                                aria-label="Disminuir cantidad"
                                onClick={() =>
                                  setCardQuantities((prev) => ({
                                    ...prev,
                                    [product.id]: Math.max(1, qty - 1),
                                  }))
                                }
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#1E3A8A] hover:bg-[#1E3A8A]/10 rounded-l-xl cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-7 text-center text-xs font-semibold tabular-nums">
                                {qty}
                              </span>
                              <button
                                type="button"
                                aria-label="Aumentar cantidad"
                                onClick={() =>
                                  setCardQuantities((prev) => ({
                                    ...prev,
                                    [product.id]: qty + 1,
                                  }))
                                }
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#1E3A8A] hover:bg-[#1E3A8A]/10 rounded-r-xl cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Acción rápida móvil en vivo vs desktop */}
                          {inCartItem ? (
                            <div className="flex sm:hidden items-center justify-between bg-[#5FA82E] text-white rounded-xl h-10 px-1">
                              <button
                                type="button"
                                onClick={() => updateCartQuantity(activeVariant.id, -1)}
                                aria-label="Quitar uno"
                                className="w-9 h-9 flex items-center justify-center rounded-lg active:bg-black/15 cursor-pointer"
                              >
                                <Minus className="w-4 h-4" />
                              </button>
                              <span className="text-xs font-bold tabular-nums whitespace-nowrap">
                                {inCartItem.quantity} und
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQuantity(activeVariant.id, 1)}
                                aria-label="Agregar uno más"
                                className="w-9 h-9 flex items-center justify-center rounded-lg active:bg-black/15 cursor-pointer"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex sm:hidden items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => addToCart(product, selectedIdx, 1)}
                                className="flex-1 h-10 rounded-xl bg-[#1E3A8A] active:scale-[0.97] text-white text-xs font-semibold transition-transform cursor-pointer"
                              >
                                + Agregar
                              </button>
                              {currentPrice === null && (
                                <a
                                  href={whatsappQuoteHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label="Cotizar por WhatsApp"
                                  className="w-10 h-10 rounded-xl bg-[#5FA82E] text-white flex items-center justify-center shrink-0"
                                >
                                  <MessageCircle className="w-4 h-4" />
                                </a>
                              )}
                            </div>
                          )}

                          {/* Botones desktop */}
                          <div className="hidden sm:flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => addToCart(product, selectedIdx, qty)}
                              className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#172D6B] active:scale-[0.99] text-white text-sm font-semibold transition-all cursor-pointer whitespace-nowrap"
                            >
                              Agregar a la canasta
                            </button>
                            {currentPrice === null && (
                              <a
                                href={whatsappQuoteHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Cotizar directamente por WhatsApp"
                                className="min-h-[44px] py-2.5 px-3 rounded-xl bg-[#5FA82E] hover:bg-[#4F8E25] text-white text-xs font-semibold transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>Cotizar</span>
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </main>

        {/* ============================================================== */}
        {/* SECCIÓN EXTRA: ARMA TU TABLA DE QUESOS                         */}
        {/* ============================================================== */}
        <section id="tabla-quesos" className="order-3 scroll-mt-14 sm:scroll-mt-16 py-10 sm:py-14 bg-white border-y border-[#1E3A8A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-stretch">
            <div className="rounded-2xl overflow-hidden bg-[#F3EFE6] min-h-[280px] lg:h-full shadow-sm">
              <ProductImage
                src={IMAGES.tabla}
                alt="Tabla de quesos gourmet El Ingenio del Valle Azul"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex flex-col justify-center py-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#D4A017] mb-2">
                Sugerencia del maestro quesero
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1E3A8A] [text-wrap:balance] mb-4">
                Arma tu tabla de quesos
              </h2>
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed mb-6">
                Reúne nuestros cinco quesos más celebrados en un solo combo degustación para reuniones, catas o regalos corporativos:
              </p>

              <ul className="space-y-2.5 text-sm text-[#1E3A8A] mb-7">
                {[
                  { name: 'Queso Paria', note: '1er puesto Nacional · suave y equilibrado' },
                  { name: 'Queso Gouda', note: 'cremoso amarillo de notas dulces' },
                  { name: 'Queso Azul', note: '1er puesto Internacional · vetas intensas' },
                  { name: 'Queso con vino', note: '1er lugar Quesarte 2026 · notas a vino tinto' },
                  { name: 'Queso Gourmet Ingenio', note: 'Oro en Brasil · trucha ahumada y romero' },
                ].map((item) => (
                  <li key={item.name} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#5FA82E] shrink-0 mt-0.5" />
                    <span>
                      <strong className="font-semibold">{item.name}</strong>{' '}
                      <span className="text-[#64748B]">— {item.note}</span>
                    </span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={addCheeseBoardCombo}
                  className="px-6 py-3 rounded-xl bg-[#5FA82E] hover:bg-[#4F8E25] text-white font-semibold text-sm transition-colors cursor-pointer shadow-sm"
                >
                  Agregar los 5 quesos de la tabla
                </button>
                <span className="text-xs text-[#64748B]">
                  Presentación sugerida: 300 g c/u
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

        {/* ============================================================== */}
        {/* SECCIONES EXTRA: HISTORIA & BENEFICIOS DE LA TRUCHA            */}
        {/* ============================================================== */}
        <section id="nosotros" className="order-4 py-12 sm:py-14 bg-[#FBF9F4]">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-10 sm:space-y-12">
            {/* Historia breve */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-stretch">
              <div className="flex flex-col justify-center order-2 lg:order-1">
                <p className="text-xs font-semibold uppercase tracking-widest text-[#5FA82E] mb-2">
                  Nuestra esencia
                </p>
                <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#1E3A8A] [text-wrap:balance] mb-4">
                  Hecho con pasión en Ingenio, Huancayo
                </h2>
                <p className="text-sm sm:text-base text-[#475569] leading-relaxed mb-4">
                  En el corazón del Valle del Mantaro, a más de 3,400 metros de altitud, elaboramos quesos y lácteos con leche pura de vacas criadas en libre pastoreo sobre pastos naturales regados por aguas de montaña.
                </p>
                <p className="text-sm sm:text-base text-[#475569] leading-relaxed mb-6">
                  Nuestra planta cuenta con certificación sanitaria HACCP y combina la tradición quesera del valle con técnicas internacionales de maduración, logrando medallas de Oro en Brasil y los primeros puestos nacionales en 2026.
                </p>
                <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#1E3A8A]/10">
                  <div>
                    <div className="font-display text-xl sm:text-2xl font-bold text-[#1E3A8A]">100%</div>
                    <div className="text-xs text-[#64748B]">Libre pastoreo</div>
                  </div>
                  <div>
                    <div className="font-display text-xl sm:text-2xl font-bold text-[#5FA82E]">HACCP</div>
                    <div className="text-xs text-[#64748B]">Planta certificada</div>
                  </div>
                  <div>
                    <div className="font-display text-xl sm:text-2xl font-bold text-[#D4A017]">2026</div>
                    <div className="text-xs text-[#64748B]">Oro Expo Queijo</div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl overflow-hidden bg-[#F3EFE6] min-h-[220px] lg:h-full order-1 lg:order-2 shadow-sm">
                <ProductImage
                  src={IMAGES.frescos}
                  alt="Quesos frescos artesanales de Ingenio, Huancayo"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Beneficios de la trucha */}
            <div className="rounded-2xl bg-[#1E3A8A] text-white p-5 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
              <div className="lg:col-span-5 rounded-xl overflow-hidden aspect-[4/3] bg-white/10">
                <ProductImage
                  src={IMAGES.trucha}
                  alt="Filetes y láminas ahumadas de trucha arcoíris de Ingenio"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="lg:col-span-7">
                <div className="flex items-center gap-2 text-[#F7D774] text-xs font-semibold uppercase tracking-widest mb-2">
                  <Fish className="w-4 h-4" />
                  <span>Calidad de nuestros ríos peruanos</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold [text-wrap:balance] mb-3">
                  Trucha Arcoíris de Ingenio: nutrición pura empacada al vacío
                </h2>
                <p className="text-sm text-white/85 leading-relaxed mb-6">
                  Criada en aguas frías y cristalinas del distrito de Ingenio (Junín), nuestra trucha destaca por su sabor limpio, bajo contenido de sodio y excelente valor proteico.
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-6">
                  <div className="bg-white/10 rounded-xl p-3">
                    <div className="text-base sm:text-lg font-bold text-[#F7D774] tabular-nums">Omega 3</div>
                    <div className="text-xs text-white/80 mt-0.5">Salud cardiovascular</div>
                  </div>
                  <div className="bg-white/10 rounded-xl p-3">
                    <div className="text-base sm:text-lg font-bold text-[#86D957] tabular-nums">15.7 g</div>
                    <div className="text-xs text-white/80 mt-0.5">Proteína / 100 g</div>
                  </div>
                  <div className="bg-white/10 rounded-xl p-3">
                    <div className="text-base sm:text-lg font-bold text-white tabular-nums">Bajo</div>
                    <div className="text-xs text-white/80 mt-0.5">En grasas y sal</div>
                  </div>
                  <div className="bg-white/10 rounded-xl p-3">
                    <div className="text-base sm:text-lg font-bold text-white tabular-nums">91 kcal</div>
                    <div className="text-xs text-white/80 mt-0.5">Por 100 g frescos</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('Trucha');
                    scrollToCatalog();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-[#1E3A8A] font-semibold text-xs sm:text-sm hover:bg-[#F3EFE6] transition-colors cursor-pointer"
                >
                  <span>Ver cortes de trucha</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================== */}
        {/* SECCIÓN: QR DEL NEGOCIO Y DESCARGA DE APP NATIVA (PWA)         */}
        {/* ============================================================== */}
        <section
          id="qr-negocio"
          className="order-5 py-10 sm:py-16 bg-white border-t border-[#1E3A8A]/10"
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#5FA82E] mb-1">
                  Encuéntranos siempre a un toque
                </p>
                <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#1E3A8A] [text-wrap:balance]">
                  QR del negocio y App instalable
                </h2>
                <p className="mt-2.5 text-sm sm:text-base text-[#475569] leading-relaxed">
                  Escanea nuestro código QR para abrir la tienda al instante, descárgalo en alta calidad para imprimir en tu local o ferias, e instala <strong>El Ingenio</strong> como app en tu celular para pedir con un toque.
                </p>
              </div>

              {/* Tarjeta destacada de instalación PWA nativa */}
              <div className="rounded-2xl bg-[#FBF9F4] border border-[#1E3A8A]/15 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <img
                    src="/pwa-192x192.png"
                    alt="Ícono oficial El Ingenio"
                    className="w-14 h-14 rounded-2xl shadow-sm border border-[#1E3A8A]/15 shrink-0"
                  />
                  <div>
                    <div className="font-display text-base sm:text-lg font-bold text-[#1E3A8A]">
                      El Ingenio · App Móvil
                    </div>
                    <p className="text-xs text-[#475569] mt-0.5">
                      {pwa.isInstalled
                        ? 'Ya estás usando la App instalada en tu dispositivo.'
                        : 'Ligera, pantalla completa y catálogo disponible sin internet.'}
                    </p>
                  </div>
                </div>

                {!pwa.isInstalled && (
                  <button
                    type="button"
                    onClick={handleInstallAction}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#5FA82E] hover:bg-[#4F8E25] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-xs shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    <span>Descargar App</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#334155]">
                <div className="flex items-start gap-2.5 bg-[#FBF9F4] rounded-xl p-3 border border-[#1E3A8A]/10">
                  <Smartphone className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#1E3A8A] block">Modo app nativa</strong>
                    Sin barras del navegador y con ícono oficial en tu pantalla de inicio.
                  </span>
                </div>
                <div className="flex items-start gap-2.5 bg-[#FBF9F4] rounded-xl p-3 border border-[#1E3A8A]/10">
                  <QrCode className="w-4 h-4 text-[#D4A017] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#1E3A8A] block">Afiche QR descargable</strong>
                    Listo para imprimir en mostradores, empaques, tarjetas o compartir por WhatsApp.
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <BusinessQRCard
                whatsappNumber={storeSettings.whatsappNumber}
                yapeDisplay={yapeDisplay}
              />
            </div>
          </div>
        </section>

        {/* ============================================================== */}
        {/* PREGUNTAS FRECUENTES (FAQ)                                     */}
        {/* ============================================================== */}
        <section id="faq" className="order-6 py-10 sm:py-16 bg-[#F3EFE6]/70 border-t border-[#1E3A8A]/10">
          <div className="max-w-3xl mx-auto px-3 sm:px-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1E3A8A] text-center mb-6 sm:mb-8">
              Preguntas frecuentes
            </h2>

            <div className="space-y-3">
              {FAQS.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={idx}
                    className="bg-white rounded-xl border border-[#1E3A8A]/10 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full px-4 sm:px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                    >
                      <span className="text-sm sm:text-base font-semibold text-[#1E3A8A]">
                        {faq.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#1E3A8A] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 sm:px-5 pb-4 text-xs sm:text-sm text-[#475569] leading-relaxed border-t border-[#1E3A8A]/5 pt-3">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* ================================================================ */}
      {/* FOOTER                                                           */}
      {/* ================================================================ */}
      <footer className="bg-[#0F1F4B] text-white py-10 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <img
              src={LOGO_URL}
              alt="El Ingenio del Valle Azul"
              className="h-14 w-auto object-contain mb-3 drop-shadow-[0_6px_18px_rgba(0,0,0,0.35)]"
            />
            <h3 className="font-display text-xl font-bold mb-2">
              El Ingenio del Valle Azul
            </h3>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed max-w-sm">
              Productores peruanos de quesos madurados, frescos, yogures probióticos, kéfir y trucha andina con certificación HACCP.
            </p>
          </div>

          <div className="space-y-2.5 text-xs sm:text-sm text-white/85">
            <div className="font-semibold text-white mb-1">Contacto directo</div>
            <a
              href="tel:019001879"
              className="flex items-center gap-2 hover:text-[#F7D774] transition-colors"
            >
              <Phone className="w-4 h-4 text-[#D4A017]" />
              <span>(01) 900 1879</span>
            </a>
            <a
              href={`https://wa.me/${storeSettings.whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 hover:text-[#86D957] transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#5FA82E]" />
              <span>{yapeDisplay} (Lima / Pedidos WhatsApp)</span>
            </a>
            <a
              href="mailto:elingeniodelvalleazul@gmail.com"
              className="flex items-center gap-2 hover:text-[#F7D774] transition-colors"
            >
              <Mail className="w-4 h-4 text-[#D4A017]" />
              <span>elingeniodelvalleazul@gmail.com</span>
            </a>
          </div>

          <div className="space-y-2 text-xs sm:text-sm text-white/85">
            <div className="font-semibold text-white mb-1">Origen y entregas</div>
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#5FA82E] shrink-0 mt-0.5" />
              <span>Distrito de Ingenio, Huancayo — Región Junín, Perú</span>
            </div>
            <div className="flex items-start gap-2">
              <Truck className="w-4 h-4 text-[#D4A017] shrink-0 mt-0.5" />
              <span>
                Entrega en 2 a 4 días hábiles · Envío gratis &gt; S/{' '}
                {storeSettings.freeShippingThreshold}
              </span>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 pt-6 border-t border-white/10 text-xs text-white/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <span>© 2026 El Ingenio del Valle Azul. Todos los derechos reservados.</span>
          <div className="flex items-center gap-4">
            <span>100% Leche de vaca de libre pastoreo</span>
            <button
              type="button"
              onClick={() => navigateTo('/admin')}
              className="inline-flex items-center gap-1 text-white/55 hover:text-[#F7D774] transition-colors cursor-pointer"
            >
              <Lock className="w-3 h-3" />
              <span>Panel Admin</span>
            </button>
          </div>
        </div>
      </footer>

      {/* ================================================================ */}
      {/* TOAST DE CONFIRMACIÓN                                            */}
      {/* ================================================================ */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-[72px] md:bottom-20 left-3 right-3 md:left-auto md:right-6 z-50 bg-[#172554] text-white px-4 py-2.5 rounded-xl shadow-lg text-xs sm:text-sm font-medium flex items-center gap-2 border border-white/10"
        >
          <Check className="w-4 h-4 text-[#86D957] shrink-0" />
          <span className="truncate">Agregado: {toastMessage}</span>
        </div>
      )}

      {/* ================================================================ */}
      {/* BARRA INFERIOR NATIVA MÓVIL (BOTTOM TAB BAR <= 58px)             */}
      {/* ================================================================ */}
      {!cartOpen && (
        <nav
          aria-label="Navegación rápida de la app"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 min-h-[58px] pb-[env(safe-area-inset-bottom)] bg-white/95 backdrop-blur-md border-t border-[#1E3A8A]/10 grid grid-cols-4 items-center px-1"
        >
          <button
            type="button"
            onClick={() => navigateMobileSection('catalogo')}
            className={`flex flex-col items-center justify-center h-full gap-0.5 cursor-pointer ${
              activeMobileTab === 'catalogo' ? 'text-[#1E3A8A]' : 'text-[#64748B]'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Catálogo</span>
          </button>

          <button
            type="button"
            onClick={() => navigateMobileSection('premios')}
            className={`flex flex-col items-center justify-center h-full gap-0.5 cursor-pointer ${
              activeMobileTab === 'premios' ? 'text-[#1E3A8A]' : 'text-[#64748B]'
            }`}
          >
            <Medal className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Premios</span>
          </button>

          <button
            type="button"
            onClick={() => navigateMobileSection('tabla')}
            className={`flex flex-col items-center justify-center h-full gap-0.5 cursor-pointer ${
              activeMobileTab === 'tabla' ? 'text-[#1E3A8A]' : 'text-[#64748B]'
            }`}
          >
            <Utensils className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Tabla</span>
          </button>

          <button
            type="button"
            onClick={() => openCartAtStep(cart.length > 0 ? 'cart' : 'cart')}
            className={`relative flex flex-col items-center justify-center h-full gap-0.5 cursor-pointer ${
              cart.length > 0 ? 'text-[#5FA82E]' : 'text-[#1E3A8A]'
            }`}
          >
            <div className="relative">
              <ShoppingBag className="w-5 h-5" />
              {totalUnitsInCart > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D4A017] text-[#172554] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {totalUnitsInCart}
                </span>
              )}
            </div>
            <span className="text-[10px] font-bold tabular-nums">
              {cart.length > 0 ? formatPrice(cartSummary.subtotal) : 'Canasta'}
            </span>
          </button>
        </nav>
      )}

      {/* Botón flotante WhatsApp en Desktop/Tablet */}
      <a
        href={`https://wa.me/${storeSettings.whatsappNumber}?text=${encodeURIComponent(
          'Hola El Ingenio del Valle Azul, quiero hacer una consulta sobre sus productos.'
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Escribir por WhatsApp a El Ingenio del Valle Azul"
        className="hidden md:flex fixed bottom-6 right-6 z-40 h-12 px-4 rounded-full bg-[#25D366] hover:bg-[#1EB857] text-white shadow-lg items-center gap-2 font-semibold text-sm transition-transform hover:scale-105"
      >
        <MessageCircle className="w-5 h-5" />
        <span>WhatsApp</span>
      </a>

      {/* ================================================================ */}
      {/* MODAL DE DETALLE DE PRODUCTO (BOTTOM SHEET EN MÓVIL)             */}
      {/* ================================================================ */}
      {activeProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeProduct.name}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActiveProduct(null)}
        >
          <div
            className="bg-white rounded-t-3xl sm:rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-[#1E3A8A]/15 pb-safe sm:pb-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto my-2.5 sm:hidden" />
            <div className="relative aspect-[16/10] bg-[#F3EFE6]">
              <ProductImage
                src={activeProduct.image}
                alt={activeProduct.name}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                aria-label="Cerrar detalle"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 text-[#172554] flex items-center justify-center shadow-md hover:bg-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              {activeProduct.badge && (
                <span
                  className={`absolute bottom-3 left-3 px-3 py-1 rounded-lg text-xs font-semibold ${badgeStyle(
                    activeProduct.badge
                  )}`}
                >
                  {activeProduct.badge}
                </span>
              )}
            </div>

            <div className="p-6 sm:p-7">
              <div className="text-xs font-medium text-[#5FA82E] flex flex-wrap items-center gap-2 mb-1">
                <span>{activeProduct.category}</span>
                {activeProduct.registroSanitario && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-[#64748B]">R.S. {activeProduct.registroSanitario}</span>
                  </>
                )}
              </div>

              <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#1E3A8A] leading-tight">
                {activeProduct.name}
              </h3>

              {activeProduct.awardNote && (
                <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A6E04]">
                  <Medal className="w-4 h-4 text-[#D4A017]" />
                  <span>{activeProduct.awardNote}</span>
                </div>
              )}

              <p className="mt-4 text-sm text-[#334155] leading-relaxed">
                {activeProduct.fullDesc}
              </p>

              {/* Usos, vida útil y envase */}
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#FBF9F4] rounded-xl p-4 border border-[#1E3A8A]/10 text-xs">
                <div className="flex items-start gap-2">
                  <Utensils className="w-4 h-4 text-[#5FA82E] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-[#1E3A8A]">Usos sugeridos</div>
                    <div className="text-[#475569] mt-0.5">{activeProduct.uses.join(', ')}</div>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-[#1E3A8A]">Vida útil</div>
                    <div className="text-[#475569] mt-0.5">{activeProduct.shelfLife}</div>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Package className="w-4 h-4 text-[#D4A017] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-[#1E3A8A]">Envase</div>
                    <div className="text-[#475569] mt-0.5">{activeProduct.packaging}</div>
                  </div>
                </div>
              </div>

              {/* Tabla Nutricional por 100 g */}
              <NutritionTable nutrition={activeProduct.nutrition} />

              {/* Combínalo con... */}
              {activeProduct.pairings.length > 0 && (
                <div className="mt-5">
                  <div className="text-xs font-semibold text-[#1E3A8A] flex items-center gap-1.5 mb-2">
                    <Heart className="w-3.5 h-3.5 text-[#5FA82E]" />
                    <span>Combínalo con...</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeProduct.pairings.map((pairName) => (
                      <button
                        key={pairName}
                        type="button"
                        onClick={() => openPairingProduct(pairName)}
                        className="px-3 py-1.5 rounded-lg bg-[#F3EFE6] hover:bg-[#1E3A8A] hover:text-white text-xs font-medium text-[#1E3A8A] transition-colors cursor-pointer"
                      >
                        + {pairName}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Presentación + Cantidad + Agregar */}
              <div className="mt-6 pt-5 border-t border-[#1E3A8A]/10 space-y-4">
                <div>
                  <span className="block text-xs font-medium text-[#64748B] mb-2">
                    Elige presentación:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {activeProduct.variants.map((v, idx) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setModalVariantIdx(idx)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          modalVariantIdx === idx
                            ? 'bg-[#1E3A8A] text-white'
                            : 'bg-[#FBF9F4] text-[#334155] border border-[#1E3A8A]/15'
                        }`}
                      >
                        {v.presentation}
                      </button>
                    ))}
                  </div>
                </div>

                {(() => {
                  const v = activeProduct.variants[modalVariantIdx] ?? activeProduct.variants[0];
                  const unitP = resolveUnitPrice(
                    { ...v, isUniquePrice: activeProduct.isUniquePrice },
                    mode,
                    'CON_IGV'
                  );
                  return (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        {unitP !== null ? (
                          <div>
                            <div className="text-2xl font-bold text-[#1E3A8A] tabular-nums">
                              {formatPrice(unitP)}
                              {mode === 'MAYOR' && !activeProduct.isUniquePrice && (
                                <span className="text-xs font-normal text-[#64748B] ml-2">
                                  (Incl. IGV)
                                </span>
                              )}
                            </div>
                            {mode === 'MAYOR' &&
                              !activeProduct.isUniquePrice &&
                              v.priceSinIgv !== null && (
                                <div className="text-xs text-[#64748B] tabular-nums mt-0.5">
                                  Precio sin IGV: {formatPrice(v.priceSinIgv)}
                                </div>
                              )}
                          </div>
                        ) : (
                          <div className="text-lg font-semibold text-[#B45309]">
                            Consultar precio
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="flex items-center border border-[#1E3A8A]/20 rounded-xl bg-[#FBF9F4]">
                          <button
                            type="button"
                            onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                            className="p-2.5 text-[#1E3A8A] cursor-pointer"
                            aria-label="Disminuir"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-8 text-center text-sm font-semibold tabular-nums">
                            {modalQty}
                          </span>
                          <button
                            type="button"
                            onClick={() => setModalQty((q) => q + 1)}
                            className="p-2.5 text-[#1E3A8A] cursor-pointer"
                            aria-label="Aumentar"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            addToCart(activeProduct, modalVariantIdx, modalQty);
                            setActiveProduct(null);
                          }}
                          className="px-6 py-3 rounded-xl bg-[#1E3A8A] hover:bg-[#172D6B] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Agregar al pedido
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* DRAWER / BOTTOM-SHEET DE CANASTA + CHECKOUT YAPE                 */}
      {/* ================================================================ */}
      {cartOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tu canasta y pago"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-stretch justify-end"
          onClick={() => setCartOpen(false)}
        >
          <aside
            className="w-full sm:max-w-lg bg-[#FBF9F4] h-[92dvh] sm:h-full rounded-t-3xl sm:rounded-none flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag handle móvil */}
            <div className="pt-2.5 pb-1 bg-white sm:hidden">
              <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto" />
            </div>

            {/* Header del drawer */}
            <div className="px-5 py-3.5 sm:py-4 bg-white border-b border-[#1E3A8A]/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {cartStep === 'checkout' && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setCartStep('cart');
                    }}
                    aria-label="Volver a la canasta"
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#1E3A8A] hover:bg-[#F3EFE6] cursor-pointer"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                )}
                <div className="min-w-0">
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#1E3A8A] truncate">
                    {cartStep === 'cart'
                      ? `Tu canasta (${mode})`
                      : cartStep === 'checkout'
                      ? 'Datos y pago por Yape'
                      : '¡Pedido confirmado!'}
                  </h2>
                  <p className="text-xs text-[#5FA82E] font-medium">
                    {cartStep === 'cart'
                      ? 'Entrega en 2 a 4 días hábiles'
                      : cartStep === 'checkout'
                      ? cartSummary.hasConsultItems
                        ? 'En breve enviamos el precio de tu pedido'
                        : 'Paso 2 de 2 · Copia el Yape y confirma'
                      : cartSummary.hasConsultItems
                      ? 'En breve enviamos el precio de tu pedido por WhatsApp'
                      : 'En breve nos envías tu captura por WhatsApp'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Cerrar canasta"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#1E3A8A] hover:bg-[#F3EFE6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* PASO 1: CANASTA */}
            {cartStep === 'cart' && (
              <>
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                  {/* Toggle rápido de modalidad MAYOR / MENOR */}
                  <div className="bg-white rounded-xl p-3.5 border border-[#1E3A8A]/10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1E3A8A]">Modalidad:</span>
                      <div className="flex items-center gap-1 p-0.5 bg-[#F3EFE6] rounded-lg">
                        <button
                          type="button"
                          onClick={() => setMode('MAYOR')}
                          className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                            mode === 'MAYOR' ? 'bg-[#1E3A8A] text-white' : 'text-[#475569]'
                          }`}
                        >
                          MAYOR
                        </button>
                        <button
                          type="button"
                          onClick={() => setMode('MENOR')}
                          className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                            mode === 'MENOR' ? 'bg-[#5FA82E] text-white' : 'text-[#475569]'
                          }`}
                        >
                          MENOR
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Barra de progreso a envío gratis (> S/ 700) */}
                  <div className="bg-white rounded-xl p-4 border border-[#1E3A8A]/10">
                    <div className="flex items-center justify-between text-xs font-medium mb-2">
                      <span className="flex items-center gap-1.5 text-[#1E3A8A]">
                        <Truck className="w-4 h-4 text-[#5FA82E]" />
                        {cartSummary.isFreeShipping
                          ? '¡Felicidades! Tu pedido tiene envío gratis'
                          : `Te faltan ${formatPrice(
                              cartSummary.missingForFreeShipping
                            )} para envío gratis`}
                      </span>
                      <span className="tabular-nums text-[#64748B]">
                        Meta S/ {storeSettings.freeShippingThreshold}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[#F3EFE6] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#5FA82E] transition-all duration-300"
                        style={{ width: `${cartSummary.freeShippingPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Barras de progreso de mínimos mayoristas */}
                  {mode === 'MAYOR' && cartSummary.wholesaleProgress.length > 0 && (
                    <div className="bg-white rounded-xl p-4 border border-[#1E3A8A]/10 space-y-3">
                      <div className="text-xs font-semibold text-[#1E3A8A]">
                        Progreso de mínimos mayoristas
                      </div>
                      {cartSummary.wholesaleProgress.map((wp) => (
                        <div key={wp.id}>
                          <div className="flex items-center justify-between text-[11px] mb-1">
                            <span
                              className={
                                wp.met ? 'text-[#2F6F16] font-semibold' : 'text-[#B45309] font-medium'
                              }
                            >
                              {wp.met
                                ? `Mínimo cumplido de ${wp.label}`
                                : `Te faltan ${formatQtyMeasure(wp.missing, wp.unit)} para el mínimo de ${wp.label}`}
                            </span>
                            <span className="tabular-nums text-[#64748B]">
                              {formatQtyMeasure(wp.current, wp.unit)} / {wp.min} {wp.unit}
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-[#F3EFE6] rounded-full overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                wp.met ? 'bg-[#5FA82E]' : 'bg-[#D4A017]'
                              }`}
                              style={{ width: `${wp.pct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Lista de ítems */}
                  {cart.length === 0 ? (
                    <div className="bg-white rounded-xl p-8 text-center border border-[#1E3A8A]/10">
                      <ShoppingBag className="w-10 h-10 text-[#1E3A8A]/30 mx-auto mb-3" />
                      <p className="text-sm font-semibold text-[#1E3A8A]">
                        Tu canasta está vacía
                      </p>
                      <p className="text-xs text-[#64748B] mt-1">
                        Agrega quesos premiados, yogures o trucha y luego pasa a pagar por Yape.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {cart.map((item) => {
                        const unitP = resolveUnitPrice(item, mode, effectiveCartIgvOption);
                        return (
                          <div
                            key={item.variantId}
                            className="bg-white rounded-xl p-3 border border-[#1E3A8A]/10 flex items-center gap-3"
                          >
                            <ProductImage
                              src={item.image}
                              alt={item.productName}
                              className="w-16 h-16 rounded-lg object-cover shrink-0 bg-[#F3EFE6]"
                            />

                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-semibold text-[#1E3A8A] truncate">
                                {item.productName}
                              </div>
                              <div className="text-[11px] text-[#64748B]">
                                {item.presentation} ·{' '}
                                {unitP !== null ? formatPrice(unitP) : 'Consultar precio'}
                              </div>

                              <div className="mt-2 flex items-center justify-between gap-2">
                                <div className="flex items-center border border-[#1E3A8A]/15 rounded-lg bg-[#FBF9F4]">
                                  <button
                                    type="button"
                                    onClick={() => updateCartQuantity(item.variantId, -1)}
                                    className="min-w-[34px] min-h-[34px] flex items-center justify-center text-[#1E3A8A] cursor-pointer"
                                    aria-label="Disminuir"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="w-7 text-center text-xs font-semibold tabular-nums">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => updateCartQuantity(item.variantId, 1)}
                                    className="min-w-[34px] min-h-[34px] flex items-center justify-center text-[#1E3A8A] cursor-pointer"
                                    aria-label="Aumentar"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <span className="text-xs font-bold text-[#1E3A8A] tabular-nums">
                                  {unitP !== null
                                    ? formatPrice(unitP * item.quantity)
                                    : 'Por consultar'}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeFromCart(item.variantId)}
                              aria-label={`Eliminar ${item.productName}`}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}

                      {/* Resumen de totales */}
                      <div className="bg-white rounded-xl p-4 border border-[#1E3A8A]/10 space-y-2 text-xs sm:text-sm">
                        <div className="flex justify-between text-[#475569]">
                          <span>Subtotal</span>
                          <span className="font-semibold tabular-nums">
                            {cartSummary.hasConsultItems && cartSummary.subtotal === 0
                              ? 'Por confirmar'
                              : `${formatPrice(cartSummary.subtotal)}${
                                  cartSummary.hasConsultItems ? ' + por conf.' : ''
                                }`}
                          </span>
                        </div>
                        <div className="flex justify-between text-[#475569]">
                          <span>Envío (2 a 4 días hábiles)</span>
                          <span className="font-semibold tabular-nums text-[#5FA82E]">
                            {cartSummary.shipping === 0 ? 'Gratis' : formatPrice(cartSummary.shipping)}
                          </span>
                        </div>
                        <div className="pt-2 border-t border-[#1E3A8A]/10 flex justify-between text-base font-bold text-[#1E3A8A]">
                          <span>Total estimado</span>
                          <span className="tabular-nums">
                            {cartSummary.hasConsultItems && cartSummary.subtotal === 0
                              ? 'Por confirmar'
                              : `${formatPrice(cartSummary.total)}${
                                  cartSummary.hasConsultItems ? ' + cotiz.' : ''
                                }`}
                          </span>
                        </div>
                        {cartSummary.hasConsultItems && (
                          <div className="mt-2 rounded-lg bg-[#FEF7E0] border border-[#D4A017]/35 px-3 py-2 text-[11px] text-[#9A6E04] font-medium">
                            Incluye productos por confirmar: al enviar tu pedido, en breve te enviamos el precio final por WhatsApp.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {cart.length > 0 && (
                  <div className="p-4 pb-safe sm:pb-4 bg-white border-t border-[#1E3A8A]/10">
                    <button
                      type="button"
                      onClick={() => openCartAtStep('checkout')}
                      className="w-full min-h-[48px] py-3.5 px-5 rounded-xl bg-[#1E3A8A] hover:bg-[#172D6B] text-white font-bold text-sm sm:text-base shadow-md flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>Ir a pagar</span>
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                )}
              </>
            )}

            {/* PASO 2: DATOS DEL CLIENTE + PAGO POR YAPE */}
            {cartStep === 'checkout' && (
              <>
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                  {/* Resumen compacto arriba */}
                  <div className="bg-white rounded-xl px-4 py-3 border border-[#1E3A8A]/10 flex items-center justify-between text-xs sm:text-sm">
                    <span className="text-[#475569]">
                      {totalUnitsInCart} {totalUnitsInCart === 1 ? 'producto' : 'productos'} ({mode})
                    </span>
                    <span className="font-bold text-[#1E3A8A] tabular-nums">
                      {cartSummary.hasConsultItems && cartSummary.subtotal === 0
                        ? 'Precio por confirmar'
                        : `Total: ${formatPrice(cartSummary.total)}${
                            cartSummary.hasConsultItems ? ' + cotiz.' : ''
                          }`}
                    </span>
                  </div>

                  {cartSummary.hasConsultItems && (
                    <div className="rounded-xl bg-[#FEF7E0] border border-[#D4A017]/40 px-4 py-3 text-xs text-[#7C5803] flex items-start gap-2.5">
                      <Info className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                      <div>
                        <strong className="block text-[#9A6E04]">
                          En breve enviamos el precio de tu pedido
                        </strong>
                        <span>
                          Tu canasta incluye productos con precio por confirmar. Completa tus datos y al enviar tu pedido te responderemos enseguida por WhatsApp con el monto exacto.
                        </span>
                      </div>
                    </div>
                  )}

                  <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
                    {/* Datos del cliente */}
                    <div className="bg-white rounded-xl p-4 border border-[#1E3A8A]/10 space-y-3">
                      <div className="text-xs font-semibold text-[#1E3A8A]">
                        1. Tus datos de entrega
                      </div>

                      <input
                        type="text"
                        required
                        autoComplete="name"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Nombre completo *"
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25"
                      />

                      <input
                        type="tel"
                        required
                        autoComplete="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="Teléfono / WhatsApp *"
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25"
                      />

                      <input
                        type="text"
                        required
                        autoComplete="street-address"
                        value={customerAddress}
                        onChange={(e) => setCustomerAddress(e.target.value)}
                        placeholder="Dirección y distrito *"
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25"
                      />

                      <div>
                        <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                          Comprobante de pago
                        </label>
                        <select
                          value={voucherType}
                          onChange={(e) => handleVoucherChange(e.target.value as VoucherType)}
                          className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25"
                        >
                          <option value="Boleta">Boleta</option>
                          <option value="Factura">Factura (requiere RUC)</option>
                          {mode === 'MAYOR' && (
                            <option value="Sin comprobante">Sin comprobante (sin IGV)</option>
                          )}
                        </select>
                      </div>

                      {voucherType === 'Factura' && (
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={11}
                          required
                          value={rucNumber}
                          onChange={(e) => setRucNumber(e.target.value.replace(/\D/g, ''))}
                          placeholder="Número de RUC (11 dígitos) *"
                          className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 tabular-nums"
                        />
                      )}

                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Observaciones o referencia de entrega (opcional)"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#FBF9F4] border border-[#1E3A8A]/15 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 resize-none"
                      />
                    </div>

                    {/* Bloque de pago por Yape con tarjeta visual y QR configurable */}
                    <div className="rounded-2xl border border-[#742284]/30 bg-gradient-to-br from-[#FAF5FC] to-[#F3E8F7] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-lg bg-[#742284] text-white font-bold text-xs tracking-wide shadow-xs">
                            YAPE
                          </span>
                          <span className="text-xs font-semibold text-[#5F1D6D]">
                            2. Pago por Yape
                          </span>
                        </div>
                        <span className="text-sm font-bold text-[#1E3A8A] tabular-nums">
                          {cartSummary.hasConsultItems && cartSummary.subtotal === 0
                            ? 'Por confirmar'
                            : `${formatPrice(cartSummary.total)}${
                                cartSummary.hasConsultItems ? ' + cotiz.' : ''
                              }`}
                        </span>
                      </div>

                      <div className="bg-white rounded-xl p-3.5 border border-[#742284]/15 flex items-center gap-3.5">
                        {/* Tarjeta visual de QR oficial o código rápido */}
                        {storeSettings.yapeQrImage ? (
                          <img
                            src={storeSettings.yapeQrImage}
                            alt="Código QR Yape El Ingenio del Valle Azul"
                            className="w-20 h-20 rounded-xl object-contain border border-[#742284]/20 shrink-0 bg-white p-1"
                          />
                        ) : (
                          <div className="w-20 h-20 rounded-xl bg-gradient-to-br from-[#742284] to-[#52155E] text-white flex flex-col items-center justify-center shrink-0 p-2 text-center shadow-sm">
                            <QrCode className="w-7 h-7 mb-1 opacity-95" />
                            <span className="text-[9px] font-semibold leading-tight tracking-wide uppercase">
                              Yape directo
                            </span>
                          </div>
                        )}

                        <div className="flex-1 min-w-0">
                          <div className="text-[11px] text-[#64748B] truncate">
                            Titular: <strong className="text-[#172554]">{storeSettings.yapeHolder}</strong>
                          </div>
                          <div className="text-xl font-bold tracking-wide text-[#5F1D6D] tabular-nums mt-0.5">
                            {yapeDisplay}
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={copyYapeNumber}
                              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                                yapeCopied
                                  ? 'bg-[#5FA82E] text-white'
                                  : 'bg-[#742284] hover:bg-[#5F1D6D] text-white'
                              }`}
                            >
                              {yapeCopied ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>¡Copiado!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Copiar número</span>
                                </>
                              )}
                            </button>

                            {!storeSettings.yapeQrImage && (
                              <a
                                href={`https://wa.me/${storeSettings.whatsappNumber}?text=${encodeURIComponent(
                                  `Hola El Ingenio, por favor envíame tu imagen QR de Yape para pagar mi pedido (${
                                    cartSummary.hasConsultItems && cartSummary.subtotal === 0
                                      ? 'precio por confirmar'
                                      : `${formatPrice(cartSummary.total)}${
                                          cartSummary.hasConsultItems ? ' + por confirmar' : ''
                                        }`
                                  }).`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#742284]/25 text-[11px] font-semibold text-[#5F1D6D] hover:bg-[#FAF5FC] flex items-center gap-1 whitespace-nowrap"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                                <span>Pedir QR</span>
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-[#475569] leading-relaxed">
                        {cartSummary.hasConsultItems ? (
                          <>
                            Como tu pedido tiene precios por confirmar, presiona{' '}
                            <strong>Confirmar pedido</strong> y{' '}
                            <strong>en breve enviamos el precio de tu pedido</strong> por WhatsApp para que realices el yapeo.
                          </>
                        ) : (
                          <>
                            Copia el número, realiza el yapeo desde tu app y presiona{' '}
                            <strong>Confirmar pedido</strong>. Se abrirá WhatsApp indicando que en breve envías tu pago o captura.
                          </>
                        )}
                      </p>
                    </div>

                    {formError && (
                      <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                        {formError}
                      </p>
                    )}
                  </form>
                </div>

                <div className="p-4 pb-safe sm:pb-4 bg-white border-t border-[#1E3A8A]/10">
                  <button
                    type="submit"
                    form="checkout-form"
                    disabled={isSubmittingOrder}
                    className="w-full min-h-[48px] py-3.5 px-5 rounded-xl bg-[#25D366] hover:bg-[#1EB857] disabled:opacity-65 text-white font-bold text-sm sm:text-base shadow-md flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <MessageCircle className="w-5 h-5" />
                    <span>
                      {isSubmittingOrder
                        ? 'Registrando pedido...'
                        : 'Confirmar pedido y enviar por WhatsApp'}
                    </span>
                  </button>
                </div>
              </>
            )}

            {/* PASO 3: CONFIRMACIÓN Y REDIRECCIÓN */}
            {cartStep === 'confirmed' && (
              <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-[#ECFDF5] text-[#5FA82E] flex items-center justify-center">
                  <Check className="w-8 h-8" />
                </div>
                {lastOrderCode && (
                  <span className="px-3 py-1 rounded-lg bg-[#F3EFE6] border border-[#1E3A8A]/15 text-xs font-bold text-[#1E3A8A] tabular-nums">
                    Pedido {lastOrderCode}
                  </span>
                )}
                <h3 className="font-display text-2xl font-bold text-[#1E3A8A]">
                  {cartSummary.hasConsultItems
                    ? '¡Pedido enviado! En breve enviamos el precio de tu pedido'
                    : '¡Tu pedido está listo en WhatsApp!'}
                </h3>
                <p className="text-sm text-[#475569] max-w-sm leading-relaxed">
                  {cartSummary.hasConsultItems ? (
                    <>
                      Recibimos tu solicitud con productos por confirmar.{' '}
                      <strong>En breve enviamos el precio de tu pedido</strong> por WhatsApp junto con la confirmación para tu pago por Yape al{' '}
                      <strong>{yapeDisplay}</strong>.
                    </>
                  ) : (
                    <>
                      Hemos preparado el detalle de tu compra indicando tu pago por Yape al{' '}
                      <strong>{yapeDisplay}</strong> y que en breve enviarás la captura o confirmación del pago.
                    </>
                  )}
                </p>

                {confirmedWhatsAppUrl && (
                  <a
                    href={confirmedWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full max-w-xs min-h-[48px] py-3 px-5 rounded-xl bg-[#25D366] hover:bg-[#1EB857] text-white font-bold text-sm shadow-md flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-5 h-5" />
                    <span>Abrir WhatsApp ahora</span>
                  </a>
                )}

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCart([]);
                      setCartStep('cart');
                      setCartOpen(false);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#1E3A8A] text-white text-xs font-semibold cursor-pointer"
                  >
                    Finalizar y vaciar canasta
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCartStep('cart');
                      setCartOpen(false);
                    }}
                    className="px-4 py-2.5 rounded-xl border border-[#1E3A8A]/20 text-[#1E3A8A] text-xs font-semibold cursor-pointer"
                  >
                    Seguir comprando
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* ================================================================ */}
      {/* MODAL QR DEL NEGOCIO E INSTALACIÓN DE APP NATIVA (PWA)           */}
      {/* ================================================================ */}
      {appModalTab && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="QR del negocio y descarga de App"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAppModalTab(null)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto bg-[#FBF9F4] rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[#1E3A8A]/15 pb-safe sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto my-2.5 sm:hidden" />

            <div className="px-5 py-3.5 bg-white border-b border-[#1E3A8A]/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pwa-192x192.png"
                  alt="El Ingenio del Valle Azul"
                  className="w-9 h-9 rounded-xl border border-[#1E3A8A]/15"
                />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#1E3A8A] leading-tight">
                    El Ingenio · App y QR
                  </h3>
                  <p className="text-[11px] text-[#5FA82E] font-medium">
                    Acceso directo al catálogo y pedidos
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAppModalTab(null)}
                aria-label="Cerrar ventana"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#1E3A8A] hover:bg-[#F3EFE6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {/* Pestañas Modal */}
              <div className="grid grid-cols-2 p-1 bg-white border border-[#1E3A8A]/15 rounded-xl">
                <button
                  type="button"
                  onClick={() => setAppModalTab('qr')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    appModalTab === 'qr'
                      ? 'bg-[#1E3A8A] text-white'
                      : 'text-[#475569] hover:text-[#1E3A8A]'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>QR del negocio</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAppModalTab('install')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    appModalTab === 'install'
                      ? 'bg-[#5FA82E] text-white'
                      : 'text-[#475569] hover:text-[#1E3A8A]'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar App</span>
                </button>
              </div>

              {appModalTab === 'qr' ? (
                <BusinessQRCard
                  compact
                  whatsappNumber={storeSettings.whatsappNumber}
                  yapeDisplay={yapeDisplay}
                />
              ) : (
                <div className="space-y-4">
                  <div className="bg-white rounded-2xl border border-[#1E3A8A]/12 p-4 sm:p-5 space-y-3">
                    <div className="flex items-center gap-3">
                      <img
                        src="/pwa-192x192.png"
                        alt="Ícono App El Ingenio"
                        className="w-14 h-14 rounded-2xl border border-[#1E3A8A]/15 shadow-xs shrink-0"
                      />
                      <div>
                        <h4 className="font-display text-lg font-bold text-[#1E3A8A]">
                          Instala nuestra App Nativa
                        </h4>
                        <p className="text-xs text-[#475569]">
                          Úsala en pantalla completa, con ícono propio en tu celular y acceso sin internet.
                        </p>
                      </div>
                    </div>

                    {pwa.isInstalled ? (
                      <div className="rounded-xl bg-[#ECFDF5] border border-[#5FA82E]/30 px-4 py-3 text-xs font-semibold text-[#2F6F16] flex items-center gap-2">
                        <Check className="w-4 h-4 shrink-0" />
                        <span>La aplicación ya está instalada en este dispositivo.</span>
                      </div>
                    ) : pwa.isInstallable ? (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await pwa.install();
                          if (ok) setAppModalTab(null);
                        }}
                        className="w-full min-h-[46px] py-3 px-5 rounded-xl bg-[#5FA82E] hover:bg-[#4F8E25] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>Instalar App ahora</span>
                      </button>
                    ) : (
                      <div className="space-y-3 text-xs text-[#334155]">
                        {pwa.isIOS ? (
                          <div className="rounded-xl bg-[#FBF9F4] border border-[#1E3A8A]/10 p-3.5 space-y-2">
                            <div className="font-semibold text-[#1E3A8A]">
                              En iPhone o iPad (Safari):
                            </div>
                            <ol className="space-y-1.5">
                              <li className="flex items-center gap-2">
                                <Share className="w-4 h-4 text-[#1E3A8A] shrink-0" />
                                <span>1. Toca el botón <strong>Compartir</strong> en la barra inferior de Safari.</span>
                              </li>
                              <li className="flex items-center gap-2">
                                <Plus className="w-4 h-4 text-[#5FA82E] shrink-0" />
                                <span>2. Baja y elige <strong>Agregar a inicio</strong>.</span>
                              </li>
                            </ol>
                          </div>
                        ) : (
                          <div className="rounded-xl bg-[#FBF9F4] border border-[#1E3A8A]/10 p-3.5 space-y-2">
                            <div className="font-semibold text-[#1E3A8A]">
                              En Android (Chrome / Edge) o PC:
                            </div>
                            <ol className="space-y-1.5">
                              <li>1. Abre el menú del navegador (<strong>⋮</strong> o ícono de instalar en la barra de dirección).</li>
                              <li>2. Selecciona <strong>Instalar aplicación</strong> o <strong>Agregar a pantalla principal</strong>.</li>
                            </ol>
                          </div>
                        )}

                        <div className="rounded-xl bg-[#FEF7E0]/70 border border-[#D4A017]/30 p-3 flex items-center justify-between gap-3">
                          <span className="text-[11px] text-[#7C5803]">
                            ¿Estás en computadora? Escanea el QR con la cámara de tu celular para instalarla directo.
                          </span>
                          <button
                            type="button"
                            onClick={() => setAppModalTab('qr')}
                            className="px-3 py-1.5 rounded-lg bg-[#1E3A8A] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                          >
                            Ver QR
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
