import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  Crown,
  Eye,
  Footprints,
  Glasses,
  LogOut,
  Palette,
  Scissors,
  Shirt,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import {
  AnyCharacterCatalogItem,
  applyCharacterSlotSelection,
  EYE_COLORS,
  EYEWEAR_ITEMS,
  FACIAL_HAIR_ITEMS,
  getEyeColorById,
  getEyewearItemById,
  getFacialHairItemById,
  getHairColorByHex,
  getHairstyleItemById,
  getHatItemById,
  getPantsItemById,
  getShoeItemById,
  getSkinToneById,
  getTopItemById,
  getUnownedPreviewItems,
  HAIR_COLORS,
  HAIRSTYLE_ITEMS,
  HAT_ITEMS,
  PANTS_ITEMS,
  SHOE_ITEMS,
  SKIN_TONES,
  TOP_ITEMS,
  TopCategory,
} from '../game/data/characterItems';
import { CharacterAppearance, ShopDefinition } from '../game/types';
import { CharacterCameraFraming, CharacterPreview3D } from './CharacterPreview3D';

export type CharacterStudioMode = 'apparel' | 'barber' | 'wardrobe';

type CustomizeTabId =
  | 'top'
  | 'pants'
  | 'shoes'
  | 'hat'
  | 'eyewear'
  | 'hairstyle'
  | 'hair_color'
  | 'facial_hair'
  | 'skin_tone';

interface TabConfig {
  id: CustomizeTabId;
  label: string;
  framing: CharacterCameraFraming;
  icon: React.ComponentType<{ className?: string }>;
}

const APPAREL_TABS: TabConfig[] = [
  { id: 'top', label: 'Clothes & Shirts', framing: 'full', icon: Shirt },
  { id: 'pants', label: 'Pants & Shorts', framing: 'full', icon: Sparkles },
  { id: 'shoes', label: 'Shoes', framing: 'full', icon: Footprints },
  { id: 'hat', label: 'Hats & Caps', framing: 'head', icon: Crown },
  { id: 'eyewear', label: 'Eyewear', framing: 'head', icon: Glasses },
];

const BARBER_TABS: TabConfig[] = [
  { id: 'hairstyle', label: 'Hairstyles', framing: 'head', icon: Scissors },
  { id: 'hair_color', label: 'Hair Dye', framing: 'head', icon: Palette },
  { id: 'facial_hair', label: 'Beard & Shave', framing: 'head', icon: User },
  { id: 'skin_tone', label: 'Skin & Eyes', framing: 'head', icon: Eye },
];

const WARDROBE_TABS: TabConfig[] = [
  { id: 'top', label: 'Clothes', framing: 'full', icon: Shirt },
  { id: 'pants', label: 'Pants', framing: 'full', icon: Sparkles },
  { id: 'shoes', label: 'Shoes', framing: 'full', icon: Footprints },
  { id: 'hat', label: 'Hats', framing: 'head', icon: Crown },
  { id: 'hairstyle', label: 'Hairstyles', framing: 'head', icon: Scissors },
  { id: 'hair_color', label: 'Hair Dye', framing: 'head', icon: Palette },
  { id: 'facial_hair', label: 'Beard', framing: 'head', icon: User },
  { id: 'eyewear', label: 'Eyewear', framing: 'head', icon: Glasses },
  { id: 'skin_tone', label: 'Skin & Eyes', framing: 'head', icon: Eye },
];

interface CharacterCustomizeModalProps {
  mode: CharacterStudioMode;
  shop?: ShopDefinition | null;
  credits: number;
  savedAppearance: CharacterAppearance;
  ownedItemIds: string[];
  onApplyAppearance: (nextAppearance: CharacterAppearance, triggerShopId?: string) => void;
  onBuyAndEquipItem: (
    item: AnyCharacterCatalogItem,
    nextAppearance: CharacterAppearance,
    shopId?: string
  ) => void;
  onBuyLookBundle?: (
    items: AnyCharacterCatalogItem[],
    nextAppearance: CharacterAppearance,
    shopId?: string
  ) => void;
  onBack?: () => void;
  onExitShop?: () => void;
  onClose: () => void;
}

