"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  BarChart3,
  Sparkles,
  CheckCircle2,
  ClipboardList,
  Plus,
  Settings,
  Trash2,
  Upload,
  TrendingUp,
  AlertCircle,
  Loader2,
  Users,
  ShieldCheck,
  UserPlus,
  Ban,
} from "lucide-react";
import {
  AnalyticsData,
  AppSettings,
  Order,
  OrderStatus,
  Product,
} from "@/types";
import { CATEGORIES, Lang, TRANSLATIONS } from "@/lib/i18n";

interface AdminPanelProps {
  lang: Lang;
  headers: Record<string, string>;
  onProductsChanged: () => void;
  settings: AppSettings;
  onSettingsChanged: (s: AppSettings) => void;
  isSuperAdmin: boolean;
}

type AdminTab = "orders" | "products" | "analytics" | "admins" | "settings";

interface AdminEntry {
  telegramUserId: number;
  role: "super" | "sub";
  addedBy: number | null;
  createdAt: string;
  firstName?: string;
  username?: string;
}

interface MutedEntry {
  telegramUserId: number;
  firstName: string;
  username: string;
  reason: string;
  mutedUntil: string;
}

interface AdminData {
  admins: AdminEntry[];
  mutedUsers: MutedEntry[];
  isSuperAdmin: boolean;
  stats: {
    totalUsers: number;
    activeToday: number;
    mutedCount: number;
    adminsCount: number;
    totalOrders: number;
    ordersToday: number;
  };
}

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 720;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width > height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not supported"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function AdminPanel({
  lang,
  headers,
  onProductsChanged,
  settings,
  onSettingsChanged,
  isSuperAdmin,
}: AdminPanelProps) {
  const t = TRANSLATIONS[lang];
  const [subTab, setSubTab] = useState<AdminTab>("orders");

  // Orders state
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Products state
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [savingCake, setSavingCake] = useState(false);
  const [newCake, setNewCake] = useState({
    name_uz: "",
    name_uz_cyrl: "",
    name_ru: "",
    price: "",
    weight: "320 bet",
    category: "fiction",
    desc_uz: "",
    image_url: "",
    is_featured: false,
  });

  // Analytics state
  const [period, setPeriod] = useState<"week" | "month" | "all">("month");
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // Settings state
  const [cardInput, setCardInput] = useState(settings.prepayment_card);
  const [holderInput, setHolderInput] = useState(settings.prepayment_holder);
  const [savedNotice, setSavedNotice] = useState(false);

  // Admin management state (super admin only for changes)
  const [adminData, setAdminData] = useState<AdminData | null>(null);
  const [loadingAdmins, setLoadingAdmins] = useState(false);
  const [newAdminId, setNewAdminId] = useState("");
  const [newAdminRole, setNewAdminRole] = useState<"super" | "sub">("sub");
  const [adminError, setAdminError] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);

  const getProductName = (p: { name_uz: string; name_uz_cyrl: string; name_ru: string }) => {
    if (lang === "ru") return p.name_ru || p.name_uz;
    if (lang === "uz_cyrl") return p.name_uz_cyrl || p.name_uz;
    return p.name_uz;
  };

  const fetchOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const res = await fetch("/api/orders?scope=admin", { headers });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
      }
    } finally {
      setLoadingOrders(false);
    }
  }, [headers]);

  const fetchProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const res = await fetch("/api/products?all=1", { headers });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
      }
    } finally {
      setLoadingProducts(false);
    }
  }, [headers]);

  const fetchAnalytics = useCallback(
    async (p: "week" | "month" | "all") => {
      setLoadingAnalytics(true);
      try {
        const res = await fetch(`/api/analytics?period=${p}`, { headers });
        if (res.ok) {
          const data = await res.json();
          setAnalytics(data);
        }
      } finally {
        setLoadingAnalytics(false);
      }
    },
    [headers]
  );

  const fetchAdmins = useCallback(async () => {
    setLoadingAdmins(true);
    try {
      const res = await fetch("/api/admins", { headers });
      if (res.ok) {
        setAdminData(await res.json());
      }
    } finally {
      setLoadingAdmins(false);
    }
  }, [headers]);

  useEffect(() => {
    if (subTab === "orders") fetchOrders();
    if (subTab === "products") fetchProducts();
    if (subTab === "analytics") fetchAnalytics(period);
    if (subTab === "admins") fetchAdmins();
  }, [subTab, period, fetchOrders, fetchProducts, fetchAnalytics, fetchAdmins]);

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError("");
    const id = Number(newAdminId.trim());
    if (!Number.isFinite(id) || id <= 0) {
      setAdminError(t.onlySuper);
      return;
    }
    setAdminBusy(true);
    try {
      const res = await fetch("/api/admins", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add", telegramUserId: id, role: newAdminRole }),
      });
      if (res.ok) {
        setNewAdminId("");
        await fetchAdmins();
      } else {
        const data = await res.json().catch(() => ({}));
        setAdminError(data.error || t.orderError);
      }
    } finally {
      setAdminBusy(false);
    }
  };

  const handleRemoveAdmin = async (telegramUserId: number) => {
    setAdminError("");
    setAdminBusy(true);
    try {
      const res = await fetch("/api/admins", {
        method: "DELETE",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ telegramUserId }),
      });
      if (res.ok) await fetchAdmins();
      else {
        const data = await res.json().catch(() => ({}));
        setAdminError(data.error || t.orderError);
      }
    } finally {
      setAdminBusy(false);
    }
  };

  const handleUnmute = async (telegramUserId: number) => {
    setAdminError("");
    setAdminBusy(true);
    try {
      const res = await fetch("/api/admins", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unmute", telegramUserId }),
      });
      if (res.ok) await fetchAdmins();
      else {
        const data = await res.json().catch(() => ({}));
        setAdminError(data.error || t.orderError);
      }
    } finally {
      setAdminBusy(false);
    }
  };

  const updateOrderStatus = async (orderId: number, status: OrderStatus) => {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status } : o))
      );
    }
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToDataUrl(file);
    setNewCake((prev) => ({ ...prev, image_url: compressed }));
  };

  const handleCreateCake = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCake.name_uz.trim() || !newCake.price) return;
    const customCat = (newCake as any).customCategory?.trim();
    const categoryToSave = newCake.category === "__custom__" ? (customCat || "fiction") : newCake.category;
    setSavingCake(true);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newCake,
          category: categoryToSave,
          price: Number(newCake.price),
        }),
      });
      if (res.ok) {
        setNewCake({
          name_uz: "",
          name_uz_cyrl: "",
          name_ru: "",
          price: "",
          weight: "320 bet",
          category: "fiction",
          desc_uz: "",
          image_url: "",
          is_featured: false,
        });
        setShowAddForm(false);
        await fetchProducts();
        onProductsChanged();
      }
    } finally {
      setSavingCake(false);
    }
  };

  const toggleAvailability = async (p: Product) => {
    const res = await fetch(`/api/products/${p.id}`, {
      method: "PATCH",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ is_available: !p.is_available }),
    });
    if (res.ok) {
      setProducts((prev) =>
        prev.map((item) =>
          item.id === p.id ? { ...item, is_available: !p.is_available } : item
        )
      );
      onProductsChanged();
    }
  };

  const deleteProduct = async (id: number) => {
    const res = await fetch(`/api/products/${id}`, {
      method: "DELETE",
      headers,
    });
    if (res.ok) {
      setProducts((prev) => prev.filter((item) => item.id !== id));
      onProductsChanged();
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        prepayment_card: cardInput,
        prepayment_holder: holderInput,
      }),
    });
    void res;
    if (res.ok) {
      onSettingsChanged({
        prepayment_card: cardInput,
        prepayment_holder: holderInput,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    }
  };

  const filteredOrders =
    statusFilter === "all"
      ? orders
      : orders.filter((o) => o.status === statusFilter);

  const statusBadgeColor: Record<OrderStatus, string> = {
    new: "bg-amber-100 text-amber-800 border-amber-200",
    delivered: "bg-emerald-100 text-emerald-800 border-emerald-200",
    cancelled: "bg-rose-100 text-rose-800 border-rose-200",
  };

  return (
    <div className="space-y-4 pb-24">
      <div className="bg-gradient-to-r from-cocoa-900 to-cocoa-700 text-cream-50 rounded-2xl p-4 shadow-md">
        <h2 className="font-serif text-lg font-bold">{t.adminTitle}</h2>
        <div className="grid grid-cols-5 gap-1 mt-3 bg-white/10 p-1 rounded-xl">
          {([
            { id: "orders", label: t.adminOrders, icon: ClipboardList },
            { id: "products", label: t.adminProducts, icon: Sparkles },
            { id: "analytics", label: t.adminAnalytics, icon: BarChart3 },
            { id: "admins" as AdminTab, label: t.adminAccess, icon: ShieldCheck },
            { id: "settings", label: t.adminSettings, icon: Settings },
          ] as { id: AdminTab; label: string; icon: typeof ClipboardList }[]).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSubTab(tab.id as AdminTab)}
                className={`flex flex-col items-center justify-center py-2 px-0.5 rounded-lg text-[0.59375rem] font-medium transition ${
                  active
                    ? "bg-cream-50 text-cocoa-900 shadow-sm"
                    : "text-cream-100/80 hover:bg-white/10"
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span className="truncate max-w-full">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ORDERS SUB-TAB */}
      {subTab === "orders" && (
        <div className="space-y-3">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {[
              { id: "all", label: t.allOrders },
              { id: "new", label: t.status_new },
              { id: "delivered", label: t.status_delivered },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${
                  statusFilter === f.id
                    ? "bg-cocoa-900 text-cream-50 border-cocoa-900"
                    : "bg-surface text-cocoa-700 border-cream-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {loadingOrders ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-caramel-500" />
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="bg-surface rounded-2xl p-8 text-center text-cocoa-700/70 border border-cream-200 text-sm">
              {t.noData}
            </div>
          ) : (
            filteredOrders.map((order) => (
              <div
                key={order.id}
                className="bg-surface rounded-2xl p-4 border border-cream-200 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-cocoa-900">
                      #{order.id} • {order.customer_name}
                    </div>
                    <div className="text-xs text-cocoa-700/70 mt-0.5">
                      {order.telegram_username
                        ? `@${order.telegram_username}`
                        : `ID: ${order.telegram_user_id}`}{" "}
                      •{" "}
                      <a
                        href={`tel:${order.phone}`}
                        className="text-berry-600 font-medium underline"
                      >
                        {order.phone}
                      </a>
                    </div>
                  </div>
                  <span
                    className={`text-[0.6875rem] font-semibold px-2.5 py-1 rounded-full border ${
                      statusBadgeColor[order.status]
                    }`}
                  >
                    {t[`status_${order.status}` as keyof typeof t]}
                  </span>
                </div>

                <div className="text-xs text-cocoa-800 bg-cream-100/70 rounded-xl p-2.5 space-y-1">
                  <div>📍 {order.address}</div>
                  {order.comment && <div>💬 {order.comment}</div>}
                  <div>
                    💳{" "}
                    {order.payment_method === "prepayment"
                      ? t.prepayment
                      : t.payOnDelivery}
                  </div>
                </div>

                <div className="space-y-1 border-t border-cream-200 pt-2">
                  {order.items.map((it, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between text-xs text-cocoa-800"
                    >
                      <span>
                        {it.product_name} × {it.quantity}
                      </span>
                      <span className="font-semibold">
                        {(it.unit_price * it.quantity).toLocaleString("ru-RU")}{" "}
                        {t.currency}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between text-sm font-bold text-cocoa-900 pt-1">
                    <span>{t.total}</span>
                    <span>
                      {order.total_amount.toLocaleString("ru-RU")} {t.currency}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {(() => {
                    const isFinal = order.status === "delivered" || order.status === "cancelled";
                    const allowed: Record<string, string[]> = {
                                new: ["delivered", "cancelled"],
                                delivered: [],
                                cancelled: [],
                              };
                    const can = (st: string) => !isFinal && (allowed[order.status] || []).includes(st);
                    const Btn = ({st, label, activeCls, idleCls}:{st:"delivered"|"cancelled"; label:string; activeCls:string; idleCls:string;}) => (
                      <button
                        onClick={() => can(st) && updateOrderStatus(order.id, st)}
                        disabled={!can(st)}
                        className={`py-2 px-2 rounded-xl text-xs font-semibold border transition ${order.status === st ? activeCls : idleCls} ${!can(st) ? "opacity-40 cursor-not-allowed" : ""}`}
                      >
                        {label}
                      </button>
                    );
                    return (
                      <>
                        <Btn st="delivered" label={t.status_delivered} activeCls="bg-emerald-600 text-white border-emerald-600" idleCls="bg-emerald-50 text-emerald-700 border-emerald-200" />
                        <Btn st="cancelled" label={t.status_cancelled} activeCls="bg-rose-600 text-white border-rose-600" idleCls="bg-rose-50 text-rose-700 border-rose-200" />
                      </>
                    );
                  })()}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* PRODUCTS SUB-TAB */}
      {subTab === "products" && (
        <div className="space-y-3">
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="w-full py-3 rounded-2xl bg-caramel-500 hover:bg-caramel-600 text-[#10261B] font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            {t.addCake}
          </button>

          {showAddForm && (
            <form
              onSubmit={handleCreateCake}
              className="bg-surface rounded-2xl p-4 border border-cream-200 shadow-sm space-y-3"
            >
              <input
                type="text"
                required
                placeholder={t.cakeNameUz}
                value={newCake.name_uz}
                onChange={(e) =>
                  setNewCake({ ...newCake, name_uz: e.target.value })
                }
                className="w-full px-3 py-2.5 rounded-xl border border-cream-200 text-sm focus:outline-none focus:border-caramel-500"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder={t.cakeNameCyrl}
                  value={newCake.name_uz_cyrl}
                  onChange={(e) =>
                    setNewCake({ ...newCake, name_uz_cyrl: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-cream-200 text-sm focus:outline-none focus:border-caramel-500"
                />
                <input
                  type="text"
                  placeholder={t.cakeNameRu}
                  value={newCake.name_ru}
                  onChange={(e) =>
                    setNewCake({ ...newCake, name_ru: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-cream-200 text-sm focus:outline-none focus:border-caramel-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  required
                  placeholder={t.cakePrice}
                  value={newCake.price}
                  onChange={(e) =>
                    setNewCake({ ...newCake, price: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-cream-200 text-sm focus:outline-none focus:border-caramel-500"
                />
                <input
                  type="text"
                  placeholder={t.cakeWeight}
                  value={newCake.weight}
                  onChange={(e) =>
                    setNewCake({ ...newCake, weight: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-cream-200 text-sm focus:outline-none focus:border-caramel-500"
                />
              </div>
              <select
                value={newCake.category}
                onChange={(e) =>
                  setNewCake({ ...newCake, category: e.target.value })
                }
                className="w-full px-3 py-2.5 rounded-xl border border-cream-200 text-sm bg-surface focus:outline-none focus:border-caramel-500"
              >
                {CATEGORIES.filter((c) => c.id !== "all").map((c) => (
                  <option key={c.id} value={c.id}>
                    {c[lang]}
                  </option>
                ))}
                <option value="__custom__">{lang === "ru" ? "+ Другой жанр" : lang === "uz_cyrl" ? "+ Бошқа жанр" : "+ Boshqa tur"}</option>
              </select>
              {newCake.category === "__custom__" && (
                <input
                  required
                  placeholder={lang === "ru" ? "Напр: Комедия / Боевик" : lang === "uz_cyrl" ? "Масалан: Комедия / Жангари" : "Masalan: Komediya / Jangari"}
                  value={(newCake as any).customCategory || ""}
                  onChange={(e) => setNewCake({ ...newCake, customCategory: e.target.value } as any)}
                  className="w-full px-3 py-2.5 rounded-xl border border-cream-200 text-sm bg-surface focus:outline-none focus:border-caramel-500"
                />
              )}
              <textarea
                rows={2}
                placeholder={t.cakeDesc}
                value={newCake.desc_uz}
                onChange={(e) =>
                  setNewCake({ ...newCake, desc_uz: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-cream-200 text-sm focus:outline-none focus:border-caramel-500"
              />
              <div className="space-y-2">
                <label className="block text-xs font-medium text-cocoa-700">
                  {t.cakeImage}
                </label>
                <div className="flex gap-2">
                  <label className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cream-100 border border-cream-200 text-xs font-semibold text-cocoa-800 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    {t.uploadImage}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImagePick}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    placeholder="https://..."
                    value={
                      newCake.image_url.startsWith("data:")
                        ? "Rasm yuklandi ✓"
                        : newCake.image_url
                    }
                    onChange={(e) =>
                      setNewCake({ ...newCake, image_url: e.target.value })
                    }
                    className="flex-1 px-3 py-2 rounded-xl border border-cream-200 text-xs focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingCake}
                className="w-full py-2.5 rounded-xl bg-cocoa-900 text-cream-50 font-semibold text-sm flex items-center justify-center gap-2"
              >
                {savingCake && <Loader2 className="w-4 h-4 animate-spin" />}
                {t.saveCake}
              </button>
            </form>
          )}

          {loadingProducts ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-caramel-500" />
            </div>
          ) : (
            <div className="space-y-2.5">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="bg-surface rounded-2xl p-3 border border-cream-200 flex items-center gap-3 shadow-sm"
                >
                  <img
                    src={p.image_url}
                    alt={getProductName(p)}
                    className="w-16 h-16 rounded-xl object-cover flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm text-cocoa-900 truncate">
                      {getProductName(p)}
                    </div>
                    <div className="text-xs text-caramel-600 font-bold">
                      {p.price.toLocaleString("ru-RU")} {t.currency} • {p.weight}
                    </div>
                    <div className="flex items-center gap-2 mt-1.5">
                      <button
                        onClick={() => toggleAvailability(p)}
                        className={`text-[0.6875rem] px-2.5 py-0.5 rounded-full font-semibold ${
                          p.is_available
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {p.is_available ? t.available : t.unavailable}
                      </button>
                      <button
                        onClick={() => deleteProduct(p.id)}
                        className="text-rose-500 hover:text-rose-700 p-1"
                        title={t.deleteCake}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ANALYTICS SUB-TAB */}
      {subTab === "analytics" && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-1.5 bg-cream-100 p-1 rounded-xl border border-cream-200">
            {(
              [
                { id: "week", label: t.periodWeek },
                { id: "month", label: t.periodMonth },
                { id: "all", label: t.periodAll },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                onClick={() => setPeriod(p.id)}
                className={`py-2 px-2 rounded-lg text-xs font-semibold transition ${
                  period === p.id
                    ? "bg-cocoa-900 text-cream-50 shadow-sm"
                    : "text-cocoa-700"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {loadingAnalytics || !analytics ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-caramel-500" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-surface rounded-2xl p-3 border border-cream-200 text-center shadow-sm">
                  <div className="text-[0.6875rem] text-cocoa-700/70">
                    {t.totalSoldCakes}
                  </div>
                  <div className="text-xl font-bold text-cocoa-900 mt-1">
                    {analytics.summary.totalCakes} {t.pcs}
                  </div>
                </div>
                <div className="bg-surface rounded-2xl p-3 border border-cream-200 text-center shadow-sm">
                  <div className="text-[0.6875rem] text-cocoa-700/70">
                    {t.totalOrdersCount}
                  </div>
                  <div className="text-xl font-bold text-cocoa-900 mt-1">
                    {analytics.summary.totalOrders}
                  </div>
                </div>
                <div className="bg-surface rounded-2xl p-3 border border-cream-200 text-center shadow-sm">
                  <div className="text-[0.6875rem] text-cocoa-700/70">
                    {t.totalRevenue}
                  </div>
                  <div className="text-sm font-bold text-caramel-600 mt-1.5">
                    {analytics.summary.totalRevenue.toLocaleString("ru-RU")}
                  </div>
                </div>
              </div>

              {/* Bot audience */}
              <div className="bg-surface rounded-2xl p-4 border border-cream-200 shadow-sm space-y-3">
                <div className="flex items-center gap-2 font-bold text-sm text-cocoa-900">
                  <Users className="w-4 h-4 text-caramel-600" />
                  {t.botUsersTitle}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-cream-50 border border-cream-200 p-2.5 text-center">
                    <div className="text-[0.625rem] text-cocoa-700/70">{t.totalUsers}</div>
                    <div className="text-lg font-extrabold text-cocoa-900">{analytics.botUsers.totalUsers}</div>
                  </div>
                  <div className="rounded-xl bg-cream-50 border border-cream-200 p-2.5 text-center">
                    <div className="text-[0.625rem] text-cocoa-700/70">{t.newToday}</div>
                    <div className="text-lg font-extrabold text-emerald-600">{analytics.botUsers.newToday}</div>
                  </div>
                  <div className="rounded-xl bg-cream-50 border border-cream-200 p-2.5 text-center">
                    <div className="text-[0.625rem] text-cocoa-700/70">{t.activeToday}</div>
                    <div className="text-lg font-extrabold text-blue-600">{analytics.botUsers.activeToday}</div>
                  </div>
                  <div className="rounded-xl bg-cream-50 border border-cream-200 p-2.5 text-center">
                    <div className="text-[0.625rem] text-cocoa-700/70">{t.activeWeek}</div>
                    <div className="text-lg font-extrabold text-purple-600">{analytics.botUsers.activeWeek}</div>
                  </div>
                </div>
                <div className="pt-1 border-t border-cream-200">
                  <p className="text-[0.625rem] font-semibold text-cocoa-700/60 mb-2">{t.langBreakdown}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-1 rounded-full bg-cream-100 text-[0.6875rem] font-semibold text-cocoa-800">🇺🇿 O'zb: {analytics.botUsers.langUz}</span>
                    <span className="px-2.5 py-1 rounded-full bg-cream-100 text-[0.6875rem] font-semibold text-cocoa-800">🇺🇿 Ўзб: {analytics.botUsers.langCyrl}</span>
                    <span className="px-2.5 py-1 rounded-full bg-cream-100 text-[0.6875rem] font-semibold text-cocoa-800">🇷🇺 Рус: {analytics.botUsers.langRu}</span>
                  </div>
                </div>
              </div>

              {/* Top selling */}
              <div className="bg-surface rounded-2xl p-4 border border-cream-200 shadow-sm space-y-3">
                <div className="flex items-center gap-2 font-bold text-sm text-cocoa-900">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  {t.topSelling}
                </div>
                {analytics.topSelling.length === 0 ? (
                  <p className="text-xs text-cocoa-700/70">{t.noData}</p>
                ) : (
                  <div className="space-y-2.5">
                    {analytics.topSelling.map((p) => {
                      const maxQty = analytics.topSelling[0]?.sold_qty || 1;
                      const pct = Math.max(10, Math.round((p.sold_qty / maxQty) * 100));
                      return (
                        <div key={p.id} className="space-y-1">
                          <div className="flex justify-between text-xs font-medium">
                            <span className="text-cocoa-900 truncate pr-2">
                              {getProductName(p)}
                            </span>
                            <span className="text-emerald-700 font-bold whitespace-nowrap">
                              {p.sold_qty} {t.soldCount}
                            </span>
                          </div>
                          <div className="w-full h-2 bg-cream-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-caramel-400 to-berry-500 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Not selling */}
              <div className="bg-surface rounded-2xl p-4 border border-cream-200 shadow-sm space-y-3">
                <div className="flex items-center gap-2 font-bold text-sm text-cocoa-900">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  {t.notSelling}
                </div>
                {analytics.notSelling.length === 0 ? (
                  <p className="text-xs text-emerald-700 font-medium">{t.allSold}</p>
                ) : (
                  <div className="grid grid-cols-1 gap-2">
                    {analytics.notSelling.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center gap-2.5 bg-cream-50 p-2 rounded-xl border border-cream-200"
                      >
                        <img
                          src={p.image_url}
                          alt={getProductName(p)}
                          className="w-10 h-10 rounded-lg object-cover"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-cocoa-900 truncate">
                            {getProductName(p)}
                          </div>
                          <div className="text-[0.6875rem] text-cocoa-700/70">
                            {p.price.toLocaleString("ru-RU")} {t.currency}
                          </div>
                        </div>
                        <span className="text-[0.6875rem] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium">
                          0 {t.pcs}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ADMINS SUB-TAB */}
      {subTab === "admins" && (
        <div className="space-y-4">
          {loadingAdmins && !adminData ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-caramel-500" />
            </div>
          ) : adminData ? (
            <>
              {adminError && (
                <div className="bg-rose-50 text-rose-700 text-[0.75rem] font-medium px-4 py-3 rounded-xl border border-rose-100">
                  {adminError}
                </div>
              )}

              <div className="bg-surface rounded-2xl p-4 border border-cream-200 shadow-sm space-y-3">
                <div className="flex items-center gap-2 font-bold text-sm text-cocoa-900">
                  <Users className="w-4 h-4 text-caramel-600" />
                  {t.statsTitle}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-cream-50 border border-cream-200 p-2.5 text-center">
                    <div className="text-[0.625rem] text-cocoa-700/70">{t.totalUsers}</div>
                    <div className="text-lg font-extrabold text-cocoa-900">{adminData.stats.totalUsers}</div>
                  </div>
                  <div className="rounded-xl bg-cream-50 border border-cream-200 p-2.5 text-center">
                    <div className="text-[0.625rem] text-cocoa-700/70">{t.activeToday}</div>
                    <div className="text-lg font-extrabold text-blue-600">{adminData.stats.activeToday}</div>
                  </div>
                  <div className="rounded-xl bg-cream-50 border border-cream-200 p-2.5 text-center">
                    <div className="text-[0.625rem] text-cocoa-700/70">{t.mutedCount}</div>
                    <div className="text-lg font-extrabold text-rose-600">{adminData.stats.mutedCount}</div>
                  </div>
                  <div className="rounded-xl bg-cream-50 border border-cream-200 p-2.5 text-center">
                    <div className="text-[0.625rem] text-cocoa-700/70">{t.adminsCount}</div>
                    <div className="text-lg font-extrabold text-emerald-600">{adminData.stats.adminsCount}</div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[0.6875rem] text-cocoa-700/70 pt-1 border-t border-cream-200">
                  <span>{t.adminOrders}</span>
                  <span className="font-bold text-cocoa-900">
                    {adminData.stats.totalOrders} ({t.newToday}: {adminData.stats.ordersToday})
                  </span>
                </div>
              </div>

              {isSuperAdmin && adminData.isSuperAdmin && (
                <form onSubmit={handleAddAdmin} className="bg-surface rounded-2xl p-4 border border-cream-200 shadow-sm space-y-3">
                  <div className="flex items-center gap-2 font-bold text-sm text-cocoa-900">
                    <UserPlus className="w-4 h-4 text-caramel-600" />
                    {t.addAdmin}
                  </div>
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder={t.telegramId}
                      value={newAdminId}
                      onChange={(e) => setNewAdminId(e.target.value.replace(/\D/g, ""))}
                      className="w-full px-3 py-2.5 rounded-xl border border-cream-200 text-sm focus:outline-none focus:border-caramel-500"
                    />
                    <select
                      value={newAdminRole}
                      onChange={(e) => setNewAdminRole(e.target.value === "super" ? "super" : "sub")}
                      className="px-2 py-2.5 rounded-xl border border-cream-200 text-xs font-semibold bg-surface text-cocoa-900"
                    >
                      <option value="sub">{t.roleSub}</option>
                      <option value="super">{t.roleSuper}</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={adminBusy || !newAdminId}
                    className="w-full py-2.5 rounded-xl bg-cocoa-900 text-cream-50 font-semibold text-sm flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    {adminBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    {t.add}
                  </button>
                </form>
              )}

              <div className="bg-surface rounded-2xl p-4 border border-cream-200 shadow-sm space-y-2">
                <div className="flex items-center gap-2 font-bold text-sm text-cocoa-900 mb-1">
                  <ShieldCheck className="w-4 h-4 text-caramel-600" />
                  {t.adminList}
                </div>
                {adminData.admins.length === 0 ? (
                  <p className="text-xs text-cocoa-700/60 py-2">{t.noAdmins}</p>
                ) : (
                  adminData.admins.map((a) => (
                    <div key={a.telegramUserId} className="flex items-center gap-2 bg-cream-50 border border-cream-200 rounded-xl px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-cocoa-900 truncate">
                          {a.firstName || a.username || t.telegramId}
                        </div>
                        <div className="text-[0.625rem] text-cocoa-700/60 truncate">
                          ID: {a.telegramUserId}
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[0.625rem] font-bold ${
                        a.role === "super" ? "bg-caramel-400/20 text-caramel-600" : "bg-emerald-100 text-emerald-700"
                      }`}>
                        {a.role === "super" ? t.roleSuper : t.roleSub}
                      </span>
                      {isSuperAdmin && adminData.isSuperAdmin && a.role !== "super" && (
                        <button
                          onClick={() => handleRemoveAdmin(a.telegramUserId)}
                          disabled={adminBusy}
                          className="p-1.5 rounded-lg text-rose-600 bg-rose-50 active:scale-95 disabled:opacity-50"
                          title={t.remove}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="bg-surface rounded-2xl p-4 border border-cream-200 shadow-sm space-y-2">
                <div className="flex items-center gap-2 font-bold text-sm text-cocoa-900 mb-1">
                  <Ban className="w-4 h-4 text-rose-500" />
                  {t.mutedUsersTitle}
                </div>
                {adminData.mutedUsers.length === 0 ? (
                  <p className="text-xs text-cocoa-700/60 py-2">{t.noMutedUsers}</p>
                ) : (
                  adminData.mutedUsers.map((m) => (
                    <div key={m.telegramUserId} className="bg-rose-50/60 border border-rose-100 rounded-xl px-3 py-2 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-cocoa-900 truncate">
                            {m.firstName || m.username || t.telegramId}
                          </div>
                          <div className="text-[0.625rem] text-cocoa-700/60">ID: {m.telegramUserId}</div>
                        </div>
                        <button
                          onClick={() => handleUnmute(m.telegramUserId)}
                          disabled={adminBusy}
                          className="px-2.5 py-1.5 rounded-lg bg-cocoa-900 text-cream-50 text-[0.625rem] font-bold active:scale-95 disabled:opacity-50"
                        >
                          {t.unmute}
                        </button>
                      </div>
                      <div className="text-[0.625rem] text-cocoa-700/75">
                        {t.muteReason}: <span className="font-semibold">{m.reason || "-"}</span>
                      </div>
                      <div className="text-[0.625rem] text-cocoa-700/75">
                        {t.mutedUntil}: <span className="font-semibold">{new Date(m.mutedUntil).toLocaleString()}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* SETTINGS SUB-TAB */}
      {subTab === "settings" && (
        <form
          onSubmit={saveSettings}
          className="bg-surface rounded-2xl p-4 border border-cream-200 shadow-sm space-y-3"
        >
          <div>
            <label className="block text-xs font-semibold text-cocoa-800 mb-1">
              {t.cardNumberLabel}
            </label>
            <input
              type="text"
              value={cardInput}
              onChange={(e) => setCardInput(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-cream-200 text-sm focus:outline-none focus:border-caramel-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-cocoa-800 mb-1">
              {t.cardHolderLabel}
            </label>
            <input
              type="text"
              value={holderInput}
              onChange={(e) => setHolderInput(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-cream-200 text-sm focus:outline-none focus:border-caramel-500"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-cocoa-900 text-cream-50 font-semibold text-sm"
          >
            {t.saveSettings}
          </button>
          {savedNotice && (
            <div className="flex items-center justify-center gap-1.5 text-xs text-emerald-700 font-semibold pt-1">
              <CheckCircle2 className="w-4 h-4" />
              {t.settingsSaved}
            </div>
          )}
        </form>
      )}
    </div>
  );
}
