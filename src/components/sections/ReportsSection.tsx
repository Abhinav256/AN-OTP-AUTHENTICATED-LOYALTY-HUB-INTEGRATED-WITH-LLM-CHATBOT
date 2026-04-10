import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency, formatDate, formatDateTime, type BillRecord, type BillItemRecord, type SectionId } from "@/lib/pharmacy";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { TrendingUp, Trophy, ArrowLeftRight } from "lucide-react";
import BillDetailDialog from "@/components/shared/BillDetailDialog";

interface Props { onNavigate: (id: SectionId) => void }

interface PointTransfer {
  id: string;
  from_customer_id: string;
  to_customer_id: string;
  points: number;
  created_at: string;
}

interface TransactionEntry {
  type: "bill" | "transfer";
  id: string;
  created_at: string;
  bill?: BillRecord;
  transfer?: PointTransfer & { from_mobile?: string; to_mobile?: string };
}

export default function ReportsSection({ onNavigate: _ }: Props) {
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [allItems, setAllItems] = useState<BillItemRecord[]>([]);
  const [transfers, setTransfers] = useState<PointTransfer[]>([]);
  const [customers, setCustomers] = useState<{ id: string; mobile: string }[]>([]);
  const [period, setPeriod] = useState("all");
  const [selectedBill, setSelectedBill] = useState<BillRecord | null>(null);

  useEffect(() => {
    supabase.from("bills").select("*").order("created_at", { ascending: false }).then(({ data }) => setBills((data as BillRecord[]) ?? []));
    supabase.from("bill_items").select("*").then(({ data }) => setAllItems((data as BillItemRecord[]) ?? []));
    supabase.from("point_transfers").select("*").order("created_at", { ascending: false }).then(({ data }) => setTransfers((data as PointTransfer[]) ?? []));
    supabase.from("customers").select("id, mobile").then(({ data }) => setCustomers((data as any[]) ?? []));
  }, []);

  const customerMap = new Map(customers.map(c => [c.id, c.mobile]));

  const filterByPeriod = (dateStr: string) => {
    if (period === "today") return new Date(dateStr).toDateString() === new Date().toDateString();
    if (period === "month") { const n = new Date(); return new Date(dateStr).getMonth() === n.getMonth() && new Date(dateStr).getFullYear() === n.getFullYear(); }
    return true;
  };

  const filteredBills = bills.filter((b) => filterByPeriod(b.created_at));
  const filteredTransfers = transfers.filter((t) => filterByPeriod(t.created_at));

  const filteredBillIds = new Set(filteredBills.map(b => b.id));
  const filteredItems = allItems.filter(i => filteredBillIds.has(i.bill_id));

  // Most sold product
  const qtyMap = new Map<string, { name: string; qty: number }>();
  filteredItems.forEach(i => {
    const cur = qtyMap.get(i.product_name_snapshot) ?? { name: i.product_name_snapshot, qty: 0 };
    cur.qty += i.quantity;
    qtyMap.set(i.product_name_snapshot, cur);
  });
  const mostSold = [...qtyMap.values()].sort((a, b) => b.qty - a.qty)[0] ?? null;

  // Most profitable product
  const profitMap = new Map<string, { name: string; profit: number }>();
  filteredItems.forEach(i => {
    const cur = profitMap.get(i.product_name_snapshot) ?? { name: i.product_name_snapshot, profit: 0 };
    cur.profit += (i.selling_price - i.purchase_price) * i.quantity;
    profitMap.set(i.product_name_snapshot, cur);
  });
  const mostProfitable = [...profitMap.values()].sort((a, b) => b.profit - a.profit)[0] ?? null;

  const totalRevenue = filteredBills.reduce((s, b) => s + b.total_amount, 0);
  const totalProfit = filteredBills.reduce((s, b) => s + (b.total_amount - b.investment_amount), 0);

  const dailyMap = new Map<string, number>();
  filteredBills.forEach((b) => {
    const key = new Date(b.created_at).toISOString().slice(0, 10);
    dailyMap.set(key, (dailyMap.get(key) ?? 0) + b.total_amount);
  });
  const chartData = Array.from(dailyMap.entries()).map(([date, amount]) => ({ date, amount })).sort((a, b) => a.date.localeCompare(b.date)).slice(-14);

  // Combine bills and transfers into unified transaction list
  const transactions: TransactionEntry[] = [
    ...filteredBills.map(b => ({ type: "bill" as const, id: b.id, created_at: b.created_at, bill: b })),
    ...filteredTransfers.map(t => ({
      type: "transfer" as const,
      id: t.id,
      created_at: t.created_at,
      transfer: { ...t, from_mobile: customerMap.get(t.from_customer_id), to_mobile: customerMap.get(t.to_customer_id) },
    })),
  ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex items-center gap-3">
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-36 h-9 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Time</SelectItem>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="month">This Month</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="glass-card"><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground">Total Bills</p><p className="text-2xl font-bold tracking-tight mt-1">{filteredBills.length}</p></CardContent></Card>
        <Card className="glass-card"><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground">Revenue</p><p className="text-2xl font-bold tracking-tight mt-1">{formatCurrency(totalRevenue)}</p></CardContent></Card>
        <Card className="glass-card"><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground">Profit</p><p className="text-2xl font-bold tracking-tight mt-1">{formatCurrency(totalProfit)}</p></CardContent></Card>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="glass-card stat-gradient-3">
          <CardContent className="p-5 flex items-start gap-3">
            <div className="p-2 rounded-lg bg-warning/10"><Trophy className="h-5 w-5 text-warning" /></div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Most Sold Product</p>
              {mostSold ? (<><p className="text-base font-bold mt-0.5">{mostSold.name}</p><p className="text-xs text-muted-foreground">{mostSold.qty} units sold</p></>) : <p className="text-sm text-muted-foreground mt-1">No data yet</p>}
            </div>
          </CardContent>
        </Card>
        <Card className="glass-card stat-gradient-2">
          <CardContent className="p-5 flex items-start gap-3">
            <div className="p-2 rounded-lg bg-success/10"><TrendingUp className="h-5 w-5 text-success" /></div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Most Profitable Product</p>
              {mostProfitable ? (<><p className="text-base font-bold mt-0.5">{mostProfitable.name}</p><p className="text-xs text-muted-foreground">{formatCurrency(mostProfitable.profit)} profit</p></>) : <p className="text-sm text-muted-foreground mt-1">No data yet</p>}
            </div>
          </CardContent>
        </Card>
      </div>

      {chartData.length > 0 && (
        <Card className="glass-card">
          <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Daily Revenue</CardTitle></CardHeader>
          <CardContent className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}><CartesianGrid strokeDasharray="3 3" stroke="hsl(220 15% 90%)" /><XAxis dataKey="date" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} /><Tooltip /><Bar dataKey="amount" fill="hsl(230, 75%, 57%)" radius={[4,4,0,0]} /></BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <Card className="glass-card">
        <CardHeader className="pb-2"><CardTitle className="text-sm font-semibold">Transactions</CardTitle></CardHeader>
        <CardContent className="p-0 overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40"><tr><th className="p-3 text-left text-xs font-semibold text-muted-foreground">Type</th><th className="p-3 text-left text-xs font-semibold text-muted-foreground">Details</th><th className="p-3 text-left text-xs font-semibold text-muted-foreground">Date</th><th className="p-3 text-right text-xs font-semibold text-muted-foreground">Amount</th></tr></thead>
            <tbody>
              {transactions.map((t) => (
                <tr
                  key={t.id}
                  className={`border-t border-border/40 hover:bg-muted/30 transition-colors ${t.type === "bill" ? "cursor-pointer" : ""}`}
                  onClick={() => t.type === "bill" && t.bill && setSelectedBill(t.bill)}
                >
                  <td className="p-3">
                    {t.type === "bill" ? (
                      <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">Bill</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-accent text-accent-foreground text-xs font-medium inline-flex items-center gap-1"><ArrowLeftRight className="h-3 w-3" />Transfer</span>
                    )}
                  </td>
                  <td className="p-3 font-medium">
                    {t.type === "bill" ? t.bill!.bill_number : `${t.transfer!.from_mobile ?? "?"} → ${t.transfer!.to_mobile ?? "?"}`}
                  </td>
                  <td className="p-3 text-muted-foreground">{formatDateTime(t.created_at)}</td>
                  <td className="p-3 text-right font-semibold">
                    {t.type === "bill" ? formatCurrency(t.bill!.total_amount) : `${t.transfer!.points} pts`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {transactions.length === 0 && <p className="text-center text-muted-foreground py-8 text-sm">No transactions found</p>}
        </CardContent>
      </Card>

      <BillDetailDialog bill={selectedBill} onClose={() => setSelectedBill(null)} />
    </div>
  );
}
