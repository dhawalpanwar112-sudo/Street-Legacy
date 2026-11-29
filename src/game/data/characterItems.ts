import { CharacterAppearance, CharacterClothingSlot } from '../types';

export type TopCategory = 'shirt' | 'hoodie' | 'jacket';

export interface CharacterTopItem {
  id: string;
  slot: 'top';
  topCategory: TopCategory;
  name: string;
  description: string;
  price: number;
  color: string;
  accentColor: string;
  sleeveStyle: 'short' | 'long';
  hasCollar: boolean;
  hasHood: boolean;
  hasBackpack: boolean;
  isVarsity?: boolean;
  badge?: string;
}

export interface CharacterPantsItem {
  id: string;
  slot: 'pants';
  name: string;
  description: string;
  price: number;
  color: string;
  stripeColor?: string;
  cut: 'slim' | 'cargo' | 'shorts';
  badge?: string;
}

export interface CharacterShoeItem {
  id: string;
  slot: 'shoes';
  name: string;
  description: string;
  price: number;
  upperColor: string;
  soleColor: string;
  highTop: boolean;
  badge?: string;
}

export type HatShape = 'none' | 'snapback' | 'beanie' | 'fedora';

export interface CharacterHatItem {
  id: string;
  slot: 'hat';
  shape: HatShape;
  name: string;
  description: string;
  price: number;
  color: string;
  accentColor: string;
  badge?: string;
}

export type HairstyleShape =
  | 'curls'
  | 'crop'
  | 'buzz'
  | 'side_part'
  | 'fade'
  | 'pompadour'
  | 'waves'
  | 'afro'
  | 'locs'
  | 'ponytail'
  | 'mohawk';

export interface CharacterHairstyleItem {
  id: string;
  slot: 'hairstyle';
  shape: HairstyleShape;
  name: string;
  description: string;
  price: number;
  badge?: string;
}

export type FacialHairShape = 'none' | 'stubble' | 'goatee' | 'full_beard';

export interface CharacterFacialHairItem {
  id: string;
  slot: 'facial_hair';
  shape: FacialHairShape;
  name: string;
  description: string;
  price: number;
}

export type EyewearShape = 'shades_dark' | 'shades_gold' | 'shades_cyan' | 'none';

export interface CharacterEyewearItem {
  id: string;
  slot: 'eyewear';
  shape: EyewearShape;
  name: string;
  description: string;
  price: number;
  frameColor: string;
  lensColor: string;
}

export interface SkinTonePreset {
  id: string;
  name: string;
  hex: string;
}

export interface EyeColorPreset {
  id: string;
  name: string;
  hex: string;
}

export interface HairColorPreset {
  id: string;
  slot: 'hair_color';
  name: string;
  description: string;
  hex: string;
  price: number;
  badge?: string;
}

export type AnyCharacterCatalogItem =
  | CharacterTopItem
  | CharacterPantsItem
  | CharacterShoeItem
  | CharacterHatItem
  | CharacterHairstyleItem
  | HairColorPreset
  | CharacterFacialHairItem
  | CharacterEyewearItem;

