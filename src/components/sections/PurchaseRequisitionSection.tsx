import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trash2, ClipboardList, Truck, CheckCircle2 } from "lucide-react";
import { formatDate } from "@/lib/pharmacy";
import { toast } from "sonner";
import type { SectionId } from "@/lib/pharmacy";

interface Requisition {
  id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  purchase_date: string;
  status: string;
  supplier_name: string;
  created_at: string;
}

interface Props { onNavigate: (id: SectionId) => void }

export default function PurchaseRequisitionSection({ onNavigate: _ }: Props) {
  const [requisitions, setRequisitions] = useState<Requisition[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRequisitions = async () => {
    const { data } = await supabase
      .from("purchase_requisitions")
      .select("*")
      .order("purchase_date", { ascending: true });
    setRequisitions((data as Requisition[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchRequisitions(); }, []);

  const markOrdered = async (id: string) => {
    await supabase.from("purchase_requisitions").update({ status: "ordered" }).eq("id", id);
    toast.success("Marked as ordered");
    fetchRequisitions();
  };

  const markDelivered = async (id: string) => {
    const { data, error } = await supabase.rpc("deliver_requisition", { _requisition_id: id });
    if (error) { toast.error(error.message); return; }
    toast.success("Delivered! Stock updated.");
    fetchRequisitions();
  };

  const deleteReq = async (id: string) => {
    await supabase.from("purchase_requisitions").delete().eq("id", id);
    toast.success("Removed");
    fetchRequisitions();
  };

  const statusBadge = (status: string) => {
    if (status === "delivered") return <Badge className="bg-green-600 text-white">Delivered</Badge>;
    if (status === "ordered") return <Badge variant="default">Ordered</Badge>;
    return <Badge variant="secondary">Pending</Badge>;
  };

  if (loading) return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading…</div>;

  return (
    <div className="space-y-4 animate-fade-in">
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <ClipboardList className="h-5 w-5" />
            Purchase Requisitions
          </CardTitle>
        </CardHeader>
        <CardContent>
          {requisitions.length === 0 ? (
            <p className="text-center text-muted-foreground py-10">No purchase requisitions yet. They'll appear here when product stock runs low.</p>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="p-3 text-left">Date</th>
                    <th className="p-3 text-left">Supplier</th>
                    <th className="p-3 text-left">Product</th>
                    <th className="p-3 text-right">Quantity</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3 w-36"></th>
                  </tr>
                </thead>
                <tbody>
                  {requisitions.map((r) => (
                    <tr key={r.id} className="border-t hover:bg-muted/30 transition-colors">
                      <td className="p-3">{formatDate(r.purchase_date)}</td>
                      <td className="p-3">{r.supplier_name || "—"}</td>
                      <td className="p-3 font-medium">{r.product_name}</td>
                      <td className="p-3 text-right">{r.quantity}</td>
                      <td className="p-3 text-center">{statusBadge(r.status)}</td>
                      <td className="p-3 flex gap-1 justify-end">
                        {r.status === "pending" && (
                          <Button size="sm" variant="outline" onClick={() => markOrdered(r.id)}>
                            <Truck className="h-3.5 w-3.5 mr-1" /> Ordered
                          </Button>
                        )}
                        {r.status === "ordered" && (
                          <Button size="sm" variant="default" className="bg-green-600 hover:bg-green-700" onClick={() => markDelivered(r.id)}>
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Delivered
                          </Button>
                        )}
                        {r.status !== "delivered" && (
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => deleteReq(r.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
