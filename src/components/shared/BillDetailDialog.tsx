import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate, formatDateTime, type BillRecord, type BillItemRecord } from "@/lib/pharmacy";
import { Printer, X } from "lucide-react";

interface Props {
  bill: BillRecord | null;
  onClose: () => void;
}

export default function BillDetailDialog({ bill, onClose }: Props) {
  const [items, setItems] = useState<BillItemRecord[]>([]);
  const [loaded, setLoaded] = useState<string | null>(null);
  const [store, setStore] = useState<{ name: string; address: string; phone: string } | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase.from("settings").select("store_name, store_address, store_phone").limit(1).single().then(({ data }) => {
      if (data) setStore({ name: (data as any).store_name, address: (data as any).store_address, phone: (data as any).store_phone });
    });
  }, []);

  if (bill && bill.id !== loaded) {
    supabase.from("bill_items").select("*").eq("bill_id", bill.id).then(({ data }) => {
      setItems((data as BillItemRecord[]) ?? []);
      setLoaded(bill.id);
    });
  }

  const handlePrint = () => {
    if (!printRef.current) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`
      <html><head><title>Bill ${bill?.bill_number}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; max-width: 400px; margin: 0 auto; font-size: 12px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { padding: 4px 6px; text-align: left; }
        th { border-bottom: 1px solid #333; font-size: 11px; }
        td { border-bottom: 1px solid #eee; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .bold { font-weight: bold; }
        .separator { border-top: 1px dashed #999; margin: 8px 0; }
        .store-name { font-size: 16px; font-weight: bold; }
        .small { font-size: 10px; color: #666; }
      </style></head><body>
      ${printRef.current.innerHTML}
      </body></html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  return (
    <Dialog open={!!bill} onOpenChange={() => { onClose(); setLoaded(null); setItems([]); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Bill #{bill?.bill_number}</span>
            <span className="text-xs font-normal text-muted-foreground">{bill ? formatDateTime(bill.created_at) : ""}</span>
          </DialogTitle>
        </DialogHeader>

        <div ref={printRef} className="space-y-3 text-sm">
          {store && (
            <div className="text-center border-b pb-3 space-y-0.5">
              <p className="font-bold text-base">{store.name}</p>
              {store.address && <p className="text-xs text-muted-foreground">{store.address}</p>}
              {store.phone && <p className="text-xs text-muted-foreground">Ph: {store.phone}</p>}
            </div>
          )}
          {bill?.mobile_snapshot && (
            <p className="text-xs text-muted-foreground">Customer: {bill.mobile_snapshot}</p>
          )}
          <table className="w-full">
            <thead>
              <tr>
                <th className="text-left pb-2 text-xs font-semibold text-muted-foreground">Item</th>
                <th className="text-right pb-2 text-xs font-semibold text-muted-foreground">Price</th>
                <th className="text-right pb-2 text-xs font-semibold text-muted-foreground">Qty</th>
                <th className="text-right pb-2 text-xs font-semibold text-muted-foreground">Total</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className="border-t border-border/40">
                  <td className="py-2">{i.product_name_snapshot}</td>
                  <td className="py-2 text-right text-muted-foreground">{formatCurrency(i.selling_price)}</td>
                  <td className="py-2 text-right">{i.quantity}</td>
                  <td className="py-2 text-right font-medium">{formatCurrency(i.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {items.length === 0 && <p className="text-center text-muted-foreground py-4 text-xs">Loading items…</p>}

          <div className="border-t pt-3 space-y-1.5">
            <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span>{formatCurrency(bill?.subtotal ?? 0)}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>GST ({bill?.gst_percentage ?? 0}%)</span><span>{formatCurrency(bill?.gst_amount ?? 0)}</span></div>
            {(bill?.loyalty_points_redeemed ?? 0) > 0 && (
              <div className="flex justify-between text-destructive"><span>Points Redeemed</span><span>-{bill!.loyalty_points_redeemed} pts</span></div>
            )}
            {(bill?.loyalty_points_earned ?? 0) > 0 && (
              <div className="flex justify-between text-success"><span>Points Earned</span><span>+{bill!.loyalty_points_earned} pts</span></div>
            )}
            <div className="flex justify-between font-bold text-base pt-1 border-t"><span>Total</span><span>{formatCurrency(bill?.total_amount ?? 0)}</span></div>
            <div className="flex justify-between text-xs text-muted-foreground pt-1">
              <span>Payment: <span className="uppercase font-medium">{bill?.payment_mode}</span></span>
              <span>Status: <span className="font-medium">{bill?.bill_status}</span></span>
            </div>
          </div>
        </div>

        <div className="flex gap-2 pt-2">
          <Button variant="outline" className="flex-1" onClick={() => { onClose(); setLoaded(null); setItems([]); }}>
            <X className="h-4 w-4 mr-1" />Close
          </Button>
          <Button className="flex-1" onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-1" />Print
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
