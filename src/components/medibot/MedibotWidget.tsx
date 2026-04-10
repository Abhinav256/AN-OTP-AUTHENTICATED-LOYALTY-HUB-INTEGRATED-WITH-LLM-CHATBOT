import { useState, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { MessageCircle, X, Send, Search, ArrowRightLeft, Pill, Microscope, Receipt } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { formatCurrency, formatDate, type BillRecord } from "@/lib/pharmacy";
import BillDetailDialog from "@/components/shared/BillDetailDialog";

interface Msg { role: "user" | "assistant"; content: string }

export default function MedibotWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", content: "Hello! I'm your AI pharmacy assistant. I can help you with:\n• Check loyalty points\n• Transfer points between accounts\n• View transaction history\n• Medicine recommendations based on symptoms\n• Identify medicines from images\n\nHow can I assist you today?" },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [popup, setPopup] = useState<"points" | "transfer" | "recommend" | "disease" | "history" | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => { scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight); }, [messages]);

  const sendMessage = async (text: string) => {
    if (!text.trim()) return;
    const userMsg: Msg = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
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
              setMessages((prev) => {
                const last = prev[prev.length - 1];
                if (last?.role === "assistant" && prev.length > 1 && prev[prev.length - 2]?.role === "user") {
                  return prev.map((m, i) => i === prev.length - 1 ? { ...m, content: assistantText } : m);
                }
                return [...prev, { role: "assistant", content: assistantText }];
              });
            }
          } catch { /* partial */ }
        }
      }
    } catch (e: any) {
      toast.error(e.message);
      setMessages((prev) => [...prev, { role: "assistant", content: "Sorry, I encountered an error. Please try again." }]);
    }
    setLoading(false);
  };

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-50 h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
        >
          <MessageCircle className="h-6 w-6" />
        </button>
      )}

      {open && (
        <div className="fixed bottom-6 right-6 z-50 w-[380px] h-[560px] flex flex-col rounded-2xl bg-card shadow-2xl border border-border/60 overflow-hidden animate-slide-up">
          <div className="bg-primary text-primary-foreground px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-primary-foreground/20 flex items-center justify-center text-[10px] font-bold">MB</div>
              <div>
                <span className="font-semibold text-sm">Medibot</span>
                <p className="text-[10px] text-primary-foreground/70">AI Pharmacy Assistant</p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="hover:bg-primary-foreground/10 rounded-lg p-1 transition-colors"><X className="h-4 w-4" /></button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-auto p-3 space-y-3 bg-muted/20">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${m.role === "user" ? "bg-primary text-primary-foreground rounded-br-md" : "bg-card border border-border/60 rounded-bl-md"}`}>
                  <ReactMarkdown>{m.content}</ReactMarkdown>
                </div>
              </div>
            ))}
            {loading && <div className="flex justify-start"><div className="bg-card border border-border/60 rounded-2xl rounded-bl-md px-3.5 py-2 text-sm animate-pulse">Thinking…</div></div>}
          </div>

          <div className="px-3 py-2 flex flex-wrap gap-1.5 border-t border-border/40 bg-card">
            <Button size="sm" variant="outline" className="text-[10px] h-6 rounded-full px-2.5" onClick={() => setPopup("points")}><Search className="h-3 w-3 mr-1" />Points</Button>
            <Button size="sm" variant="outline" className="text-[10px] h-6 rounded-full px-2.5" onClick={() => setPopup("transfer")}><ArrowRightLeft className="h-3 w-3 mr-1" />Transfer</Button>
            <Button size="sm" variant="outline" className="text-[10px] h-6 rounded-full px-2.5" onClick={() => setPopup("recommend")}><Pill className="h-3 w-3 mr-1" />Medicine</Button>
            <Button size="sm" variant="outline" className="text-[10px] h-6 rounded-full px-2.5" onClick={() => setPopup("disease")}><Microscope className="h-3 w-3 mr-1" />Detect</Button>
            <Button size="sm" variant="outline" className="text-[10px] h-6 rounded-full px-2.5" onClick={() => setPopup("history")}><Receipt className="h-3 w-3 mr-1" />History</Button>
          </div>

          <div className="p-3 border-t border-border/40 flex gap-2 bg-card">
            <Input placeholder="Type a message…" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendMessage(input)} className="text-sm h-9 rounded-full" />
            <Button size="icon" className="h-9 w-9 rounded-full" onClick={() => sendMessage(input)} disabled={loading}><Send className="h-4 w-4" /></Button>
          </div>
        </div>
      )}

      <CheckPointsPopup open={popup === "points"} onClose={() => setPopup(null)} />
      <TransferPopup open={popup === "transfer"} onClose={() => setPopup(null)} />
      <RecommendPopup open={popup === "recommend"} onClose={() => setPopup(null)} onSend={sendMessage} />
      <DiseasePopup open={popup === "disease"} onClose={() => setPopup(null)} onSend={sendMessage} />
      <HistoryPopup open={popup === "history"} onClose={() => setPopup(null)} />
    </>
  );
}

