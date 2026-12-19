export interface Product {
  id: number;
  name_uz: string;
  name_uz_cyrl: string;
  name_ru: string;
  desc_uz: string;
  desc_uz_cyrl: string;
  desc_ru: string;
  price: number;
  weight: string;
  category: string;
  image_url: string;
  is_available: boolean;
  is_featured: boolean;
}

export interface OrderItem {
  id?: number;
  product_id: number;
  product_name: string;
  unit_price: number;
  quantity: number;
}

export type OrderStatus =
  | "new"
  | "preparing"
  | "delivering"
  | "delivered"
  | "cancelled";

export interface Order {
  id: number;
  telegram_user_id: number;
  telegram_username: string;
  customer_name: string;
  phone: string;
  address: string;
  comment: string;
  payment_method: "cash_on_delivery" | "prepayment";
  status: OrderStatus;
  total_amount: number;
  created_at: string;
  items: OrderItem[];
}

export interface AnalyticsProduct {
  id: number;
  name_uz: string;
  name_uz_cyrl: string;
  name_ru: string;
  price: number;
  image_url: string;
  sold_qty: number;
  revenue: number;
}

export interface AnalyticsData {
  period: string;
  summary: {
    totalOrders: number;
    totalRevenue: number;
    totalCakes: number;
  };
  topSelling: AnalyticsProduct[];
  notSelling: AnalyticsProduct[];
  botUsers: {
    totalUsers: number;
    newToday: number;
    activeToday: number;
    activeWeek: number;
    langUz: number;
    langCyrl: number;
    langRu: number;
  };
}

export interface AppSettings {
  prepayment_card: string;
  prepayment_holder: string;
}
