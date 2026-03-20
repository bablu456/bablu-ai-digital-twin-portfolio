import { Bot, UserRound } from "lucide-react";

function formatTime(timestamp) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

export function MessageBubble({ message }) {
  const isUser = message.role === "user";

  return (
    <div
      className={`message-fade flex gap-3 ${
        isUser ? "justify-end" : "justify-start"
      }`}
    >
      {!isUser ? (
        <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/6 text-cyan-200 shadow-[0_16px_35px_rgba(3,7,18,0.32)] sm:flex">
          <Bot size={18} />
        </div>
      ) : null}

      <div
        className={`max-w-[86%] rounded-[26px] px-4 py-3 sm:max-w-[72%] ${
          isUser
            ? "rounded-br-md border border-sky-300/20 bg-gradient-to-br from-sky-500 via-indigo-500 to-violet-500 text-white shadow-[0_18px_50px_rgba(37,99,235,0.28)]"
            : "rounded-bl-md border border-white/8 bg-[#131a2a]/92 text-slate-100 shadow-[0_18px_50px_rgba(3,7,18,0.42)]"
        }`}
      >
        <div className="mb-3 flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-white/60">
          <span className="inline-flex items-center gap-2">
            {isUser ? <UserRound size={13} /> : <Bot size={13} />}
            {isUser ? "You" : "Bablu.AI"}
          </span>
          <span className="text-white/30">•</span>
          <span className="tracking-[0.18em]">
            {formatTime(message.timestamp)}
          </span>
        </div>

        <p className="whitespace-pre-wrap text-sm leading-7 text-current/95 sm:text-[15px]">
          {message.content}
        </p>

        {!isUser && message.sources?.length ? (
          <div className="mt-3 inline-flex rounded-full border border-cyan-400/20 bg-cyan-400/8 px-3 py-1 text-[11px] text-cyan-100/80">
            Grounded with {message.sources.length} retrieved context chunks
          </div>
        ) : null}
      </div>
    </div>
  );
}
