import { Bot } from "lucide-react";

export function TypingIndicator() {
  return (
    <div className="message-fade flex justify-start gap-3">
      <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/6 text-cyan-200 sm:flex">
        <Bot size={18} />
      </div>

      <div className="rounded-[26px] rounded-bl-md border border-white/8 bg-[#131a2a]/92 px-4 py-3 text-slate-200 shadow-[0_18px_50px_rgba(3,7,18,0.42)]">
        <div className="mb-3 text-[11px] uppercase tracking-[0.22em] text-white/55">
          Bablu.AI is thinking...
        </div>

        <div className="flex items-center gap-2">
          <span className="typing-dot" />
          <span className="typing-dot [animation-delay:160ms]" />
          <span className="typing-dot [animation-delay:320ms]" />
        </div>
      </div>
    </div>
  );
}
