import { useEffect, useState } from "react";
import { Bell, BellRing, Clock, CreditCard, Flame, Percent, Sparkles, Tag } from "lucide-react";
import { formatINR } from "../utils/currency.ts";

interface UpcomingSaleEvent {
  id: string;
  title: string;
  subtitle: string;
  discountBadge: string;
  startsInLabel: string;
  category: string;
  accent: string;
  highlights: string[];
  startingPrice: number;
}

const UPCOMING_SALES: UpcomingSaleEvent[] = [
  {
    id: "sale-footwear-fashion",
    title: "Super Footwear & Fashion Fest",
    subtitle: "Running shoes, sneakers, formal oxfords, denim jeans, hoodies & ethnic kurtas",
    discountBadge: "UP TO 50% OFF",
    startsInLabel: "Starts Tomorrow · 12:00 AM",
    category: "Shoes",
    accent: "from-rose-600/30 via-amber-500/15 to-slate-950",
    highlights: ["Nike & Adidas from ₹3,499", "Levi's Denim Flat 35% Off", "Clarks & Woodland Boots"],
    startingPrice: 1899,
  },
  {
    id: "sale-tv-audio",
    title: "Big Screen 4K TV & Soundbar Days",
    subtitle: "Upgrade your living room with QLED, OLED evo TVs, Dolby Atmos soundbars & speakers",
    discountBadge: "UP TO 35% OFF",
    startsInLabel: "Starts in 2 Days · 10:00 AM",
    category: "Televisions",
    accent: "from-indigo-600/30 via-sky-500/15 to-slate-950",
    highlights: ["LG C4 OLED ₹40,000 Off", "JBL & Marshall Speakers", "Extra ₹5,000 Exchange Bonus"],
    startingPrice: 7999,
  },
  {
    id: "sale-creator-tech",
    title: "Creator Camera & Laptop Bonanza",
    subtitle: "Mirrorless cameras, 5.3K action cams, M4 MacBooks & RTX gaming laptops",
    discountBadge: "NO-COST EMI + 20% OFF",
    startsInLabel: "Starts This Weekend",
    category: "Cameras",
    accent: "from-emerald-600/30 via-teal-500/15 to-slate-950",
    highlights: ["Canon EOS R50 Kit Deal", "No-Cost EMI up to 12 Months", "Free 64GB SD Card Bundle"],
    startingPrice: 39990,
  },
  {
    id: "sale-home-travel",
    title: "Home Kitchen & Travel Flash Hour",
    subtitle: "Philips air fryers, Dyson cordless vacuums & American Tourister cabin luggage",
    discountBadge: "FLAT 40% OFF",
    startsInLabel: "Flash Deal · Friday 6:00 PM",
    category: "Home & Kitchen",
    accent: "from-amber-600/30 via-orange-500/15 to-slate-950",
    highlights: ["Cabin Trolley under ₹4,500", "Philips Air Fryer ₹7,999", "10% Bank Card Cashback"],
    startingPrice: 4299,
  },
];

const BANK_OFFERS = [
  {
    bank: "HDFC & ICICI Bank Cards",
    offer: "10% Instant Discount up to ₹5,000 on orders above ₹5,000",
    code: "SMART10",
  },
  {
    bank: "UPI & RuPay Express",
    offer: "Flat ₹500 Instant Cashback on Shoes, Clothing & Home Appliances",
    code: "UPI500",
  },
  {
    bank: "No-Cost EMI & Exchange",
    offer: "Up to 12 Months No-Cost EMI on 4K TVs, Cameras, Laptops & Smartphones",
    code: "ZEROEMI",
  },
];

interface SalesPageProps {
  onSelectCategory: (category: string) => void;
  onBrowseAll: () => void;
}

