import { useEffect, useState } from "react";
import {
  LayoutDashboard, Package, Receipt, Users, BarChart3, MessageSquare, Settings, Globe, LogOut, ClipboardList, Warehouse, Truck,
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarFooter, useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import ThemeSwitcher from "@/components/ThemeSwitcher";
import type { SectionId } from "@/lib/pharmacy";

const navItems: { id: SectionId; label: string; icon: any; group: string }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, group: "Main" },
  { id: "products", label: "Products", icon: Package, group: "Main" },
  { id: "billing", label: "Billing", icon: Receipt, group: "Main" },
  { id: "customers", label: "Customers", icon: Users, group: "Main" },
  { id: "reports", label: "Reports", icon: BarChart3, group: "Insights" },
  { id: "sms", label: "SMS Logs", icon: MessageSquare, group: "Insights" },
  { id: "stock", label: "My Stock", icon: Warehouse, group: "Inventory" },
  { id: "requisitions", label: "Purchase Requisition", icon: ClipboardList, group: "Inventory" },
  { id: "suppliers", label: "Suppliers", icon: Truck, group: "Inventory" },
  { id: "settings", label: "Settings", icon: Settings, group: "System" },
  { id: "portal", label: "Portal", icon: Globe, group: "System" },
];

const groups = ["Main", "Insights", "Inventory", "System"];

interface Props {
  active: SectionId;
  onNavigate: (id: SectionId) => void;
}

export default function AppSidebar({ active, onNavigate }: Props) {
  const { signOut } = useAuth();
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const [storeName, setStoreName] = useState("Pharmacy OS");

  useEffect(() => {
    supabase.from("settings").select("store_name").limit(1).single().then(({ data }) => {
      if (data) setStoreName((data as any).store_name);
    });
  }, []);

  return (
    <Sidebar collapsible="icon">
      <SidebarContent className="pt-3">
        {!collapsed && (
          <div className="px-4 pb-2 mb-1 flex items-center justify-between">
            <h2 className="text-xs font-bold tracking-widest uppercase text-sidebar-foreground/50 truncate">{storeName}</h2>
            <ThemeSwitcher compact />
          </div>
        )}
        {groups.map((g) => (
          <SidebarGroup key={g}>
            <SidebarGroupLabel className="text-[10px] uppercase tracking-wider font-semibold text-sidebar-foreground/40">{g}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {navItems.filter((i) => i.group === g).map((item) => (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      isActive={active === item.id}
                      onClick={() => onNavigate(item.id)}
                      tooltip={item.label}
                      className="rounded-lg"
                    >
                      <item.icon className="h-4 w-4" />
                      {!collapsed && <span className="font-medium text-sm">{item.label}</span>}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={signOut} tooltip="Sign Out" className="rounded-lg">
              <LogOut className="h-4 w-4" />
              {!collapsed && <span className="font-medium text-sm">Sign Out</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
