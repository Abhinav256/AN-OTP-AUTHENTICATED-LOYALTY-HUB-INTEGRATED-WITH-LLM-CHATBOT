import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Package, AlertTriangle } from "lucide-react";
import type { ProductRecord, SectionId } from "@/lib/pharmacy";

interface Props { onNavigate: (id: SectionId) => void }

export default function MyStockSection({ onNavigate: _ }: Props) {
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    supabase.from("products").select("*").order("name").then(({ data }) => {
      setProducts((data as ProductRecord[]) ?? []);
    });
  }, []);

  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.barcode_value.includes(search)
  );

  const totalProducts = products.length;
  const totalQty = products.reduce((s, p) => s + p.quantity, 0);
  const lowStock = products.filter(p => p.quantity > 0 && p.quantity <= 5).length;
  const outOfStock = products.filter(p => p.quantity <= 0).length;

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="glass-card">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold">{totalProducts}</p>
            <p className="text-xs text-muted-foreground">Total Products</p>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold">{totalQty}</p>
            <p className="text-xs text-muted-foreground">Total Quantity</p>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-warning">{lowStock}</p>
            <p className="text-xs text-muted-foreground">Low Stock</p>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-destructive">{outOfStock}</p>
            <p className="text-xs text-muted-foreground">Out of Stock</p>
          </CardContent>
        </Card>
      </div>

      <Card className="glass-card">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Package className="h-5 w-5" /> Stock Overview
            </CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9 h-9" placeholder="Search product…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="p-3 text-left font-medium">Product Name</th>
                  <th className="p-3 text-left font-medium">Barcode</th>
                  <th className="p-3 text-center font-medium">Qty Available</th>
                  <th className="p-3 text-center font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id} className="border-t hover:bg-muted/30 transition-colors">
                    <td className="p-3 font-medium">{p.name}</td>
                    <td className="p-3 text-muted-foreground text-xs font-mono">{p.barcode_value}</td>
                    <td className="p-3 text-center font-semibold">{p.quantity}</td>
                    <td className="p-3 text-center">
                      {p.quantity <= 0 ? (
                        <Badge variant="destructive" className="text-xs">Out of Stock</Badge>
                      ) : p.quantity <= 5 ? (
                        <Badge variant="outline" className="text-xs border-warning text-warning flex items-center gap-1 w-fit mx-auto">
                          <AlertTriangle className="h-3 w-3" /> Low
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs border-green-500 text-green-600">In Stock</Badge>
                      )}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">No products found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
