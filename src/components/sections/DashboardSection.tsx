import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDateTime, isSameDay, isCurrentMonth, type BillRecord, type SectionId } from "@/lib/pharmacy";
import { IndianRupee, Users, Star, MessageSquare, Receipt, Package, BarChart3, Wallet, ArrowLeftRight } from "lucide-react";
import BillDetailDialog from "@/components/shared/BillDetailDialog";

interface Props { onNavigate: (id: SectionId) => void }

interface PointTransfer {
  id: string;
  from_customer_id: string;
  to_customer_id: string;
  points: number;
  created_at: string;
}

export default function DashboardSection({ onNavigate }: Props) {
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [customerCount, setCustomerCount] = useState(0);
  const [smsToday, setSmsToday] = useState(0);
  const [selectedBill, setSelectedBill] = useState<BillRecord | null>(null);
  const [transfers, setTransfers] = useState<PointTransfer[]>([]);
  const [customers, setCustomers] = useState<{ id: string; mobile: string }[]>([]);

  useEffect(() => {
    const load = async () => {
      const { data: b } = await supabase.from("bills").select("*").order("created_at", { ascending: false }).limit(100);
      setBills((b as BillRecord[]) ?? []);
      const { count } = await supabase.from("customers").select("*", { count: "exact", head: true });
      setCustomerCount(count ?? 0);
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const { data: smsData } = await supabase.from("sms_logs").select("id").gte("created_at", todayStart.toISOString());
      setSmsToday(smsData?.length ?? 0);
      const { data: tData } = await supabase.from("point_transfers").select("*").order("created_at", { ascending: false }).limit(20);
      setTransfers((tData as PointTransfer[]) ?? []);
      const { data: cData } = await supabase.from("customers").select("id, mobile");
      setCustomers((cData as any[]) ?? []);
    };
    load();
  }, []);

  const customerMap = new Map(customers.map(c => [c.id, c.mobile]));

  const todaySales = bills.filter((b) => isSameDay(b.created_at)).reduce((s, b) => s + b.total_amount, 0);
  const monthLoyalty = bills.filter((b) => isCurrentMonth(b.created_at)).reduce((s, b) => s + b.loyalty_points_earned, 0);

  const stats = [
    { label: "Today's Sales", value: formatCurrency(todaySales), icon: IndianRupee, gradient: "stat-gradient-1", iconColor: "text-primary" },
    { label: "Total Customers", value: String(customerCount), icon: Users, gradient: "stat-gradient-2", iconColor: "text-success" },
    { label: "Loyalty Points", value: String(monthLoyalty), icon: Star, gradient: "stat-gradient-3", iconColor: "text-warning" },
    { label: "SMS Today", value: String(smsToday), icon: MessageSquare, gradient: "stat-gradient-4", iconColor: "text-info" },
  ];

  const quickActions = [
    { label: "Create Bill", icon: Receipt, section: "billing" as SectionId },
    { label: "Add Product", icon: Package, section: "products" as SectionId },
    { label: "View Reports", icon: BarChart3, section: "reports" as SectionId },
    { label: "Check Balance", icon: Wallet, section: "customers" as SectionId },
  ];

  // Combine bills and transfers for recent transactions
  type RecentEntry = { type: "bill"; data: BillRecord; created_at: string } | { type: "transfer"; data: PointTransfer; created_at: string };
  const recentEntries: RecentEntry[] = [
    ...bills.map(b => ({ type: "bill" as const, data: b, created_at: b.created_at })),
    ...transfers.map(t => ({ type: "transfer" as const, data: t, created_at: t.created_at })),
  ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const recentFive = recentEntries.slice(0, 5);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <Card key={s.label} className={`glass-card-hover ${s.gradient}`}>
            <CardContent className="p-5 flex items-center gap-4">
              <div className={`p-2.5 rounded-xl bg-card/80 ${s.iconColor}`}><s.icon className="h-5 w-5" /></div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">{s.label}</p>
                <p className="text-xl font-bold tracking-tight">{s.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="glass-card">
          <CardHeader className="flex-row items-center justify-between pb-3">
            <CardTitle className="text-sm font-semibold">Recent Transactions</CardTitle>
            <Button variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => onNavigate("reports")}>View All</Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentFive.map((entry) => entry.type === "bill" ? (
              <div key={entry.data.id} className="flex justify-between items-center p-3 rounded-lg bg-muted/40 hover:bg-muted/60 transition-colors cursor-pointer" onClick={() => setSelectedBill(entry.data as BillRecord)}>
                <div>
                  <p className="font-medium text-sm">{(entry.data as BillRecord).bill_number}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(entry.created_at)}</p>
                </div>
                <p className="font-semibold text-sm">{formatCurrency((entry.data as BillRecord).total_amount)}</p>
              </div>
            ) : (
              <div key={entry.data.id} className="flex justify-between items-center p-3 rounded-lg bg-accent/20 hover:bg-accent/30 transition-colors">
                <div className="flex items-center gap-2">
                  <ArrowLeftRight className="h-4 w-4 text-accent-foreground" />
                  <div>
                    <p className="font-medium text-sm">{customerMap.get((entry.data as PointTransfer).from_customer_id) ?? "?"} → {customerMap.get((entry.data as PointTransfer).to_customer_id) ?? "?"}</p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(entry.created_at)}</p>
                  </div>
                </div>
                <p className="font-semibold text-sm">{(entry.data as PointTransfer).points} pts</p>
              </div>
            ))}
            {recentFive.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No transactions yet</p>}
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardHeader className="pb-3"><CardTitle className="text-sm font-semibold">Quick Actions</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            {quickActions.map((a) => (
              <Button key={a.label} variant="outline" className="h-20 flex-col gap-2 rounded-xl hover:border-primary/30 hover:bg-primary/5 transition-all" onClick={() => onNavigate(a.section)}>
                <a.icon className="h-5 w-5 text-primary" />
                <span className="text-xs font-medium">{a.label}</span>
              </Button>
            ))}
          </CardContent>
        </Card>
      </div>

      <BillDetailDialog bill={selectedBill} onClose={() => setSelectedBill(null)} />
    </div>
  );
}
