import React, { useState, useRef, useEffect } from "react";
import { X, Send, Loader2, Bot, User, Sparkles, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface Message {
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
}

const INTRO: Message = {
  role: "assistant",
  content: "Hi, I'm Lacey — your natureal Paris inventory assistant.\n\nAsk me anything about your stock, sellers, pending shipments, or what's in transit. I always check your live data before answering.",
};

const SUGGESTIONS = [
  "How many wigs are pending?",
  "What's dispatched right now?",
  "Give me a full inventory summary",
  "Which wigs are assigned to sellers?",
];

export function ChatBot({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [messages, setMessages] = useState<Message[]>([INTRO]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 150);
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    setInput("");

    const userMsg: Message = { role: "user", content };
    const history = [...messages, userMsg];
    setMessages(history);
    setLoading(true);

    const assistantMsg: Message = { role: "assistant", content: "", streaming: true };
    setMessages([...history, assistantMsg]);

    try {
      const res = await fetch(`${API_BASE}/api/chat/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history
            .filter((m) => m.role === "user" || (m.role === "assistant" && m !== INTRO))
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.body) throw new Error("No response body");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        for (const line of text.split("\n")) {
          if (!line.startsWith("data: ")) continue;
          try {
            const data = JSON.parse(line.slice(6));
            if (data.content) {
              accumulated += data.content;
              setMessages((prev) => {
                const next = [...prev];
                next[next.length - 1] = { role: "assistant", content: accumulated, streaming: true };
                return next;
              });
            }
            if (data.done || data.error) {
              setMessages((prev) => {
                const next = [...prev];
                next[next.length - 1] = {
                  role: "assistant",
                  content: data.error ? `Something went wrong: ${data.error}` : accumulated,
                  streaming: false,
                };
                return next;
              });
            }
          } catch {}
        }
      }
    } catch (err: any) {
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = {
          role: "assistant",
          content: `Something went wrong: ${err.message}`,
          streaming: false,
        };
        return next;
      });
    } finally {
      setLoading(false);
    }
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  function reset() {
    setMessages([INTRO]);
    setInput("");
  }

  const showSuggestions = messages.length === 1;

  return (
    <div
      className={cn(
        "fixed bottom-0 left-64 z-40 w-[360px] flex flex-col transition-all duration-300 ease-out origin-bottom-left",
        "bg-[hsl(285,20%,8%)] border border-white/10 border-b-0 rounded-t-2xl shadow-2xl shadow-black/50",
        open ? "translate-y-0 opacity-100 pointer-events-auto" : "translate-y-4 opacity-0 pointer-events-none"
      )}
      style={{ maxHeight: "calc(100vh - 100px)" }}
    >
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/8 flex-shrink-0">
        <div className="relative">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary/60 to-purple-900 border border-primary/30 flex items-center justify-center shadow-md shadow-primary/20">
            <Sparkles className="w-4 h-4 text-primary-foreground" />
          </div>
          <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[hsl(285,20%,8%)]" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-bold text-white tracking-wide">Lacey</p>
          <p className="text-[11px] text-white/40">natureal Paris · Inventory AI</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={reset}
            className="p-1.5 text-white/30 hover:text-white/70 hover:bg-white/8 rounded-lg transition-colors"
            title="New conversation"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 text-white/30 hover:text-white/70 hover:bg-white/8 rounded-lg transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-0">
        {messages.map((m, i) => (
          <div key={i} className={cn("flex gap-2 items-start", m.role === "user" && "flex-row-reverse")}>
            <div className={cn(
              "w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5",
              m.role === "user"
                ? "bg-primary/20 border border-primary/30"
                : "bg-gradient-to-br from-primary/40 to-purple-900 border border-primary/20"
            )}>
              {m.role === "user"
                ? <User className="w-3.5 h-3.5 text-primary" />
                : <Sparkles className="w-3 h-3 text-primary/80" />
              }
            </div>
            <div className={cn(
              "max-w-[82%] px-3 py-2 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap",
              m.role === "user"
                ? "bg-primary text-primary-foreground rounded-tr-sm"
                : "bg-white/6 text-white/80 rounded-tl-sm border border-white/8"
            )}>
              {m.content}
              {m.streaming && (
                <span className="inline-block w-1.5 h-3.5 bg-white/40 ml-0.5 animate-pulse rounded-sm align-middle" />
              )}
            </div>
          </div>
        ))}

        {loading && messages[messages.length - 1]?.role !== "assistant" && (
          <div className="flex gap-2 items-center">
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-primary/40 to-purple-900 border border-primary/20 flex items-center justify-center">
              <Sparkles className="w-3 h-3 text-primary/80" />
            </div>
            <div className="px-3 py-2 rounded-2xl rounded-tl-sm bg-white/6 border border-white/8">
              <Loader2 className="w-4 h-4 text-white/30 animate-spin" />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Suggestions */}
      {showSuggestions && (
        <div className="px-4 pb-2 grid grid-cols-2 gap-1.5 flex-shrink-0">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => send(s)}
              className="text-left text-[11px] px-2.5 py-2 rounded-xl bg-white/5 border border-white/8 text-white/45 hover:text-white hover:bg-primary/10 hover:border-primary/20 transition-colors leading-snug"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="px-3 py-3 border-t border-white/8 flex-shrink-0">
        <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2 focus-within:border-primary/40 transition-colors">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Ask Lacey anything…"
            disabled={loading}
            className="flex-1 bg-transparent text-sm text-white placeholder:text-white/30 outline-none disabled:opacity-50"
          />
          <button
            onClick={() => send()}
            disabled={loading || !input.trim()}
            className="w-7 h-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center hover:bg-primary/90 transition-colors disabled:opacity-40 flex-shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
