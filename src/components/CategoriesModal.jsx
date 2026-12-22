import React, { useState } from 'react';
import { Check, Edit3, FolderPlus, Trash2, X } from 'lucide-react';

export default function CategoriesModal({
  isOpen,
  onClose,
  categories = [],
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  lang = 'fr',
}) {
  const isEn = lang === 'en';
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newName.trim() || busy) return;
    setBusy(true);
    try {
      await onCreateCategory(newName.trim());
      setNewName('');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (id) => {
    if (!editingName.trim() || busy) return;
    setBusy(true);
    try {
      await onUpdateCategory(id, editingName.trim());
      setEditingId(null);
      setEditingName('');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    if (busy) return;
    setBusy(true);
    try {
      await onDeleteCategory(id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-neutral-900/40 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-neutral-200/90 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-neutral-950 tracking-tight">
              {isEn ? 'Categories' : 'Catégories du catalogue'}
            </h2>
            <p className="text-xs text-neutral-400">
              {isEn
                ? 'Used in WhatsApp menus (max 10 per list)'
                : 'Affichées dans le menu WhatsApp de votre boutique'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-neutral-400 hover:text-neutral-900 rounded-lg hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <form onSubmit={handleAdd} className="flex items-center gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={isEn ? 'New category (e.g. Dresses)' : 'Nouvelle catégorie (ex. Robes)'}
              className="flex-1 px-3 py-2 text-sm rounded-xl border border-neutral-200 focus:border-neutral-950 outline-hidden"
            />
            <button
              type="submit"
              disabled={busy || !newName.trim()}
              className="px-3.5 py-2 bg-neutral-950 hover:bg-neutral-800 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <FolderPlus className="w-3.5 h-3.5 text-orange-400" />
              <span>{isEn ? 'Add' : 'Ajouter'}</span>
            </button>
          </form>

          {categories.length === 0 ? (
            <p className="text-xs text-neutral-400 text-center py-6">
              {isEn
                ? 'No categories yet. Add one above.'
                : 'Aucune catégorie pour le moment.'}
            </p>
          ) : (
            <ul className="divide-y divide-neutral-100 border border-neutral-200/70 rounded-xl overflow-hidden">
              {categories.map((cat) => (
                <li
                  key={cat.id}
                  className="px-3.5 py-2.5 bg-white flex items-center justify-between gap-2"
                >
                  {editingId === cat.id ? (
                    <div className="flex-1 flex items-center gap-2">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        className="flex-1 px-2.5 py-1 text-sm rounded-lg border border-neutral-300 focus:border-neutral-950 outline-hidden"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(cat.id)}
                        className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-1.5 text-neutral-400 hover:bg-neutral-100 rounded-lg cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="text-sm font-medium text-neutral-900 truncate">
                        {cat.name}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(cat.id);
                            setEditingName(cat.name);
                          }}
                          className="p-1.5 text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg cursor-pointer"
                          title={isEn ? 'Rename' : 'Renommer'}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(cat.id)}
                          className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                          title={isEn ? 'Delete' : 'Supprimer'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