export const TOP_ITEMS: CharacterTopItem[] = [
  {
    id: 'top_black_varsity',
    slot: 'top',
    topCategory: 'jacket',
    name: 'Obsidian Varsity Jacket & White Tee',
    description: 'Open matte-black varsity bomber with satin sleeves, striped ribbed trim, and crisp white crew tee.',
    price: 0,
    color: '#111318',
    accentColor: '#f8fafc',
    sleeveStyle: 'long',
    hasCollar: true,
    hasHood: false,
    hasBackpack: false,
    isVarsity: true,
    badge: 'DEFAULT',
  },
  {
    id: 'outfit_amber',
    slot: 'top',
    topCategory: 'jacket',
    name: 'Solis Amber Flight Jacket',
    description: 'Classic driver flight jacket in warm amber with utility pack.',
    price: 0,
    color: '#d97706',
    accentColor: '#0f172a',
    sleeveStyle: 'long',
    hasCollar: true,
    hasHood: false,
    hasBackpack: true,
    badge: 'STARTER',
  },
  {
    id: 'top_street_tee',
    slot: 'top',
    topCategory: 'shirt',
    name: 'Metro Glacier Crew Tee',
    description: 'Short-sleeve breathable cotton streetwear tee for sunny Solis cruises.',
    price: 850,
    color: '#f8fafc',
    accentColor: '#38bdf8',
    sleeveStyle: 'short',
    hasCollar: false,
    hasHood: false,
    hasBackpack: false,
    badge: 'SHIRT',
  },
  {
    id: 'top_black_tee',
    slot: 'top',
    topCategory: 'shirt',
    name: 'Obsidian Drop Tee',
    description: 'Heavyweight matte black short-sleeve tee with amber chest trim.',
    price: 950,
    color: '#18181b',
    accentColor: '#f59e0b',
    sleeveStyle: 'short',
    hasCollar: false,
    hasHood: false,
    hasBackpack: false,
    badge: 'SHIRT',
  },
  {
    id: 'top_crimson_jersey',
    slot: 'top',
    topCategory: 'shirt',
    name: 'Apex 24 Paddock Tee',
    description: 'Track-cut crimson athletic tee with crisp white chest trim.',
    price: 1100,
    color: '#e11d48',
    accentColor: '#f8fafc',
    sleeveStyle: 'short',
    hasCollar: false,
    hasHood: false,
    hasBackpack: false,
    badge: 'SHIRT',
  },
  {
    id: 'top_tropical_shirt',
    slot: 'top',
    topCategory: 'shirt',
    name: 'Solis Palms Resort Shirt',
    description: 'Teal collared short-sleeve boulevard shirt with warm sand lapel accent.',
    price: 1250,
    color: '#0d9488',
    accentColor: '#fde68a',
    sleeveStyle: 'short',
    hasCollar: true,
    hasHood: false,
    hasBackpack: false,
    badge: 'SHIRT',
  },
  {
    id: 'top_cobalt_polo',
    slot: 'top',
    topCategory: 'shirt',
    name: 'Horizon Pit Team Polo',
    description: 'Collared short-sleeve paddock shirt tailored for Apex circuit nights.',
    price: 1400,
    color: '#0284c7',
    accentColor: '#f8fafc',
    sleeveStyle: 'short',
    hasCollar: true,
    hasHood: false,
    hasBackpack: false,
    badge: 'SHIRT',
  },
  {
    id: 'top_volt_hoodie',
    slot: 'top',
    topCategory: 'hoodie',
    name: 'Emerald Street Hoodie',
    description: 'Relaxed pullover fleece hoodie with structured neck hood and cuffs.',
    price: 2200,
    color: '#059669',
    accentColor: '#0f172a',
    sleeveStyle: 'long',
    hasCollar: false,
    hasHood: true,
    hasBackpack: false,
    badge: 'HOODIE',
  },
  {
    id: 'top_dusk_hoodie',
    slot: 'top',
    topCategory: 'hoodie',
    name: 'Sunset Heather Hoodie',
    description: 'Midweight charcoal pullover hoodie with warm amber drawcord trim.',
    price: 2450,
    color: '#334155',
    accentColor: '#f59e0b',
    sleeveStyle: 'long',
    hasCollar: false,
    hasHood: true,
    hasBackpack: false,
    badge: 'HOODIE',
  },
  {
    id: 'outfit_stealth',
    slot: 'top',
    topCategory: 'jacket',
    name: 'Midnight Stealth Parka',
    description: 'Matte tactical obsidian shell favored by Solis underground runners.',
    price: 3200,
    color: '#1e293b',
    accentColor: '#38bdf8',
    sleeveStyle: 'long',
    hasCollar: true,
    hasHood: false,
    hasBackpack: true,
    badge: 'JACKET',
  },
  {
    id: 'outfit_crimson',
    slot: 'top',
    topCategory: 'jacket',
    name: 'Crimson Velocity Bomber',
    description: 'Track-inspired crimson red driver bomber with reinforced cuffs.',
    price: 4800,
    color: '#dc2626',
    accentColor: '#111827',
    sleeveStyle: 'long',
    hasCollar: true,
    hasHood: false,
    hasBackpack: false,
    badge: 'BOMBER',
  },
  {
    id: 'outfit_cobalt',
    slot: 'top',
    topCategory: 'jacket',
    name: 'Neon Cobalt Windbreaker',
    description: 'High-visibility electric cobalt windbreaker with storm hood.',
    price: 5400,
    color: '#2563eb',
    accentColor: '#38bdf8',
    sleeveStyle: 'long',
    hasCollar: false,
    hasHood: true,
    hasBackpack: false,
    badge: 'JACKET',
  },
  {
    id: 'outfit_alpine',
    slot: 'top',
    topCategory: 'jacket',
    name: 'Alpine Summit Coat',
    description: 'Crisp glacier-white technical street coat built for mountain passes.',
    price: 6500,
    color: '#e2e8f0',
    accentColor: '#0f172a',
    sleeveStyle: 'long',
    hasCollar: true,
    hasHood: false,
    hasBackpack: true,
    badge: 'COAT',
  },
];

