import {
  Activity,
  BadgeCheck,
  Bot,
  Braces,
  Cpu,
  LayoutPanelLeft,
} from "lucide-react";
import { ChatShell } from "../components/ChatShell";

const quickPrompts = [
  "Give me a concise recruiter summary of Bablu Kumar.",
  "Which project best demonstrates Bablu's backend strengths?",
  "How strong is Bablu in React and Tailwind CSS?",
  "What certifications does Bablu have?",
];

const capabilityCards = [
  {
    icon: <Braces size={18} />,
    label: "Full-Stack Focus",
    value: "React, Tailwind, Python, Java, Spring Boot",
  },
  {
    icon: <Cpu size={18} />,
    label: "AI Layer",
    value: "FastAPI + LangChain + local Chroma RAG + Hugging Face",
  },
  {
    icon: <BadgeCheck size={18} />,
    label: "Portfolio Grounding",
    value: "Answers stay tied to Bablu's verified projects and skills",
  },
];

export function Home() {
  return (
    <div className="relative min-h-screen overflow-hidden text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(59,130,246,0.18),transparent_28%),radial-gradient(circle_at_85%_18%,rgba(99,102,241,0.22),transparent_24%),radial-gradient(circle_at_50%_100%,rgba(16,185,129,0.08),transparent_36%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:linear-gradient(rgba(255,255,255,0.045)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.045)_1px,transparent_1px)] [background-size:48px_48px]" />

      <main className="relative mx-auto flex min-h-screen w-full max-w-[1480px] flex-col gap-6 px-4 py-5 sm:px-6 lg:px-10">
        <header className="flex flex-col gap-4 rounded-[28px] border border-white/8 bg-white/[0.035] px-5 py-5 backdrop-blur-xl sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/6 px-3 py-1 text-[11px] uppercase tracking-[0.24em] text-slate-200">
              <Bot size={13} />
              Bablu Kumar Digital Twin
            </div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Chat with Bablu&apos;s AI Agent
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-300/82 sm:text-[15px]">
              A recruiter-ready chat experience with a sleek dark interface and
              a backend grounded in Bablu Kumar&apos;s portfolio, projects,
              certifications, and software engineering strengths.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="rounded-2xl border border-cyan-300/15 bg-cyan-300/10 px-4 py-3 text-sm text-cyan-100/88">
              <div className="mb-1 flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-cyan-100/70">
                <LayoutPanelLeft size={13} />
                Interface
              </div>
              Centered chat shell with mobile-safe responsive layout
            </div>

            <div className="rounded-2xl border border-emerald-300/15 bg-emerald-300/10 px-4 py-3 text-sm text-emerald-100/88">
              <div className="mb-1 flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-emerald-100/70">
                <Activity size={13} />
                Runtime
              </div>
              React + Tailwind frontend wired directly to FastAPI chat
            </div>
          </div>
        </header>

        <div className="grid flex-1 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <aside className="glass-panel flex flex-col gap-4 rounded-[30px] p-5 sm:p-6">
            <div>
              <p className="text-[11px] uppercase tracking-[0.24em] text-cyan-100/68">
                About this agent
              </p>
              <h2 className="mt-3 font-display text-2xl font-semibold text-white">
                Sleek by design, grounded by RAG
              </h2>
              <p className="mt-3 text-sm leading-7 text-slate-300/82">
                The UI is intentionally built like a polished AI product, while
                the answers stay constrained to Bablu&apos;s technical profile.
              </p>
            </div>

            <div className="space-y-3">
              {capabilityCards.map((card) => (
                <div
                  key={card.label}
                  className="rounded-[24px] border border-white/8 bg-white/[0.045] p-4"
                >
                  <div className="mb-2 flex items-center gap-2 text-cyan-200">
                    {card.icon}
                    <span className="text-sm font-semibold text-white">
                      {card.label}
                    </span>
                  </div>
                  <p className="text-sm leading-6 text-slate-300/82">
                    {card.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-[24px] border border-white/8 bg-[#0c1222]/85 p-4">
              <p className="text-[11px] uppercase tracking-[0.22em] text-slate-400">
                Good first questions
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {quickPrompts.map((prompt) => (
                  <span
                    key={prompt}
                    className="rounded-full border border-white/8 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-200"
                  >
                    {prompt}
                  </span>
                ))}
              </div>
            </div>
          </aside>

          <ChatShell quickPrompts={quickPrompts} />
        </div>
      </main>
    </div>
  );
}
