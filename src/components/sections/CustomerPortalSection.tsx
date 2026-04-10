import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { formatCurrency, formatDate, type CustomerRecord, type BillRecord, type SectionId } from "@/lib/pharmacy";
import BillDetailDialog from "@/components/shared/BillDetailDialog";

interface Props { onNavigate: (id: SectionId) => void }

export default function CustomerPortalSection({ onNavigate: _ }: Props) {
  const [mobile, setMobile] = useState("");
  const [step, setStep] = useState<"mobile" | "portal">("mobile");
  const [customer, setCustomer] = useState<CustomerRecord | null>(null);
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedBill, setSelectedBill] = useState<BillRecord | null>(null);

  const login = async () => {
    if (mobile.length < 10) return toast.error("Enter valid mobile");
    setLoading(true);
    const { data: cust } = await supabase.from("customers").select("*").eq("mobile", mobile).maybeSingle();
    setCustomer(cust as CustomerRecord | null);
    if (cust) {
      const { data: b } = await supabase.from("bills").select("*").eq("mobile_snapshot", mobile).order("created_at", { ascending: false }).limit(20);
      setBills((b as BillRecord[]) ?? []);
    }
    setLoading(false);
    setStep("portal");
  };

  if (step === "portal") {
    return (
      <div className="max-w-xl mx-auto space-y-4 animate-fade-in">
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="text-lg">Welcome, {mobile}</CardTitle>
            <CardDescription>Your loyalty dashboard</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-xl stat-gradient-1 text-center"><p className="text-xs font-medium text-muted-foreground">Points</p><p className="text-2xl font-bold text-primary">{customer?.loyalty_points ?? 0}</p></div>
              <div className="p-4 rounded-xl stat-gradient-2 text-center"><p className="text-xs font-medium text-muted-foreground">Total Spend</p><p className="text-2xl font-bold">{formatCurrency(customer?.total_spend ?? 0)}</p></div>
            </div>
            <h3 className="font-semibold text-sm">Recent Bills</h3>
            {bills.map((b) => (
              <div key={b.id} className="flex justify-between p-3 rounded-lg bg-muted/40 cursor-pointer hover:bg-muted/60 transition-colors" onClick={() => setSelectedBill(b)}>
                <div><p className="font-medium text-sm">{b.bill_number}</p><p className="text-xs text-muted-foreground">{formatDate(b.created_at)}</p></div>
                <p className="font-semibold text-sm">{formatCurrency(b.total_amount)}</p>
              </div>
            ))}
            {bills.length === 0 && <p className="text-sm text-muted-foreground">No bills yet</p>}
            <Button variant="outline" size="sm" onClick={() => { setStep("mobile"); setMobile(""); }}>Logout</Button>
          </CardContent>
        </Card>
        <BillDetailDialog bill={selectedBill} onClose={() => setSelectedBill(null)} />
      </div>
    );
  }

  return (
    <div className="max-w-sm mx-auto animate-fade-in">
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="text-lg">Customer Portal</CardTitle>
          <CardDescription>Enter your mobile to view your loyalty dashboard</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input placeholder="Mobile number" value={mobile} onChange={(e) => setMobile(e.target.value)} maxLength={10} className="h-11" />
          <Button className="w-full h-11 font-semibold" onClick={login} disabled={loading}>{loading ? "Loading…" : "View Dashboard"}</Button>
        </CardContent>
      </Card>
    </div>
  );
}