export const PANTS_ITEMS: CharacterPantsItem[] = [
  {
    id: 'pants_black_cargo',
    slot: 'pants',
    name: 'Obsidian Street Cargos',
    description: 'Matte black tapered street cargo pants with structured side utility pockets.',
    price: 0,
    color: '#12141a',
    cut: 'cargo',
    badge: 'DEFAULT',
  },
  {
    id: 'pants_slate_jeans',
    slot: 'pants',
    name: 'Charcoal Slim Jeans',
    description: 'Versatile dark slate denim cut for daily street and track wear.',
    price: 0,
    color: '#1e293b',
    cut: 'slim',
    badge: 'STARTER',
  },
  {
    id: 'pants_indigo_denim',
    slot: 'pants',
    name: 'Raw Indigo Denim',
    description: 'Classic deep-indigo straight denim with reinforced seams.',
    price: 900,
    color: '#1e3a8a',
    cut: 'slim',
    badge: 'DENIM',
  },
  {
    id: 'pants_urban_shorts',
    slot: 'pants',
    name: 'Solis Coastal Shorts',
    description: 'Above-knee urban utility shorts for warm downtown afternoons.',
    price: 1250,
    color: '#334155',
    cut: 'shorts',
    badge: 'SHORTS',
  },
  {
    id: 'pants_sand_chino',
    slot: 'pants',
    name: 'Red-Rock Desert Chinos',
    description: 'Tailored warm khaki twill trousers built for casual boulevard style.',
    price: 1400,
    color: '#a16207',
    cut: 'slim',
    badge: 'CHINOS',
  },
  {
    id: 'pants_olive_cargo',
    slot: 'pants',
    name: 'Tactical Field Cargos',
    description: 'Multi-pocket olive combat cargos with twin thigh storage pouches.',
    price: 1650,
    color: '#3f6212',
    cut: 'cargo',
    badge: 'CARGO',
  },
  {
    id: 'pants_camo_cargo',
    slot: 'pants',
    name: 'Metro Graphite Cargos',
    description: 'Heavyweight slate utility cargos with articulated side pockets.',
    price: 1750,
    color: '#27272a',
    cut: 'cargo',
    badge: 'CARGO',
  },
  {
    id: 'pants_track_joggers',
    slot: 'pants',
    name: 'Apex Pro Track Joggers',
    description: 'Tapered black athletic joggers with amber racing side stripes.',
    price: 1850,
    color: '#0f172a',
    stripeColor: '#f59e0b',
    cut: 'slim',
    badge: 'SPORT',
  },
];

