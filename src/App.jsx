import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Camera, AlertCircle, RefreshCw, Search, X, FolderOpen } from 'lucide-react';
import { walterApi } from './api';
import Header from './components/Header';
import ArticleCard from './components/ArticleCard';
import ArticleFormModal from './components/ArticleFormModal';
import DeleteConfirmModal from './components/DeleteConfirmModal';
import AuthScreen from './components/AuthScreen';
import ShopModal from './components/ShopModal';
import CategoriesModal from './components/CategoriesModal';
import OrdersView from './components/OrdersView';
import EmptyState from './components/EmptyState';
import Toast from './components/Toast';
import OnboardingModal from './components/OnboardingModal';
import { TRANSLATIONS, getInitialLanguage, saveLanguage } from './i18n';

export default function App() {
  const [lang, setLang] = useState(() => getInitialLanguage());
  const isEn = lang === 'en';

  const handleLanguageChange = (newLang) => {
    setLang(newLang);
    saveLanguage(newLang);
  };

  const t = useCallback(
    (key, params = {}) => {
      let str = TRANSLATIONS[lang]?.[key] || TRANSLATIONS['fr']?.[key] || key;
      Object.entries(params).forEach(([k, v]) => {
        str = str.replace(`{${k}}`, v);
      });
      return str;
    },
    [lang]
  );

  // Auth & Shop State
  const [authLoading, setAuthLoading] = useState(true);
  const [session, setSession] = useState(null);
  const [shops, setShops] = useState([]);
  const [activeShopId, setActiveShopId] = useState(() => walterApi.getSavedActiveShopId());
  const [shopsLoaded, setShopsLoaded] = useState(false);

  // Navigation & Filters
  const [activeTab, setActiveTab] = useState('catalog'); // 'catalog' | 'orders'
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'in_stock' | 'out_of_stock'
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');

  // Data State
  const [articles, setArticles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  // Modals State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingArticle, setDeletingArticle] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isShopModalOpen, setIsShopModalOpen] = useState(false);
  const [isCategoriesModalOpen, setIsCategoriesModalOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  const activeShop = useMemo(
    () => shops.find((s) => s.id === activeShopId) || shops[0] || null,
    [shops, activeShopId]
  );

  // Bootstrap Supabase Auth session
  useEffect(() => {
    let mounted = true;
    walterApi
      .getSession()
      .then((sess) => {
        if (!mounted) return;
        setSession(sess);
        setAuthLoading(false);
      })
      .catch(() => {
        if (mounted) setAuthLoading(false);
      });

    const { data: sub } = walterApi.onAuthStateChange((newSession) => {
      setSession(newSession);
      if (!newSession) {
        setShops([]);
        setArticles([]);
        setCategories([]);
        setOrders([]);
        setShopsLoaded(false);
      }
    });

    return () => {
      mounted = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);

  // Load seller's shops after login
  const loadShops = useCallback(async () => {
    if (!session) return;
    try {
      const list = await walterApi.getShops();
      setShops(list);
      const savedId = walterApi.getSavedActiveShopId();
      const validSaved = list.find((s) => s.id === savedId);
      const nextId = validSaved?.id || list[0]?.id || null;
      setActiveShopId(nextId);
      if (nextId) walterApi.setSavedActiveShopId(nextId);
      setShopsLoaded(true);
    } catch (err) {
      console.error('Load shops error:', err);
      setShopsLoaded(true);
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      loadShops();
    }
  }, [session, loadShops]);

  // Fetch products & categories for active shop
  const fetchCatalog = useCallback(
    async (query = searchQuery) => {
      if (!activeShop?.id) return;
      setLoading(true);
      setErrorMessage(null);
      try {
        const [productsData, categoriesData] = await Promise.all([
          walterApi.getProducts(activeShop.id, query),
          walterApi.getCategories(activeShop.id),
        ]);
        setArticles(productsData);
        setCategories(categoriesData);
      } catch (err) {
        console.error('Fetch catalog error:', err);
        setErrorMessage(
          err.message ||
            (isEn ? 'Failed to load catalog.' : 'Erreur lors du chargement du catalogue.')
        );
      } finally {
        setLoading(false);
      }
    },
    [activeShop?.id, searchQuery, isEn]
  );

  const fetchOrders = useCallback(async () => {
    if (!activeShop?.id) return;
    setOrdersLoading(true);
    try {
      const data = await walterApi.getOrders(activeShop.id, orderStatusFilter);
      setOrders(data);
    } catch (err) {
      console.error('Fetch orders error:', err);
      showToast(
        err.message || (isEn ? 'Failed to load orders.' : 'Erreur chargement commandes.'),
        'error'
      );
    } finally {
      setOrdersLoading(false);
    }
  }, [activeShop?.id, orderStatusFilter, isEn]);

  useEffect(() => {
    if (!activeShop?.id) return;
    const timer = setTimeout(() => {
      fetchCatalog(searchQuery);
    }, 180);
    return () => clearTimeout(timer);
  }, [activeShop?.id, searchQuery, fetchCatalog]);

  useEffect(() => {
    if (activeShop?.id) {
      fetchOrders();
    }
  }, [activeShop?.id, orderStatusFilter, fetchOrders]);

  // Auth handlers
  const handleSignIn = async (email, password) => {
    await walterApi.signIn(email, password);
    showToast(isEn ? 'Signed in!' : 'Connexion réussie !');
  };

  const handleSignUp = async (email, password) => {
    return walterApi.signUp(email, password);
  };

  const handleSignOut = async () => {
    await walterApi.signOut();
    setIsShopModalOpen(false);
    showToast(t('logoutSuccess'), 'info');
  };

  // Shop handlers
  const handleSelectShop = (shopId) => {
    setActiveShopId(shopId);
    walterApi.setSavedActiveShopId(shopId);
    setSelectedCategoryId('all');
    setIsShopModalOpen(false);
  };

  const handleCreateShop = async (payload) => {
    const created = await walterApi.createShop(payload);
    setShops((prev) => [...prev, created]);
    setActiveShopId(created.id);
    showToast(
      isEn ? `Shop "${created.name}" created!` : `Boutique "${created.name}" créée !`
    );
  };

  const handleUpdateShop = async (shopId, payload) => {
    const updated = await walterApi.updateShop(shopId, payload);
    setShops((prev) => prev.map((s) => (s.id === shopId ? updated : s)));
    showToast(isEn ? 'Shop updated!' : 'Boutique mise à jour !');
  };

  // Product handlers
  const handleSaveArticle = async (productData) => {
    if (!activeShop?.id) return;
    setIsSubmitting(true);
    try {
      if (editingArticle) {
        const updated = await walterApi.updateProduct(
          activeShop.id,
          editingArticle.id,
          productData
        );
        setArticles((prev) =>
          prev.map((item) => (item.id === editingArticle.id ? updated : item))
        );
        showToast(t('articleUpdated', { nom: updated.name }));
      } else {
        const created = await walterApi.createProduct(activeShop.id, productData);
        setArticles((prev) => [created, ...prev]);
        showToast(t('articleAdded', { nom: created.name }));
      }
      setIsFormOpen(false);
      setEditingArticle(null);
    } catch (err) {
      console.error('Save product failed:', err);
      showToast(
        err.message || (isEn ? 'Error saving product.' : "Erreur lors de l'enregistrement."),
        'error'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteArticle = async (id) => {
    setIsDeleting(true);
    try {
      await walterApi.deleteProduct(id);
      setArticles((prev) => prev.filter((item) => item.id !== id));
      showToast(t('articleDeleted'));
      setDeletingArticle(null);
    } catch (err) {
      console.error('Delete product failed:', err);
      showToast(
        err.message || (isEn ? 'Error deleting product.' : 'Erreur lors de la suppression.'),
        'error'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  // Category handlers
  const handleCreateCategory = async (name) => {
    if (!activeShop?.id) return;
    const created = await walterApi.createCategory(
      activeShop.id,
      name,
      categories.length
    );
    setCategories((prev) => [...prev, created]);
    showToast(isEn ? 'Category added!' : 'Catégorie ajoutée !');
  };

  const handleUpdateCategory = async (categoryId, name) => {
    const updated = await walterApi.updateCategory(categoryId, name);
    setCategories((prev) => prev.map((c) => (c.id === categoryId ? updated : c)));
    fetchCatalog(searchQuery);
  };

  const handleDeleteCategory = async (categoryId) => {
    await walterApi.deleteCategory(categoryId);
    setCategories((prev) => prev.filter((c) => c.id !== categoryId));
    if (selectedCategoryId === categoryId) setSelectedCategoryId('all');
    fetchCatalog(searchQuery);
  };

  // Order handler
  const handleUpdateOrderStatus = async (orderId, status) => {
    setUpdatingOrderId(orderId);
    try {
      const updated = await walterApi.updateOrderStatus(orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      showToast(isEn ? 'Order status updated!' : 'Statut de commande mis à jour !');
    } catch (err) {
      showToast(err.message || 'Erreur mise à jour statut.', 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Filtered products
  const filteredArticles = useMemo(() => {
    return articles.filter((item) => {
      if (filterStatus === 'in_stock' && item.stock <= 0) return false;
      if (filterStatus === 'out_of_stock' && item.stock !== 0) return false;
      if (selectedCategoryId !== 'all' && item.category_id !== selectedCategoryId) {
        return false;
      }
      return true;
    });
  }, [articles, filterStatus, selectedCategoryId]);

  const newOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'nouvelle').length,
    [orders]
  );

  // Loading auth screen
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#fafafa] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-neutral-300 border-t-neutral-950 rounded-full animate-spin" />
      </div>
    );
  }

  // Unauthenticated -> Sign-In / Sign-Up screen
  if (!session) {
    return (
      <>
        <AuthScreen onSignIn={handleSignIn} onSignUp={handleSignUp} lang={lang} />
        {toast && (
          <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
        )}
      </>
    );
  }

  // Authenticated but no shop yet -> Create first shop
  if (shopsLoaded && shops.length === 0) {
    return (
      <>
        <ShopModal
          isOpen={true}
          forceCreate={true}
          userEmail={session.user?.email}
          onCreateShop={handleCreateShop}
          onSignOut={handleSignOut}
          lang={lang}
        />
        {toast && (
          <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#fafafa] text-neutral-900 flex flex-col font-sans pb-24 sm:pb-12">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        articlesCount={articles.length}
        ordersCount={orders.length}
        newOrdersCount={newOrdersCount}
        onOpenAddModal={() => {
          setEditingArticle(null);
          setIsFormOpen(true);
        }}
        onOpenShopModal={() => setIsShopModalOpen(true)}
        onOpenOnboarding={() => setIsOnboardingOpen(true)}
        activeShop={activeShop}
        onRefresh={() => (activeTab === 'catalog' ? fetchCatalog(searchQuery) : fetchOrders())}
        loading={activeTab === 'catalog' ? loading : ordersLoading}
        lang={lang}
        onLanguageChange={handleLanguageChange}
      />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 pt-5">
        {activeTab === 'orders' ? (
          <OrdersView
            orders={orders}
            loading={ordersLoading}
            statusFilter={orderStatusFilter}
            onStatusFilterChange={setOrderStatusFilter}
            onUpdateStatus={handleUpdateOrderStatus}
            updatingOrderId={updatingOrderId}
            currency={activeShop?.currency || 'FCFA'}
            lang={lang}
          />
        ) : (
          <>
            {/* Compact Catalog Toolbar */}
            <div className="mb-4 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                {/* Search */}
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('searchPlaceholder')}
                    className="w-full pl-8 pr-7 py-2 text-xs bg-white border border-neutral-200/90 rounded-xl placeholder:text-neutral-400 focus:outline-hidden focus:border-neutral-950 transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 p-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Stock Filter + Manage Categories */}
                <div className="flex items-center justify-between sm:justify-end gap-2">
                  <div className="inline-flex items-center p-0.5 rounded-xl bg-neutral-100 border border-neutral-200/60 text-xs">
                    {[
                      { id: 'all', label: t('all'), count: articles.length },
                      {
                        id: 'in_stock',
                        label: t('inStock'),
                        count: articles.filter((a) => a.stock > 0).length,
                      },
                      {
                        id: 'out_of_stock',
                        label: t('outOfStock'),
                        count: articles.filter((a) => a.stock === 0).length,
                      },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFilterStatus(f.id)}
                        className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer whitespace-nowrap ${
                          filterStatus === f.id
                            ? 'bg-white text-neutral-950 shadow-2xs font-semibold'
                            : 'text-neutral-500 hover:text-neutral-900'
                        }`}
                      >
                        {f.label}{' '}
                        <span className="text-[10px] font-mono text-neutral-400 ml-0.5">
                          {f.count}
                        </span>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsCategoriesModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-neutral-700 hover:text-neutral-950 bg-white border border-neutral-200/90 hover:border-neutral-300 transition-colors cursor-pointer shrink-0"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-orange-500" />
                    <span>{isEn ? 'Categories' : 'Catégories'}</span>
                  </button>
                </div>
              </div>

              {/* Category Filter Pills */}
              {categories.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId('all')}
                    className={`px-3 py-1 rounded-full text-xs font-medium border whitespace-nowrap transition-colors cursor-pointer ${
                      selectedCategoryId === 'all'
                        ? 'bg-neutral-900 text-white border-neutral-900'
                        : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300'
                    }`}
                  >
                    {isEn ? 'All categories' : 'Toutes'}
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategoryId(cat.id)}
                      className={`px-3 py-1 rounded-full text-xs font-medium border whitespace-nowrap transition-colors cursor-pointer ${
                        selectedCategoryId === cat.id
                          ? 'bg-neutral-900 text-white border-neutral-900'
                          : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {errorMessage && (
              <div className="mb-5 p-4 rounded-xl bg-white border border-rose-200 text-rose-700 flex items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-2.5 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => fetchCatalog(searchQuery)}
                  className="px-3 py-1.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{t('retry')}</span>
                </button>
              </div>
            )}

            {loading && articles.length === 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="bg-white rounded-xl border border-neutral-200/60 p-5 animate-pulse space-y-4"
                  >
                    <div className="h-3 w-1/4 bg-neutral-100 rounded" />
                    <div className="flex items-center gap-3.5">
                      <div className="w-16 h-16 rounded-xl bg-neutral-100" />
                      <div className="space-y-2 flex-1">
                        <div className="h-4 bg-neutral-100 rounded w-3/4" />
                        <div className="h-4 bg-neutral-100 rounded w-1/2" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredArticles.length === 0 ? (
              <EmptyState
                hasSearch={Boolean(searchQuery || filterStatus !== 'all' || selectedCategoryId !== 'all')}
                searchQuery={searchQuery}
                onAddClick={() => {
                  setEditingArticle(null);
                  setIsFormOpen(true);
                }}
                onClearSearch={() => {
                  setSearchQuery('');
                  setFilterStatus('all');
                  setSelectedCategoryId('all');
                }}
                lang={lang}
              />
            ) : (
              <div>
                <div className="flex items-center justify-between mb-3 text-xs text-neutral-500">
                  <span>
                    {searchQuery ? `${t('searchTitle')} « ${searchQuery} »` : t('catalogTitle')}
                  </span>
                  <span className="font-mono text-[11px] bg-neutral-100 px-2 py-0.5 rounded text-neutral-600">
                    {filteredArticles.length}{' '}
                    {filteredArticles.length > 1 ? 'articles' : 'article'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredArticles.map((article) => (
                    <ArticleCard
                      key={article.id}
                      article={article}
                      currency={activeShop?.currency || 'FCFA'}
                      onEdit={(item) => {
                        setEditingArticle(item);
                        setIsFormOpen(true);
                      }}
                      onDelete={setDeletingArticle}
                      lang={lang}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Mobile Floating Action Button (Catalog only) */}
      {activeTab === 'catalog' && (
        <div className="sm:hidden fixed bottom-5 right-5 z-20">
          <button
            type="button"
            onClick={() => {
              setEditingArticle(null);
              setIsFormOpen(true);
            }}
            className="h-12 px-5 bg-neutral-950 hover:bg-neutral-800 text-white rounded-full shadow-lg flex items-center gap-2 font-medium text-sm cursor-pointer"
          >
            <Camera className="w-4 h-4 text-orange-400" />
            <span>{t('snapFirstBtn')}</span>
          </button>
        </div>
      )}

      {/* Modals */}
      <ArticleFormModal
        isOpen={isFormOpen}
        onClose={() => {
          if (!isSubmitting) {
            setIsFormOpen(false);
            setEditingArticle(null);
          }
        }}
        onSubmit={handleSaveArticle}
        articleToEdit={editingArticle}
        categories={categories}
        currency={activeShop?.currency || 'FCFA'}
        isSubmitting={isSubmitting}
        lang={lang}
      />

      <DeleteConfirmModal
        isOpen={Boolean(deletingArticle)}
        onClose={() => !isDeleting && setDeletingArticle(null)}
        onConfirm={handleDeleteArticle}
        article={deletingArticle}
        currency={activeShop?.currency || 'FCFA'}
        isDeleting={isDeleting}
        lang={lang}
      />

      <ShopModal
        isOpen={isShopModalOpen}
        onClose={() => setIsShopModalOpen(false)}
        shops={shops}
        activeShop={activeShop}
        userEmail={session.user?.email}
        onSelectShop={handleSelectShop}
        onCreateShop={handleCreateShop}
        onUpdateShop={handleUpdateShop}
        onSignOut={handleSignOut}
        lang={lang}
      />

      <CategoriesModal
        isOpen={isCategoriesModalOpen}
        onClose={() => setIsCategoriesModalOpen(false)}
        categories={categories}
        onCreateCategory={handleCreateCategory}
        onUpdateCategory={handleUpdateCategory}
        onDeleteCategory={handleDeleteCategory}
        lang={lang}
      />

      <OnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        lang={lang}
      />

      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  );
}
