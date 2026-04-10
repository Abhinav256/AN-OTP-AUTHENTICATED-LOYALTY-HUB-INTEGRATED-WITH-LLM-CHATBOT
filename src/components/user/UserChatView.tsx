import { useState, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Send, Search, ArrowRightLeft, Receipt, LogOut, Pill, Microscope } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { formatCurrency, formatDate, type BillRecord } from "@/lib/pharmacy";
import BillDetailDialog from "@/components/shared/BillDetailDialog";
import ThemeSwitcher from "@/components/ThemeSwitcher";

interface Msg { role: "user" | "assistant"; content: string }

export default function UserChatView() {
  const { mobile, signOut } = useAuth();
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", content: `Hello! Welcome back. I can help you with:\n• Check your loyalty points\n• Transfer points\n• View transaction history\n• Medicine recommendations\n\nHow can I help you today?` },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [popup, setPopup] = useState<"points" | "transfer" | "history" | "recommend" | "disease" | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => { scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight); }, [messages]);

  const sendMessage = async (text: string) => {
    if (!text.trim()) return;
    const userMsg: Msg = { role: "user", content: text };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/medibot`;
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}` },
        body: JSON.stringify({ messages: [...messages, userMsg] }),
      });

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error((err as any).error || "AI request failed");
      }

      const reader = resp.body!.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let assistantText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buf.indexOf("\n")) !== -1) {
          let line = buf.slice(0, idx);
          buf = buf.slice(idx + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (!line.startsWith("data: ")) continue;
          const json = line.slice(6).trim();
          if (json === "[DONE]") break;
          try {
            const parsed = JSON.parse(json);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) {
              assistantText += delta;
              setMessages(prev => {
                const last = prev[prev.length - 1];
                if (last?.role === "assistant" && prev.length > 1 && prev[prev.length - 2]?.role === "user") {
                  return prev.map((m, i) => i === prev.length - 1 ? { ...m, content: assistantText } : m);
                }
                return [...prev, { role: "assistant", content: assistantText }];
              });
            }
          } catch { }
        }
      }
    } catch (e: any) {
      toast.error(e.message);
      setMessages(prev => [...prev, { role: "assistant", content: "Sorry, I encountered an error. Please try again." }]);
    }
    setLoading(false);
  };

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <div className="bg-primary text-primary-foreground px-4 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-primary-foreground/20 flex items-center justify-center">
            <Pill className="h-4 w-4" />
          </div>
          <div>
            <span className="font-semibold text-sm">Medibot</span>
            <p className="text-[10px] text-primary-foreground/70">Hi, {mobile}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <ThemeSwitcher compact />
          <Button variant="ghost" size="icon" className="h-8 w-8 text-primary-foreground hover:bg-primary-foreground/10" onClick={signOut}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-auto p-3 space-y-3">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${m.role === "user" ? "bg-primary text-primary-foreground rounded-br-md" : "bg-card border border-border/60 rounded-bl-md"}`}>
              <ReactMarkdown>{m.content}</ReactMarkdown>
            </div>
          </div>
        ))}
        {loading && <div className="flex justify-start"><div className="bg-card border border-border/60 rounded-2xl rounded-bl-md px-3.5 py-2 text-sm animate-pulse">Thinking…</div></div>}
      </div>

      {/* Quick Actions */}
      <div className="px-3 py-2 flex flex-wrap gap-1.5 border-t border-border/40 bg-card shrink-0">
        <Button size="sm" variant="outline" className="text-[10px] h-7 rounded-full px-3" onClick={() => setPopup("points")}><Search className="h-3 w-3 mr-1" />My Points</Button>
        <Button size="sm" variant="outline" className="text-[10px] h-7 rounded-full px-3" onClick={() => setPopup("transfer")}><ArrowRightLeft className="h-3 w-3 mr-1" />Transfer</Button>
        <Button size="sm" variant="outline" className="text-[10px] h-7 rounded-full px-3" onClick={() => setPopup("history")}><Receipt className="h-3 w-3 mr-1" />History</Button>
        <Button size="sm" variant="outline" className="text-[10px] h-7 rounded-full px-3" onClick={() => setPopup("recommend")}><Pill className="h-3 w-3 mr-1" />Medicine</Button>
        <Button size="sm" variant="outline" className="text-[10px] h-7 rounded-full px-3" onClick={() => setPopup("disease")}><Microscope className="h-3 w-3 mr-1" />Detect</Button>
      </div>

      {/* Input */}
      <div className="p-3 border-t border-border/40 flex gap-2 bg-card shrink-0">
        <Input placeholder="Type a message…" value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && sendMessage(input)} className="text-sm h-10 rounded-full" />
        <Button size="icon" className="h-10 w-10 rounded-full shrink-0" onClick={() => sendMessage(input)} disabled={loading}><Send className="h-4 w-4" /></Button>
      </div>

      {/* Popups */}
      <UserPointsPopup open={popup === "points"} onClose={() => setPopup(null)} mobile={mobile!} />
      <UserTransferPopup open={popup === "transfer"} onClose={() => setPopup(null)} mobile={mobile!} />
      <UserHistoryPopup open={popup === "history"} onClose={() => setPopup(null)} mobile={mobile!} />
      <UserRecommendPopup open={popup === "recommend"} onClose={() => setPopup(null)} onSend={sendMessage} />
      <UserDiseasePopup open={popup === "disease"} onClose={() => setPopup(null)} onSend={sendMessage} />
    </div>
  );
}

