export type SectionId =
  | "dashboard"
  | "products"
  | "billing"
  | "customers"
  | "reports"
  | "sms"
  | "settings"
  | "portal"
  | "stock"
  | "requisitions"
  | "suppliers";

export interface SettingsRecord {
  id: string;
  store_name: string;
  store_address: string;
  store_phone: string;
  loyalty_percentage: number;
  gst_percentage: number;
  otp_expiry_minutes: number;
  ai_assistant_name: string;
  created_at: string;
  updated_at: string;
}

export interface ProductRecord {
  id: string;
  name: string;
  purchase_price: number;
  selling_price: number;
  mrp: number;
  quantity: number;
  expiry_date: string | null;
  barcode_value: string;
  created_at: string;
  updated_at: string;
}

export interface CustomerRecord {
  id: string;
  mobile: string;
  loyalty_points: number;
  total_spend: number;
  visit_count: number;
  last_purchase_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BillRecord {
  id: string;
  bill_number: string;
  customer_id: string | null;
  mobile_snapshot: string | null;
  subtotal: number;
  gst_percentage: number;
  gst_amount: number;
  total_amount: number;
  investment_amount: number;
  loyalty_points_earned: number;
  loyalty_points_redeemed: number;
  payment_mode: string;
  bill_status: string;
  created_by: string | null;
  created_at: string;
}

export interface BillItemRecord {
  id: string;
  bill_id: string;
  product_id: string | null;
  product_name_snapshot: string;
  barcode_snapshot: string | null;
  quantity: number;
  purchase_price: number;
  selling_price: number;
  line_total: number;
  created_at: string;
}

export interface SmsLogRecord {
  id: string;
  mobile: string;
  service: string;
  status: string;
  message: string;
  created_at: string;
}

export interface BillWithItems extends BillRecord {
  items: BillItemRecord[];
}

export interface DraftBillItem {
  product_id: string;
  product_name: string;
  barcode_value: string;
  purchase_price: number;
  selling_price: number;
  quantity: number;
}

export const sectionMeta: Array<{ id: SectionId; label: string; group: string }> = [
  { id: "dashboard", label: "Dashboard", group: "Main" },
  { id: "products", label: "Add Product", group: "Main" },
  { id: "billing", label: "Create Bill", group: "Main" },
  { id: "customers", label: "Customers", group: "Main" },
  { id: "reports", label: "Reports", group: "Analytics" },
  { id: "sms", label: "SMS Logs", group: "Analytics" },
  { id: "stock", label: "My Stock", group: "Inventory" },
  { id: "requisitions", label: "Purchase Requisition", group: "Inventory" },
  { id: "suppliers", label: "Suppliers", group: "Inventory" },
  { id: "settings", label: "Settings", group: "Admin" },
  { id: "portal", label: "Customer Portal", group: "Admin" },
];

export const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);

export const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);

export const formatDate = (value: string | null) => {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
};

export const formatDateTime = (value: string | null) => {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
};

export const isSameDay = (value: string, compare = new Date()) => {
  const date = new Date(value);
  return date.toDateString() === compare.toDateString();
};

export const isCurrentMonth = (value: string, compare = new Date()) => {
  const date = new Date(value);
  return date.getMonth() === compare.getMonth() && date.getFullYear() === compare.getFullYear();
};

export const getDateKey = (value: string) => new Date(value).toISOString().slice(0, 10);

export const clampInteger = (value: number, min = 0) => Math.max(min, Math.floor(Number.isFinite(value) ? value : min));

export const fileToDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read the image file"));
    reader.readAsDataURL(file);
  });

export const getFrequentBuyerLabel = (customer: CustomerRecord) => {
  if (customer.visit_count >= 8) return "VIP";
  if (customer.visit_count >= 4) return "Frequent buyer";
  if (customer.visit_count >= 2) return "Returning";
  return "New";
};

export const getSmartSuggestion = (customer: CustomerRecord | undefined) => {
  if (!customer) return "Add a mobile number to start building loyalty history and repeat-customer intelligence.";
  if (customer.visit_count >= 4) return "Repeat buyer detected — offer a quick upsell from your top-selling products.";
  if (customer.loyalty_points > 0) return "Customer has loyalty points available — redemption could boost conversion on this bill.";
  return "New customer detected — completing this bill will automatically create their loyalty profile.";
};
