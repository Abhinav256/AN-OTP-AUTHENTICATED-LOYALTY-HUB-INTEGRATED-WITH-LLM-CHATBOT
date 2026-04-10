import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Plus, Truck, Trash2, Edit2, ArrowLeft, ClipboardList, ShoppingBag, CheckCircle2 } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/pharmacy";
import type { SectionId } from "@/lib/pharmacy";

interface Supplier {
  id: string;
  name: string;
  phone: string;
  address: string;
  created_at: string;
}

interface SupplierPurchase {
  date: string;
  product_name: string;
  quantity: number;
  cost: number;
}

interface SupplierRequisition {
  id: string;
  product_name: string;
  quantity: number;
  purchase_date: string;
  status: string;
}

interface Props { onNavigate: (id: SectionId) => void }

export default function SuppliersSection({ onNavigate: _ }: Props) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [purchases, setPurchases] = useState<SupplierPurchase[]>([]);
  const [requisitions, setRequisitions] = useState<SupplierRequisition[]>([]);
  const [amountSpent, setAmountSpent] = useState<Record<string, number>>({});

  const fetchSuppliers = async () => {
    const { data } = await supabase.from("suppliers").select("*").order("name");
    setSuppliers((data as Supplier[]) ?? []);
    setLoading(false);
  };

  const fetchAmountSpent = async () => {
    // Get all products with suppliers and their bill items
    const { data: products } = await supabase.from("products").select("id, supplier_id, supplier_name, purchase_price");
    const { data: billItems } = await supabase.from("bill_items").select("product_id, quantity, purchase_price");
    
    if (!products || !billItems) return;
    
    const spent: Record<string, number> = {};
    for (const item of billItems) {
      const product = products.find((p: any) => p.id === item.product_id);
      if (product && (product as any).supplier_id) {
        const sid = (product as any).supplier_id;
        spent[sid] = (spent[sid] || 0) + (item.purchase_price * item.quantity);
      }
    }
    
    // Also count delivered requisitions
    const { data: deliveredReqs } = await supabase.from("purchase_requisitions").select("supplier_id, quantity").eq("status", "delivered");
    // We approximate cost from products purchase price
    
    setAmountSpent(spent);
  };

  useEffect(() => { fetchSuppliers(); fetchAmountSpent(); }, []);

  const handleSave = async () => {
    if (!name.trim()) return toast.error("Supplier name is required");
    if (editId) {
      await supabase.from("suppliers").update({ name: name.trim(), phone, address }).eq("id", editId);
      toast.success("Supplier updated");
    } else {
      await supabase.from("suppliers").insert({ name: name.trim(), phone, address } as any);
      toast.success("Supplier added");
    }
    setShowForm(false); setEditId(null); setName(""); setPhone(""); setAddress("");
    fetchSuppliers();
  };

  const handleEdit = (s: Supplier) => {
    setEditId(s.id); setName(s.name); setPhone(s.phone); setAddress(s.address); setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    await supabase.from("suppliers").delete().eq("id", id);
    toast.success("Supplier removed");
    fetchSuppliers();
  };

  const openSupplierDetail = async (supplier: Supplier) => {
    setSelectedSupplier(supplier);
    
    // Fetch purchases (products with this supplier that were sold via bill_items)
    const { data: products } = await supabase.from("products").select("id, name, purchase_price").eq("supplier_id", supplier.id);
    if (products && products.length > 0) {
      const productIds = products.map((p: any) => p.id);
      const { data: items } = await supabase.from("bill_items").select("product_id, quantity, purchase_price, created_at").in("product_id", productIds).order("created_at", { ascending: false });
      const purchaseList: SupplierPurchase[] = (items ?? []).map((i: any) => {
        const prod = products.find((p: any) => p.id === i.product_id);
        return {
          date: i.created_at,
          product_name: prod ? (prod as any).name : "Unknown",
          quantity: i.quantity,
          cost: i.purchase_price * i.quantity,
        };
      });
      setPurchases(purchaseList);
    } else {
      setPurchases([]);
    }
    
    // Fetch requisitions for this supplier
    const { data: reqs } = await supabase.from("purchase_requisitions").select("*").eq("supplier_id", supplier.id).order("purchase_date", { ascending: true });
    setRequisitions((reqs as SupplierRequisition[]) ?? []);
  };

  const markOrdered = async (id: string) => {
    await supabase.from("purchase_requisitions").update({ status: "ordered" }).eq("id", id);
    toast.success("Marked as ordered");
    if (selectedSupplier) openSupplierDetail(selectedSupplier);
  };

  const markDelivered = async (id: string) => {
    const { error } = await supabase.rpc("deliver_requisition", { _requisition_id: id });
    if (error) { toast.error(error.message); return; }
    toast.success("Delivered! Stock updated.");
    if (selectedSupplier) openSupplierDetail(selectedSupplier);
  };

  if (loading) return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading…</div>;

  if (selectedSupplier) {
    return (
      <div className="space-y-4 animate-fade-in">
        <Button variant="ghost" onClick={() => setSelectedSupplier(null)} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> Back to Suppliers
        </Button>
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Truck className="h-5 w-5" /> {selectedSupplier.name}
            </CardTitle>
            <div className="text-sm text-muted-foreground">
              {selectedSupplier.phone && <span>📞 {selectedSupplier.phone}</span>}
              {selectedSupplier.address && <span className="ml-3">📍 {selectedSupplier.address}</span>}
            </div>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="purchases">
              <TabsList>
                <TabsTrigger value="purchases"><ShoppingBag className="h-4 w-4 mr-1" /> Purchases</TabsTrigger>
                <TabsTrigger value="requisitions"><ClipboardList className="h-4 w-4 mr-1" /> Requisitions</TabsTrigger>
              </TabsList>
              <TabsContent value="purchases">
                {purchases.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No purchases recorded from this supplier yet.</p>
                ) : (
                  <div className="border rounded-lg overflow-hidden mt-3">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="p-3 text-left">Date</th>
                          <th className="p-3 text-left">Product</th>
                          <th className="p-3 text-right">Qty</th>
                          <th className="p-3 text-right">Cost</th>
                        </tr>
                      </thead>
                      <tbody>
                        {purchases.map((p, i) => (
                          <tr key={i} className="border-t hover:bg-muted/30">
                            <td className="p-3">{formatDate(p.date)}</td>
                            <td className="p-3 font-medium">{p.product_name}</td>
                            <td className="p-3 text-right">{p.quantity}</td>
                            <td className="p-3 text-right">{formatCurrency(p.cost)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </TabsContent>
              <TabsContent value="requisitions">
                {requisitions.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No requisitions for this supplier.</p>
                ) : (
                  <div className="border rounded-lg overflow-hidden mt-3">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="p-3 text-left">Date</th>
                          <th className="p-3 text-left">Product</th>
                          <th className="p-3 text-right">Qty</th>
                          <th className="p-3 text-center">Status</th>
                          <th className="p-3 w-32"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {requisitions.map((r) => (
                          <tr key={r.id} className="border-t hover:bg-muted/30">
                            <td className="p-3">{formatDate(r.purchase_date)}</td>
                            <td className="p-3 font-medium">{r.product_name}</td>
                            <td className="p-3 text-right">{r.quantity}</td>
                            <td className="p-3 text-center">
                              {r.status === "delivered" ? <Badge className="bg-green-600 text-white">Delivered</Badge> :
                               r.status === "ordered" ? <Badge variant="default">Ordered</Badge> :
                               <Badge variant="secondary">Pending</Badge>}
                            </td>
                            <td className="p-3 flex gap-1 justify-end">
                              {r.status === "pending" && (
                                <Button size="sm" variant="outline" onClick={() => markOrdered(r.id)}>Ordered</Button>
                              )}
                              {r.status === "ordered" && (
                                <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => markDelivered(r.id)}>
                                  <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Delivered
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <Card className="glass-card">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Truck className="h-5 w-5" /> Suppliers
            </CardTitle>
            <Button size="sm" onClick={() => { setEditId(null); setName(""); setPhone(""); setAddress(""); setShowForm(true); }}>
              <Plus className="h-4 w-4 mr-1" /> Add Supplier
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {suppliers.length === 0 ? (
            <p className="text-center text-muted-foreground py-10">No suppliers added yet.</p>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="p-3 text-left">Supplier Name</th>
                    <th className="p-3 text-left">Phone</th>
                    <th className="p-3 text-right">Amount Spent</th>
                    <th className="p-3 w-28"></th>
                  </tr>
                </thead>
                <tbody>
                  {suppliers.map((s) => (
                    <tr key={s.id} className="border-t hover:bg-muted/30 transition-colors cursor-pointer" onClick={() => openSupplierDetail(s)}>
                      <td className="p-3 font-medium">{s.name}</td>
                      <td className="p-3 text-muted-foreground">{s.phone || "—"}</td>
                      <td className="p-3 text-right font-semibold">{formatCurrency(amountSpent[s.id] || 0)}</td>
                      <td className="p-3 flex gap-1 justify-end" onClick={(e) => e.stopPropagation()}>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleEdit(s)}><Edit2 className="h-3.5 w-3.5" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => handleDelete(s.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editId ? "Edit Supplier" : "Add Supplier"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Supplier Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. ABC Pharmaceuticals" />
            </div>
            <div className="space-y-1">
              <Label>Phone</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" />
            </div>
            <div className="space-y-1">
              <Label>Address</Label>
              <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="City, State" />
            </div>
            <Button className="w-full" onClick={handleSave}>{editId ? "Update" : "Add Supplier"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
