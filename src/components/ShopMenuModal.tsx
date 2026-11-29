import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  Crosshair,
  Heart,
  LogOut,
  Shield,
  Shirt,
  ShoppingBag,
  Sparkles,
  User,
  X,
  Zap,
} from 'lucide-react';
import { WEAPON_ORDER, WEAPON_SPECS } from '../game/data/weapons';
import { ShopDefinition, ShopItem, WeaponHudState, WeaponId } from '../game/types';
import { WeaponPreview3D } from './WeaponPreview3D';

interface ShopMenuModalProps {
  shop: ShopDefinition;
  credits: number;
  playerHealth: number;
  playerArmor: number;
  playerStamina: number;
  ownedItemIds: string[];
  equippedOutfitId: string;
  weaponState?: WeaponHudState;
  onPurchaseOrEquip: (item: ShopItem) => void;
  onBuyWeapon?: (weaponId: WeaponId) => void;
  onEquipWeapon?: (weaponId: WeaponId) => void;
  onBuyWeaponAmmo?: (weaponId: WeaponId, amount: number) => void;
  onBack?: () => void;
  onExitShop?: () => void;
  onClose: () => void;
}

const CATEGORY_LABELS: Record<ShopItem['category'], string> = {
  consumable: 'Refreshment & Medical',
  gear: 'Tactical Street Gear',
  vehicle_supply: 'Vehicle Supply',
  apparel: 'Driver Apparel',
};