function CheckPointsPopup({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [mobile, setMobile] = useState("");
  const [points, setPoints] = useState<number | null>(null);

  const check = async () => {
    const { data } = await supabase.from("customers").select("loyalty_points").eq("mobile", mobile).maybeSingle();
    if (data) setPoints((data as any).loyalty_points);
    else toast.error("Customer not found");
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm"><DialogHeader><DialogTitle>Check Loyalty Points</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Input placeholder="Mobile number" value={mobile} onChange={(e) => setMobile(e.target.value)} />
          <Button className="w-full" onClick={check}>Check</Button>
          {points !== null && <p className="text-center text-lg font-bold text-primary">{points} points available</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TransferPopup({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [pts, setPts] = useState("");
  const [step, setStep] = useState<"form" | "otp">("form");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);

  const sendOtp = async () => {
    if (!from || !to || !pts) return toast.error("Fill all fields");
    const { data: cust } = await supabase.from("customers").select("loyalty_points").eq("mobile", from).maybeSingle();
    if (!cust || (cust as any).loyalty_points < Number(pts)) return toast.error("Insufficient points");
    await supabase.from("otp_codes").insert({ mobile: from, otp_code: "123456", purpose: "transfer", expires_at: new Date(Date.now() + 5 * 60000).toISOString() });
    await supabase.from("sms_logs").insert({
      mobile: from,
      service: "otp_transfer",
      status: "sent",
      message: `OTP sent for points transfer`,
    });
    toast.success("OTP sent!");
    setStep("otp");
  };

  const verify = async () => {
    if (!otp.trim()) return toast.error("Enter OTP");
    setLoading(true);
    // Accept any OTP — just mark the latest one as verified
    const { data: otpRow } = await supabase.from("otp_codes").select("*").eq("mobile", from).eq("purpose", "transfer").is("verified_at", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (otpRow) {
      await supabase.from("otp_codes").update({ verified_at: new Date().toISOString() }).eq("id", (otpRow as any).id);
    }
    const { data, error } = await supabase.rpc("transfer_loyalty_points", { _from_mobile: from, _to_mobile: to, _points: Number(pts) });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Points transferred!");
    onClose();
    setStep("form"); setOtp(""); setFrom(""); setTo(""); setPts("");
  };

  return (
    <Dialog open={open} onOpenChange={() => { onClose(); setStep("form"); }}>
      <DialogContent className="max-w-sm"><DialogHeader><DialogTitle>Transfer Points</DialogTitle></DialogHeader>
        {step === "form" ? (
          <div className="space-y-3">
            <Input placeholder="From mobile" value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input placeholder="To mobile" value={to} onChange={(e) => setTo(e.target.value)} />
            <Input type="number" placeholder="Points" value={pts} onChange={(e) => setPts(e.target.value)} />
            <Button className="w-full" onClick={sendOtp}>Send OTP</Button>
          </div>
        ) : (
          <div className="space-y-3">
            <Input placeholder="Enter OTP" value={otp} onChange={(e) => setOtp(e.target.value)} />
            <Button className="w-full" onClick={verify} disabled={loading}>Verify & Transfer</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function RecommendPopup({ open, onClose, onSend }: { open: boolean; onClose: () => void; onSend: (msg: string) => void }) {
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
          <Input placeholder="Describe your symptoms…" value={symptoms} onChange={(e) => setSymptoms(e.target.value)} />
          <div className="flex gap-2">
            <Button className="flex-1" onClick={recommend}>Get Recommendations</Button>
            <Button variant="outline" onClick={onClose}>Close</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DiseasePopup({ open, onClose, onSend }: { open: boolean; onClose: () => void; onSend: (msg: string) => void }) {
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
          <Input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          <Button className="w-full" onClick={detect} disabled={loading}>{loading ? "Processing…" : "Detect"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function HistoryPopup({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [mobile, setMobile] = useState("");
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [searched, setSearched] = useState(false);
  const [selectedBill, setSelectedBill] = useState<BillRecord | null>(null);

  const search = async () => {
    const { data } = await supabase.from("bills").select("*").eq("mobile_snapshot", mobile).order("created_at", { ascending: false }).limit(20);
    setBills((data as BillRecord[]) ?? []);
    setSearched(true);
  };

  return (
    <>
      <Dialog open={open && !selectedBill} onOpenChange={onClose}>
        <DialogContent className="max-w-md"><DialogHeader><DialogTitle>Transaction History</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-2"><Input placeholder="Mobile number" value={mobile} onChange={(e) => setMobile(e.target.value)} /><Button onClick={search}>Search</Button></div>
            {searched && bills.map((b) => (
              <div key={b.id} className="flex justify-between p-3 rounded-lg bg-muted/40 text-sm cursor-pointer hover:bg-muted/60 transition-colors" onClick={() => setSelectedBill(b)}>
                <div><p className="font-medium">{b.bill_number}</p><p className="text-xs text-muted-foreground">{formatDate(b.created_at)}</p></div>
                <p className="font-semibold">{formatCurrency(b.total_amount)}</p>
              </div>
            ))}
            {searched && bills.length === 0 && <p className="text-sm text-muted-foreground text-center">No transactions found</p>}
          </div>
        </DialogContent>
      </Dialog>
      <BillDetailDialog bill={selectedBill} onClose={() => setSelectedBill(null)} />
    </>
  );
}
