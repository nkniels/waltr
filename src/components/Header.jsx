import React, { useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Settings,
  RefreshCw,
  Sparkles,
  Package,
  ShoppingBag,
} from 'lucide-react';
import { WalterWordmark } from './WalterMark';
import { TRANSLATIONS } from '../i18n';

export default function Header({
  activeTab = 'catalog',
  onTabChange,
  articlesCount = 0,
  ordersCount = 0,
  newOrdersCount = 0,
  onOpenAddModal,
  onOpenShopModal,
  onOpenOnboarding,
  activeShop,
  onRefresh,
  loading,
  lang = 'fr',
  onLanguageChange = () => {},
}) {
  const t = (key) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS['fr']?.[key] || key;
  const isEn = lang === 'en';
  const [copiedCode, setCopiedCode] = useState(false);

  const handleCopyCode = (e) => {
    e.stopPropagation();
    if (!activeShop?.code) return;
    navigator.clipboard.writeText(activeShop.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-neutral-200/80">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="h-14 flex items-center justify-between gap-3">
          {/* Left: Shop identity + 1-click copyable shop code */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onOpenShopModal}
              className="group flex items-center gap-2.5 hover:opacity-85 transition-opacity cursor-pointer text-left min-w-0"
              title={isEn ? 'Shop & Account' : 'Boutique & Compte'}
            >
              <div className="w-9 h-9 rounded-xl bg-white border border-neutral-200/90 flex items-center justify-center overflow-hidden p-0.5 shrink-0">
                <img
                  src="/waltr-logo.png"
                  alt="walter"
                  className="w-full h-full object-contain select-none"
                />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold tracking-tight text-neutral-950 truncate max-w-[120px] sm:max-w-[180px] leading-tight">
                  {activeShop?.name || t('storeDefaultName')}
                </span>
                <span className="text-[10px] text-neutral-400 flex items-center gap-1 leading-none mt-0.5">
                  <span>{t('organizedWith')}</span>
                  <WalterWordmark size="xs" />
                </span>
              </div>
            </button>

            {activeShop?.code && (
              <button
                type="button"
                onClick={handleCopyCode}
                className="hidden md:inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-mono border border-neutral-200/80 bg-neutral-50 hover:bg-neutral-100 text-neutral-700 transition-colors cursor-pointer"
                title={isEn ? 'Copy shop code' : 'Copier le code boutique'}
              >
                <span className="font-semibold tracking-wider text-neutral-900">
                  {activeShop.code}
                </span>
                {copiedCode ? (
                  <Check className="w-3 h-3 text-emerald-600" />
                ) : (
                  <Copy className="w-3 h-3 text-neutral-400" />
                )}
              </button>
            )}
          </div>

          {/* Center: Segmented Navigation (Desktop) */}
          <nav
            aria-label="Primary"
            className="hidden sm:inline-flex items-center p-1 rounded-xl bg-neutral-100/90 border border-neutral-200/60"
          >
            <button
              type="button"
              onClick={() => onTabChange('catalog')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'catalog'
                  ? 'bg-white text-neutral-950 shadow-2xs font-semibold'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>{isEn ? 'Catalog' : 'Catalogue'}</span>
              <span className="text-[10px] font-mono text-neutral-400">{articlesCount}</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('orders')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'orders'
                  ? 'bg-white text-neutral-950 shadow-2xs font-semibold'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{isEn ? 'Orders' : 'Commandes'}</span>
              {newOrdersCount > 0 ? (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-orange-500 text-white">
                  {newOrdersCount}
                </span>
              ) : (
                <span className="text-[10px] font-mono text-neutral-400">{ordersCount}</span>
              )}
            </button>
          </nav>

          {/* Right: Utilities + Primary CTA */}
          <div className="flex items-center gap-1">
            <div className="inline-flex items-center p-0.5 rounded-lg border border-neutral-200/80 bg-neutral-100/70 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => onLanguageChange('fr')}
                className={`px-1.5 py-0.5 rounded-md font-semibold transition-all cursor-pointer ${
                  lang === 'fr'
                    ? 'bg-white text-neutral-950 shadow-2xs'
                    : 'text-neutral-400 hover:text-neutral-800'
                }`}
              >
                FR
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('en')}
                className={`px-1.5 py-0.5 rounded-md font-semibold transition-all cursor-pointer ${
                  lang === 'en'
                    ? 'bg-white text-neutral-950 shadow-2xs'
                    : 'text-neutral-400 hover:text-neutral-800'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenOnboarding}
              className="p-2 text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
              title={t('guide')}
            >
              <Sparkles className="w-4 h-4 text-orange-500" />
            </button>

            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="p-2 text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
              title={t('refresh')}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-neutral-900' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onOpenShopModal}
              className="p-2 text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
              title={isEn ? 'Shop & Account' : 'Boutique & Compte'}
            >
              <Settings className="w-4 h-4" />
            </button>

            {activeTab === 'catalog' && (
              <button
                type="button"
                onClick={onOpenAddModal}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-neutral-950 hover:bg-neutral-800 text-white rounded-lg text-xs font-semibold transition-all cursor-pointer ml-1"
              >
                <Camera className="w-3.5 h-3.5 text-orange-400" />
                <span>{t('snapFirstBtn')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Segmented Navigation */}
        <div className="sm:hidden pb-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onTabChange('catalog')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
              activeTab === 'catalog'
                ? 'bg-neutral-950 text-white border-neutral-950'
                : 'bg-white text-neutral-600 border-neutral-200'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>{isEn ? 'Catalog' : 'Catalogue'}</span>
            <span className="opacity-70 text-[10px] font-mono">{articlesCount}</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('orders')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-neutral-950 text-white border-neutral-950'
                : 'bg-white text-neutral-600 border-neutral-200'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{isEn ? 'Orders' : 'Commandes'}</span>
            {newOrdersCount > 0 ? (
              <span className="px-1.5 rounded-full text-[10px] font-mono bg-orange-500 text-white">
                {newOrdersCount}
              </span>
            ) : (
              <span className="opacity-70 text-[10px] font-mono">{ordersCount}</span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