export const SHOE_ITEMS: CharacterShoeItem[] = [
  {
    id: 'shoes_white_sneakers',
    slot: 'shoes',
    name: 'Glacier White Court Sneakers',
    description: 'Crisp all-white leather mid-top court sneakers with sculpted cupsole.',
    price: 0,
    upperColor: '#f8fafc',
    soleColor: '#e2e8f0',
    highTop: true,
    badge: 'DEFAULT',
  },
  {
    id: 'shoes_white_kicks',
    slot: 'shoes',
    name: 'Solis Classic High-Tops',
    description: 'Crisp glacier-white leather high-tops with dark rubber soles.',
    price: 0,
    upperColor: '#f1f5f9',
    soleColor: '#090d16',
    highTop: true,
    badge: 'STARTER',
  },
  {
    id: 'shoes_crimson_runners',
    slot: 'shoes',
    name: 'Crimson Turbo Runners',
    description: 'Lightweight crimson sprint trainers over clean white cushion soles.',
    price: 1350,
    upperColor: '#dc2626',
    soleColor: '#f8fafc',
    highTop: false,
    badge: 'RUNNER',
  },
  {
    id: 'shoes_cyan_drift',
    slot: 'shoes',
    name: 'Neon Cyan Court Kicks',
    description: 'Low-cut electric cyan skate & driving shoes with crisp soles.',
    price: 1450,
    upperColor: '#06b6d4',
    soleColor: '#e2e8f0',
    highTop: false,
    badge: 'LOW-CUT',
  },
  {
    id: 'shoes_obsidian_boots',
    slot: 'shoes',
    name: 'Tactical Combat Boots',
    description: 'Heavy-duty matte black ankle boots built for rough terrain.',
    price: 1500,
    upperColor: '#18181b',
    soleColor: '#3f3f46',
    highTop: true,
    badge: 'BOOTS',
  },
  {
    id: 'shoes_amber_sneakers',
    slot: 'shoes',
    name: 'Horizon Gold High-Tops',
    description: 'Signature amber-gold court high-tops matching Apex race liveries.',
    price: 1600,
    upperColor: '#f59e0b',
    soleColor: '#0f172a',
    highTop: true,
    badge: 'HIGH-TOP',
  },
  {
    id: 'shoes_tan_loafers',
    slot: 'shoes',
    name: 'Metro Suede Drivers',
    description: 'Espresso-tan suede driving loafers for upscale downtown evenings.',
    price: 1750,
    upperColor: '#92400e',
    soleColor: '#1c1917',
    highTop: false,
    badge: 'LOAFER',
  },
];

export const HAT_ITEMS: CharacterHatItem[] = [
  {
    id: 'hat_none',
    slot: 'hat',
    shape: 'none',
    name: 'No Headwear',
    description: 'Show full hairstyle with no cap or hat.',
    price: 0,
    color: '#0f172a',
    accentColor: '#94a3b8',
    badge: 'NONE',
  },
  {
    id: 'hat_snapback',
    slot: 'hat',
    shape: 'snapback',
    name: 'Solis Flat-Brim Snapback',
    description: 'Structured street cap with bold amber visor trim.',
    price: 450,
    color: '#0f172a',
    accentColor: '#f59e0b',
    badge: 'CAP',
  },
  {
    id: 'hat_race_cap',
    slot: 'hat',
    shape: 'snapback',
    name: 'Street Legacy Paddock Cap',
    description: 'Glacier-blue motorsport team cap worn by circuit regulars.',
    price: 700,
    color: '#0284c7',
    accentColor: '#f8fafc',
    badge: 'TEAM CAP',
  },
  {
    id: 'hat_beanie',
    slot: 'hat',
    shape: 'beanie',
    name: 'Metro Ribbed Knit Beanie',
    description: 'Warm charcoal cuffed knit beanie for late-night alpine runs.',
    price: 550,
    color: '#27272a',
    accentColor: '#38bdf8',
    badge: 'BEANIE',
  },
  {
    id: 'hat_fedora',
    slot: 'hat',
    shape: 'fedora',
    name: 'Velvet Downtown Fedora',
    description: 'Classic wide-brim espresso felt hat with crimson ribbon band.',
    price: 1100,
    color: '#292524',
    accentColor: '#dc2626',
    badge: 'DRESS',
  },
];

