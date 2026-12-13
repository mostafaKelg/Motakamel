export type ThemeMode = "light" | "dark" | "system";
export type ColorTheme =
  | "corporate-blue"
  | "emerald-finance"
  | "slate-minimal"
  | "warm-amber";
export type UiDensity = "comfortable" | "compact";
export type InvoiceTemplate = "pos-80mm" | "simple" | "a5-pro" | "a4-pro";
export type CostingMethod = "weighted_avg" | "last_purchase" | "fifo";

export type CompanyRole = "owner" | "admin" | "accountant" | "cashier" | "viewer";
export type TaxMode = "exclusive" | "inclusive";
export type TaxType = "vat" | "wht" | "custom";
export type AccountType = "asset" | "liability" | "equity" | "revenue" | "expense";

export interface Plan {
  id: string;
  code: "free" | "growth" | "pro";
  name_ar: string;
  price_monthly: number;
  price_yearly: number;
  max_users: number | null;
  max_items: number | null;
  max_invoices_monthly: number | null;
  max_contacts: number | null;
  features_json: Record<string, unknown>;
  is_active: boolean;
  created_at: string;
}

export interface Company {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  tax_number: string | null;
  tax_enabled: boolean;
  default_tax_mode: TaxMode;
  business_type: string | null;
  whatsapp_phone: string | null;
  costing_method: CostingMethod;
  currency: string;
  plan_id: string;
  subscription_status: "active" | "trialing" | "past_due" | "expired" | "suspended";
  subscription_ends_at: string | null;
  settings_json: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CompanyUser {
  id: string;
  company_id: string;
  user_id: string;
  full_name: string;
  phone: string | null;
  role: CompanyRole;
  permissions_json: Record<string, boolean>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  user_id: string;
  theme_mode: ThemeMode;
  color_theme: ColorTheme;
  ui_density: UiDensity;
  invoice_template: InvoiceTemplate;
  active_company_id: string | null;
  updated_at: string;
}

export interface Account {
  id: string;
  company_id: string;
  code: string;
  name_ar: string;
  parent_id: string | null;
  account_type: AccountType;
  normal_balance: "debit" | "credit";
  is_group: boolean;
  is_system: boolean;
  system_key: string | null;
  is_active: boolean;
  created_at: string;
}

export interface TaxRate {
  id: string;
  company_id: string;
  name_ar: string;
  code: string;
  tax_type: TaxType;
  rate: number;
  is_active: boolean;
  is_default: boolean;
  output_account_id: string | null;
  input_account_id: string | null;
  created_at: string;
}

export interface Category {
  id: string;
  company_id: string;
  name_ar: string;
  description: string | null;
  default_commission_rate?: number;
  is_active: boolean;
  created_at: string;
}

export interface Unit {
  id: string;
  company_id: string;
  name_ar: string;
  symbol: string | null;
  is_active: boolean;
  created_at: string;
}

export type ItemType = "standard" | "bundle";

export interface Warehouse {
  id: string;
  company_id: string;
  name_ar: string;
  address: string | null;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
}

export interface ItemWarehouseStock {
  id: string;
  company_id: string;
  item_id: string;
  warehouse_id: string;
  current_stock: number;
  bin_location: string | null;
  updated_at: string;
}

export interface ItemBundleComponent {
  id: string;
  company_id: string;
  bundle_item_id: string;
  component_item_id: string;
  qty_per_bundle: number;
  created_at: string;
}

export interface ItemSupplier {
  id: string;
  company_id: string;
  item_id: string;
  contact_id: string;
  supplier_code: string | null;
  is_preferred: boolean;
  created_at: string;
}

export interface Item {
  id: string;
  company_id: string;
  code: string;
  barcode: string | null;
  name_ar: string;
  item_type: ItemType;
  category_id: string | null;
  unit_id: string | null;
  tax_rate_id: string | null;
  is_tax_exempt: boolean;
  purchase_price: number;
  avg_cost: number;
  sale_price: number;
  wholesale_price: number;
  min_stock: number;
  current_stock: number;
  image_url: string | null;
  notes: string | null;
  default_warehouse_id: string | null;
  bin_location: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SalesRep {
  id: string;
  company_id: string;
  name: string;
  phone: string | null;
  commission_rate: number;
  is_active: boolean;
  created_at: string;
}

export interface CommissionRule {
  id: string;
  company_id: string;
  sales_rep_id: string | null;
  broker_contact_id: string | null;
  category_id: string;
  commission_rate: number;
  created_at: string;
}

export type ContactType = "customer" | "supplier" | "both";

export interface Contact {
  id: string;
  company_id: string;
  name: string;
  phone: string | null;
  address: string | null;
  tax_number: string | null;
  type: ContactType;
  sales_rep_id: string | null;
  governorate: string | null;
  city_area: string | null;
  location_url: string | null;
  is_technician: boolean;
  commission_rate: number;
  opening_balance: number;
  current_balance: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type SafeType = "cash" | "bank" | "wallet";

export interface Safe {
  id: string;
  company_id: string;
  name_ar: string;
  safe_type: SafeType;
  account_id: string | null;
  opening_balance: number;
  current_balance: number;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
}

export interface ExpenseRevenueCategory {
  id: string;
  company_id: string;
  name_ar: string;
  account_id: string | null;
  is_active: boolean;
  created_at: string;
}

export type InvoiceType =
  | "sale"
  | "sale_return"
  | "quote"
  | "purchase"
  | "purchase_return"
  | "purchase_order";

export type InvoiceStatus = "draft" | "posted";

export interface Invoice {
  id: string;
  company_id: string;
  invoice_no: string;
  invoice_type: InvoiceType;
  status: InvoiceStatus;
  invoice_date: string;
  contact_id: string | null;
  warehouse_id: string | null;
  safe_id: string | null;
  sales_rep_id: string | null;
  broker_contact_id: string | null;
  tax_mode: TaxMode;
  subtotal: number;
  discount_amount: number;
  extra_amount: number;
  tax_amount: number;
  wht_rate: number;
  wht_amount: number;
  total_amount: number;
  paid_amount: number;
  remaining_amount: number;
  notes: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvoiceItem {
  id: string;
  company_id: string;
  invoice_id: string;
  item_id: string;
  unit_id: string | null;
  qty: number;
  unit_price: number;
  discount_amount: number;
  tax_rate_id: string | null;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
  cost_price: number;
  sort_order: number;
}

export type CashVoucherType =
  | "receipt"
  | "payment"
  | "expense"
  | "revenue"
  | "transfer";

export interface CashTransaction {
  id: string;
  company_id: string;
  voucher_no: string;
  voucher_type: CashVoucherType;
  voucher_date: string;
  safe_id: string;
  target_safe_id: string | null;
  contact_id: string | null;
  expense_category_id: string | null;
  revenue_category_id: string | null;
  invoice_id: string | null;
  amount: number;
  discount_amount: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface JournalEntry {
  id: string;
  company_id: string;
  entry_no: string;
  entry_date: string;
  source_type: string;
  source_id: string | null;
  description: string | null;
  created_at: string;
}

export interface JournalEntryLine {
  id: string;
  company_id: string;
  journal_entry_id: string;
  account_id: string;
  debit: number;
  credit: number;
  description: string | null;
}
