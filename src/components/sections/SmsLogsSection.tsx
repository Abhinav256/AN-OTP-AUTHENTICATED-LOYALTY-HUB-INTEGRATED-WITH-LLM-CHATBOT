import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTime, type SmsLogRecord, type SectionId } from "@/lib/pharmacy";

interface Props { onNavigate: (id: SectionId) => void }

export default function SmsLogsSection({ onNavigate: _ }: Props) {
  const [logs, setLogs] = useState<SmsLogRecord[]>([]);

  useEffect(() => {
    supabase.from("sms_logs").select("*").order("created_at", { ascending: false }).limit(100).then(({ data }) => setLogs((data as SmsLogRecord[]) ?? []));
  }, []);

  return (
    <div className="animate-fade-in">
      <Card className="glass-card">
        <CardContent className="p-0 overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50"><tr><th className="p-3 text-left">Mobile</th><th className="p-3 text-left">Service</th><th className="p-3">Status</th><th className="p-3 text-left">Message</th><th className="p-3 text-left">Date</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-t">
                  <td className="p-3 font-medium">{l.mobile}</td>
                  <td className="p-3">{l.service}</td>
                  <td className="p-3 text-center"><Badge variant={l.status === "sent" ? "default" : "destructive"}>{l.status}</Badge></td>
                  <td className="p-3 max-w-xs truncate">{l.message}</td>
                  <td className="p-3 text-muted-foreground">{formatDateTime(l.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {logs.length === 0 && <p className="text-center text-muted-foreground py-8">No SMS logs yet</p>}
        </CardContent>
      </Card>
    </div>
  );
}