export const HAIRSTYLE_ITEMS: CharacterHairstyleItem[] = [
  {
    id: 'hair_curls',
    slot: 'hairstyle',
    shape: 'curls',
    name: 'Tousled Dark Curls',
    description: 'Natural textured messy curls with clean tapered temples.',
    price: 0,
    badge: 'DEFAULT',
  },
  {
    id: 'hair_crop',
    slot: 'hairstyle',
    shape: 'crop',
    name: 'Classic Taper Crop',
    description: 'Clean everyday textured cut with neat sides.',
    price: 0,
    badge: 'STARTER',
  },
  {
    id: 'hair_buzz',
    slot: 'hairstyle',
    shape: 'buzz',
    name: 'Razor Buzz Cut',
    description: 'Tight military-grade clipper trim with sharp hairline.',
    price: 350,
    badge: 'SHORT',
  },
  {
    id: 'hair_side_part',
    slot: 'hairstyle',
    shape: 'side_part',
    name: 'Executive Side Part',
    description: 'Sharp combed side-part silhouette with clean tapered temples.',
    price: 550,
    badge: 'CLASSIC',
  },
  {
    id: 'hair_fade',
    slot: 'hairstyle',
    shape: 'fade',
    name: 'Metro Undercut Fade',
    description: 'Tightly tapered sides with swept volume on top.',
    price: 650,
    badge: 'FADE',
  },
  {
    id: 'hair_afro',
    slot: 'hairstyle',
    shape: 'afro',
    name: 'Natural Crown Afro',
    description: 'Full sculpted rounded silhouette with clean temple line-up.',
    price: 850,
    badge: 'VOLUME',
  },
  {
    id: 'hair_pompadour',
    slot: 'hairstyle',
    shape: 'pompadour',
    name: 'Solis Crown Pompadour',
    description: 'High-volume sculpted front sweep straight out of Razor & Crown.',
    price: 950,
    badge: 'CLASSIC',
  },
  {
    id: 'hair_ponytail',
    slot: 'hairstyle',
    shape: 'ponytail',
    name: 'High Street Ponytail',
    description: 'Sleek pulled-back top tied into a trailing rear ponytail.',
    price: 1100,
    badge: 'TIED',
  },
  {
    id: 'hair_waves',
    slot: 'hairstyle',
    shape: 'waves',
    name: 'Layered Flow Waves',
    description: 'Medium-long layered silhouette framing the neck and shoulders.',
    price: 1200,
    badge: 'LONG',
  },
  {
    id: 'hair_locs',
    slot: 'hairstyle',
    shape: 'locs',
    name: 'Street Braids & Locs',
    description: 'Textured braided locs with layered crown drape.',
    price: 1350,
    badge: 'LOCS',
  },
  {
    id: 'hair_mohawk',
    slot: 'hairstyle',
    shape: 'mohawk',
    name: 'Apex Rebel Mohawk',
    description: 'Shaved temples supporting a bold sculpted central crest.',
    price: 1500,
    badge: 'BOLD',
  },
];

export const FACIAL_HAIR_ITEMS: CharacterFacialHairItem[] = [
  {
    id: 'facial_none',
    slot: 'facial_hair',
    shape: 'none',
    name: 'Clean Shaven',
    description: 'Fresh hot-towel straight-razor finish.',
    price: 0,
  },
  {
    id: 'facial_stubble',
    slot: 'facial_hair',
    shape: 'stubble',
    name: 'Designer Stubble',
    description: 'Low-trimmed shadow along the jawline and chin.',
    price: 300,
  },
  {
    id: 'facial_goatee',
    slot: 'facial_hair',
    shape: 'goatee',
    name: 'Metro Goatee',
    description: 'Defined mustache and chin trim for sharp street style.',
    price: 550,
  },
  {
    id: 'facial_full_beard',
    slot: 'facial_hair',
    shape: 'full_beard',
    name: 'Full Groomed Beard',
    description: 'Sculpted full jawline beard with neat cheek lines.',
    price: 800,
  },
];

export const EYEWEAR_ITEMS: CharacterEyewearItem[] = [
  {
    id: 'eyewear_dark_shades',
    slot: 'eyewear',
    shape: 'shades_dark',
    name: 'Solis Dark Visor Shades',
    description: 'Signature obsidian wraparound street sunglasses.',
    price: 0,
    frameColor: '#020617',
    lensColor: '#020617',
  },
  {
    id: 'eyewear_none',
    slot: 'eyewear',
    shape: 'none',
    name: 'No Eyewear',
    description: 'Remove shades to show full face and brow profile.',
    price: 0,
    frameColor: '#000000',
    lensColor: '#000000',
  },
  {
    id: 'eyewear_gold_aviator',
    slot: 'eyewear',
    shape: 'shades_gold',
    name: 'Gold Frame Aviators',
    description: 'Brushed amber-gold rimmed tinted cruising shades.',
    price: 650,
    frameColor: '#f59e0b',
    lensColor: '#1c1917',
  },
  {
    id: 'eyewear_cyan_sport',
    slot: 'eyewear',
    shape: 'shades_cyan',
    name: 'Neon Cyan Sport Visor',
    description: 'Reflective electric-cyan night-run sport eyewear.',
    price: 950,
    frameColor: '#38bdf8',
    lensColor: '#0891b2',
  },
];