export const ShopMenuModal: React.FC<ShopMenuModalProps> = ({
  shop,
  credits,
  playerHealth,
  playerArmor,
  playerStamina,
  ownedItemIds,
  equippedOutfitId,
  weaponState,
  onPurchaseOrEquip,
  onBuyWeapon,
  onEquipWeapon,
  onBuyWeaponAmmo,
  onBack,
  onExitShop,
  onClose,
}) => {
  const isWeaponShop = shop.kind === 'weapon_shop';
  const [selectedWeaponId, setSelectedWeaponId] = useState<WeaponId>(
    weaponState?.equippedWeaponId || 'pistol'
  );

  const selectedSpec = WEAPON_SPECS[selectedWeaponId];
  const selectedUnlocked = weaponState?.unlockedWeaponIds.includes(selectedWeaponId) ?? false;
  const selectedEquipped = weaponState?.equippedWeaponId === selectedWeaponId;
  const selectedAmmo = weaponState?.inventory[selectedWeaponId];
  const selectedWeaponPrice = selectedSpec.price ?? 2500;
  const selectedAmmoPrice = selectedSpec.ammoPackPrice ?? 400;
  const selectedAmmoAmount = selectedSpec.ammoPackAmount ?? selectedSpec.magSize * 2;
  const selectedAmmoFull = selectedAmmo ? selectedAmmo.reserve >= selectedSpec.maxReserve : false;

  return (
    <div
      data-testid="shop-menu-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-6"
    >
      <div className="flex max-h-[min(880px,92dvh)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0a0e17] shadow-2xl">
        {/* Storefront Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 border-b border-white/10 bg-[#0d1320] px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              data-testid="shop-back-btn"
              onClick={onBack ?? onClose}
              aria-label="Back"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 active:scale-95 transition cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <div
              className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border border-white/15"
              style={{ backgroundColor: `${shop.accentColor}22`, color: shop.accentColor }}
            >
              {isWeaponShop ? <Crosshair className="h-5 w-5" /> : <ShoppingBag className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base sm:text-xl font-bold tracking-wide text-white truncate">
                  {shop.name}
                </h2>
                <span className="hidden sm:inline-block rounded border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-300">
                  {shop.district}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">{shop.tagline}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div
              data-testid="shop-wallet-balance"
              className="flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/12 px-3 py-1.5 sm:px-3.5 sm:py-2"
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
              aria-label="Close Shop Menu"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Shopkeeper Greeting & Live Player Vitals */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 sm:gap-3 border-b border-white/10 bg-[#0c111c] px-4 py-2.5 sm:px-5 sm:py-3.5">
          <div className="lg:col-span-2 flex items-start gap-3 rounded-xl border border-white/10 bg-[#111726] p-2.5 sm:p-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15"
              style={{ backgroundColor: `${shop.keeperShirtColor}28`, color: shop.keeperShirtColor }}
            >
              <User className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-display font-bold text-white">{shop.shopkeeperName}</span>
                <span className="text-[11px] text-slate-400">· {shop.shopkeeperRole}</span>
              </div>
              <p className="mt-0.5 sm:mt-1 text-xs text-slate-300 leading-relaxed">&ldquo;{shop.greeting}&rdquo;</p>
            </div>
          </div>

          <div className="grid grid-cols-3 lg:grid-cols-1 gap-2 rounded-xl border border-white/10 bg-[#111726] p-2.5 sm:p-3 text-xs">
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1 text-slate-300">
                <Heart className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span className="hidden sm:inline">Health</span>
              </span>
              <span className="font-mono-num font-bold text-emerald-300">
                {Math.round(playerHealth)}%
              </span>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1 text-slate-300">
                <Shield className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                <span className="hidden sm:inline">Armor</span>
              </span>
              <span className="font-mono-num font-bold text-sky-300">
                {Math.round(playerArmor)}%
              </span>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1 text-slate-300">
                <Zap className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span className="hidden sm:inline">Stamina</span>
              </span>
              <span className="font-mono-num font-bold text-amber-300">
                {Math.round(playerStamina)}%
              </span>
            </div>
          </div>
        </div>

        {/* Scrollable Store Body */}
        <div className="flex-1 overflow-y-auto apex-scroll p-4 sm:p-5 space-y-4 sm:space-y-5">
          {/* Weapon Shop 3D Armory Showcase & Firearm Catalog */}
          {isWeaponShop && weaponState && (
            <div className="space-y-4">
              {/* 3D Weapon Inspector + Selected Stats */}
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 rounded-2xl border border-rose-500/25 bg-[#101522] p-4">
                <div className="lg:col-span-3">
                  <WeaponPreview3D weaponId={selectedWeaponId} />
                </div>

                <div className="lg:col-span-2 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider"
                        style={{ color: selectedSpec.accentColor }}
                      >
                        [{selectedSpec.slotKey}] {selectedSpec.category}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                          selectedUnlocked
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {selectedUnlocked
                          ? selectedEquipped
                            ? 'EQUIPPED'
                            : 'IN INVENTORY'
                          : `${selectedWeaponPrice.toLocaleString()} CR`}
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-bold text-white mt-0.5">
                      {selectedSpec.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                      {selectedSpec.description}
                    </p>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                      <div className="rounded-lg border border-white/10 bg-[#0b101b] px-2.5 py-1.5">
                        <div className="text-slate-400">Damage</div>
                        <div className="font-mono-num font-bold text-white">
                          {selectedSpec.damage}
                          {selectedSpec.pellets > 1 ? ` ×${selectedSpec.pellets}` : ''}
                        </div>
                      </div>
                      <div className="rounded-lg border border-white/10 bg-[#0b101b] px-2.5 py-1.5">
                        <div className="text-slate-400">Fire Rate</div>
                        <div className="font-mono-num font-bold text-white">
                          {selectedSpec.fireRateRpm} RPM
                        </div>
                      </div>
                      <div className="rounded-lg border border-white/10 bg-[#0b101b] px-2.5 py-1.5">
                        <div className="text-slate-400">Range / Mag</div>
                        <div className="font-mono-num font-bold text-white">
                          {selectedSpec.rangeM}m · {selectedSpec.magSize} rds
                        </div>
                      </div>
                      <div className="rounded-lg border border-white/10 bg-[#0b101b] px-2.5 py-1.5">
                        <div className="text-slate-400">Your Ammo</div>
                        <div className="font-mono-num font-bold text-amber-300">
                          {selectedAmmo ? `${selectedAmmo.mag} / ${selectedAmmo.reserve}` : '0 / 0'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {!selectedUnlocked && onBuyWeapon && (
                      <button
                        type="button"
                        onClick={() => onBuyWeapon(selectedWeaponId)}
                        className={`min-h-[44px] flex-1 rounded-xl px-3.5 py-2 font-display text-xs font-bold transition cursor-pointer ${
                          credits >= selectedWeaponPrice
                            ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                            : 'border border-rose-500/40 bg-rose-950/60 text-rose-300'
                        }`}
                      >
                        BUY · {selectedWeaponPrice.toLocaleString()} CR
                      </button>
                    )}
                    {selectedUnlocked && !selectedEquipped && onEquipWeapon && (
                      <button
                        type="button"
                        onClick={() => onEquipWeapon(selectedWeaponId)}
                        className="min-h-[44px] flex-1 rounded-xl bg-sky-500 px-3.5 py-2 font-display text-xs font-bold text-slate-950 hover:bg-sky-400 transition cursor-pointer"
                      >
                        EQUIP WEAPON
                      </button>
                    )}
                    {selectedUnlocked && onBuyWeaponAmmo && (
                      <button
                        type="button"
                        disabled={selectedAmmoFull}
                        onClick={() => onBuyWeaponAmmo(selectedWeaponId, selectedAmmoAmount)}
                        className={`min-h-[44px] flex-1 rounded-xl px-3 py-2 font-display text-xs font-bold transition ${
                          selectedAmmoFull
                            ? 'border border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
                            : credits >= selectedAmmoPrice
                            ? 'border border-amber-400/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500 hover:text-slate-950 cursor-pointer'
                            : 'border border-rose-500/40 bg-rose-950/60 text-rose-300 cursor-pointer'
                        }`}
                      >
                        {selectedAmmoFull
                          ? 'AMMO MAXED'
                          : `+${selectedAmmoAmount} AMMO · ${selectedAmmoPrice.toLocaleString()} CR`}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 4 Firearm Purchase & Inventory Cards */}
              <div>
                <div className="mb-2.5 flex items-center justify-between text-xs">
                  <span className="font-display font-bold uppercase tracking-wider text-slate-300">
                    Firearms &amp; Ammunition Inventory
                  </span>
                  <span className="font-mono-num text-slate-400">
                    {weaponState.unlockedWeaponIds.length} / {WEAPON_ORDER.length} Owned
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {WEAPON_ORDER.map((wId) => {
                    const spec = WEAPON_SPECS[wId];
                    const unlocked = weaponState.unlockedWeaponIds.includes(wId);
                    const equipped = weaponState.equippedWeaponId === wId;
                    const ammo = weaponState.inventory[wId];
                    const price = spec.price ?? 2500;
                    const ammoPrice = spec.ammoPackPrice ?? 400;
                    const ammoAmt = spec.ammoPackAmount ?? spec.magSize * 2;
                    const ammoFull = ammo.reserve >= spec.maxReserve;
                    const isSelected = selectedWeaponId === wId;

                    return (
                      <div
                        key={wId}
                        data-testid={`weapon-shop-card-${wId}`}
                        onClick={() => setSelectedWeaponId(wId)}
                        className={`flex flex-col justify-between rounded-xl border p-4 transition cursor-pointer ${
                          isSelected
                            ? 'border-rose-400/75 bg-[#151b2b]'
                            : equipped
                            ? 'border-sky-400/50 bg-sky-500/10'
                            : 'border-white/12 bg-[#111622] hover:border-white/25'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                [{spec.slotKey}] {spec.category}
                              </div>
                              <h4 className="font-display text-sm font-bold text-white">
                                {spec.name}
                              </h4>
                            </div>
                            <span
                              className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 font-mono-num text-[10px] font-bold"
                              style={{ color: spec.accentColor }}
                            >
                              {spec.damage}
                              {spec.pellets > 1 ? `×${spec.pellets}` : ''} DMG
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                            {spec.description}
                          </p>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                          <div className="font-mono-num text-xs text-slate-300">
                            {unlocked ? (
                              <span className="text-amber-300 font-bold">
                                Ammo: {ammo.mag} / {ammo.reserve}
                              </span>
                            ) : (
                              <span className="text-amber-300 font-bold">
                                {price.toLocaleString()} CR
                              </span>
                            )}
                          </div>

                          <div
                            className="flex items-center gap-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {!unlocked && onBuyWeapon ? (
                              <button
                                type="button"
                                data-testid={`buy-weapon-${wId}`}
                                onClick={() => {
                                  setSelectedWeaponId(wId);
                                  onBuyWeapon(wId);
                                }}
                                className={`min-h-[44px] rounded-lg px-3.5 py-2 font-display text-xs font-bold transition cursor-pointer ${
                                  credits >= price
                                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                                    : 'border border-rose-500/40 bg-rose-950/60 text-rose-300'
                                }`}
                              >
                                BUY · {price.toLocaleString()} CR
                              </button>
                            ) : (
                              <>
                                {equipped ? (
                                  <span className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/20 px-3 py-2 font-display text-xs font-bold text-sky-200">
                                    <Check className="h-3.5 w-3.5" />
                                    EQUIPPED
                                  </span>
                                ) : (
                                  onEquipWeapon && (
                                    <button
                                      type="button"
                                      data-testid={`equip-weapon-${wId}`}
                                      onClick={() => {
                                        setSelectedWeaponId(wId);
                                        onEquipWeapon(wId);
                                      }}
                                      className="min-h-[44px] rounded-lg bg-sky-500 px-3 py-2 font-display text-xs font-bold text-slate-950 hover:bg-sky-400 transition cursor-pointer"
                                    >
                                      EQUIP
                                    </button>
                                  )
                                )}
                                {onBuyWeaponAmmo && (
                                  <button
                                    type="button"
                                    data-testid={`buy-ammo-${wId}`}
                                    disabled={ammoFull}
                                    onClick={() => {
                                      setSelectedWeaponId(wId);
                                      onBuyWeaponAmmo(wId, ammoAmt);
                                    }}
                                    className={`min-h-[44px] rounded-lg px-3 py-2 font-display text-xs font-bold transition ${
                                      ammoFull
                                        ? 'border border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
                                        : credits >= ammoPrice
                                        ? 'border border-amber-400/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500 hover:text-slate-950 cursor-pointer'
                                        : 'border border-rose-500/40 bg-rose-950/60 text-rose-300 cursor-pointer'
                                    }`}
                                  >
                                    {ammoFull
                                      ? 'MAX'
                                      : `+${ammoAmt} · ${ammoPrice.toLocaleString()} CR`}
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Store Supplies / Apparel Catalog */}
          {shop.items.length > 0 && (
            <div>
              {isWeaponShop && (
                <div className="mb-2.5 text-xs font-display font-bold uppercase tracking-wider text-slate-300">
                  Tactical Armor &amp; Field Supplies
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {shop.items.map((item) => {
                  const isOwnedNonRepeatable = !item.repeatable && ownedItemIds.includes(item.id);
                  const isEquipped = item.effectType === 'outfit' && equippedOutfitId === item.id;
                  const canAfford = credits >= item.price;

                  return (
                    <div
                      key={item.id}
                      data-testid={`shop-item-${item.id}`}
                      className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                        isEquipped
                          ? 'border-sky-400/60 bg-sky-500/10'
                          : 'border-white/12 bg-[#111622] hover:border-white/25'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.outfitColor ? (
                              <span
                                className="h-7 w-7 shrink-0 rounded-lg border border-white/25 shadow-inner"
                                style={{ backgroundColor: item.outfitColor }}
                              />
                            ) : (
                              <div
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5"
                                style={{ color: shop.accentColor }}
                              >
                                {item.category === 'apparel' ? (
                                  <Shirt className="h-4 w-4" />
                                ) : (
                                  <Sparkles className="h-4 w-4" />
                                )}
                              </div>
                            )}
                            <div className="min-w-0">
                              <h3 className="font-display text-sm font-bold text-white truncate">
                                {item.name}
                              </h3>
                              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                                {CATEGORY_LABELS[item.category]}
                              </div>
                            </div>
                          </div>

                          {item.badge && (
                            <span
                              className="shrink-0 rounded-md border border-white/15 bg-white/8 px-2 py-0.5 font-mono-num text-[10px] font-bold"
                              style={{ color: shop.accentColor }}
                            >
                              {item.badge}
                            </span>
                          )}
                        </div>

                        <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/8 pt-3">
                        <div className="font-mono-num text-sm font-bold text-amber-300">
                          {isOwnedNonRepeatable
                            ? 'OWNED'
                            : item.price === 0
                            ? 'FREE'
                            : `${item.price.toLocaleString()} CR`}
                        </div>

                        {isEquipped ? (
                          <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/20 px-3 py-2 font-display text-xs font-bold text-sky-200">
                            <Check className="h-3.5 w-3.5" />
                            EQUIPPED
                          </span>
                        ) : isOwnedNonRepeatable ? (
                          <button
                            type="button"
                            onClick={() => onPurchaseOrEquip(item)}
                            className="min-h-[44px] rounded-lg bg-sky-500 px-3.5 py-2 font-display text-xs font-bold text-slate-950 hover:bg-sky-400 transition cursor-pointer"
                          >
                            EQUIP JACKET
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onPurchaseOrEquip(item)}
                            className={`min-h-[44px] rounded-lg px-3.5 py-2 font-display text-xs font-bold transition cursor-pointer ${
                              canAfford
                                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                                : 'border border-rose-500/40 bg-rose-950/60 text-rose-300 hover:bg-rose-900/70'
                            }`}
                          >
                            {canAfford
                              ? item.price === 0
                                ? 'CLAIM'
                                : `BUY · ${item.price.toLocaleString()} CR`
                              : 'NEED MORE CR'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0d1320] px-4 py-3 sm:px-5">
          <span className="text-xs text-slate-400">
            Purchases apply immediately and save locally to your Solis profile.
          </span>
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {onExitShop && (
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
              data-testid="shop-back-to-game-btn"
              onClick={onClose}
              className="min-h-[44px] rounded-xl bg-amber-500 px-4 py-2 font-display text-xs font-bold tracking-wide text-slate-950 hover:bg-amber-400 active:scale-95 transition cursor-pointer"
            >
              Back to Game
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
