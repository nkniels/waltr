import React from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  Package,
  Phone,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { formatDateTime, formatPrice } from '../utils/formatters';

const STATUS_META = {
  nouvelle: {
    fr: 'Nouvelle',
    en: 'New',
    badge: 'bg-orange-50 text-orange-800 border-orange-200',
    dot: 'bg-orange-500',
  },
  confirmée: {
    fr: 'Confirmée',
    en: 'Confirmed',
    badge: 'bg-sky-50 text-sky-800 border-sky-200',
    dot: 'bg-sky-500',
  },
  payée: {
    fr: 'Payée',
    en: 'Paid',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  livrée: {
    fr: 'Livrée',
    en: 'Delivered',
    badge: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    dot: 'bg-neutral-500',
  },
};

const FILTER_OPTIONS = ['all', 'nouvelle', 'confirmée', 'payée', 'livrée'];

export default function OrdersView({
  orders = [],
  loading = false,
  statusFilter = 'all',
  onStatusFilterChange,
  onUpdateStatus,
  updatingOrderId = null,
  currency = 'FCFA',
  lang = 'fr',
}) {
  const isEn = lang === 'en';

  return (
    <div className="space-y-4">
      {/* Status Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {FILTER_OPTIONS.map((status) => {
          const active = statusFilter === status;
          const label =
            status === 'all'
              ? isEn
                ? 'All orders'
                : 'Toutes'
              : STATUS_META[status]?.[isEn ? 'en' : 'fr'] || status;

          return (
            <button
              key={status}
              type="button"
              onClick={() => onStatusFilterChange(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? 'bg-neutral-950 text-white border-neutral-950'
                  : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Loading State */}
      {loading && orders.length === 0 ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="bg-white rounded-xl border border-neutral-200/70 p-4 animate-pulse space-y-3"
            >
              <div className="h-4 w-1/3 bg-neutral-100 rounded" />
              <div className="h-3 w-1/2 bg-neutral-100 rounded" />
            </div>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-neutral-200/80 p-10 text-center space-y-2">
          <div className="w-11 h-11 rounded-full bg-neutral-100 text-neutral-400 flex items-center justify-center mx-auto">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-semibold text-neutral-900">
            {isEn ? 'No orders yet' : 'Aucune commande pour le moment'}
          </h3>
          <p className="text-xs text-neutral-500 max-w-xs mx-auto">
            {isEn
              ? 'Orders placed by customers on WhatsApp will appear here.'
              : 'Les commandes passées par vos clients sur WhatsApp apparaîtront ici.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const meta = STATUS_META[order.status] || {
              fr: order.status || 'nouvelle',
              en: order.status || 'new',
              badge: 'bg-neutral-100 text-neutral-700 border-neutral-200',
              dot: 'bg-neutral-400',
            };
            const isUpdating = updatingOrderId === order.id;
            const customerName = order.customers?.name || (isEn ? 'Customer' : 'Client WhatsApp');
            const customerWa = order.customers?.wa_id;

            return (
              <article
                key={order.id}
                className="bg-white rounded-xl border border-neutral-200/80 p-4 sm:p-5 space-y-3.5"
              >
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-neutral-400">
                        #{String(order.id).slice(0, 8)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${meta.badge}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                        {meta[isEn ? 'en' : 'fr']}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-600">
                      <span className="font-semibold text-neutral-950">{customerName}</span>
                      {customerWa && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-neutral-500">
                          <Phone className="w-3 h-3" />
                          {customerWa}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[11px] text-neutral-400">
                        <Clock className="w-3 h-3" />
                        {formatDateTime(order.created_at, lang)}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-base font-bold text-neutral-950">
                      {formatPrice(order.total, currency)}
                    </div>
                  </div>
                </div>

                {/* Items */}
                {order.order_items?.length > 0 && (
                  <div className="bg-neutral-50 rounded-xl p-3 space-y-1.5 text-xs">
                    {order.order_items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-neutral-700"
                      >
                        <span className="truncate">
                          <span className="font-mono font-semibold text-neutral-950">
                            {item.qty}×
                          </span>{' '}
                          {item.name_snapshot}
                        </span>
                        <span className="font-mono text-neutral-600 shrink-0">
                          {formatPrice(item.unit_price * item.qty, currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Address / Note */}
                {(order.address || order.note) && (
                  <div className="text-xs text-neutral-600 space-y-1">
                    {order.address && (
                      <div className="flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" />
                        <span>{order.address}</span>
                      </div>
                    )}
                    {order.note && (
                      <div className="flex items-start gap-1.5 text-neutral-500">
                        <Package className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" />
                        <span>{order.note}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Status Action Buttons */}
                <div className="pt-2 border-t border-neutral-100 flex flex-wrap items-center gap-2">
                  {order.status !== 'confirmée' && (
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => onUpdateStatus(order.id, 'confirmée')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-neutral-200 hover:border-sky-300 hover:bg-sky-50 text-neutral-700 hover:text-sky-800 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Confirm' : 'Confirmer'}</span>
                    </button>
                  )}

                  {order.status !== 'payée' && (
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => onUpdateStatus(order.id, 'payée')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-neutral-200 hover:border-emerald-300 hover:bg-emerald-50 text-neutral-700 hover:text-emerald-800 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Mark paid' : 'Payée'}</span>
                    </button>
                  )}

                  {order.status !== 'livrée' && (
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => onUpdateStatus(order.id, 'livrée')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-neutral-200 hover:border-neutral-950 hover:bg-neutral-950 text-neutral-700 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Delivered' : 'Livrée'}</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

