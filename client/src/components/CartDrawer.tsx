import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import type { Product } from "../types/shop.ts";
import { formatINR } from "../utils/currency.ts";
import { ProductImage } from "./ProductImage.tsx";

export interface CartItem {
  product: Product;
  quantity: number;
}

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemove: (productId: string) => void;
  onClear: () => void;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemove,
  onClear,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const mrpTotal = items.reduce(
    (sum, item) => sum + (item.product.originalPrice ?? item.product.price) * item.quantity,
    0
  );
  const savings = Math.max(0, mrpTotal - subtotal);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-slate-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-bold text-white">
              Your Cart ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="btn-3d btn-3d-slate rounded-lg p-1.5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="panel-3d rounded-2xl p-8 text-center">
              <ShoppingBag className="mx-auto h-10 w-10 text-slate-500" />
              <p className="mt-3 text-sm font-semibold text-slate-200">Your cart is empty</p>
              <p className="mt-1 text-xs text-slate-400">
                Add TVs, cameras, speakers, or phones to see instant ₹ savings.
              </p>
            </div>
          ) : (
            items.map(({ product, quantity }) => (
              <div
                key={product.id}
                className="panel-3d flex items-center gap-3 rounded-2xl p-3.5"
              >
                <div className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5">
                  <ProductImage product={product} className="h-full w-full object-contain" />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-white">{product.name}</p>
                  <p className="text-[11px] text-slate-400">{product.brand}</p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-sm font-bold text-amber-300">
                      {formatINR(product.price * quantity)}
                    </span>
                    {product.originalPrice && product.originalPrice > product.price && (
                      <span className="text-[11px] text-slate-500 line-through">
                        {formatINR(product.originalPrice * quantity)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <button
                    type="button"
                    onClick={() => onRemove(product.id)}
                    aria-label={`Remove ${product.name}`}
                    className="text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(product.id, -1)}
                      className="btn-3d btn-3d-slate rounded-md p-1"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-5 text-center text-xs font-bold text-white">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(product.id, 1)}
                      className="btn-3d btn-3d-slate rounded-md p-1"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="space-y-3 border-t border-slate-800 bg-slate-900/90 p-5">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Total MRP</span>
                <span>{formatINR(mrpTotal)}</span>
              </div>
              {savings > 0 && (
                <div className="flex justify-between font-medium text-emerald-400">
                  <span>You Save</span>
                  <span>-{formatINR(savings)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-800 pt-2 text-base font-bold text-white">
                <span>Order Total</span>
                <span className="text-amber-300">{formatINR(subtotal)}</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClear}
                className="btn-3d btn-3d-slate rounded-xl px-4 py-2.5 text-xs font-semibold"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => {
                  onClear();
                  onClose();
                }}
                className="btn-3d btn-3d-amber flex-1 rounded-xl px-4 py-2.5 text-xs font-bold"
              >
                Place Demo Order ({formatINR(subtotal)})
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
