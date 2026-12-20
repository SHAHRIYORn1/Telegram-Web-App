"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import Image from "next/image";
import {
  Heart,
  ShoppingBag,
  Search,
  Plus,
  Minus,
  ClipboardList,
  ShieldCheck,
  BookOpen,
  Check,
  Copy,
  X,
  Sparkles,
  Loader2,
  CheckCircle2,
  CreditCard,
  Banknote,
  MapPin,
  Phone,
  User,
  MessageCircle,
  ChevronRight,
  Clock,
  Truck,
  AlertCircle,
  Settings,
  Languages,
  Palette,
  Type,
  Sun,
  Moon,
  Cloud,
  TreePine,
} from "lucide-react";
import { AppSettings, Order, Product } from "@/types";
import { CATEGORIES, LANG_LABELS, Lang, TRANSLATIONS } from "@/lib/i18n";
import AdminPanel from "./AdminPanel";

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData?: string;
        initDataUnsafe?: {
          user?: {
            id: number;
            first_name?: string;
            last_name?: string;
            username?: string;
          };
          start_param?: string;
        };
        ready: () => void;
        expand: () => void;
        HapticFeedback?: {
          impactOccurred: (style: "light" | "medium" | "heavy") => void;
          notificationOccurred: (type: "error" | "success" | "warning") => void;
        };
      };
    };
  }
}

type MainTab = "menu" | "favorites" | "cart" | "orders" | "admin";
type FontSizePref = "sm" | "md" | "lg" | "xl";
type ThemePref = "light" | "sand" | "sky" | "dark";

const FONT_OPTIONS: { id: FontSizePref; labelKey: keyof typeof TRANSLATIONS.uz; preview: number }[] = [
  { id: "sm", labelKey: "prefFontSm", preview: 12 },
  { id: "md", labelKey: "prefFontMd", preview: 15 },
  { id: "lg", labelKey: "prefFontLg", preview: 19 },
  { id: "xl", labelKey: "prefFontXl", preview: 23 },
];

const THEME_OPTIONS: {
  id: ThemePref;
  labelKey: keyof typeof TRANSLATIONS.uz;
  page: string;
  accent: string;
  ink: string;
  meta: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "light", labelKey: "prefThemeLight", page: "#F7F3EA", accent: "#B58F4A", ink: "#10261B", meta: "#F7F3EA", icon: Sun },
  { id: "sand", labelKey: "prefThemeSand", page: "#FCF4E4", accent: "#D6963C", ink: "#3A281B", meta: "#FAF3E6", icon: TreePine },
  { id: "sky", labelKey: "prefThemeSky", page: "#F1F6FB", accent: "#4A89C6", ink: "#13233A", meta: "#F1F6FB", icon: Cloud },
  { id: "dark", labelKey: "prefThemeDark", page: "#111815", accent: "#D07A5A", ink: "#F4F0E7", meta: "#111815", icon: Moon },
];

interface CartItem {
  product: Product;
  quantity: number;
}

