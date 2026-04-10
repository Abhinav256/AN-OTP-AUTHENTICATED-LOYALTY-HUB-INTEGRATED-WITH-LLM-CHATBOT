import { useEffect, useState, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Trash2, Plus, Camera, Zap, Hand, Search } from "lucide-react";
import type { ProductRecord, DraftBillItem, BillRecord, SectionId } from "@/lib/pharmacy";
import { formatCurrency } from "@/lib/pharmacy";
import BillDetailDialog from "@/components/shared/BillDetailDialog";

const RAZORPAY_KEY = "rzp_test_SXjtYOK29LwkcB";

interface RequisitionCandidate {
  product: ProductRecord;
  remaining: number;
}

interface Props { onNavigate: (id: SectionId) => void }

export default function BillingSection({ onNavigate: _ }: Props) {
  const [mode, setMode] = useState<"fast" | "manual">("fast");
  const [items, setItems] = useState<DraftBillItem[]>([]);
  const [mobile, setMobile] = useState("");
  const [loyaltyPoints, setLoyaltyPoints] = useState<number | null>(null);
  const [redeemPoints, setRedeemPoints] = useState(0);
  const [paymentMode, setPaymentMode] = useState("upi");
  const [gstPct, setGstPct] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [scanning, setScanning] = useState(false);
  const [completedBill, setCompletedBill] = useState<BillRecord | null>(null);
  const [reqCandidates, setReqCandidates] = useState<RequisitionCandidate[]>([]);
  const [showReqDialog, setShowReqDialog] = useState(false);
  const [reqQuantities, setReqQuantities] = useState<Record<string, number>>({});
  const [reqDates, setReqDates] = useState<Record<string, string>>({});
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    supabase.from("products").select("*").then(({ data }) => setProducts((data as ProductRecord[]) ?? []));
    supabase.from("settings").select("gst_percentage").limit(1).single().then(({ data }) => {
      if (data) setGstPct(Number((data as any).gst_percentage));
    });
  }, []);

  // Auto-fetch loyalty when mobile reaches 10 digits
  useEffect(() => {
    if (mobile.length === 10) {
      supabase.from("customers").select("loyalty_points").eq("mobile", mobile).maybeSingle().then(({ data }) => {
        if (data) { setLoyaltyPoints((data as any).loyalty_points); }
        else { setLoyaltyPoints(0); }
      });
    } else {
      setLoyaltyPoints(null);
      setRedeemPoints(0);
    }
  }, [mobile]);

  const addItem = (p: ProductRecord) => {
    const currentInBill = items.find(i => i.product_id === p.id)?.quantity ?? 0;
    if (currentInBill + 1 > p.quantity) {
      toast.error(`Insufficient stock for ${p.name}. Available: ${p.quantity}`);
      return;
    }
    setItems((prev) => {
      const existing = prev.find((i) => i.product_id === p.id);
      if (existing) return prev.map((i) => i.product_id === p.id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...prev, { product_id: p.id, product_name: p.name, barcode_value: p.barcode_value, purchase_price: p.purchase_price, selling_price: p.mrp || p.selling_price, quantity: 1 }];
    });
  };

  const removeItem = (idx: number) => setItems((prev) => prev.filter((_, i) => i !== idx));
  const updateQty = (idx: number, qty: number) => {
    if (qty < 1) return removeItem(idx);
    const item = items[idx];
    const product = products.find(p => p.id === item.product_id);
    if (product && qty > product.quantity) {
      toast.error(`Only ${product.quantity} available for ${item.product_name}`);
      return;
    }
    setItems((prev) => prev.map((item, i) => i === idx ? { ...item, quantity: qty } : item));
  };

  const subtotal = items.reduce((s, i) => s + i.selling_price * i.quantity, 0);
  const gstAmount = subtotal * (gstPct / 100);
  const total = subtotal + gstAmount - redeemPoints;

  const handleMobileKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") e.preventDefault();
  };

  const startScan = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setScanning(true);
      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      const reader = new BrowserMultiFormatReader();
      reader.decodeFromVideoDevice(undefined, videoRef.current!, (result) => {
        if (result) {
          const code = result.getText();
          const found = products.find((p) => p.barcode_value === code);
          if (found) { addItem(found); toast.success(`Added: ${found.name}`); }
          else toast.error(`Product not found for barcode: ${code}`);
        }
      });
    } catch { toast.error("Camera not available"); }
  };

  const stopScan = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setScanning(false);
  };

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if ((window as any).Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleCompleteBill = () => {
    if (items.length === 0) return toast.error("Add items to the bill");
    if (paymentMode === "upi") initiateRazorpay();
    else completeBill();
  };

  const initiateRazorpay = async () => {
    const loaded = await loadRazorpayScript();
    if (!loaded) { toast.error("Failed to load payment gateway"); return; }

    const amountInPaise = Math.round(total * 100);
    const options: any = {
      key: RAZORPAY_KEY,
      amount: amountInPaise,
      currency: "INR",
      name: "Pharmacy OS",
      description: "Bill Payment",
      handler: () => {
        toast.success("Payment successful!");
        completeBill();
      },
      prefill: { contact: mobile || "" },
      theme: { color: "#6366f1" },
      modal: { ondismiss: () => toast.info("Payment cancelled") },
    };
    // Prefer UPI method
    (options as any).config = { display: { preferences: { show_default_blocks: true } } };

    const rzp = new (window as any).Razorpay(options);
    rzp.open();
  };

  const checkRequisitionThreshold = useCallback(async (soldItems: DraftBillItem[]) => {
    // Refresh products to get updated quantities
    const { data: freshProds } = await supabase.from("products").select("*");
    const updatedProducts = (freshProds as ProductRecord[]) ?? [];
    setProducts(updatedProducts);

    const candidates: RequisitionCandidate[] = [];
    for (const soldItem of soldItems) {
      const product = updatedProducts.find(p => p.id === soldItem.product_id);
      if (!product) continue;

      // Original purchased quantity = current qty (after deduction was already done by process_bill refresh)
      // We check if remaining stock is ≤ 10% of what was originally stocked
      // We approximate: if product.quantity is now very low relative to what was sold
      // Simple approach: if remaining qty <= 10, trigger (for any product)
      // Better: check if remaining <= 10% of (remaining + totalSoldFromBills)
      // Simplest practical approach: remaining ≤ 10% means product.quantity is very low
      const remaining = product.quantity;
      if (remaining <= Math.ceil(soldItem.quantity * 0.1) || remaining <= 5) {
        candidates.push({ product, remaining });
      }
    }

    if (candidates.length > 0) {
      setReqCandidates(candidates);
      const defaultQtys: Record<string, number> = {};
      const defaultDates: Record<string, string> = {};
      const today = new Date().toISOString().slice(0, 10);
      candidates.forEach(c => {
        defaultQtys[c.product.id] = 100;
        defaultDates[c.product.id] = today;
      });
      setReqQuantities(defaultQtys);
      setReqDates(defaultDates);
      setShowReqDialog(true);
    }
  }, []);

  const submitRequisitions = async () => {
    for (const c of reqCandidates) {
      await supabase.from("purchase_requisitions").insert({
        product_id: c.product.id,
        product_name: c.product.name,
        quantity: reqQuantities[c.product.id] || 100,
        purchase_date: reqDates[c.product.id] || new Date().toISOString().slice(0, 10),
        supplier_id: (c.product as any).supplier_id || null,
        supplier_name: (c.product as any).supplier_name || "",
      } as any);
    }
    toast.success("Added to Purchase Requisition");
    setShowReqDialog(false);
    setReqCandidates([]);
  };

  const completeBill = async () => {
    setSubmitting(true);
    const billItems = items.map((i) => ({
      product_id: i.product_id, product_name: i.product_name, barcode: i.barcode_value,
      purchase_price: i.purchase_price, selling_price: i.selling_price, quantity: i.quantity,
    }));

    const { data, error } = await supabase.rpc("process_bill", {
      _items: billItems as any, _mobile: mobile || undefined,
      _payment_mode: paymentMode, _redeem_points: redeemPoints, _created_by: undefined,
    });

    if (error) { setSubmitting(false); return toast.error(error.message); }

    // Deduct stock
    for (const item of items) {
      await supabase.from("products").update({ quantity: (products.find(p => p.id === item.product_id)?.quantity ?? 0) - item.quantity }).eq("id", item.product_id);
    }

    const billId = (data as any)?.bill_id;
    toast.success("Bill created!");

    if (billId) {
      const { data: billData } = await supabase.from("bills").select("*").eq("id", billId).single();
      if (billData) setCompletedBill(billData as BillRecord);
    }

    // Check stock threshold for requisition
    const soldItemsCopy = [...items];

    // Refresh products
    const { data: freshProds } = await supabase.from("products").select("*");
    setProducts((freshProds as ProductRecord[]) ?? []);

    setSubmitting(false);
    setItems([]); setMobile(""); setLoyaltyPoints(null); setRedeemPoints(0);

    // Check low stock after a brief delay
    setTimeout(() => checkRequisitionThreshold(soldItemsCopy), 500);
  };

  const filteredProducts = products.filter((p) => p.name.toLowerCase().includes(searchTerm.toLowerCase()) || p.barcode_value.includes(searchTerm));

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex gap-2">
        <Button variant={mode === "fast" ? "default" : "outline"} onClick={() => setMode("fast")}><Zap className="h-4 w-4 mr-1" />Fast Mode</Button>
        <Button variant={mode === "manual" ? "default" : "outline"} onClick={() => setMode("manual")}><Hand className="h-4 w-4 mr-1" />Manual Mode</Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="glass-card">
          <CardHeader><CardTitle className="text-lg">Bill Items</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {mode === "manual" && (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Search product or barcode…" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                </div>
                {searchTerm && (
                  <div className="max-h-40 overflow-auto border rounded-lg divide-y">
                    {filteredProducts.map((p) => (
                      <button key={p.id} className="w-full text-left p-2 hover:bg-muted/50 text-sm flex justify-between" onClick={() => { addItem(p); setSearchTerm(""); }}>
                        <span>{p.name} {p.quantity <= 0 ? <span className="text-destructive">(Out of stock)</span> : <span className="text-muted-foreground">(Qty: {p.quantity})</span>}</span>
                        <span className="text-muted-foreground">{formatCurrency(p.mrp || p.selling_price)}</span>
                      </button>
                    ))}
                    {filteredProducts.length === 0 && <p className="p-2 text-sm text-muted-foreground">No results</p>}
                  </div>
                )}
              </div>
            )}

            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50"><tr><th className="p-2 text-left">Product</th><th className="p-2 w-20">Qty</th><th className="p-2 w-24 text-right">Total</th><th className="p-2 w-10"></th></tr></thead>
                <tbody>
                  {items.map((item, idx) => (
                    <tr key={idx} className="border-t">
                      <td className="p-2">{item.product_name}</td>
                      <td className="p-2"><Input type="number" className="h-7 w-16 text-center" min={1} value={item.quantity} onChange={(e) => updateQty(idx, Number(e.target.value))} /></td>
                      <td className="p-2 text-right">{formatCurrency(item.selling_price * item.quantity)}</td>
                      <td className="p-2"><Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => removeItem(idx)}><Trash2 className="h-3 w-3" /></Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {items.length === 0 && <p className="text-center text-muted-foreground py-6 text-sm">No items added</p>}
            </div>

            <Button variant="outline" size="sm" onClick={() => setItems([])}>Clear</Button>

            <div className="space-y-2 border-t pt-3 text-sm">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
              <div className="flex justify-between"><span>GST ({gstPct}%)</span><span>{formatCurrency(gstAmount)}</span></div>
              {redeemPoints > 0 && <div className="flex justify-between text-success"><span>Points Redeemed</span><span>-{formatCurrency(redeemPoints)}</span></div>}
              <div className="flex justify-between font-bold text-base border-t pt-2"><span>Total</span><span>{formatCurrency(total)}</span></div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Mobile (optional)</Label>
                <Input value={mobile} onChange={(e) => setMobile(e.target.value)} onKeyDown={handleMobileKeyDown} placeholder="9876543210" maxLength={10} className="h-10 text-base" />
                {loyaltyPoints !== null && <p className="text-xs text-muted-foreground">{loyaltyPoints} pts available</p>}
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Redeem</Label>
                <Input type="number" min={0} max={loyaltyPoints ?? 0} value={redeemPoints} onChange={(e) => setRedeemPoints(Math.min(Number(e.target.value), loyaltyPoints ?? 0))} className="h-8" />
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant={paymentMode === "upi" ? "default" : "outline"} size="sm" onClick={() => setPaymentMode("upi")}>UPI</Button>
              <Button variant={paymentMode === "cash" ? "default" : "outline"} size="sm" onClick={() => setPaymentMode("cash")}>Cash</Button>
            </div>

            <Button className="w-full" size="lg" onClick={handleCompleteBill} disabled={submitting || items.length === 0}>
              {submitting ? "Processing…" : "Complete Bill"}
            </Button>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardHeader><CardTitle className="text-lg">{mode === "fast" ? "Barcode Scanner" : "Product List"}</CardTitle></CardHeader>
          <CardContent>
            {mode === "fast" ? (
              <div className="space-y-4">
                <div className="aspect-video bg-muted rounded-lg overflow-hidden relative">
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                  {!scanning && <div className="absolute inset-0 flex items-center justify-center"><Camera className="h-12 w-12 text-muted-foreground/50" /></div>}
                </div>
                {scanning ? (
                  <Button variant="destructive" className="w-full" onClick={stopScan}>Stop Scanner</Button>
                ) : (
                  <Button className="w-full" onClick={startScan}><Camera className="h-4 w-4 mr-2" />Start Scan</Button>
                )}
              </div>
            ) : (
              <div className="space-y-2 overflow-auto" style={{ maxHeight: "calc(100vh - 220px)" }}>
                {products.map((p) => (
                  <button key={p.id} className={`w-full flex justify-between items-center p-3 rounded-lg hover:bg-muted/50 transition-colors text-sm ${p.quantity <= 0 ? "opacity-50" : ""}`} onClick={() => addItem(p)} disabled={p.quantity <= 0}>
                    <div className="text-left">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.barcode_value} • Qty: {p.quantity}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{formatCurrency(p.mrp || p.selling_price)}</span>
                      <Plus className="h-4 w-4 text-primary" />
                    </div>
                  </button>
                ))}
                {products.length === 0 && <p className="text-center text-muted-foreground py-8">No products. Add products first.</p>}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Purchase Requisition Popup */}
      <Dialog open={showReqDialog} onOpenChange={setShowReqDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>⚠️ Low Stock Alert</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">The following products are running low. Add to Purchase Requisition?</p>
            {reqCandidates.map((c) => (
              <div key={c.product.id} className="border rounded-lg p-3 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-medium text-sm">{c.product.name}</span>
                  <span className="text-xs text-destructive">Only {c.remaining} left</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-xs">Quantity</Label>
                    <Input type="number" min={1} value={reqQuantities[c.product.id] || 100} onChange={(e) => setReqQuantities(prev => ({ ...prev, [c.product.id]: Number(e.target.value) }))} className="h-8" />
                  </div>
                  <div>
                    <Label className="text-xs">Purchase Date</Label>
                    <Input type="date" value={reqDates[c.product.id] || ""} onChange={(e) => setReqDates(prev => ({ ...prev, [c.product.id]: e.target.value }))} className="h-8" />
                  </div>
                </div>
              </div>
            ))}
            <div className="flex gap-2">
              <Button className="flex-1" onClick={submitRequisitions}>Yes, Add to Requisition</Button>
              <Button variant="outline" className="flex-1" onClick={() => setShowReqDialog(false)}>Skip</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <BillDetailDialog bill={completedBill} onClose={() => setCompletedBill(null)} />
    </div>
  );
}
