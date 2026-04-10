import { useState } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import AppSidebar from "./AppSidebar";
import DashboardSection from "@/components/sections/DashboardSection";
import ProductsSection from "@/components/sections/ProductsSection";
import BillingSection from "@/components/sections/BillingSection";
import CustomersSection from "@/components/sections/CustomersSection";
import ReportsSection from "@/components/sections/ReportsSection";
import SmsLogsSection from "@/components/sections/SmsLogsSection";
import SettingsSection from "@/components/sections/SettingsSection";
import CustomerPortalSection from "@/components/sections/CustomerPortalSection";
import PurchaseRequisitionSection from "@/components/sections/PurchaseRequisitionSection";
import MyStockSection from "@/components/sections/MyStockSection";
import SuppliersSection from "@/components/sections/SuppliersSection";
import MedibotWidget from "@/components/medibot/MedibotWidget";
import type { SectionId } from "@/lib/pharmacy";

const sectionMap: Record<SectionId, React.FC<{ onNavigate: (id: SectionId) => void }>> = {
  dashboard: DashboardSection,
  products: ProductsSection,
  billing: BillingSection,
  customers: CustomersSection,
  reports: ReportsSection,
  sms: SmsLogsSection,
  settings: SettingsSection,
  portal: CustomerPortalSection,
  stock: MyStockSection,
  requisitions: PurchaseRequisitionSection,
  suppliers: SuppliersSection,
};

const sectionLabels: Record<SectionId, string> = {
  dashboard: "Dashboard",
  products: "Products",
  billing: "Billing",
  customers: "Customers",
  reports: "Reports",
  sms: "SMS Logs",
  settings: "Settings",
  portal: "Customer Portal",
  stock: "My Stock",
  requisitions: "Purchase Requisition",
  suppliers: "Suppliers",
};

export default function AppLayout() {
  const [active, setActive] = useState<SectionId>("dashboard");
  const Section = sectionMap[active];

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar active={active} onNavigate={setActive} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 flex items-center border-b border-border/60 bg-card/80 backdrop-blur-sm px-5 gap-3 sticky top-0 z-30">
            <SidebarTrigger />
            <h1 className="text-base font-semibold text-foreground tracking-tight">{sectionLabels[active]}</h1>
          </header>
          <main className="flex-1 p-5 md:p-7 overflow-auto">
            <Section onNavigate={setActive} />
          </main>
        </div>
        <MedibotWidget />
      </div>
    </SidebarProvider>
  );
}