function formatDateSafe(value?: string | null): string {
  if (!value) return "";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

export default function TaskinKitobApp() {
  const [lang, setLang] = useState<Lang>("uz");
  const t = TRANSLATIONS[lang];

  const [tab, setTab] = useState<MainTab>("menu");
  const [initData, setInitData] = useState<string>("");
  const [guestId, setGuestId] = useState<string>("");
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState<boolean>(false);
  const [muted, setMuted] = useState(false);
  const [mutedUntil, setMutedUntil] = useState<string | null>(null);
  const [cakeLimit, setCakeLimit] = useState({ max: 3, used: 0, remaining: 3 });

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState<boolean>(true);
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    prepayment_card: "8600 0000 0000 0000",
    prepayment_holder: "TaskinKitob",
  });

  // Welcome screen
  const [showWelcome, setShowWelcome] = useState(true);
  const [welcomeName, setWelcomeName] = useState<string>("");

  // User preferences (settings sheet)
  const [showSettings, setShowSettings] = useState(false);
  const [theme, setTheme] = useState<ThemePref>("light");
  const [fontSize, setFontSize] = useState<FontSizePref>("md");
  const [prefsReady, setPrefsReady] = useState(false);

  // Catalog filters & modal
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Checkout form
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("+998 ");
  const [address, setAddress] = useState("");
  const [comment, setComment] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "cash_on_delivery" | "prepayment"
  >("cash_on_delivery");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [copiedCard, setCopiedCard] = useState(false);

  // UI feedback
  const [toast, setToast] = useState<{ message: string; actionLabel?: string; onAction?: () => void } | null>(null);

  // Initialize Telegram WebApp & persisted local preferences
  useEffect(() => {
    const savedLang = localStorage.getItem("taskinkitob_lang") as Lang | null;
    if (savedLang && ["uz", "uz_cyrl", "ru"].includes(savedLang)) {
      setLang(savedLang);
    }

    const seenWelcome = sessionStorage.getItem("taskinkitob_welcome_seen");
    if (seenWelcome) setShowWelcome(false);

    let gId = localStorage.getItem("taskinkitob_guest_id");
    if (!gId) {
      gId = String(Math.floor(100000000 + Math.random() * 899999999));
      localStorage.setItem("taskinkitob_guest_id", gId);
    }
    setGuestId(gId);

    const savedCart = localStorage.getItem("taskinkitob_cart");
    if (savedCart) {
      try {
        setCart(JSON.parse(savedCart));
      } catch {
        // ignore
      }
    }

    const tg = window.Telegram?.WebApp;
    if (tg) {
      tg.ready();
      tg.expand();
      if (tg.initData) {
        setInitData(tg.initData);
      }
      const tgUser = tg.initDataUnsafe?.user;
      if (tgUser?.first_name) {
        setWelcomeName(tgUser.first_name);
        setCustomerName(
          [tgUser.first_name, tgUser.last_name].filter(Boolean).join(" ")
        );
      }
      // Language chosen in bot is passed via WebApp start_param (e.g. ?startapp=lang_ru)
      const startParam = String(tg.initDataUnsafe?.start_param || "");
      const m = startParam.match(/lang_(uz_cyrl|uz|ru)/);
      // Bot language wins over previously saved preference
      if (m) setLang(m[1] as Lang);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("taskinkitob_lang", lang);
  }, [lang]);

  // Load saved appearance preferences after mount (head script already applied them pre-paint)
  useEffect(() => {
    const savedTheme = localStorage.getItem("taskinkitob_theme") as ThemePref | null;
    if (savedTheme && ["light", "sand", "sky", "dark"].includes(savedTheme)) {
      setTheme(savedTheme);
    }
    const savedFont = localStorage.getItem("taskinkitob_fontsize") as FontSizePref | null;
    if (savedFont && ["sm", "md", "lg", "xl"].includes(savedFont)) {
      setFontSize(savedFont);
    }
    setPrefsReady(true);
  }, []);

  useEffect(() => {
    if (!prefsReady) return;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("taskinkitob_theme", theme);
    const meta = document.querySelector('meta[name="themeColor"], meta[name="theme-color"]');
    const opt = THEME_OPTIONS.find((o) => o.id === theme);
    if (meta && opt) meta.setAttribute("content", opt.meta);
  }, [theme, prefsReady]);

  useEffect(() => {
    if (!prefsReady) return;
    document.documentElement.setAttribute("data-font", fontSize);
    localStorage.setItem("taskinkitob_fontsize", fontSize);
  }, [fontSize, prefsReady]);

  useEffect(() => {
    localStorage.setItem("taskinkitob_cart", JSON.stringify(cart));
  }, [cart]);

  const authHeaders = useMemo(() => {
    const h: Record<string, string> = {};
    if (initData) h["x-telegram-init-data"] = initData;
    if (guestId) h["x-guest-id"] = guestId;
    return h;
  }, [initData, guestId]);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const res = await fetch("/api/products", { headers: authHeaders });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
      }
    } finally {
      setLoadingProducts(false);
    }
  }, [authHeaders]);

  const loadUserAndData = useCallback(async () => {
    if (!guestId && !initData) return;
    try {
      const [meRes, favRes, setRes] = await Promise.all([
        fetch("/api/me", { headers: authHeaders }),
        fetch("/api/favorites", { headers: authHeaders }),
        fetch("/api/settings"),
      ]);
      if (meRes.ok) {
        const me = await meRes.json();
        setIsAdmin(Boolean(me.isAdmin));
        setIsSuperAdmin(Boolean(me.isSuperAdmin));
        setMuted(Boolean(me.muted));
        setMutedUntil(me.mutedUntil || null);
        if (me.cakeLimit) setCakeLimit(me.cakeLimit);
      }
      if (favRes.ok) {
        const fav = await favRes.json();
        setFavoriteIds(fav.favoriteIds || []);
      }
      if (setRes.ok) {
        const s = await setRes.json();
        setSettings(s);
      }
    } catch {
      // ignore
    }
  }, [authHeaders, guestId, initData]);

  const loadOrders = useCallback(async () => {
    try {
      const res = await fetch("/api/orders", { headers: authHeaders });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
      }
    } catch {
      // ignore
    }
  }, [authHeaders]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    loadUserAndData();
  }, [loadUserAndData]);

  useEffect(() => {
    if (tab === "orders") {
      loadOrders();
    }
  }, [tab, loadOrders]);

  const getProductName = (p: Product) => {
    if (lang === "ru") return p.name_ru || p.name_uz;
    if (lang === "uz_cyrl") return p.name_uz_cyrl || p.name_uz;
    return p.name_uz;
  };

  const getProductDesc = (p: Product) => {
    if (lang === "ru") return p.desc_ru || p.desc_uz;
    if (lang === "uz_cyrl") return p.desc_uz_cyrl || p.desc_uz;
    return p.desc_uz;
  };

  const haptic = (style: "light" | "medium" = "light") => {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.(style);
  };

  const showToast = (message: string, actionLabel?: string, onAction?: () => void) => {
    setToast({ message, actionLabel, onAction });
    window.clearTimeout((showToast as any)._t);
    (showToast as any)._t = window.setTimeout(() => setToast(null), 5000);
  };

  const formatPhone = (value: string) => {
    let digits = value.replace(/\D/g, "");
    if (digits.startsWith("998")) digits = digits.slice(3);
    // keep max 9 local digits
    digits = digits.slice(0, 9);
    let out = "+998";
    if (digits.length > 0) out += " " + digits.slice(0, 2);
    if (digits.length > 2) out += " " + digits.slice(2, 5);
    if (digits.length > 5) out += " " + digits.slice(5, 7);
    if (digits.length > 7) out += " " + digits.slice(7, 9);
    return out + (digits.length === 0 ? " " : "");
  };

  const handlePhoneChange = (value: string) => {
    // if user deletes everything, keep prefix
    const digits = value.replace(/\D/g, "");
    if (digits.length === 0 || digits === "998") {
      setPhone("+998 ");
      return;
    }
    setPhone(formatPhone(value));
  };

  const toggleFavorite = async (productId: number) => {
    haptic("light");
    const wasFav = favoriteIds.includes(productId);
    setFavoriteIds((prev) =>
      wasFav ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
    await fetch("/api/favorites", {
      method: "POST",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
    });
  };

  const addToCart = (product: Product) => {
    haptic("light");
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: i.quantity + 1 }
            : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    showToast(t.cartToast, t.viewCart, () => { setTab("cart"); setToast(null); });
  };

  const updateQty = (productId: number, delta: number) => {
    haptic("light");
    setCart((prev) =>
      prev
        .map((i) =>
          i.product.id === productId
            ? { ...i, quantity: i.quantity + delta }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const getCartQty = (productId: number) =>
    cart.find((i) => i.product.id === productId)?.quantity || 0;

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartTotal = cart.reduce(
    (sum, i) => sum + i.product.price * i.quantity,
    0
  );

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = category === "all" || p.category === category;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        p.name_uz.toLowerCase().includes(q) ||
        (p.name_uz_cyrl || "").toLowerCase().includes(q) ||
        (p.name_ru || "").toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [products, category, search]);

  const favoriteProducts = useMemo(
    () => products.filter((p) => favoriteIds.includes(p.id)),
    [products, favoriteIds]
  );

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError("");

    const nameOk = customerName.trim().length >= 2;
    const phoneDigits = phone.replace(/\D/g, "");
    // Accept Uzbek format: 998 + 9 digits = 12 digits. Also accept if user typed full intl.
    const phoneOk = phoneDigits.length === 12 && phoneDigits.startsWith("998");
    const addressOk = address.trim().length >= 5;

    if (!nameOk || !customerName.trim() || !address.trim()) {
      setCheckoutError(t.fillRequired);
      return;
    }
    if (!phoneOk) {
      setCheckoutError(t.invalidPhone);
      return;
    }
    if (!addressOk) {
      setCheckoutError(t.fillRequired);
      return;
    }

    setSubmittingOrder(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          comment: comment.trim(),
          payment_method: paymentMethod,
          items: cart.map((i) => ({
            productId: i.product.id,
            quantity: i.quantity,
          })),
        }),
      });

      if (res.ok) {
        window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("success");
        const orderedQty = cart.reduce((sum, i) => sum + i.quantity, 0);
        setCakeLimit((prev) => ({
          ...prev,
          used: prev.used + orderedQty,
          remaining: Math.max(0, prev.remaining - orderedQty),
        }));
        setCart([]);
        setComment("");
        setOrderSuccess(true);
        await loadOrders();
      } else {
        let data: any = {};
        try {
          data = await res.json();
        } catch {}
        if (data.code === "auth_required") {
          setCheckoutError(t.authRequired);
        } else if (data.code === "muted") {
          setMuted(true);
          setMutedUntil(data.mutedUntil || null);
          setCheckoutError(t.mutedBanner.replace("{date}", formatDateSafe(data.mutedUntil)));
        } else if (data.code === "bad_words") {
          setMuted(true);
          setMutedUntil(data.mutedUntil || null);
          setCheckoutError(`${t.badWordsError} ${t.mutedBanner.replace("{date}", formatDateSafe(data.mutedUntil))}`);
        } else if (data.code === "order_limit") {
          setCakeLimit({
            max: Number(data.limit) || 3,
            used: Number(data.used) || 0,
            remaining: Number(data.remaining) || 0,
          });
          setCheckoutError(t.limitReached.replace("{max}", String(data.limit || 3)));
        } else {
          setCheckoutError(t.orderError);
        }
      }
    } finally {
      setSubmittingOrder(false);
    }
  };

  const copyCardNumber = () => {
    navigator.clipboard?.writeText(settings.prepayment_card);
    setCopiedCard(true);
    setTimeout(() => setCopiedCard(false), 2000);
  };

  const dismissWelcome = () => {
    sessionStorage.setItem("taskinkitob_welcome_seen", "1");
    setShowWelcome(false);
    haptic("light");
  };

  const formatPrice = (n: number) => n.toLocaleString("ru-RU");

  const statusMeta = (status: string) => {
    const map: Record<
      string,
      { label: string; bg: string; text: string; dot: string; icon: React.ReactNode }
    > = {
      new: { label: t.status_new, bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-400", icon: <Clock className="w-3.5 h-3.5" /> },
      preparing: { label: t.status_preparing, bg: "bg-blue-50", text: "text-blue-700", dot: "bg-blue-400", icon: <BookOpen className="w-3.5 h-3.5" /> },
      delivering: { label: t.status_delivering, bg: "bg-purple-50", text: "text-purple-700", dot: "bg-purple-400", icon: <Truck className="w-3.5 h-3.5" /> },
      delivered: { label: t.status_delivered, bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-400", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
      cancelled: { label: t.status_cancelled, bg: "bg-rose-50", text: "text-rose-700", dot: "bg-rose-400", icon: <X className="w-3.5 h-3.5" /> },
    };
    return map[status] || map.new;
  };

  return (
    <div className="max-w-md mx-auto min-h-screen flex flex-col relative">
      {/* WELCOME / START OVERLAY */}
      {showWelcome && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-black/55 backdrop-blur-[6px]" onClick={dismissWelcome} />
          <div className="relative w-full max-w-md mx-auto bg-surface rounded-t-[2rem] sm:rounded-[2rem] px-6 pt-6 pb-8 shadow-2xl animate-fade-up">
            <div className="w-12 h-1.5 bg-cream-300 rounded-full mx-auto mb-5 sm:hidden" />
            <div className="flex flex-col items-center text-center">
              <div className="relative mb-4">
                <div className="absolute inset-0 bg-caramel-400/30 blur-2xl rounded-full scale-150" />
                <div className="relative w-28 h-28 rounded-full p-1 bg-gradient-to-br from-caramel-300 via-cream-100 to-berry-400 shadow-glow">
                  <div className="w-full h-full rounded-full overflow-hidden bg-cream-100 ring-4 ring-surface">
                    <Image
                      src="/taskinkitob-logo.png"
                      alt="TaskinKitob"
                      width={112}
                      height={112}
                      className="w-full h-full object-cover"
                      priority
                    />
                  </div>
                </div>
                <div className="absolute -bottom-1 -right-1 w-9 h-9 bg-surface rounded-full shadow-card flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-caramel-500" />
                </div>
              </div>

              <p className="text-[0.6875rem] font-semibold tracking-[0.25em] text-caramel-600 uppercase mb-2">
                {t.welcomeTag}
              </p>
              <h2 className="font-serif text-[1.75rem] leading-tight font-bold text-cocoa-900 mb-2">
                {welcomeName ? t.welcomeTitleName.replace('{name}', welcomeName) : t.welcomeTitle}
              </h2>
              <p className="text-sm text-cocoa-700/75 leading-relaxed max-w-[280px] mb-6">
                {t.welcomeDesc}
              </p>

              <div className="grid grid-cols-3 gap-3 w-full mb-6">
                <div className="bg-surface rounded-2xl p-3 border border-cream-200/80 shadow-sm">
                  <div className="w-8 h-8 rounded-xl bg-berry-50 text-berry-500 flex items-center justify-center mx-auto mb-1.5">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <p className="text-[0.625rem] font-semibold text-cocoa-800 leading-tight">{t.featFresh}</p>
                </div>
                <div className="bg-surface rounded-2xl p-3 border border-cream-200/80 shadow-sm">
                  <div className="w-8 h-8 rounded-xl bg-caramel-400/15 text-caramel-600 flex items-center justify-center mx-auto mb-1.5">
                    <Heart className="w-4 h-4" />
                  </div>
                  <p className="text-[0.625rem] font-semibold text-cocoa-800 leading-tight">{t.featLove}</p>
                </div>
                <div className="bg-surface rounded-2xl p-3 border border-cream-200/80 shadow-sm">
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-1.5">
                    <Truck className="w-4 h-4" />
                  </div>
                  <p className="text-[0.625rem] font-semibold text-cocoa-800 leading-tight">{t.featFast}</p>
                </div>
              </div>

              <button
                onClick={dismissWelcome}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-cocoa-900 via-cocoa-800 to-berry-600 text-cream-50 font-bold text-[0.9375rem] shadow-glow flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
              >
                {t.welcomeCta}
                <ChevronRight className="w-4 h-4" />
              </button>
              <p className="mt-3 text-[0.6875rem] text-cocoa-700/50">{t.welcomeNote}</p>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Header */}
      <header className="sticky top-0 z-30 glass border-b border-cream-200/70 px-4 pt-3 pb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-11 h-11 rounded-2xl overflow-hidden shadow-card ring-2 ring-surface flex-shrink-0">
              <Image src="/taskinkitob-logo.png" alt="TaskinKitob" width={44} height={44} className="w-full h-full object-cover" priority />
            </div>
            <div className="min-w-0">
              <h1 className="font-serif font-bold text-[1.0625rem] leading-tight text-cocoa-900 truncate">
                {t.brandName}
              </h1>
              <p className="text-[0.6875rem] text-caramel-600 font-semibold tracking-wide leading-tight">
                {t.brandSub}
              </p>
            </div>
          </div>

          {/* Settings button (language, theme, font size live inside) */}
          <button
            onClick={() => { setShowSettings(true); haptic("light"); }}
            aria-label={t.prefOpen}
            className="relative w-11 h-11 rounded-2xl bg-surface border border-cream-200 shadow-sm flex items-center justify-center text-cocoa-900 active:scale-95 transition flex-shrink-0"
          >
            <Settings className="w-[1.1875rem] h-[1.1875rem]" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 pt-4 pb-28">
        {muted && (
          <div className="mb-3 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-rose-700">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span className="text-[0.75rem] font-semibold leading-relaxed">
              {t.mutedBanner.replace("{date}", formatDateSafe(mutedUntil))}
            </span>
          </div>
        )}

        {/* MENU TAB */}
        {tab === "menu" && (
          <div className="space-y-5">
            {/* Hero Banner */}
            <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#10261B] via-[#20392C] to-[#7A4130] text-[#FBF8F1] p-5 shadow-soft min-h-[170px] flex items-end">
              <div className="absolute inset-0 opacity-30" style={{backgroundImage: "radial-gradient(circle at 20% 20%, #d2b375 0, transparent 35%), radial-gradient(circle at 80% 30%, #c9a08a 0, transparent 30%)"}} />
              <div className="absolute -right-4 -top-4 w-28 h-28 rounded-full border border-white/10" />
              <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full border border-white/10" />
              <div className="relative z-10 max-w-[78%]">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/10 text-[0.6875rem] font-semibold mb-3 backdrop-blur-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-caramel-300 animate-pulse" />
                  {t.heroBadge}
                </div>
                <h2 className="font-serif text-[1.625rem] font-bold leading-[1.15] mb-2">
                  {t.heroTitle}
                </h2>
                <p className="text-[0.8125rem] text-[#F5EFE3]/85 leading-relaxed max-w-[240px]">
                  {t.heroSubtitle}
                </p>
              </div>
              <div className="absolute right-3 bottom-3 w-24 h-24 rounded-3xl overflow-hidden rotate-6 shadow-2xl ring-4 ring-white/10">
                <Image src="/taskinkitob-logo.png" alt="TaskinKitob" width={96} height={96} className="w-full h-full object-cover" />
              </div>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-[18px] h-[18px] text-cocoa-700/40 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full pl-11 pr-10 py-3.5 rounded-2xl bg-surface border border-cream-200 text-[0.875rem] text-cocoa-900 placeholder:text-cocoa-700/35 shadow-sm"
              />
              {search && (
                <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-cream-100 flex items-center justify-center text-cocoa-700/60">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Categories */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
              {CATEGORIES.map((c) => {
                const active = category === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => { setCategory(c.id); haptic(); }}
                    className={`px-4 py-2.5 rounded-full text-[0.75rem] font-bold whitespace-nowrap transition-all border ${
                      active
                        ? "bg-cocoa-900 text-cream-50 border-cocoa-900 shadow-md shadow-cocoa-900/10"
                        : "bg-surface text-cocoa-700/80 border-cream-200 hover:border-caramel-300"
                    }`}
                  >
                    {c[lang]}
                  </button>
                );
              })}
            </div>

            {/* Section title */}
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[0.6875rem] font-semibold text-caramel-600 uppercase tracking-[0.18em]">{t.menuEyebrow}</p>
                <h3 className="font-serif text-[1.375rem] font-bold text-cocoa-900 leading-tight">{t.menuTitle}</h3>
              </div>
              <span className="text-[0.6875rem] font-semibold text-cocoa-700/50 bg-surface px-2.5 py-1 rounded-full border border-cream-200">
                {t.itemsCount.replace('{count}', String(filteredProducts.length))}
              </span>
            </div>

            {/* Product Grid */}
            {loadingProducts ? (
              <div className="grid grid-cols-2 gap-3">
                {[1,2,3,4].map((i) => (
                  <div key={i} className="bg-surface rounded-[22px] border border-cream-200 overflow-hidden">
                    <div className="aspect-[4/4.5] skeleton" />
                    <div className="p-3 space-y-2">
                      <div className="h-3 skeleton rounded-full w-4/5" />
                      <div className="h-3 skeleton rounded-full w-2/5" />
                      <div className="h-9 skeleton rounded-xl mt-2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="bg-surface rounded-3xl p-10 text-center border border-cream-200 shadow-sm">
                <div className="w-16 h-16 rounded-full bg-cream-100 flex items-center justify-center mx-auto mb-3">
                  <Search className="w-7 h-7 text-caramel-500" />
                </div>
                <p className="font-serif text-lg font-bold text-cocoa-900 mb-1">{t.nothingFound}</p>
                <p className="text-sm text-cocoa-700/60">{t.nothingFoundDesc}</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {filteredProducts.map((p, idx) => {
                  const qty = getCartQty(p.id);
                  const isFav = favoriteIds.includes(p.id);
                  return (
                    <div
                      key={p.id}
                      className="bg-surface rounded-[22px] border border-cream-200/80 overflow-hidden shadow-card flex flex-col animate-fade-up"
                      style={{ animationDelay: `${Math.min(idx * 40, 320)}ms` }}
                    >
                      <div
                        className="relative aspect-[4/4.5] bg-cream-100 cursor-pointer overflow-hidden"
                        onClick={() => setSelectedProduct(p)}
                      >
                        <img
                          src={p.image_url}
                          alt={getProductName(p)}
                          className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent pointer-events-none" />
                        {p.is_featured && (
                          <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-surface/95 text-berry-600 text-[0.625rem] font-extrabold shadow-sm flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-berry-500" />
                            {t.bestseller}
                          </span>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(p.id);
                          }}
                          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-surface/95 backdrop-blur flex items-center justify-center shadow-sm active:scale-90 transition-transform"
                        >
                          <Heart
                            className={`w-4 h-4 transition ${
                              isFav ? "fill-berry-500 text-berry-500" : "text-cocoa-700/55"
                            }`}
                          />
                        </button>
                        <span className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/35 text-white text-[0.625rem] font-semibold backdrop-blur-sm">
                          {p.weight}
                        </span>
                      </div>

                      <div className="p-3 flex-1 flex flex-col">
                        <div className="flex-1 cursor-pointer" onClick={() => setSelectedProduct(p)}>
                          <p className="text-[0.625rem] font-semibold text-caramel-600 uppercase tracking-wide mb-0.5">
                            {CATEGORIES.find((c) => c.id === p.category)?.[lang] || "Kitob"}
                          </p>
                          <h3 className="font-bold text-[0.8125rem] text-cocoa-900 line-clamp-2 leading-snug min-h-[34px]">
                            {getProductName(p)}
                          </h3>
                        </div>
                        <div className="mt-auto pt-2 flex flex-col items-center min-w-0">
                          <div className="flex items-baseline justify-center gap-1.5 min-w-0">
                            <span className="text-[1.0625rem] font-extrabold text-cocoa-900 leading-none tracking-tight truncate">
                              {formatPrice(p.price)}
                            </span>
                            <span className="text-[0.625rem] font-semibold text-caramel-600 flex-shrink-0">{t.currency}</span>
                          </div>
                          {qty === 0 ? (
                            <button
                              onClick={() => addToCart(p)}
                              className="mt-2 w-full max-w-[190px] mx-auto px-2 py-2.5 rounded-full bg-gradient-to-r from-cocoa-900 to-berry-600 text-cream-50 text-[0.6875rem] font-bold leading-tight text-center overflow-hidden whitespace-nowrap text-ellipsis shadow-md shadow-cocoa-900/15 active:scale-[0.98] transition-transform"
                              aria-label={t.orderCake}
                            >
                              {t.orderCake}
                            </button>
                          ) : (
                            <div className="mt-2 w-full max-w-[190px] mx-auto flex items-center justify-center gap-3 bg-cocoa-900 text-cream-50 rounded-full px-2 py-1.5 shadow-md shadow-cocoa-900/15">
                              <button onClick={() => updateQty(p.id, -1)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 active:scale-90 transition flex-shrink-0" aria-label="âˆ’">
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-[0.8125rem] font-extrabold tabular-nums min-w-[18px] text-center">{qty}</span>
                              <button onClick={() => updateQty(p.id, 1)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 active:scale-90 transition flex-shrink-0" aria-label="+">
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        {/* FAVORITES TAB */}
        {tab === "favorites" && (
          <div className="space-y-4 animate-fade-in">
            <div>
              <p className="text-[0.6875rem] font-semibold text-caramel-600 uppercase tracking-[0.18em]">{t.tabFavorites}</p>
              <h2 className="font-serif text-[1.625rem] font-bold text-cocoa-900 leading-tight">{t.favoritesTitle}</h2>
            </div>
            {favoriteProducts.length === 0 ? (
              <div className="bg-surface rounded-[28px] p-10 text-center border border-cream-200 shadow-soft">
                <div className="w-20 h-20 rounded-full bg-berry-50 flex items-center justify-center mx-auto mb-4">
                  <Heart className="w-9 h-9 text-berry-400" />
                </div>
                <h3 className="font-serif text-xl font-bold text-cocoa-900 mb-2">{t.noFavTitle}</h3>
                <p className="text-sm text-cocoa-700/65 mb-5 leading-relaxed">{t.favoritesEmpty}</p>
                <button
                  onClick={() => setTab("menu")}
                  className="px-6 py-3 rounded-2xl bg-cocoa-900 text-cream-50 text-sm font-bold shadow-md"
                >
                  {t.goToMenu}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {favoriteProducts.map((p) => {
                  const qty = getCartQty(p.id);
                  return (
                    <div key={p.id} className="bg-surface rounded-[22px] border border-cream-200/80 overflow-hidden shadow-card flex flex-col">
                      <div className="relative aspect-[4/4.5] bg-cream-100 cursor-pointer" onClick={() => setSelectedProduct(p)}>
                        <img src={p.image_url} alt={getProductName(p)} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />
                        <button
                          onClick={(e) => { e.stopPropagation(); toggleFavorite(p.id); }}
                          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-surface/95 flex items-center justify-center shadow-sm"
                        >
                          <Heart className="w-4 h-4 fill-berry-500 text-berry-500" />
                        </button>
                      </div>
                      <div className="p-3 flex-1 flex flex-col">
                        <h3 className="font-bold text-[0.8125rem] text-cocoa-900 line-clamp-2 leading-snug min-h-[34px]">
                          {getProductName(p)}
                        </h3>
                        <p className="text-[0.9375rem] font-extrabold text-cocoa-900 mt-1">
                          {formatPrice(p.price)} <span className="text-[0.625rem] font-medium text-cocoa-700/55">{t.currency}</span>
                        </p>
                        <button
                          onClick={() => addToCart(p)}
                          className="mt-3 w-full py-2.5 rounded-xl bg-cream-100 hover:bg-cocoa-900 hover:text-cream-50 text-cocoa-900 font-bold text-[0.75rem] transition-colors border border-cream-200"
                        >
                          {qty > 0 ? `${t.inCart} (${qty})` : t.addToCart}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* CART & CHECKOUT TAB */}
        {tab === "cart" && (
          <div className="space-y-4 animate-fade-in">
            <div>
              <p className="text-[0.6875rem] font-semibold text-caramel-600 uppercase tracking-[0.18em]">{t.checkoutTitle}</p>
              <h2 className="font-serif text-[1.625rem] font-bold text-cocoa-900 leading-tight">{t.cartTitle}</h2>
            </div>

            {orderSuccess ? (
              <div className="bg-surface rounded-[28px] p-8 text-center border border-emerald-100 shadow-soft space-y-4">
                <div className="w-20 h-20 rounded-full bg-emerald-50 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-10 h-10 text-emerald-500" />
                </div>
                <div>
                  <h3 className="font-serif text-2xl font-bold text-cocoa-900 mb-2">{t.orderSuccessTitle}</h3>
                  <p className="text-sm text-cocoa-700/70 leading-relaxed">{t.orderSuccessDesc}</p>
                </div>
                <div className="flex gap-2 justify-center pt-1">
                  <button
                    onClick={() => { setOrderSuccess(false); setTab("orders"); }}
                    className="px-5 py-3 rounded-2xl bg-cocoa-900 text-cream-50 text-sm font-bold"
                  >
                    {t.tabOrders}
                  </button>
                  <button
                    onClick={() => { setOrderSuccess(false); setTab("menu"); }}
                    className="px-5 py-3 rounded-2xl bg-cream-100 text-cocoa-900 text-sm font-bold border border-cream-200"
                  >
                    {t.tabMenu}
                  </button>
                </div>
              </div>
            ) : cart.length === 0 ? (
              <div className="bg-surface rounded-[28px] p-10 text-center border border-cream-200 shadow-soft">
                <div className="w-20 h-20 rounded-full bg-caramel-400/10 flex items-center justify-center mx-auto mb-4">
                  <ShoppingBag className="w-9 h-9 text-caramel-500" />
                </div>
                <h3 className="font-serif text-xl font-bold text-cocoa-900 mb-2">{t.emptyCartTitle}</h3>
                <p className="text-sm text-cocoa-700/65 mb-5 leading-relaxed">{t.cartEmpty}</p>
                <button
                  onClick={() => setTab("menu")}
                  className="px-6 py-3 rounded-2xl bg-cocoa-900 text-cream-50 text-sm font-bold shadow-md"
                >
                  {t.goToMenu}
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {cart.map(({ product, quantity }) => (
                    <div
                      key={product.id}
                      className="bg-surface rounded-[22px] p-3 border border-cream-200/80 flex items-center gap-3 shadow-card"
                    >
                      <img
                        src={product.image_url}
                        alt={getProductName(product)}
                        className="w-[72px] h-[72px] rounded-2xl object-cover flex-shrink-0 bg-cream-100"
                      />
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-[0.875rem] text-cocoa-900 truncate">
                          {getProductName(product)}
                        </h3>
                        <p className="text-[0.75rem] text-cocoa-700/55 mt-0.5">{formatPrice(product.price)} {t.currency}</p>
                        <p className="text-[0.875rem] text-caramel-600 font-extrabold mt-1">
                          {formatPrice(product.price * quantity)} <span className="text-[0.6875rem] font-semibold">{t.currency}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1 bg-cream-100 rounded-xl p-1 border border-cream-200">
                        <button onClick={() => updateQty(product.id, -1)} className="w-8 h-8 flex items-center justify-center rounded-lg text-cocoa-900 hover:bg-surface transition">
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-[0.8125rem] font-bold w-5 text-center">{quantity}</span>
                        <button onClick={() => updateQty(product.id, 1)} className="w-8 h-8 flex items-center justify-center rounded-lg text-cocoa-900 hover:bg-surface transition">
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Checkout Form */}
                <form onSubmit={handlePlaceOrder} className="bg-surface rounded-[28px] p-5 border border-cream-200/80 shadow-soft space-y-4">
                  <div>
                    <p className="text-[0.6875rem] font-semibold text-caramel-600 uppercase tracking-[0.18em]">{t.checkoutEyebrow}</p>
                    <h3 className="font-serif text-xl font-bold text-cocoa-900">{t.checkoutTitle}</h3>
                  </div>

                  <div className="rounded-xl bg-cream-50 border border-cream-200 px-3 py-2 text-[0.6875rem] leading-relaxed text-cocoa-700/80">
                    <span className="font-bold text-cocoa-900">{t.cakeLimitTitle}: </span>
                    {t.cakeLimitInfo
                      .replace("{used}", String(cakeLimit.used))
                      .replace("{max}", String(cakeLimit.max))
                      .replace("{remaining}", String(cakeLimit.remaining))}
                  </div>

                  <div className="space-y-3">
                    <label className="block">
                      <span className="text-[0.75rem] font-semibold text-cocoa-800 mb-1.5 flex items-center gap-1.5"><User className="w-3.5 h-3.5 text-caramel-500" />{t.yourName}</span>
                      <input
                        type="text"
                        required
                        placeholder={t.namePlaceholder}
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full px-4 py-3.5 rounded-2xl border border-cream-200 bg-cream-50/50 text-[0.875rem] text-cocoa-900 placeholder:text-cocoa-700/35"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[0.75rem] font-semibold text-cocoa-800 mb-1.5 flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-caramel-500" />{t.yourPhone}</span>
                      <input
                        type="tel"
                        required
                        inputMode="numeric"
                        autoComplete="tel"
                        maxLength={17}
                        placeholder={t.phonePlaceholder}
                        value={phone}
                        onFocus={() => { if (!phone || !phone.startsWith("+998")) setPhone("+998 "); }}
                        onChange={(e) => handlePhoneChange(e.target.value)}
                        className="w-full px-4 py-3.5 rounded-2xl border border-cream-200 bg-cream-50/50 text-[0.875rem] text-cocoa-900 placeholder:text-cocoa-700/35 tracking-wide"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[0.75rem] font-semibold text-cocoa-800 mb-1.5 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-caramel-500" />{t.yourAddress}</span>
                      <input
                        type="text"
                        required
                        placeholder={t.addressPlaceholder}
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className="w-full px-4 py-3.5 rounded-2xl border border-cream-200 bg-cream-50/50 text-[0.875rem] text-cocoa-900 placeholder:text-cocoa-700/35"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[0.75rem] font-semibold text-cocoa-800 mb-1.5 flex items-center gap-1.5"><MessageCircle className="w-3.5 h-3.5 text-caramel-500" />{t.yourComment}</span>
                      <textarea
                        rows={2}
                        placeholder={t.commentPlaceholder}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        className="w-full px-4 py-3 rounded-2xl border border-cream-200 bg-cream-50/50 text-[0.875rem] text-cocoa-900 placeholder:text-cocoa-700/35 resize-none"
                      />
                    </label>
                  </div>

                  {/* Payment Options */}
                  <div className="space-y-2.5 pt-1">
                    <div className="text-[0.8125rem] font-bold text-cocoa-900">{t.paymentMethod}</div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => { setPaymentMethod("cash_on_delivery"); haptic(); }}
                        className={`relative p-3.5 rounded-2xl border text-left transition-all ${
                          paymentMethod === "cash_on_delivery"
                            ? "border-cocoa-900 bg-cream-100 shadow-sm ring-1 ring-cocoa-900/10"
                            : "border-cream-200 bg-surface hover:border-cream-300"
                        }`}
                      >
                        {paymentMethod === "cash_on_delivery" && (
                          <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-cocoa-900 text-cream-50 flex items-center justify-center"><Check className="w-3 h-3" /></span>
                        )}
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2">
                          <Banknote className="w-5 h-5" />
                        </div>
                        <div className="text-[0.75rem] font-bold text-cocoa-900 leading-snug">{t.payOnDelivery}</div>
                        <div className="text-[0.625rem] text-cocoa-700/60 mt-1 leading-snug">{t.payOnDeliveryDesc}</div>
                      </button>

                      <button
                        type="button"
                        onClick={() => { setPaymentMethod("prepayment"); haptic(); }}
                        className={`relative p-3.5 rounded-2xl border text-left transition-all ${
                          paymentMethod === "prepayment"
                            ? "border-cocoa-900 bg-cream-100 shadow-sm ring-1 ring-cocoa-900/10"
                            : "border-cream-200 bg-surface hover:border-cream-300"
                        }`}
                      >
                        {paymentMethod === "prepayment" && (
                          <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-cocoa-900 text-cream-50 flex items-center justify-center"><Check className="w-3 h-3" /></span>
                        )}
                        <div className="w-10 h-10 rounded-xl bg-caramel-400/15 text-caramel-600 flex items-center justify-center mb-2">
                          <CreditCard className="w-5 h-5" />
                        </div>
                        <div className="text-[0.75rem] font-bold text-cocoa-900 leading-snug">{t.prepayment}</div>
                        <div className="text-[0.625rem] text-cocoa-700/60 mt-1 leading-snug">{t.prepaymentDesc}</div>
                      </button>
                    </div>

                    {paymentMethod === "prepayment" && (
                      <div className="bg-gradient-to-br from-cream-100 to-surface border border-caramel-400/30 rounded-2xl p-4 space-y-2 animate-fade-in">
                        <div className="text-[0.6875rem] font-semibold text-cocoa-700/70 uppercase tracking-wide">{t.cardInfoTitle}</div>
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <div className="font-mono font-bold text-[1rem] text-cocoa-900 tracking-wide">
                              {settings.prepayment_card}
                            </div>
                            <div className="text-[0.75rem] text-cocoa-700/70 mt-0.5">
                              {settings.prepayment_holder}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={copyCardNumber}
                            className="px-3.5 py-2.5 rounded-xl bg-cocoa-900 text-cream-50 text-[0.6875rem] font-bold flex items-center gap-1.5 active:scale-95 transition-transform flex-shrink-0"
                          >
                            {copiedCard ? <><Check className="w-3.5 h-3.5" />{t.copied}</> : <><Copy className="w-3.5 h-3.5" />{t.copyCard}</>}
                          </button>
                        </div>
                        <p className="text-[0.625rem] text-cocoa-700/55">{t.paymentNote}</p>
                      </div>
                    )}
                  </div>

                  {checkoutError && (
                    <div className="bg-rose-50 text-rose-700 text-[0.75rem] font-medium px-4 py-3 rounded-xl border border-rose-100">
                      {checkoutError}
                    </div>
                  )}

                  <div className="pt-3 border-t border-dashed border-cream-300 space-y-2">
                    <div className="flex items-center justify-between text-[0.8125rem] text-cocoa-700/70">
                      <span>{t.itemsSummary.replace('{count}', String(cartCount))}</span>
                      <span>{formatPrice(cartTotal)} {t.currency}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[0.9375rem] font-bold text-cocoa-900">{t.total}</span>
                      <span className="text-[1.375rem] font-extrabold text-cocoa-900 font-serif">
                        {formatPrice(cartTotal)} <span className="text-[0.8125rem] font-sans font-semibold text-cocoa-700/60">{t.currency}</span>
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submittingOrder}
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-cocoa-900 via-cocoa-800 to-berry-600 text-cream-50 font-bold text-[0.9375rem] shadow-glow flex items-center justify-center gap-2 disabled:opacity-70 active:scale-[0.99] transition-transform"
                  >
                    {submittingOrder ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                    {submittingOrder ? t.placingOrder : t.placeOrder}
                  </button>
                  <p className="text-[0.625rem] text-center text-cocoa-700/45">{t.orderFootnote}</p>
                </form>
              </>
            )}
          </div>
        )}
        {/* MY ORDERS TAB */}
        {tab === "orders" && (
          <div className="space-y-4 animate-fade-in">
            <div>
              <p className="text-[0.6875rem] font-semibold text-caramel-600 uppercase tracking-[0.18em]">{t.ordersEyebrow}</p>
              <h2 className="font-serif text-[1.625rem] font-bold text-cocoa-900 leading-tight">{t.ordersTitle}</h2>
            </div>
            {orders.length === 0 ? (
              <div className="bg-surface rounded-[28px] p-10 text-center border border-cream-200 shadow-soft">
                <div className="w-20 h-20 rounded-full bg-caramel-400/10 flex items-center justify-center mx-auto mb-4">
                  <ClipboardList className="w-9 h-9 text-caramel-500" />
                </div>
                <h3 className="font-serif text-xl font-bold text-cocoa-900 mb-2">{t.noOrdersTitle}</h3>
                <p className="text-sm text-cocoa-700/65 leading-relaxed">{t.ordersEmpty}</p>
              </div>
            ) : (
              orders.map((order) => {
                const steps = ["new", "preparing", "delivering", "delivered"];
                const currentIdx = steps.indexOf(order.status);
                const meta = statusMeta(order.status);
                return (
                  <div key={order.id} className="bg-surface rounded-[24px] p-4 border border-cream-200/80 shadow-card space-y-3">
                    <div className="flex justify-between items-start gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-[0.9375rem] text-cocoa-900">{t.orderNumber} #{order.id}</span>
                        </div>
                        <p className="text-[0.6875rem] text-cocoa-700/50 mt-0.5">
                          {new Date(order.created_at).toLocaleString("uz-UZ", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                      <span className={`inline-flex items-center gap-1.5 text-[0.6875rem] font-bold px-3 py-1.5 rounded-full ${meta.bg} ${meta.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                        {meta.label}
                      </span>
                    </div>

                    {order.status !== "cancelled" && (
                      <div className="flex gap-1.5">
                        {steps.map((s, idx) => (
                          <div key={s} className="flex-1">
                            <div className={`h-1.5 rounded-full transition-all ${idx <= currentIdx ? "bg-gradient-to-r from-caramel-400 to-berry-500" : "bg-cream-200"}`} />
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="bg-cream-50 rounded-2xl p-3 space-y-1.5">
                      {order.items.map((it, idx) => (
                        <div key={idx} className="flex justify-between text-[0.75rem] text-cocoa-800">
                          <span className="truncate pr-2">{it.product_name} <span className="text-cocoa-700/50">Ã— {it.quantity}</span></span>
                          <span className="font-semibold whitespace-nowrap">{formatPrice(it.unit_price * it.quantity)} {t.currency}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-between items-center pt-1">
                      <span className="text-[0.8125rem] font-semibold text-cocoa-700/70">{t.total}</span>
                      <span className="text-[1.0625rem] font-extrabold text-cocoa-900">
                        {formatPrice(order.total_amount)} <span className="text-[0.6875rem] font-semibold text-cocoa-700/55">{t.currency}</span>
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ADMIN TAB (Only for verified ADMIN_TELEGRAM_IDS) */}
        {tab === "admin" && isAdmin && (
          <AdminPanel
            lang={lang}
            headers={authHeaders}
            onProductsChanged={loadProducts}
            settings={settings}
            onSettingsChanged={setSettings}
            isSuperAdmin={isSuperAdmin}
          />
        )}
      </main>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[4px] flex items-end sm:items-center justify-center"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="bg-surface w-full max-w-md rounded-t-[30px] sm:rounded-[30px] overflow-hidden shadow-2xl animate-fade-up max-h-[92vh] overflow-y-auto no-scrollbar"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[4/3.8] bg-cream-100">
              <img
                src={selectedProduct.image_url}
                alt={getProductName(selectedProduct)}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/5 pointer-events-none" />
              <button
                onClick={() => setSelectedProduct(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-surface/95 flex items-center justify-center text-cocoa-900 shadow-md active:scale-90 transition"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute top-3 left-3 flex gap-2">
                {selectedProduct.is_featured && (
                  <span className="px-3 py-1.5 rounded-full bg-surface/95 text-berry-600 text-[0.6875rem] font-extrabold shadow-sm">{t.bestseller}</span>
                )}
              </div>
              <div className="absolute bottom-3 left-3">
                <span className="px-3 py-1.5 rounded-full bg-black/35 backdrop-blur-sm text-white text-[0.6875rem] font-semibold">
                  {selectedProduct.weight}
                </span>
              </div>
            </div>
            <div className="p-5 space-y-4">
              <div className="w-10 h-1 bg-cream-300 rounded-full mx-auto -mt-1 mb-1 sm:hidden" />
              <div>
                <p className="text-[0.6875rem] font-bold text-caramel-600 uppercase tracking-[0.18em] mb-1">
                  {CATEGORIES.find((c) => c.id === selectedProduct.category)?.[lang] || "Kitob"}
                </p>
                <h3 className="font-serif text-[1.75rem] font-bold text-cocoa-900 leading-tight">
                  {getProductName(selectedProduct)}
                </h3>
              </div>
              <p className="text-[0.875rem] text-cocoa-700/75 leading-relaxed">
                {getProductDesc(selectedProduct) || t.productFallbackDesc}
              </p>

              <div className="flex items-center gap-4 py-3 border-y border-cream-200">
                <div className="flex-1">
                  <p className="text-[0.6875rem] text-cocoa-700/55 font-medium mb-0.5">{t.priceLabel}</p>
                  <div className="text-[1.5rem] font-extrabold text-cocoa-900 font-serif leading-none">
                    {formatPrice(selectedProduct.price)} <span className="text-[0.8125rem] font-sans font-semibold text-cocoa-700/55">{t.currency}</span>
                  </div>
                </div>
                <div className="w-px h-10 bg-cream-200" />
                <div className="flex-1">
                  <p className="text-[0.6875rem] text-cocoa-700/55 font-medium mb-0.5">{t.weightLabel}</p>
                  <p className="text-[1rem] font-bold text-cocoa-900">{selectedProduct.weight}</p>
                </div>
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  onClick={() => { toggleFavorite(selectedProduct.id); }}
                  className={`w-14 h-14 rounded-2xl border flex items-center justify-center transition-all active:scale-95 flex-shrink-0 ${
                    favoriteIds.includes(selectedProduct.id)
                      ? "bg-berry-50 border-berry-100 text-berry-500"
                      : "bg-surface border-cream-200 text-cocoa-700/60"
                  }`}
                >
                  <Heart className={`w-5 h-5 ${favoriteIds.includes(selectedProduct.id) ? "fill-berry-500" : ""}`} />
                </button>
                <button
                  onClick={() => { addToCart(selectedProduct); setSelectedProduct(null); }}
                  className="flex-1 min-w-0 py-4 px-2 rounded-2xl bg-gradient-to-r from-cocoa-900 to-berry-600 text-cream-50 font-bold text-[0.875rem] shadow-glow flex items-center justify-center gap-2 active:scale-[0.99] transition-transform overflow-hidden"
                >
                  <ShoppingBag className="w-5 h-5 flex-shrink-0" />
                  <span className="truncate">{t.orderCake}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS SHEET */}
      {showSettings && (
        <div
          className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[4px] flex items-end sm:items-center justify-center"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="bg-surface w-full max-w-md rounded-t-[30px] sm:rounded-[30px] shadow-2xl animate-fade-up max-h-[92vh] overflow-y-auto no-scrollbar border border-cream-200/60"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 glass px-5 pt-5 pb-3 border-b border-cream-200/70">
              <div className="w-10 h-1.5 bg-cream-300 rounded-full mx-auto mb-4 sm:hidden" />
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cocoa-900 to-berry-600 text-cream-50 flex items-center justify-center flex-shrink-0 shadow-md">
                    <Settings className="w-[1.125rem] h-[1.125rem]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-serif text-[1.375rem] font-bold text-cocoa-900 leading-tight">{t.prefTitle}</h3>
                    <p className="text-[0.6875rem] text-cocoa-700/60 truncate">{t.prefSubtitle}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowSettings(false)}
                  aria-label="Close"
                  className="w-9 h-9 rounded-full bg-cream-100 text-cocoa-900 flex items-center justify-center active:scale-90 transition flex-shrink-0 border border-cream-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {/* Language */}
              <section className="bg-cream-50 rounded-2xl p-4 border border-cream-200/80 space-y-3">
                <div className="flex items-center gap-2 text-[0.75rem] font-bold text-cocoa-900">
                  <Languages className="w-4 h-4 text-caramel-600" />
                  {t.prefLanguage}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(["uz", "uz_cyrl", "ru"] as Lang[]).map((l) => {
                    const active = lang === l;
                    return (
                      <button
                        key={l}
                        onClick={() => { setLang(l); haptic("light"); }}
                        className={`relative py-3 px-1 rounded-xl text-[0.75rem] font-bold border transition-all active:scale-[0.98] ${
                          active
                            ? "bg-cocoa-900 text-cream-50 border-cocoa-900 shadow-sm"
                            : "bg-surface text-cocoa-700 border-cream-200"
                        }`}
                      >
                        {LANG_LABELS[l]}
                        {active && (
                          <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-berry-600 text-cream-50 flex items-center justify-center ring-2 ring-surface">
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Appearance */}
              <section className="bg-cream-50 rounded-2xl p-4 border border-cream-200/80 space-y-3">
                <div className="flex items-center gap-2 text-[0.75rem] font-bold text-cocoa-900">
                  <Palette className="w-4 h-4 text-caramel-600" />
                  {t.prefAppearance}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {THEME_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => { setTheme(opt.id); haptic("light"); }}
                        className={`relative rounded-2xl p-2 border transition-all active:scale-[0.97] ${
                          active
                            ? "border-berry-500 ring-2 ring-berry-500/30 shadow-sm"
                            : "border-cream-200 hover:border-cream-300"
                        }`}
                      >
                        <div
                          className="h-14 rounded-xl relative overflow-hidden flex items-end p-1.5"
                          style={{ backgroundColor: opt.page }}
                        >
                          <div className="w-full rounded-lg px-1.5 py-1 flex items-center gap-1" style={{ backgroundColor: opt.accent }}>
                            <span style={{ color: opt.ink }} className="flex items-center">
                              <Icon className="w-3 h-3" />
                            </span>
                            <span className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: opt.ink, opacity: 0.75 }} />
                          </div>
                          {active && (
                            <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-berry-600 text-cream-50 flex items-center justify-center shadow">
                              <Check className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                        <div className={`mt-1.5 text-center text-[0.625rem] font-bold truncate ${active ? "text-cocoa-900" : "text-cocoa-700/70"}`}>
                          {t[opt.labelKey]}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Font size */}
              <section className="bg-cream-50 rounded-2xl p-4 border border-cream-200/80 space-y-3">
                <div className="flex items-center gap-2 text-[0.75rem] font-bold text-cocoa-900">
                  <Type className="w-4 h-4 text-caramel-600" />
                  {t.prefFontSize}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {FONT_OPTIONS.map((opt) => {
                    const active = fontSize === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => { setFontSize(opt.id); haptic("light"); }}
                        className={`relative rounded-2xl py-2.5 px-1 border transition-all active:scale-[0.97] flex flex-col items-center justify-end gap-1.5 min-h-[4.5rem] ${
                          active
                            ? "bg-cocoa-900 text-cream-50 border-cocoa-900 shadow-sm"
                            : "bg-surface text-cocoa-900 border-cream-200 hover:border-cream-300"
                        }`}
                      >
                        <span className="font-serif font-bold leading-none" style={{ fontSize: `${opt.preview}px` }}>Aa</span>
                        <span className={`text-[0.625rem] font-bold leading-tight text-center ${active ? "text-cream-50/90" : "text-cocoa-700/70"}`}>
                          {t[opt.labelKey]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <p className="text-center text-[0.625rem] text-cocoa-700/50">{t.prefSavedHint}</p>
            </div>
          </div>
        </div>
      )}

      {/* Toast (5s) */}
      {toast && !showWelcome && (
        <div className="fixed bottom-[88px] left-0 right-0 z-50 px-4 max-w-md mx-auto pointer-events-none">
          <div className="pointer-events-auto bg-cocoa-900/95 text-cream-50 rounded-2xl px-4 py-3 shadow-glow flex items-center justify-between gap-3 animate-fade-up backdrop-blur-sm">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center flex-shrink-0">
                <Check className="w-4 h-4" />
              </span>
              <span className="text-[0.8125rem] font-semibold truncate">{toast.message}</span>
            </div>
            {toast.actionLabel && toast.onAction && (
              <button
                onClick={toast.onAction}
                className="text-[0.75rem] font-extrabold text-caramel-300 whitespace-nowrap px-2 py-1 rounded-lg hover:bg-white/10"
              >
                {toast.actionLabel}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 glass border-t border-cream-200/70 max-w-md mx-auto safe-bottom">
        <div className={`grid ${isAdmin ? "grid-cols-5" : "grid-cols-4"} px-2 pt-2 pb-1`}>
          {[
            { id: "menu" as MainTab, label: t.tabMenu, icon: BookOpen },
            { id: "favorites" as MainTab, label: t.tabFavorites, icon: Heart },
            { id: "cart" as MainTab, label: t.tabCart, icon: ShoppingBag, badge: cartCount },
            { id: "orders" as MainTab, label: t.tabOrders, icon: ClipboardList },
            ...(isAdmin ? [{ id: "admin" as MainTab, label: t.tabAdmin, icon: ShieldCheck }] : []),
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            const badge = "badge" in item ? (item.badge as number) : 0;
            return (
              <button
                key={item.id}
                onClick={() => { setTab(item.id); haptic(); }}
                className={`relative flex flex-col items-center py-2 rounded-2xl transition-all ${
                  active ? "text-berry-600" : "text-cocoa-700/45"
                }`}
              >
                <div className={`relative px-4 py-1.5 rounded-xl transition-all ${active ? "bg-berry-50" : ""}`}>
                  <Icon className={`w-[22px] h-[22px] ${active ? "stroke-[2.2]" : "stroke-[1.8]"}`} />
                  {badge > 0 && (
                    <span className="absolute -top-1 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-berry-600 text-cream-50 text-[0.625rem] font-extrabold flex items-center justify-center shadow-sm ring-2 ring-surface">
                      {badge}
                    </span>
                  )}
                </div>
                <span className={`text-[0.625rem] mt-1 ${active ? "font-extrabold" : "font-semibold"}`}>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
