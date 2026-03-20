import {
  startTransition,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ArrowUp,
  LoaderCircle,
  RefreshCcw,
  Server,
  ShieldCheck,
  WifiOff,
  Wrench,
} from "lucide-react";
import { fetchHealth, sendChatMessage } from "../lib/api";
import { MessageBubble } from "./MessageBubble";
import { TypingIndicator } from "./TypingIndicator";

const DEFAULT_MESSAGE = {
  id: "assistant-welcome",
  role: "assistant",
  content:
    "Hi, I am Bablu's AI portfolio agent. Ask me about his React, Python, Java, Spring Boot, Kafka, AI work, certifications, or any of his projects.",
  timestamp: new Date().toISOString(),
  sources: [],
};

function makeMessage(role, content, sources = []) {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    timestamp: new Date().toISOString(),
    sources,
  };
}

function getStatusMeta(backendStatus) {
  if (backendStatus === "online") {
    return {
      icon: <ShieldCheck size={15} />,
      label: "Backend ready",
      tone: "border-emerald-400/25 bg-emerald-400/10 text-emerald-100",
    };
  }

  if (backendStatus === "degraded") {
    return {
      icon: <Wrench size={15} />,
      label: "Needs config",
      tone: "border-amber-300/25 bg-amber-300/10 text-amber-100",
    };
  }

  if (backendStatus === "offline") {
    return {
      icon: <WifiOff size={15} />,
      label: "Backend offline",
      tone: "border-rose-300/25 bg-rose-300/10 text-rose-100",
    };
  }

  return {
    icon: <LoaderCircle size={15} className="animate-spin" />,
    label: "Checking",
    tone: "border-white/12 bg-white/6 text-slate-200",
  };
}

export function ChatShell({ quickPrompts }) {
  const [messages, setMessages] = useState([DEFAULT_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [backendStatus, setBackendStatus] = useState("checking");
  const [healthSummary, setHealthSummary] = useState(
    "Checking backend status...",
  );
  const messageAnchorRef = useRef(null);
  const deferredMessages = useDeferredValue(messages);
  const statusMeta = getStatusMeta(backendStatus);

  useEffect(() => {
    const controller = new AbortController();

    fetchHealth(controller.signal)
      .then((health) => {
        const degraded =
          health.status !== "ok" || !health.hf_api_key_configured;

        setBackendStatus(degraded ? "degraded" : "online");
        setHealthSummary(
          degraded
            ? "Backend started, but the Hugging Face key still needs attention."
            : `Backend ready on ${health.model}.`,
        );
      })
      .catch(() => {
        setBackendStatus("offline");
        setHealthSummary(
          "Backend is offline. Start FastAPI before sending messages.",
        );
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    messageAnchorRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [deferredMessages, isLoading]);

  async function submitMessage(rawMessage) {
    const cleanMessage = rawMessage.trim();
    if (!cleanMessage || isLoading) {
      return;
    }

    setApiError("");
    startTransition(() => {
      setMessages((current) => [
        ...current,
        makeMessage("user", cleanMessage),
      ]);
    });
    setInput("");
    setIsLoading(true);

    try {
      const payload = await sendChatMessage(cleanMessage);

      startTransition(() => {
        setMessages((current) => [
          ...current,
          makeMessage(
            "assistant",
            payload.reply,
            payload.retrieved_chunks ?? [],
          ),
        ]);
      });

      if (backendStatus !== "online") {
        setBackendStatus("online");
        setHealthSummary("Backend is responding to chat requests.");
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "The frontend could not get a reply from the backend.";

      setApiError(message);
      setBackendStatus("offline");
      setHealthSummary(
        "FastAPI could not complete the request. Check the backend logs and Hugging Face configuration.",
      );

      startTransition(() => {
        setMessages((current) => [
          ...current,
          makeMessage(
            "assistant",
            "I hit a backend issue while trying to answer. Please make sure the FastAPI server is running and `backend/.env` contains a valid `HUGGINGFACE_API_KEY`.",
          ),
        ]);
      });
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    void submitMessage(input);
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitMessage(input);
    }
  }

  function handleReset() {
    startTransition(() => {
      setMessages([DEFAULT_MESSAGE]);
    });
    setInput("");
    setApiError("");
  }

  return (
    <section className="glass-panel flex h-[82vh] min-h-[720px] w-full flex-col overflow-hidden rounded-[32px]">
      <header className="border-b border-white/8 px-5 py-4 sm:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-cyan-300/15 bg-cyan-300/10 px-3 py-1 text-[11px] uppercase tracking-[0.22em] text-cyan-100/80">
              <Server size={13} />
              Chat with Bablu's AI Agent
            </div>
            <h2 className="font-display text-xl font-semibold text-white sm:text-2xl">
              Digital Twin AI Portfolio
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300/85">
              Recruiters and developers can ask about Bablu Kumar's profile,
              engineering strengths, projects, and certifications through a
              RAG-backed chat flow.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium ${statusMeta.tone}`}
            >
              {statusMeta.icon}
              {statusMeta.label}
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-white/20 hover:bg-white/10"
            >
              <RefreshCcw size={14} />
              Reset chat
            </button>
          </div>
        </div>

        <p className="mt-4 text-sm text-slate-400">{healthSummary}</p>
      </header>

      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="scroll-shell flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          {deferredMessages.length === 1 ? (
            <div className="rounded-[28px] border border-white/8 bg-white/[0.035] p-4 sm:p-5">
              <p className="text-[11px] uppercase tracking-[0.22em] text-slate-400">
                Fast prompts
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void submitMessage(prompt)}
                    className="rounded-full border border-white/10 bg-white/6 px-4 py-2 text-left text-sm text-slate-100 transition hover:-translate-y-0.5 hover:border-cyan-300/25 hover:bg-cyan-300/10"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {deferredMessages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))}

          {isLoading ? <TypingIndicator /> : null}
          <div ref={messageAnchorRef} />
        </div>

        <footer className="border-t border-white/8 bg-black/10 px-5 py-4 sm:px-6">
          {apiError ? (
            <div className="mb-3 rounded-2xl border border-rose-300/20 bg-rose-300/10 px-4 py-3 text-sm text-rose-100/90">
              {apiError}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="rounded-[28px] border border-white/10 bg-[#0b1020]/95 p-3 shadow-[0_28px_80px_rgba(3,7,18,0.35)]">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleKeyDown}
                rows={1}
                placeholder="Ask about Bablu's React work, Java projects, AI engineering, or certifications..."
                className="min-h-[74px] w-full resize-none bg-transparent px-2 py-2 text-sm leading-7 text-white outline-none placeholder:text-slate-500 sm:text-[15px]"
              />

              <div className="mt-3 flex flex-col gap-3 border-t border-white/8 pt-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-5 text-slate-400">
                  Press Enter to send. Use Shift + Enter for a new line.
                </p>

                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isLoading ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <ArrowUp size={16} />
                  )}
                  Send message
                </button>
              </div>
            </div>
          </form>
        </footer>
      </div>
    </section>
  );
}