export const SKIN_TONES: SkinTonePreset[] = [
  { id: 'skin_ivory', name: 'Porcelain Ivory', hex: '#f4cdb4' },
  { id: 'skin_peach', name: 'Warm Peach', hex: '#e6b38a' },
  { id: 'skin_tan', name: 'Golden Tan', hex: '#d8a47f' },
  { id: 'skin_bronze', name: 'Caramel Bronze', hex: '#b97d4f' },
  { id: 'skin_espresso', name: 'Rich Espresso', hex: '#845032' },
  { id: 'skin_umber', name: 'Deep Umber', hex: '#4e2c1b' },
];

export const EYE_COLORS: EyeColorPreset[] = [
  { id: 'eye_brown', name: 'Dark Espresso', hex: '#1e1b18' },
  { id: 'eye_hazel', name: 'Warm Hazel', hex: '#78512a' },
  { id: 'eye_amber', name: 'Amber Gold', hex: '#b45309' },
  { id: 'eye_blue', name: 'Ocean Blue', hex: '#0284c7' },
  { id: 'eye_emerald', name: 'Emerald Green', hex: '#059669' },
  { id: 'eye_steel', name: 'Steel Slate', hex: '#64748b' },
];

export const HAIR_COLORS: HairColorPreset[] = [
  {
    id: 'hair_col_black',
    slot: 'hair_color',
    name: 'Jet Black',
    description: 'Natural obsidian black tone.',
    hex: '#171717',
    price: 0,
    badge: 'NATURAL',
  },
  {
    id: 'hair_col_espresso',
    slot: 'hair_color',
    name: 'Dark Espresso',
    description: 'Rich natural dark brown tone.',
    hex: '#4a2c18',
    price: 0,
    badge: 'NATURAL',
  },
  {
    id: 'hair_col_chestnut',
    slot: 'hair_color',
    name: 'Warm Chestnut',
    description: 'Classic warm mahogany brown.',
    hex: '#7c3f1d',
    price: 0,
    badge: 'NATURAL',
  },
  {
    id: 'hair_col_blonde',
    slot: 'hair_color',
    name: 'Sun Blonde',
    description: 'Bleached golden California highlight dye.',
    hex: '#d4a96a',
    price: 350,
    badge: 'DYE',
  },
  {
    id: 'hair_col_copper',
    slot: 'hair_color',
    name: 'Copper Red',
    description: 'Bold burnt crimson studio tint.',
    hex: '#b91c1c',
    price: 400,
    badge: 'DYE',
  },
  {
    id: 'hair_col_platinum',
    slot: 'hair_color',
    name: 'Platinum Silver',
    description: 'Icy metallic frost bleach finish.',
    hex: '#cbd5e1',
    price: 500,
    badge: 'DYE',
  },
  {
    id: 'hair_col_cyan',
    slot: 'hair_color',
    name: 'Neon Cyan',
    description: 'Electric Solis street-racer neon tint.',
    hex: '#06b6d4',
    price: 650,
    badge: 'NEON',
  },
  {
    id: 'hair_col_emerald',
    slot: 'hair_color',
    name: 'Volt Emerald',
    description: 'High-contrast vivid emerald custom dye.',
    hex: '#10b981',
    price: 650,
    badge: 'NEON',
  },
];

export const DEFAULT_CHARACTER_APPEARANCE: CharacterAppearance = {
  topId: 'top_black_varsity',
  pantsId: 'pants_black_cargo',
  shoesId: 'shoes_white_sneakers',
  hatId: 'hat_none',
  hairstyleId: 'hair_curls',
  hairColor: '#171717',
  skinToneId: 'skin_tan',
  eyeColorId: 'eye_brown',
  facialHairId: 'facial_full_beard',
  eyewearId: 'eyewear_dark_shades',
};

