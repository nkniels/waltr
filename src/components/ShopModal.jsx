import React, { useState, useEffect } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  LogOut,
  Plus,
  Store,
  X,
  AlertCircle,
} from 'lucide-react';
import { getWhatsAppShopLink } from '../api';

export default function ShopModal({
  isOpen,
  onClose,
  shops = [],
  activeShop,
  userEmail,
  onSelectShop,
  onCreateShop,
  onUpdateShop,
  onSignOut,
  forceCreate = false,
  lang = 'fr',
}) {
  const isEn = lang === 'en';
  const [tab, setTab] = useState(forceCreate || !activeShop ? 'create' : 'current');
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('FCFA');
  const [contactPhone, setContactPhone] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);

  useEffect(() => {
    if (forceCreate || !activeShop) {
      setTab('create');
      setName('');
      setCurrency('FCFA');
      setContactPhone('');
    } else {
      setTab('current');
      setName(activeShop.name || '');
      setCurrency(activeShop.currency || 'FCFA');
      setContactPhone(activeShop.whatsapp_alert_phone || '');
    }
    setError(null);
  }, [activeShop, forceCreate, isOpen]);

  if (!isOpen && !forceCreate) return null;

  const waLink = activeShop
    ? getWhatsAppShopLink(activeShop.code, activeShop.whatsapp_alert_phone)
    : null;

  const handleCopy = (value, key) => {
    if (!value) return;
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      if (tab === 'create') {
        await onCreateShop({ name, currency, whatsapp_alert_phone: contactPhone });
        if (!forceCreate) onClose();
      } else if (activeShop) {
        await onUpdateShop(activeShop.id, {
          name,
          currency,
          whatsapp_alert_phone: contactPhone,
        });
        onClose();
      }
    } catch (err) {
      setError(err.message || (isEn ? 'Failed to save shop.' : 'Erreur lors de la sauvegarde.'));
    } finally {
      setIsSaving(false);
    }
  };

  const content = (
    <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-neutral-200/90 shadow-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-neutral-100 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-neutral-950 text-white flex items-center justify-center">
            <Store className="w-4 h-4 text-orange-400" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-neutral-950 tracking-tight">
              {forceCreate
                ? isEn
                  ? 'Create your first shop'
                  : 'Créez votre première boutique'
                : isEn
                  ? 'Shop & Account'
                  : 'Boutique & Compte'}
            </h2>
            <p className="text-[11px] text-neutral-400 truncate max-w-[230px]">
              {userEmail}
            </p>
          </div>
        </div>
        {!forceCreate && (
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-neutral-400 hover:text-neutral-900 rounded-lg hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
        {!forceCreate && activeShop && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTab('current');
                setName(activeShop.name || '');
                setCurrency(activeShop.currency || 'FCFA');
                setContactPhone(activeShop.whatsapp_alert_phone || '');
              }}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                tab === 'current'
                  ? 'bg-neutral-950 text-white border-neutral-950'
                  : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300'
              }`}
            >
              {isEn ? 'Current shop' : 'Boutique active'}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('create');
                setName('');
                setCurrency('FCFA');
                setContactPhone('');
              }}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                tab === 'create'
                  ? 'bg-neutral-950 text-white border-neutral-950'
                  : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isEn ? 'New shop' : 'Nouvelle boutique'}</span>
            </button>
          </div>
        )}

        {tab === 'current' && activeShop && (
          <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/80 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-500 font-medium">
                {isEn ? 'Shop code' : 'Code boutique'}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(activeShop.code, 'code')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-neutral-200 font-mono font-bold text-neutral-950 hover:border-neutral-400 cursor-pointer"
              >
                <span>{activeShop.code}</span>
                {copiedKey === 'code' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-neutral-400" />
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-500 font-medium">
                {isEn ? 'WhatsApp link' : 'Lien WhatsApp'}
              </span>
              {waLink ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(waLink, 'link')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-neutral-200 font-medium text-neutral-800 hover:border-neutral-400 cursor-pointer"
                  >
                    {copiedKey === 'link' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{isEn ? 'Copied' : 'Copié'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-neutral-400" />
                        <span>{isEn ? 'Copy link' : 'Copier le lien'}</span>
                      </>
                    )}
                  </button>
                  <a
                    href={waLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-600 hover:text-neutral-950"
                    title="Ouvrir WhatsApp"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              ) : (
                <span className="text-[11px] text-neutral-400 italic">
                  {isEn
                    ? 'Add phone or VITE_WA_NUMBER'
                    : 'Ajoutez un numéro pour générer le lien'}
                </span>
              )}
            </div>
          </div>
        )}

        {!forceCreate && shops.length > 1 && tab === 'current' && (
          <div>
            <label className="block text-xs font-semibold text-neutral-900 mb-1.5">
              {isEn ? 'Switch shop' : 'Changer de boutique'}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {shops.map((shop) => (
                <button
                  key={shop.id}
                  type="button"
                  onClick={() => onSelectShop(shop.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                    shop.id === activeShop?.id
                      ? 'bg-neutral-950 text-white border-neutral-950'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  {shop.name} ({shop.code})
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-neutral-900 mb-1">
              {isEn ? 'Shop name' : 'Nom de la boutique'}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isEn ? 'e.g. Boutique Mariama' : 'ex. Boutique Mariama'}
              className="w-full px-3 py-2 text-sm rounded-xl border border-neutral-200 bg-white focus:border-neutral-950 outline-hidden"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-900 mb-1">
                {isEn ? 'Currency' : 'Devise'}
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-neutral-200 bg-white focus:border-neutral-950 outline-hidden"
              >
                <option value="FCFA">FCFA</option>
                <option value="XOF">XOF</option>
                <option value="EUR">EUR</option>
                <option value="USD">USD</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-900 mb-1">
                {isEn ? 'Contact phone' : 'Téléphone vendeur'}
              </label>
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+225 07 00 00 00"
                className="w-full px-3 py-2 text-sm rounded-xl border border-neutral-200 bg-white focus:border-neutral-950 outline-hidden"
              />
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full py-2.5 px-4 bg-neutral-950 hover:bg-neutral-800 text-white rounded-xl text-sm font-semibold transition-all cursor-pointer disabled:opacity-50"
          >
            {isSaving
              ? isEn
                ? 'Saving...'
                : 'Enregistrement...'
              : tab === 'create'
                ? isEn
                  ? 'Create shop'
                  : 'Créer la boutique'
                : isEn
                  ? 'Save changes'
                  : 'Enregistrer les modifications'}
          </button>
        </form>

        <div className="pt-2 border-t border-neutral-100">
          <button
            type="button"
            onClick={onSignOut}
            className="w-full py-2 px-3 rounded-xl text-xs font-medium text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isEn ? 'Sign out' : 'Se déconnecter'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  if (forceCreate) {
    return (
      <div className="min-h-screen bg-[#fafafa] flex items-center justify-center p-4">
        {content}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-neutral-900/40 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full sm:max-w-md">{content}</div>
    </div>
  );
}

