import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import type { SettingsRecord, SectionId } from "@/lib/pharmacy";

interface Props { onNavigate: (id: SectionId) => void }

export default function SettingsSection({ onNavigate: _ }: Props) {
  const [settings, setSettings] = useState<Partial<SettingsRecord>>({
    store_name: "Smart Pharmacy OS", store_address: "", store_phone: "",
    loyalty_percentage: 2, gst_percentage: 5, otp_expiry_minutes: 5, ai_assistant_name: "Medibot",
  });
  const [saving, setSaving] = useState(false);
  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [showPwDialog, setShowPwDialog] = useState(false);
  const [password, setPassword] = useState("");

  useEffect(() => {
    supabase.from("settings").select("*").limit(1).single().then(({ data }) => {
      if (data) { setSettings(data as SettingsRecord); setSettingsId((data as any).id); }
    });
  }, []);

  const requestSave = () => {
    setShowPwDialog(true);
    setPassword("");
  };

  const confirmSave = async () => {
    if (password !== "reddyAbhinav@143") {
      toast.error("Invalid password");
      return;
    }
    setShowPwDialog(false);
    setSaving(true);
    const payload = {
      store_name: settings.store_name, store_address: settings.store_address, store_phone: settings.store_phone,
      loyalty_percentage: Number(settings.loyalty_percentage), gst_percentage: Number(settings.gst_percentage),
      otp_expiry_minutes: Number(settings.otp_expiry_minutes), ai_assistant_name: settings.ai_assistant_name,
    };
    if (settingsId) {
      const { error } = await supabase.from("settings").update(payload).eq("id", settingsId);
      if (error) toast.error(error.message); else toast.success("Settings saved!");
    } else {
      const { data, error } = await supabase.from("settings").insert(payload).select().single();
      if (error) toast.error(error.message); else { toast.success("Settings created!"); setSettingsId((data as any).id); }
    }
    setSaving(false);
  };

  const f = (key: keyof SettingsRecord, label: string, type = "text") => (
    <div className="space-y-1" key={key}>
      <Label className="text-sm">{label}</Label>
      <Input
        type={type}
        value={String((settings as any)[key] ?? "")}
        onChange={(e) => setSettings((s) => ({ ...s, [key]: type === "number" ? e.target.value : e.target.value }))}
        onBlur={(e) => {
          if (type === "number") {
            setSettings((s) => ({ ...s, [key]: Number(e.target.value) || 0 }));
          }
        }}
      />
    </div>
  );

  return (
    <div className="max-w-2xl space-y-6 animate-fade-in">
      <Card className="glass-card">
        <CardHeader><CardTitle>Store Settings</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {f("store_name", "Store Name")}
          {f("store_address", "Store Address")}
          {f("store_phone", "Store Phone")}
        </CardContent>
      </Card>
      <Card className="glass-card">
        <CardHeader><CardTitle>Business Rules</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {f("gst_percentage", "GST %", "number")}
          {f("loyalty_percentage", "Loyalty Points %", "number")}
          {f("otp_expiry_minutes", "OTP Expiry (minutes)", "number")}
          {f("ai_assistant_name", "AI Assistant Name")}
        </CardContent>
      </Card>
      <Button onClick={requestSave} disabled={saving}>{saving ? "Saving…" : "Save Settings"}</Button>

      <Dialog open={showPwDialog} onOpenChange={setShowPwDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Confirm Password</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Label>Enter admin password to save settings</Label>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && confirmSave()} placeholder="Password" />
            <Button className="w-full" onClick={confirmSave}>Confirm</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