export function SalesPage({ onSelectCategory, onBrowseAll }: SalesPageProps) {
  const [notifiedIds, setNotifiedIds] = useState<string[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(2 * 86400 + 14 * 3600 + 38 * 60 + 45);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const days = Math.floor(secondsLeft / 86400);
  const hours = Math.floor((secondsLeft % 86400) / 3600);
  const mins = Math.floor((secondsLeft % 3600) / 60);
  const secs = secondsLeft % 60;

  const toggleNotify = (id: string) => {
    setNotifiedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-10">
      <section className="panel-3d overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-950/90 via-rose-950/70 to-amber-950/75 p-7 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-bold text-amber-300">
              <Flame className="h-3.5 w-3.5" />
              UPCOMING MEGA SALE · EARLY ACCESS DEALS
            </div>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Great Indian Savings Fest — Upcoming Sales &amp; Bank Offers
            </h1>
            <p className="mt-2 text-sm text-slate-200">
              Lock in upcoming festival drops across Shoes, Fashion &amp; Clothing, 4K Smart TVs,
              Cameras, Speakers, Home Appliances, and Smartphones.
            </p>
          </div>

          <div className="panel-3d rounded-2xl bg-slate-950/85 px-5 py-4 text-center">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              <Clock className="h-3.5 w-3.5" />
              Next Mega Sale Starts In
            </span>
            <div className="mt-2 flex items-center gap-2 font-mono text-2xl font-extrabold text-white">
              <span className="rounded-lg bg-slate-900 px-2.5 py-1">{String(days).padStart(2, "0")}d</span>
              <span>:</span>
              <span className="rounded-lg bg-slate-900 px-2.5 py-1">{String(hours).padStart(2, "0")}h</span>
              <span>:</span>
              <span className="rounded-lg bg-slate-900 px-2.5 py-1">{String(mins).padStart(2, "0")}m</span>
              <span>:</span>
              <span className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-amber-300">
                {String(secs).padStart(2, "0")}s
              </span>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-white">Upcoming Sale Events</h2>
            <p className="text-xs text-slate-400">
              Click Notify Me for alerts or preview eligible products now
            </p>
          </div>
          <button
            type="button"
            onClick={onBrowseAll}
            className="btn-3d btn-3d-primary rounded-xl px-4 py-2 text-xs font-bold"
          >
            Shop Current Deals
          </button>
        </div>

        <div className="mt-4 grid gap-5 md:grid-cols-2">
          {UPCOMING_SALES.map((sale) => {
            const notified = notifiedIds.includes(sale.id);
            return (
              <article
                key={sale.id}
                className={`card-3d flex flex-col justify-between rounded-2xl bg-gradient-to-br ${sale.accent} p-6`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-extrabold text-white">
                      {sale.discountBadge}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-slate-950/70 px-3 py-1 text-[11px] font-medium text-amber-300">
                      <Sparkles className="h-3 w-3" />
                      {sale.startsInLabel}
                    </span>
                  </div>

                  <h3 className="mt-4 text-xl font-extrabold text-white">{sale.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{sale.subtitle}</p>

                  <ul className="mt-4 space-y-1.5 text-xs text-slate-200">
                    {sale.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2">
                        <Tag className="h-3.5 w-3.5 text-emerald-400" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                  <div>
                    <span className="block text-[10px] uppercase text-slate-400">Starting From</span>
                    <span className="text-lg font-extrabold text-amber-300">
                      {formatINR(sale.startingPrice)}
                    </span>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => toggleNotify(sale.id)}
                      className={`btn-3d inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
                        notified ? "btn-3d-emerald" : "btn-3d-slate"
                      }`}
                    >
                      {notified ? (
                        <>
                          <BellRing className="h-3.5 w-3.5" /> Notified
                        </>
                      ) : (
                        <>
                          <Bell className="h-3.5 w-3.5" /> Notify Me
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectCategory(sale.category)}
                      className="btn-3d btn-3d-amber rounded-xl px-4 py-2 text-xs font-bold"
                    >
                      Preview {sale.category}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-emerald-400" />
          <h2 className="text-xl font-extrabold text-white">Bank, Card &amp; Cashback Offers</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {BANK_OFFERS.map((offer) => (
            <div key={offer.code} className="panel-3d rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                  <Percent className="h-3.5 w-3.5" />
                  {offer.bank}
                </span>
                <span className="rounded-md border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                  {offer.code}
                </span>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{offer.offer}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