export const CharacterCustomizeModal: React.FC<CharacterCustomizeModalProps> = ({
  mode,
  shop,
  credits,
  savedAppearance,
  ownedItemIds,
  onApplyAppearance,
  onBuyAndEquipItem,
  onBuyLookBundle,
  onBack,
  onExitShop,
  onClose,
}) => {
  const tabs = useMemo(() => {
    if (mode === 'apparel') return APPAREL_TABS;
    if (mode === 'barber') return BARBER_TABS;
    return WARDROBE_TABS;
  }, [mode]);

  const [activeTab, setActiveTab] = useState<CustomizeTabId>(tabs[0].id);
  const [topFilter, setTopFilter] = useState<'all' | TopCategory>('all');
  const [previewAppearance, setPreviewAppearance] = useState<CharacterAppearance>(savedAppearance);
  const [framing, setFraming] = useState<CharacterCameraFraming>(tabs[0].framing);

  useEffect(() => {
    setActiveTab(tabs[0].id);
    setFraming(tabs[0].framing);
  }, [tabs]);

  useEffect(() => {
    setPreviewAppearance(savedAppearance);
  }, [savedAppearance]);

  const isOwned = (id: string, price: number) => price === 0 || ownedItemIds.includes(id);

  const pendingUnownedOnActiveTab: AnyCharacterCatalogItem | null = useMemo(() => {
    switch (activeTab) {
      case 'top': {
        const item = getTopItemById(previewAppearance.topId);
        return isOwned(item.id, item.price) ? null : item;
      }
      case 'pants': {
        const item = getPantsItemById(previewAppearance.pantsId);
        return isOwned(item.id, item.price) ? null : item;
      }
      case 'shoes': {
        const item = getShoeItemById(previewAppearance.shoesId);
        return isOwned(item.id, item.price) ? null : item;
      }
      case 'hat': {
        const item = getHatItemById(previewAppearance.hatId);
        return isOwned(item.id, item.price) ? null : item;
      }
      case 'hairstyle': {
        const item = getHairstyleItemById(previewAppearance.hairstyleId);
        return isOwned(item.id, item.price) ? null : item;
      }
      case 'hair_color': {
        const item = getHairColorByHex(previewAppearance.hairColor);
        return isOwned(item.id, item.price) ? null : item;
      }
      case 'facial_hair': {
        const item = getFacialHairItemById(previewAppearance.facialHairId);
        return isOwned(item.id, item.price) ? null : item;
      }
      case 'eyewear': {
        const item = getEyewearItemById(previewAppearance.eyewearId);
        return isOwned(item.id, item.price) ? null : item;
      }
      default:
        return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, previewAppearance, ownedItemIds]);

  const allPendingUnowned = useMemo(
    () => getUnownedPreviewItems(previewAppearance, ownedItemIds),
    [previewAppearance, ownedItemIds]
  );

  const pendingUnownedItem = pendingUnownedOnActiveTab || allPendingUnowned[0] || null;
  const bundleTotalPrice = useMemo(
    () => allPendingUnowned.reduce((acc, it) => acc + it.price, 0),
    [allPendingUnowned]
  );

  const accentColor =
    shop?.accentColor || (mode === 'barber' ? '#ec4899' : mode === 'apparel' ? '#f97316' : '#38bdf8');

  const headerTitle = shop ? shop.name : 'CHARACTER STYLE STUDIO';
  const headerTagline = shop
    ? shop.tagline
    : 'Customize shirts, pants, shoes, hats, hairstyles, skin & eyes with live 3D preview';

  const handleSelectTab = (tab: TabConfig) => {
    setActiveTab(tab.id);
    setFraming(tab.framing);
  };

  // Build an appearance merging ONLY owned/free preview changes onto savedAppearance
  const commitOwnedChanges = (candidate: CharacterAppearance): CharacterAppearance => {
    const ownedSet = new Set(ownedItemIds);
    const keepIfOwned = (slotId: string, price: number, fallbackId: string) =>
      price === 0 || ownedSet.has(slotId) ? slotId : fallbackId;

    const top = getTopItemById(candidate.topId);
    const pants = getPantsItemById(candidate.pantsId);
    const shoes = getShoeItemById(candidate.shoesId);
    const hat = getHatItemById(candidate.hatId);
    const hair = getHairstyleItemById(candidate.hairstyleId);
    const hairCol = getHairColorByHex(candidate.hairColor);
    const facial = getFacialHairItemById(candidate.facialHairId);
    const eyewear = getEyewearItemById(candidate.eyewearId);

    return {
      topId: keepIfOwned(top.id, top.price, savedAppearance.topId),
      pantsId: keepIfOwned(pants.id, pants.price, savedAppearance.pantsId),
      shoesId: keepIfOwned(shoes.id, shoes.price, savedAppearance.shoesId),
      hatId: keepIfOwned(hat.id, hat.price, savedAppearance.hatId),
      hairstyleId: keepIfOwned(hair.id, hair.price, savedAppearance.hairstyleId),
      hairColor:
        hairCol.price === 0 || ownedSet.has(hairCol.id)
          ? hairCol.hex
          : savedAppearance.hairColor,
      skinToneId: candidate.skinToneId,
      eyeColorId: candidate.eyeColorId,
      facialHairId: keepIfOwned(facial.id, facial.price, savedAppearance.facialHairId),
      eyewearId: keepIfOwned(eyewear.id, eyewear.price, savedAppearance.eyewearId),
    };
  };

  const handleSelectCatalogItem = (item: AnyCharacterCatalogItem) => {
    const nextAppearance = applyCharacterSlotSelection(previewAppearance, item.slot, item.id);
    setPreviewAppearance(nextAppearance);
    if (isOwned(item.id, item.price)) {
      const committed = applyCharacterSlotSelection(savedAppearance, item.slot, item.id);
      committed.skinToneId = nextAppearance.skinToneId;
      committed.eyeColorId = nextAppearance.eyeColorId;
      onApplyAppearance(committed);
    }
  };

  const handleSelectSkinTone = (skinToneId: string) => {
    setPreviewAppearance((prev) => ({ ...prev, skinToneId }));
    onApplyAppearance({ ...savedAppearance, skinToneId });
  };

  const handleSelectEyeColor = (eyeColorId: string) => {
    setPreviewAppearance((prev) => ({ ...prev, eyeColorId }));
    onApplyAppearance({ ...savedAppearance, eyeColorId });
  };

  const handleBuyPending = () => {
    if (!pendingUnownedItem) return;
    const cleanNext = applyCharacterSlotSelection(
      commitOwnedChanges(previewAppearance),
      pendingUnownedItem.slot,
      pendingUnownedItem.id
    );
    onBuyAndEquipItem(pendingUnownedItem, cleanNext, shop?.id);
  };

  const handleBuyFullLook = () => {
    if (allPendingUnowned.length === 0) return;
    if (allPendingUnowned.length === 1) {
      handleBuyPending();
      return;
    }
    if (onBuyLookBundle) {
      onBuyLookBundle(allPendingUnowned, previewAppearance, shop?.id);
    } else {
      handleBuyPending();
    }
  };

  const handleRevertPreview = () => {
    setPreviewAppearance(savedAppearance);
  };

  const activeHairObj = getHairstyleItemById(previewAppearance.hairstyleId);
  const activeTopObj = getTopItemById(previewAppearance.topId);
  const activePantsObj = getPantsItemById(previewAppearance.pantsId);
  const activeShoeObj = getShoeItemById(previewAppearance.shoesId);
  const activeHatObj = getHatItemById(previewAppearance.hatId);
  const activeFacialObj = getFacialHairItemById(previewAppearance.facialHairId);
  const activeEyewearObj = getEyewearItemById(previewAppearance.eyewearId);
  const activeSkinObj = getSkinToneById(previewAppearance.skinToneId);
  const activeEyeObj = getEyeColorById(previewAppearance.eyeColorId);
  const activeHairColObj = getHairColorByHex(previewAppearance.hairColor);

  const filteredTops = useMemo(
    () =>
      topFilter === 'all'
        ? TOP_ITEMS
        : TOP_ITEMS.filter((item) => item.topCategory === topFilter),
    [topFilter]
  );

  const renderSlotItems = (
    items: AnyCharacterCatalogItem[],
    equippedSavedId: string,
    previewedId: string,
    renderSwatch: (item: AnyCharacterCatalogItem) => React.ReactNode
  ) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      {items.map((item) => {
        const owned = isOwned(item.id, item.price);
        const equipped = equippedSavedId === item.id;
        const selected = previewedId === item.id;
        const affordable = credits >= item.price;

        return (
          <button
            key={item.id}
            type="button"
            data-testid={`char-item-${item.id}`}
            onClick={() => handleSelectCatalogItem(item)}
            className={`flex min-h-[76px] flex-col justify-between rounded-xl border p-3 text-left transition cursor-pointer ${
              selected
                ? 'border-amber-400 bg-amber-500/12'
                : equipped
                ? 'border-sky-400/55 bg-sky-500/10'
                : 'border-white/12 bg-[#111622] hover:border-white/28'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {renderSwatch(item)}
                <div className="min-w-0">
                  <div className="font-display text-xs sm:text-sm font-bold text-white truncate">
                    {item.name}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400 line-clamp-1">
                    {item.description}
                  </div>
                </div>
              </div>
              {'badge' in item && item.badge && (
                <span
                  className="shrink-0 rounded border border-white/12 bg-white/5 px-1.5 py-0.5 font-mono-num text-[9px] font-bold"
                  style={{ color: accentColor }}
                >
                  {item.badge}
                </span>
              )}
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/8 pt-2 text-[11px]">
              <span
                className={`font-mono-num font-bold ${
                  equipped
                    ? 'text-sky-300'
                    : owned
                    ? 'text-emerald-300'
                    : affordable
                    ? 'text-amber-300'
                    : 'text-rose-300'
                }`}
              >
                {equipped
                  ? 'EQUIPPED'
                  : owned
                  ? 'OWNED · TAP TO EQUIP'
                  : `${item.price.toLocaleString()} CR`}
              </span>
              {equipped && <Check className="h-3.5 w-3.5 text-sky-300 shrink-0" />}
              {!equipped && selected && !owned && (
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-amber-200">
                  PREVIEWING
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      data-testid={shop ? 'shop-menu-modal' : 'character-customize-modal'}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-2 sm:p-5"
    >
      <div className="flex h-full max-h-[min(900px,95dvh)] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0a0e17] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0d1320] px-3 py-2.5 sm:px-5 sm:py-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              data-testid="customize-back-btn"
              onClick={onBack ?? onClose}
              aria-label="Back"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 active:scale-95 transition cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15"
              style={{ backgroundColor: `${accentColor}24`, color: accentColor }}
            >
              {mode === 'barber' ? <Scissors className="h-5 w-5" /> : <Shirt className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-sm sm:text-xl font-bold tracking-wide text-white truncate">
                  {headerTitle}
                </h2>
                {shop && (
                  <span className="hidden md:inline-block rounded border border-white/12 bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                    {shop.district}
                  </span>
                )}
              </div>
              <p className="customize-hide-short text-[11px] sm:text-xs text-slate-400 truncate">
                {headerTagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              data-testid="customize-wallet-balance"
              className="flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/12 px-2.5 py-1.5 sm:px-3"
            >
              <Coins className="h-4 w-4 text-amber-400" />
              <div className="text-right">
                <div className="text-[9px] font-semibold uppercase tracking-wider text-amber-300/80">
                  Wallet
                </div>
                <div className="font-mono-num text-xs sm:text-sm font-bold text-amber-300 leading-none">
                  {credits.toLocaleString()} CR
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Customization Studio"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Optional Shopkeeper Greeting */}
        {shop && (
          <div className="customize-hide-short flex items-center gap-3 border-b border-white/10 bg-[#0c111c] px-4 py-2 sm:px-5">
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15"
              style={{ backgroundColor: `${shop.keeperShirtColor}28`, color: shop.keeperShirtColor }}
            >
              <User className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0 text-xs truncate">
              <span className="font-display font-bold text-white">{shop.shopkeeperName}</span>
              <span className="text-slate-400"> · &ldquo;{shop.greeting}&rdquo;</span>
            </div>
          </div>
        )}

        {/* Main 2-Column Body: Live 3D Viewport + Category Catalog */}
        <div className="customize-split flex flex-1 flex-col md:flex-row overflow-hidden">
          {/* Left Column: Live 3D Character Preview & Current Loadout Summary */}
          <div className="customize-preview-col md:w-[320px] lg:w-[400px] xl:w-[420px] shrink-0 border-b md:border-b-0 md:border-r border-white/10 bg-[#0b101b] p-2.5 sm:p-3.5 flex flex-col gap-2.5">
            <div className="flex-1 min-h-0">
              <CharacterPreview3D
                appearance={previewAppearance}
                framing={framing}
                accentColor={accentColor}
                isPreviewingUnowned={allPendingUnowned.length > 0}
                onToggleFraming={() => setFraming((f) => (f === 'head' ? 'full' : 'head'))}
              />
            </div>

            {/* Compact Current Look Summary */}
            <div className="customize-hide-short hidden md:grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#101625] p-2.5 text-[11px]">
              <div className="truncate">
                <span className="text-slate-500">Top: </span>
                <span className="text-slate-200 font-medium">{activeTopObj.name}</span>
              </div>
              <div className="truncate">
                <span className="text-slate-500">Pants: </span>
                <span className="text-slate-200 font-medium">{activePantsObj.name}</span>
              </div>
              <div className="truncate">
                <span className="text-slate-500">Shoes: </span>
                <span className="text-slate-200 font-medium">{activeShoeObj.name}</span>
              </div>
              <div className="truncate">
                <span className="text-slate-500">Hat: </span>
                <span className="text-slate-200 font-medium">{activeHatObj.name}</span>
              </div>
              <div className="truncate">
                <span className="text-slate-500">Hair: </span>
                <span className="text-slate-200 font-medium">{activeHairObj.name}</span>
              </div>
              <div className="truncate">
                <span className="text-slate-500">Beard: </span>
                <span className="text-slate-200 font-medium">{activeFacialObj.name}</span>
              </div>
              <div className="truncate">
                <span className="text-slate-500">Skin: </span>
                <span className="text-slate-200 font-medium">{activeSkinObj.name}</span>
              </div>
              <div className="truncate">
                <span className="text-slate-500">Eyes: </span>
                <span className="text-slate-200 font-medium">{activeEyeObj.name}</span>
              </div>
            </div>
          </div>

          {/* Right Column: Tabs + Catalog + Sticky Try-On Purchase CTA */}
          <div className="flex flex-1 flex-col overflow-hidden min-w-0">
            {/* Category Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-[#0d121e] px-3 py-2 sm:px-4 shrink-0">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`customize-tab-${tab.id}`}
                    onClick={() => handleSelectTab(tab)}
                    className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 font-display text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-amber-400 bg-amber-500 text-slate-950'
                        : 'border-white/12 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Catalog Items */}
            <div className="flex-1 overflow-y-auto apex-scroll p-3 sm:p-4 space-y-3.5">
              {activeTab === 'top' && (
                <div className="space-y-3">
                  {/* Top Category Sub-Filter */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['all', 'All Clothes'],
                        ['shirt', 'Shirts & Tees'],
                        ['hoodie', 'Hoodies'],
                        ['jacket', 'Jackets & Coats'],
                      ] as Array<['all' | TopCategory, string]>
                    ).map(([catId, label]) => (
                      <button
                        key={catId}
                        type="button"
                        data-testid={`top-filter-${catId}`}
                        onClick={() => setTopFilter(catId)}
                        className={`min-h-[36px] rounded-lg border px-3 py-1 font-display text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                          topFilter === catId
                            ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                            : 'border-white/10 bg-[#101625] text-slate-400 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {renderSlotItems(
                    filteredTops,
                    savedAppearance.topId,
                    previewAppearance.topId,
                    (it) => {
                      const top = it as (typeof TOP_ITEMS)[number];
                      return (
                        <span
                          className="h-8 w-8 shrink-0 rounded-lg border border-white/25 shadow-inner"
                          style={{
                            background: `linear-gradient(135deg, ${top.color} 68%, ${top.accentColor} 68%)`,
                          }}
                        />
                      );
                    }
                  )}
                </div>
              )}

              {activeTab === 'pants' &&
                renderSlotItems(
                  PANTS_ITEMS,
                  savedAppearance.pantsId,
                  previewAppearance.pantsId,
                  (it) => {
                    const p = it as (typeof PANTS_ITEMS)[number];
                    return (
                      <span
                        className="h-8 w-8 shrink-0 rounded-lg border border-white/25 shadow-inner"
                        style={{
                          background: p.stripeColor
                            ? `linear-gradient(90deg, ${p.color} 65%, ${p.stripeColor} 65%)`
                            : p.color,
                        }}
                      />
                    );
                  }
                )}

              {activeTab === 'shoes' &&
                renderSlotItems(SHOE_ITEMS, savedAppearance.shoesId, previewAppearance.shoesId, (it) => {
                  const sh = it as (typeof SHOE_ITEMS)[number];
                  return (
                    <span
                      className="h-8 w-8 shrink-0 rounded-lg border border-white/25 shadow-inner"
                      style={{
                        background: `linear-gradient(180deg, ${sh.upperColor} 68%, ${sh.soleColor} 68%)`,
                      }}
                    />
                  );
                })}

              {activeTab === 'hat' &&
                renderSlotItems(HAT_ITEMS, savedAppearance.hatId, previewAppearance.hatId, (it) => {
                  const h = it as (typeof HAT_ITEMS)[number];
                  return (
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/25 shadow-inner"
                      style={{
                        background:
                          h.shape === 'none'
                            ? '#1e293b'
                            : `linear-gradient(135deg, ${h.color} 65%, ${h.accentColor} 65%)`,
                      }}
                    >
                      <Crown className="h-4 w-4 text-white/90" />
                    </span>
                  );
                })}

              {activeTab === 'hairstyle' && (
                <div className="space-y-4">
                  {renderSlotItems(
                    HAIRSTYLE_ITEMS,
                    savedAppearance.hairstyleId,
                    previewAppearance.hairstyleId,
                    () => (
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/25"
                        style={{ backgroundColor: previewAppearance.hairColor }}
                      >
                        <Scissors className="h-4 w-4 text-white/90" />
                      </span>
                    )
                  )}

                  {/* Quick Hair Dye Swatches inside Hairstyles tab for convenience */}
                  <div className="rounded-xl border border-white/10 bg-[#101625] p-3">
                    <div className="mb-2 text-[11px] font-display font-bold uppercase tracking-wider text-slate-300">
                      Quick Hair Color Preview
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {HAIR_COLORS.map((col) => {
                        const active =
                          previewAppearance.hairColor.toLowerCase() === col.hex.toLowerCase();
                        const dyeOwned = isOwned(col.id, col.price);
                        return (
                          <button
                            key={col.id}
                            type="button"
                            onClick={() => handleSelectCatalogItem(col)}
                            className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                              active
                                ? 'border-amber-400 bg-amber-500/15 text-white'
                                : 'border-white/12 bg-[#0b101b] text-slate-300 hover:border-white/30'
                            }`}
                          >
                            <span
                              className="h-4 w-4 rounded-full border border-white/30"
                              style={{ backgroundColor: col.hex }}
                            />
                            <span>{col.name}</span>
                            {!dyeOwned && (
                              <span className="font-mono-num text-[10px] text-amber-300">
                                {col.price} CR
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'hair_color' &&
                renderSlotItems(
                  HAIR_COLORS,
                  getHairColorByHex(savedAppearance.hairColor).id,
                  activeHairColObj.id,
                  (it) => {
                    const col = it as (typeof HAIR_COLORS)[number];
                    return (
                      <span
                        className="h-8 w-8 shrink-0 rounded-full border-2 border-white/30 shadow-inner"
                        style={{ backgroundColor: col.hex }}
                      />
                    );
                  }
                )}

              {activeTab === 'facial_hair' &&
                renderSlotItems(
                  FACIAL_HAIR_ITEMS,
                  savedAppearance.facialHairId,
                  previewAppearance.facialHairId,
                  () => (
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/5 text-slate-200">
                      <User className="h-4 w-4" />
                    </span>
                  )
                )}

              {activeTab === 'eyewear' &&
                renderSlotItems(
                  EYEWEAR_ITEMS,
                  savedAppearance.eyewearId,
                  previewAppearance.eyewearId,
                  (it) => {
                    const ew = it as (typeof EYEWEAR_ITEMS)[number];
                    return (
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/25"
                        style={{
                          backgroundColor: ew.shape === 'none' ? '#1e293b' : ew.lensColor,
                          borderColor: ew.shape === 'none' ? undefined : ew.frameColor,
                        }}
                      >
                        <Glasses className="h-4 w-4 text-white" />
                      </span>
                    );
                  }
                )}

              {activeTab === 'skin_tone' && (
                <div className="space-y-4">
                  <div className="space-y-2.5">
                    <div className="text-xs font-display font-bold uppercase tracking-wider text-slate-300">
                      Skin Complexion Tone
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {SKIN_TONES.map((tone) => {
                        const active = savedAppearance.skinToneId === tone.id;
                        return (
                          <button
                            key={tone.id}
                            type="button"
                            data-testid={`char-skin-${tone.id}`}
                            onClick={() => handleSelectSkinTone(tone.id)}
                            className={`flex min-h-[72px] flex-col items-start justify-between rounded-xl border p-3 text-left transition cursor-pointer ${
                              active
                                ? 'border-amber-400 bg-amber-500/15 text-white'
                                : 'border-white/12 bg-[#111622] text-slate-200 hover:border-white/30'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between">
                              <span
                                className="h-8 w-8 rounded-full border-2 border-white/30 shadow-inner"
                                style={{ backgroundColor: tone.hex }}
                              />
                              {active && <Check className="h-4 w-4 text-amber-300" />}
                            </div>
                            <div className="mt-2 font-display text-xs font-bold">{tone.name}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="text-xs font-display font-bold uppercase tracking-wider text-slate-300">
                      Eye Iris Color
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {EYE_COLORS.map((eye) => {
                        const active = savedAppearance.eyeColorId === eye.id;
                        return (
                          <button
                            key={eye.id}
                            type="button"
                            data-testid={`char-eye-${eye.id}`}
                            onClick={() => handleSelectEyeColor(eye.id)}
                            className={`flex min-h-[64px] flex-col items-start justify-between rounded-xl border p-2.5 text-left transition cursor-pointer ${
                              active
                                ? 'border-sky-400 bg-sky-500/15 text-white'
                                : 'border-white/12 bg-[#111622] text-slate-200 hover:border-white/30'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between">
                              <span
                                className="h-6 w-6 rounded-full border-2 border-white/40 shadow-inner"
                                style={{ backgroundColor: eye.hex }}
                              />
                              {active && <Check className="h-4 w-4 text-sky-300" />}
                            </div>
                            <div className="mt-1.5 font-display text-xs font-bold">{eye.name}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Action Bar: Live Try-On Purchase or Done */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0d1320] px-3 py-2.5 sm:px-4 sm:py-3 shrink-0">
              {pendingUnownedItem ? (
                <>
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                      {allPendingUnowned.length > 1
                        ? `Trying ${allPendingUnowned.length} Unowned Items`
                        : 'Previewing Unowned Item'}
                    </div>
                    <div className="font-display text-xs sm:text-sm font-bold text-white truncate">
                      {pendingUnownedItem.name} ·{' '}
                      <span className="font-mono-num text-amber-300">
                        {pendingUnownedItem.price.toLocaleString()} CR
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0 ml-auto">
                    <button
                      type="button"
                      data-testid="revert-preview-btn"
                      onClick={handleRevertPreview}
                      className="min-h-[44px] rounded-xl border border-white/15 bg-white/5 px-3 py-2 font-display text-xs font-bold text-slate-300 hover:bg-white/10 transition cursor-pointer"
                    >
                      Revert
                    </button>
                    <button
                      type="button"
                      data-testid="buy-previewed-item-btn"
                      onClick={handleBuyPending}
                      className={`min-h-[44px] rounded-xl px-3.5 py-2 font-display text-xs font-bold transition cursor-pointer ${
                        credits >= pendingUnownedItem.price
                          ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                          : 'border border-rose-500/45 bg-rose-950/70 text-rose-300'
                      }`}
                    >
                      {credits >= pendingUnownedItem.price
                        ? `BUY & EQUIP · ${pendingUnownedItem.price.toLocaleString()} CR`
                        : `NEED ${pendingUnownedItem.price.toLocaleString()} CR`}
                    </button>
                    {allPendingUnowned.length > 1 && onBuyLookBundle && (
                      <button
                        type="button"
                        data-testid="buy-look-bundle-btn"
                        onClick={handleBuyFullLook}
                        className={`min-h-[44px] rounded-xl px-3.5 py-2 font-display text-xs font-bold transition cursor-pointer ${
                          credits >= bundleTotalPrice
                            ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                            : 'border border-rose-500/45 bg-rose-950/70 text-rose-300'
                        }`}
                      >
                        BUY LOOK ({allPendingUnowned.length}) · {bundleTotalPrice.toLocaleString()} CR
                      </button>
                    )}
                    {shop && onExitShop && (
                      <button
                        type="button"
                        data-testid="shop-exit-city-btn"
                        onClick={onExitShop}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/20 px-3 py-2 font-display text-xs font-bold text-emerald-200 hover:bg-emerald-500/35 active:scale-95 transition cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Exit Shop</span>
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="customize-hide-short text-xs text-slate-400 truncate max-w-[300px]">
                    Saved live ({activeTopObj.name} · {activeEyewearObj.name}).
                  </div>
                  <div className="flex flex-wrap items-center gap-2 ml-auto">
                    {shop && onExitShop && (
                      <button
                        type="button"
                        data-testid="shop-exit-city-btn"
                        onClick={onExitShop}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/20 px-4 py-2 font-display text-xs font-bold tracking-wide text-emerald-200 hover:bg-emerald-500/35 active:scale-95 transition cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Exit Shop</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid={shop ? 'shop-back-to-game-btn' : 'customize-done-btn'}
                      onClick={onClose}
                      className="min-h-[44px] rounded-xl bg-amber-500 px-5 py-2 font-display text-xs font-bold tracking-wide text-slate-950 hover:bg-amber-400 active:scale-95 transition cursor-pointer"
                    >
                      {shop ? 'Back to Game' : 'Done & Save Look'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