export const DEFAULT_OWNED_CHARACTER_ITEM_IDS: string[] = [
  'top_black_varsity',
  'outfit_amber',
  'pants_black_cargo',
  'pants_slate_jeans',
  'shoes_white_sneakers',
  'shoes_white_kicks',
  'hat_none',
  'hair_curls',
  'hair_crop',
  'hair_col_black',
  'hair_col_espresso',
  'hair_col_chestnut',
  'facial_full_beard',
  'facial_none',
  'eyewear_dark_shades',
  'eyewear_none',
];

export const ALL_CHARACTER_ITEMS: AnyCharacterCatalogItem[] = [
  ...TOP_ITEMS,
  ...PANTS_ITEMS,
  ...SHOE_ITEMS,
  ...HAT_ITEMS,
  ...HAIRSTYLE_ITEMS,
  ...HAIR_COLORS,
  ...FACIAL_HAIR_ITEMS,
  ...EYEWEAR_ITEMS,
];

export function getTopItemById(id: string): CharacterTopItem {
  return TOP_ITEMS.find((item) => item.id === id) || TOP_ITEMS[0];
}

export function getPantsItemById(id: string): CharacterPantsItem {
  return PANTS_ITEMS.find((item) => item.id === id) || PANTS_ITEMS[0];
}

export function getShoeItemById(id: string): CharacterShoeItem {
  return SHOE_ITEMS.find((item) => item.id === id) || SHOE_ITEMS[0];
}

export function getHatItemById(id: string): CharacterHatItem {
  return HAT_ITEMS.find((item) => item.id === id) || HAT_ITEMS[0];
}

export function getHairstyleItemById(id: string): CharacterHairstyleItem {
  return HAIRSTYLE_ITEMS.find((item) => item.id === id) || HAIRSTYLE_ITEMS[0];
}

export function getHairColorByHex(hex: string): HairColorPreset {
  const norm = (hex || '').toLowerCase();
  return HAIR_COLORS.find((c) => c.hex.toLowerCase() === norm) || HAIR_COLORS[0];
}

export function getHairColorById(id: string): HairColorPreset {
  return HAIR_COLORS.find((c) => c.id === id) || HAIR_COLORS[0];
}

export function getFacialHairItemById(id: string): CharacterFacialHairItem {
  return FACIAL_HAIR_ITEMS.find((item) => item.id === id) || FACIAL_HAIR_ITEMS[0];
}

export function getEyewearItemById(id: string): CharacterEyewearItem {
  return EYEWEAR_ITEMS.find((item) => item.id === id) || EYEWEAR_ITEMS[0];
}

export function getSkinToneById(id: string): SkinTonePreset {
  return SKIN_TONES.find((tone) => tone.id === id) || SKIN_TONES[2];
}

export function getEyeColorById(id: string): EyeColorPreset {
  return EYE_COLORS.find((eye) => eye.id === id) || EYE_COLORS[0];
}

export function applyCharacterSlotSelection(
  appearance: CharacterAppearance,
  slot: CharacterClothingSlot,
  itemId: string
): CharacterAppearance {
  switch (slot) {
    case 'top':
      return { ...appearance, topId: itemId };
    case 'pants':
      return { ...appearance, pantsId: itemId };
    case 'shoes':
      return { ...appearance, shoesId: itemId };
    case 'hat':
      return { ...appearance, hatId: itemId };
    case 'hairstyle':
      return { ...appearance, hairstyleId: itemId };
    case 'hair_color':
      return { ...appearance, hairColor: getHairColorById(itemId).hex };
    case 'facial_hair':
      return { ...appearance, facialHairId: itemId };
    case 'eyewear':
      return { ...appearance, eyewearId: itemId };
    default:
      return appearance;
  }
}

export function getUnownedPreviewItems(
  appearance: CharacterAppearance,
  ownedIds: string[]
): AnyCharacterCatalogItem[] {
  const ownedSet = new Set(ownedIds);
  const candidates: AnyCharacterCatalogItem[] = [
    getTopItemById(appearance.topId),
    getPantsItemById(appearance.pantsId),
    getShoeItemById(appearance.shoesId),
    getHatItemById(appearance.hatId),
    getHairstyleItemById(appearance.hairstyleId),
    getHairColorByHex(appearance.hairColor),
    getFacialHairItemById(appearance.facialHairId),
    getEyewearItemById(appearance.eyewearId),
  ];
  return candidates.filter((item) => item.price > 0 && !ownedSet.has(item.id));
}
