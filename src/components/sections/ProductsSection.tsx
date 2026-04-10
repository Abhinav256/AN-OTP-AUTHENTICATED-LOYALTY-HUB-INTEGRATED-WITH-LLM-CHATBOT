import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Trash2, Edit2, Download, Plus, FileSpreadsheet, AlertTriangle } from "lucide-react";
import type { ProductRecord, SectionId } from "@/lib/pharmacy";
import { formatCurrency } from "@/lib/pharmacy";
import JsBarcode from "jsbarcode";

interface Props { onNavigate: (id: SectionId) => void }

interface ImportRow {
  name: string;
  purchase_price: number;
  selling_price: number;
  mrp: number;
  quantity: number;
  expiry_date: string | null;
  supplier_name: string;
  errors: string[];
}

interface SupplierOption { id: string; name: string; }

export default function ProductsSection({ onNavigate: _ }: Props) {
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [name, setName] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [mrp, setMrp] = useState("");
  const [quantity, setQuantity] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [vendorSuggestion, setVendorSuggestion] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [importRows, setImportRows] = useState<ImportRow[]>([]);
  const [importSaving, setImportSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [expiryAlerts, setExpiryAlerts] = useState<ProductRecord[]>([]);

  const loadProducts = async () => {
    const { data } = await supabase.from("products").select("*").order("created_at", { ascending: false });
    const prods = (data as ProductRecord[]) ?? [];
    setProducts(prods);
    // Check expiry alerts (within 1 day)
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(23, 59, 59, 999);
    const alerts = prods.filter(p => {
      if (!p.expiry_date) return false;
      const exp = new Date(p.expiry_date);
      return exp <= tomorrow;
    });
    setExpiryAlerts(alerts);
  };

  useEffect(() => { loadProducts(); loadSuppliers(); }, []);

  const loadSuppliers = async () => {
    const { data } = await supabase.from("suppliers").select("id, name").order("name");
    setSuppliers((data as SupplierOption[]) ?? []);
  };

  // When product name changes, show vendor suggestion
  useEffect(() => {
    if (!name.trim() || name.length < 3) { setVendorSuggestion(""); return; }
    const matchingProducts = products.filter(p => p.name.toLowerCase().includes(name.toLowerCase()) && (p as any).supplier_name);
    if (matchingProducts.length > 0) {
      // Find the cheapest supplier
      const sorted = matchingProducts.sort((a, b) => a.purchase_price - b.purchase_price);
      const cheapest = sorted[0];
      setVendorSuggestion(`💡 Best price from "${(cheapest as any).supplier_name}" at ${formatCurrency(cheapest.purchase_price)}`);
    } else {
      setVendorSuggestion("");
    }
  }, [name, products]);

  const resetForm = () => { setName(""); setPurchasePrice(""); setSellingPrice(""); setMrp(""); setQuantity(""); setExpiryDate(""); setSupplierName(""); setSupplierId(""); setEditId(null); setVendorSuggestion(""); };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    const selectedSupplier = suppliers.find(s => s.id === supplierId);
    const payload: any = {
      name: name.trim(),
      purchase_price: Number(purchasePrice) || 0,
      selling_price: Number(sellingPrice) || 0,
      mrp: Number(mrp) || 0,
      quantity: Number(quantity) || 0,
      expiry_date: expiryDate || null,
      supplier_id: supplierId || null,
      supplier_name: selectedSupplier?.name || supplierName || "",
    };
    if (editId) {
      const { error } = await supabase.from("products").update(payload).eq("id", editId);
      if (error) toast.error(error.message); else toast.success("Product updated!");
    } else {
      const { error } = await supabase.from("products").insert(payload);
      if (error) toast.error(error.message); else toast.success("Product saved & barcode generated!");
    }
    setSaving(false);
    resetForm();
    loadProducts();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Deleted"); loadProducts(); }
  };

  const handleEdit = (p: ProductRecord) => {
    setEditId(p.id);
    setName(p.name);
    setPurchasePrice(String(p.purchase_price));
    setSellingPrice(String(p.selling_price));
    setMrp(String(p.mrp));
    setQuantity(String(p.quantity));
    setExpiryDate(p.expiry_date ? p.expiry_date.slice(0, 10) : "");
    setSupplierId((p as any).supplier_id || "");
    setSupplierName((p as any).supplier_name || "");
  };

  const downloadBarcode = (product: ProductRecord) => {
    const canvas = document.createElement("canvas");
    try {
      JsBarcode(canvas, product.barcode_value || product.id.slice(0, 12), {
        format: "CODE128", width: 2, height: 80, displayValue: true, text: product.name,
      });
      const link = document.createElement("a");
      link.download = `barcode-${product.name}.png`;
      link.href = canvas.toDataURL();
      link.click();
    } catch { toast.error("Barcode generation failed"); }
  };

  const parseExcelDate = (val: any): string | null => {
    if (!val) return null;
    const str = String(val).trim();
    // dd/mm/yyyy
    const match = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (match) {
      const [, d, m, y] = match;
      return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    }
    // Try native parse
    const d = new Date(val);
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    return null;
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const XLSX = await import("xlsx");
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rawData = XLSX.utils.sheet_to_json<Record<string, any>>(sheet);

      const rows: ImportRow[] = [];
      for (const row of rawData) {
        const keys = Object.keys(row);
        const findCol = (patterns: string[]) => {
          for (const k of keys) {
            const lower = k.toLowerCase().trim();
            if (patterns.some(p => lower.includes(p))) return row[k];
          }
          return undefined;
        };

        const productName = findCol(["product name", "product_name", "name", "product"]);
        const purchaseP = findCol(["purchase price", "purchase_price", "cost", "buying", "buy price", "product price"]);
        const sellingP = findCol(["selling price", "selling_price", "sell price"]);
        const mrpVal = findCol(["mrp", "maximum retail", "max retail"]);
        const qtyVal = findCol(["quantity", "qty", "stock"]);
        const expVal = findCol(["expiry", "expiry_date", "expiry date", "exp date", "exp"]);
        const supplierVal = findCol(["supplier", "supplier_name", "vendor", "vendor_name"]);

        const errors: string[] = [];
        const nameStr = productName ? String(productName).trim() : "";
        const pp = Number(purchaseP) || 0;
        const sp = Number(sellingP) || 0;
        const m = Number(mrpVal) || Number(sellingP) || 0;
        const q = Number(qtyVal) || 0;
        const exp = parseExcelDate(expVal);
        const sup = supplierVal ? String(supplierVal).trim() : "";

        if (!nameStr) errors.push("Missing product name");
        if (pp <= 0) errors.push("Invalid purchase price");
        if (sp <= 0) errors.push("Invalid selling price");
        if (m <= 0) errors.push("Invalid MRP");
        if (q <= 0) errors.push("Invalid quantity");
        if (!exp) errors.push("Missing/invalid expiry date");
        if (!sup) errors.push("Missing supplier");

        if (nameStr) {
          rows.push({
            name: nameStr,
            purchase_price: pp,
            selling_price: sp,
            mrp: m,
            quantity: q,
            expiry_date: exp,
            supplier_name: sup,
            errors,
          });
        }
      }

      if (rows.length === 0) {
        toast.error("No products found. Required columns: product name, purchase price, selling price, mrp, quantity, expiry date, supplier");
        return;
      }

      setImportRows(rows);
      setShowImportDialog(true);
    } catch {
      toast.error("Failed to parse Excel file");
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const saveImportedProducts = async () => {
    const validRows = importRows.filter(r => r.errors.length === 0);
    if (validRows.length === 0) { toast.error("No valid rows to import"); return; }
    setImportSaving(true);

    // Match suppliers by name
    const { data: allSuppliers } = await supabase.from("suppliers").select("id, name");
    const supplierMap = new Map((allSuppliers ?? []).map((s: any) => [s.name.toLowerCase(), s]));

    const payload = validRows.map(r => {
      const matched = supplierMap.get(r.supplier_name.toLowerCase());
      return {
        name: r.name,
        purchase_price: r.purchase_price,
        selling_price: r.selling_price,
        mrp: r.mrp,
        quantity: r.quantity,
        expiry_date: r.expiry_date,
        supplier_id: matched?.id || null,
        supplier_name: matched?.name || r.supplier_name,
      };
    });
    const { error } = await supabase.from("products").insert(payload);
    setImportSaving(false);
    if (error) { toast.error(error.message); return; }
    const skipped = importRows.length - validRows.length;
    toast.success(`${validRows.length} products imported!${skipped > 0 ? ` ${skipped} skipped (errors).` : ""}`);
    setShowImportDialog(false);
    setImportRows([]);
    loadProducts();
  };

  const formatExpiry = (d: string | null) => {
    if (!d) return "—";
    return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Expiry Alerts */}
      {expiryAlerts.length > 0 && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-destructive font-semibold mb-2">
              <AlertTriangle className="h-5 w-5" />
              Expiry Alert — {expiryAlerts.length} product(s) expiring within 1 day!
            </div>
            <div className="space-y-1">
              {expiryAlerts.map(p => (
                <p key={p.id} className="text-sm text-destructive/80">
                  • {p.name} — Expires: {formatExpiry(p.expiry_date)} (Qty: {p.quantity})
                </p>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="glass-card">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>{editId ? "Edit Product" : "Add Product"}</CardTitle>
            <div>
              <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileSelect} />
              <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                <FileSpreadsheet className="h-4 w-4 mr-1" />Import from Excel
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Product Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Paracetamol" required />
            </div>
            <div className="space-y-2">
              <Label>Purchase Price (₹)</Label>
              <Input type="number" min="0" step="0.01" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Selling Price (₹)</Label>
              <Input type="number" min="0" step="0.01" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>MRP (₹)</Label>
              <Input type="number" min="0" step="0.01" value={mrp} onChange={(e) => setMrp(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Quantity</Label>
              <Input type="number" min="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Expiry Date</Label>
              <Input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Supplier</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={supplierId}
                onChange={(e) => {
                  setSupplierId(e.target.value);
                  const s = suppliers.find(s => s.id === e.target.value);
                  if (s) setSupplierName(s.name);
                }}
              >
                <option value="">— Select Supplier —</option>
                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            {vendorSuggestion && (
              <div className="md:col-span-3 text-sm text-primary font-medium bg-primary/10 p-2 rounded-lg">
                {vendorSuggestion}
              </div>
            )}
            <div className="md:col-span-3 flex gap-2">
              <Button type="submit" disabled={saving}><Plus className="h-4 w-4 mr-1" />{editId ? "Update" : "Save Product & Generate Barcode"}</Button>
              {editId && <Button type="button" variant="outline" onClick={resetForm}>Cancel</Button>}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="glass-card">
        <CardHeader><CardTitle>Product Inventory</CardTitle></CardHeader>
        <CardContent>
          {products.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No products yet. Add your first product above.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} onEdit={handleEdit} onDelete={handleDelete} onDownload={downloadBarcode} formatExpiry={formatExpiry} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Import Preview Dialog */}
      <Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-auto">
          <DialogHeader><DialogTitle>Import Preview — {importRows.length} products ({importRows.filter(r => r.errors.length === 0).length} valid)</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="p-2 text-left">Name</th>
                  <th className="p-2 text-right">Purchase ₹</th>
                  <th className="p-2 text-right">Selling ₹</th>
                  <th className="p-2 text-right">MRP ₹</th>
                  <th className="p-2 text-right">Qty</th>
                  <th className="p-2 text-left">Expiry</th>
                  <th className="p-2 text-left">Supplier</th>
                  <th className="p-2 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {importRows.map((r, i) => (
                  <tr key={i} className={`border-t ${r.errors.length > 0 ? "bg-destructive/5" : ""}`}>
                    <td className="p-2">{r.name}</td>
                    <td className="p-2 text-right">{r.purchase_price}</td>
                    <td className="p-2 text-right">{r.selling_price}</td>
                    <td className="p-2 text-right">{r.mrp}</td>
                    <td className="p-2 text-right">{r.quantity}</td>
                    <td className="p-2">{r.expiry_date ?? "—"}</td>
                    <td className="p-2">{r.supplier_name || "—"}</td>
                    <td className="p-2">{r.errors.length > 0 ? <span className="text-destructive text-xs">{r.errors.join(", ")}</span> : <span className="text-green-600 text-xs">✓ Valid</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Button className="w-full" onClick={saveImportedProducts} disabled={importSaving || importRows.filter(r => r.errors.length === 0).length === 0}>
              {importSaving ? "Saving…" : `Import ${importRows.filter(r => r.errors.length === 0).length} Valid Products`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProductCard({ product: p, onEdit, onDelete, onDownload, formatExpiry }: {
  product: ProductRecord; onEdit: (p: ProductRecord) => void; onDelete: (id: string) => void; onDownload: (p: ProductRecord) => void; formatExpiry: (d: string | null) => string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isExpiringSoon = p.expiry_date && new Date(p.expiry_date) <= new Date(Date.now() + 86400000);

  useEffect(() => {
    if (canvasRef.current) {
      try {
        JsBarcode(canvasRef.current, p.barcode_value || p.id.slice(0, 12), {
          format: "CODE128", width: 1.5, height: 50, displayValue: false,
        });
      } catch { /* ignore */ }
    }
  }, [p]);

  return (
    <Card className={`glass-card-hover ${isExpiringSoon ? "border-destructive/50" : ""}`}>
      <CardContent className="p-4 space-y-3">
        <div className="flex justify-between items-start">
          <h3 className="font-semibold text-sm">{p.name}</h3>
          <div className="flex gap-1">
            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onDownload(p)}><Download className="h-3.5 w-3.5" /></Button>
            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onEdit(p)}><Edit2 className="h-3.5 w-3.5" /></Button>
            <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => onDelete(p.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1 text-xs text-muted-foreground">
          <span>Buy: {formatCurrency(p.purchase_price)}</span>
          <span>Sell: {formatCurrency(p.selling_price)}</span>
          <span>MRP: {formatCurrency(p.mrp)}</span>
          <span>Qty: {p.quantity}</span>
        </div>
        <div className="text-xs space-y-0.5">
          <span className={isExpiringSoon ? "text-destructive font-semibold" : "text-muted-foreground"}>
            {isExpiringSoon && "⚠ "}Exp: {formatExpiry(p.expiry_date)}
          </span>
          {(p as any).supplier_name && (
            <p className="text-muted-foreground">🏭 {(p as any).supplier_name}</p>
          )}
        </div>
        <canvas ref={canvasRef} className="w-full h-12" />
      </CardContent>
    </Card>
  );
}
