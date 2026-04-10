import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate, getFrequentBuyerLabel, type CustomerRecord, type SectionId } from "@/lib/pharmacy";
import { Search, ArrowUpDown } from "lucide-react";

interface Props { onNavigate: (id: SectionId) => void }

type SortKey = "mobile" | "status" | "loyalty_points" | "total_spend" | "visit_count" | "last_purchase_at";
type SortDir = "asc" | "desc";

export default function CustomersSection({ onNavigate: _ }: Props) {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  useEffect(() => {
    supabase.from("customers").select("*").order("updated_at", { ascending: false }).then(({ data }) => setCustomers((data as CustomerRecord[]) ?? []));
  }, []);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      if (sortDir === "asc") setSortDir("desc");
      else { setSortKey(null); setSortDir("asc"); }
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const filtered = customers.filter((c) => c.mobile.includes(search));

  const sorted = [...filtered].sort((a, b) => {
    if (!sortKey) return 0;
    let av: any, bv: any;
    if (sortKey === "status") {
      av = getFrequentBuyerLabel(a);
      bv = getFrequentBuyerLabel(b);
    } else {
      av = a[sortKey];
      bv = b[sortKey];
    }
    if (av == null) av = "";
    if (bv == null) bv = "";
    const cmp = typeof av === "number" ? av - bv : String(av).localeCompare(String(bv));
    return sortDir === "asc" ? cmp : -cmp;
  });

  const columns: { key: SortKey; label: string; align?: string }[] = [
    { key: "mobile", label: "Mobile" },
    { key: "status", label: "Status" },
    { key: "loyalty_points", label: "Points", align: "text-right" },
    { key: "total_spend", label: "Spend", align: "text-right" },
    { key: "visit_count", label: "Visits", align: "text-right" },
    { key: "last_purchase_at", label: "Last Purchase" },
  ];

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search by mobile…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <Card className="glass-card">
        <CardContent className="p-0">
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  {columns.map((col) => (
                    <th key={col.key} className={`p-3 ${col.align || "text-left"}`}>
                      <button
                        className="inline-flex items-center gap-1 hover:text-primary transition-colors"
                        onClick={() => toggleSort(col.key)}
                      >
                        {col.label}
                        <ArrowUpDown
                          className={`h-3.5 w-3.5 transition-colors ${sortKey === col.key ? "text-green-500" : "text-muted-foreground/50"}`}
                        />
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sorted.map((c) => (
                  <tr key={c.id} className="border-t hover:bg-muted/30 transition-colors">
                    <td className="p-3 font-medium">{c.mobile}</td>
                    <td className="p-3"><Badge variant="secondary">{getFrequentBuyerLabel(c)}</Badge></td>
                    <td className="p-3 text-right">{c.loyalty_points}</td>
                    <td className="p-3 text-right">{formatCurrency(c.total_spend)}</td>
                    <td className="p-3 text-right">{c.visit_count}</td>
                    <td className="p-3">{formatDate(c.last_purchase_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {sorted.length === 0 && <p className="text-center text-muted-foreground py-8">No customers found</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