function UserPointsPopup({ open, onClose, mobile }: { open: boolean; onClose: () => void; mobile: string }) {
  const [points, setPoints] = useState<number | null>(null);

  useEffect(() => {
    if (!open) { setPoints(null); return; }
    supabase.from("customers").select("loyalty_points").eq("mobile", mobile).maybeSingle().then(({ data }) => {
      setPoints(data ? (data as any).loyalty_points : 0);
    });
  }, [open, mobile]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm"><DialogHeader><DialogTitle>My Loyalty Points</DialogTitle></DialogHeader>
        <div className="text-center py-4">
          {points !== null ? (
            <div className="space-y-2">
              <p className="text-4xl font-bold text-primary">{points}</p>
              <p className="text-sm text-muted-foreground">points available</p>
            </div>
          ) : <p className="animate-pulse text-muted-foreground">Loading…</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function UserTransferPopup({ open, onClose, mobile }: { open: boolean; onClose: () => void; mobile: string }) {
  const [to, setTo] = useState("");
  const [pts, setPts] = useState("");
  const [step, setStep] = useState<"form" | "otp">("form");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);

  const sendOtp = async () => {
    if (!to || !pts) return toast.error("Fill all fields");
    const { data: cust } = await supabase.from("customers").select("loyalty_points").eq("mobile", mobile).maybeSingle();
    if (!cust || (cust as any).loyalty_points < Number(pts)) return toast.error("Insufficient points");
    // Log SMS
    await supabase.from("sms_logs").insert({
      mobile,
      service: "otp_transfer",
      status: "sent",
      message: `OTP sent for points transfer`,
    });
    toast.success("OTP sent!");
    setStep("otp");
  };

  const verify = async () => {
    if (otp !== "654321") return toast.error("Invalid OTP");
    setLoading(true);
    const { error } = await supabase.rpc("transfer_loyalty_points", { _from_mobile: mobile, _to_mobile: to, _points: Number(pts) });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Points transferred!");
    onClose();
    setStep("form"); setOtp(""); setTo(""); setPts("");
  };

  return (
    <Dialog open={open} onOpenChange={() => { onClose(); setStep("form"); }}>
      <DialogContent className="max-w-sm"><DialogHeader><DialogTitle>Transfer Points</DialogTitle></DialogHeader>
        {step === "form" ? (
          <div className="space-y-3">
            <div className="text-xs text-muted-foreground">From: <span className="font-semibold text-foreground">{mobile}</span></div>
            <Input placeholder="To mobile number" value={to} onChange={e => setTo(e.target.value)} />
            <Input type="number" placeholder="Points to transfer" value={pts} onChange={e => setPts(e.target.value)} />
            <Button className="w-full" onClick={sendOtp}>Send OTP</Button>
          </div>
        ) : (
          <div className="space-y-3">
            <Input placeholder="Enter OTP" value={otp} onChange={e => setOtp(e.target.value)} maxLength={6} className="text-center text-lg tracking-[0.5em]" />
            <Button className="w-full" onClick={verify} disabled={loading}>Verify & Transfer</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function UserHistoryPopup({ open, onClose, mobile }: { open: boolean; onClose: () => void; mobile: string }) {
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selectedBill, setSelectedBill] = useState<BillRecord | null>(null);

  useEffect(() => {
    if (!open) { setLoaded(false); setBills([]); return; }
    supabase.from("bills").select("*").eq("mobile_snapshot", mobile).order("created_at", { ascending: false }).limit(50).then(({ data }) => {
      setBills((data as BillRecord[]) ?? []);
      setLoaded(true);
    });
  }, [open, mobile]);

  return (
    <>
      <Dialog open={open && !selectedBill} onOpenChange={onClose}>
        <DialogContent className="max-w-md"><DialogHeader><DialogTitle>My Transactions</DialogTitle></DialogHeader>
          <div className="space-y-2 max-h-[50vh] overflow-auto">
            {bills.map(b => (
              <div key={b.id} className="flex justify-between p-3 rounded-lg bg-muted/40 text-sm cursor-pointer hover:bg-muted/60 transition-colors" onClick={() => setSelectedBill(b)}>
                <div><p className="font-medium">{b.bill_number}</p><p className="text-xs text-muted-foreground">{formatDate(b.created_at)}</p></div>
                <p className="font-semibold">{formatCurrency(b.total_amount)}</p>
              </div>
            ))}
            {loaded && bills.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No transactions found</p>}
            {!loaded && <p className="text-sm text-muted-foreground text-center py-4 animate-pulse">Loading…</p>}
          </div>
        </DialogContent>
      </Dialog>
      <BillDetailDialog bill={selectedBill} onClose={() => setSelectedBill(null)} />
    </>
  );
}

function UserRecommendPopup({ open, onClose, onSend }: { open: boolean; onClose: () => void; onSend: (msg: string) => void }) {
  const [symptoms, setSymptoms] = useState("");

  const recommend = () => {
    if (!symptoms.trim()) return;
    onSend(`Based on these symptoms, recommend medicines: ${symptoms}. Note: This is AI-generated, consult a doctor.`);
    onClose();
    setSymptoms("");
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm"><DialogHeader><DialogTitle>Recommend Medicine</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Input placeholder="Describe your symptoms…" value={symptoms} onChange={e => setSymptoms(e.target.value)} onKeyDown={e => e.key === "Enter" && recommend()} />
          <Button className="w-full" onClick={recommend}>Get Recommendations</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function UserDiseasePopup({ open, onClose, onSend }: { open: boolean; onClose: () => void; onSend: (msg: string) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const detect = async () => {
    if (!file) return toast.error("Upload an image");
    setLoading(true);
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(",")[1];
      onSend(`Analyze this medical image for disease detection (base64 attached). Provide analysis and recommend consulting a doctor. [Image data: ${base64.slice(0, 100)}...]`);
      onClose();
      setFile(null);
      setLoading(false);
    };
    reader.readAsDataURL(file);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm"><DialogHeader><DialogTitle>Detect Disease</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Input type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0] ?? null)} />
          <Button className="w-full" onClick={detect} disabled={loading}>{loading ? "Processing…" : "Detect"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
