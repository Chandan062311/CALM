"use client";

import { useState } from "react";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const SUGGESTIONS = [
  "Why does CALM reduce latency by about K?",
  "How does the compressor keep the decoded text faithful?",
  "When should CALM fall back to token-by-token decoding?",
];

export default function CalmChat() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSuggestionClick = (suggestion: string) => {
    setQuestion(suggestion);
  };

  const askQuestion = async (input: string) => {
    const trimmed = input.trim();
    if (!trimmed) {
      return;
    }

    setError(null);
    setIsLoading(true);

    const userMessage: ChatMessage = { role: "user", content: trimmed };
    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);
    setQuestion("");

    try {
      const response = await fetch("/api/chat-calm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed, history: nextHistory }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        const message =
          typeof payload?.error === "string"
            ? payload.error
            : "Chat request failed. Please try again.";
        setError(message);
        return;
      }

      const payload = (await response.json()) as { answer?: string };
      const answer = payload.answer;
      if (!answer) {
        setError("The model returned no content.");
        return;
      }

      const finalHistory: ChatMessage[] = [
        ...nextHistory,
        { role: "assistant", content: answer },
      ];
      setMessages(finalHistory);
    } catch (fetchError) {
      console.error("Chat with CALM failed", fetchError);
      setError("Unexpected error asking the model. Please retry.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void askQuestion(question);
  };

  return (
    <div className="rounded-3xl border border-white/10 bg-black/40 p-8 shadow-2xl backdrop-blur">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-white">Chat with the paper</h2>
            <p className="text-sm text-slate-300">
              Ask anything about CALM, its compressor, or the race diagram. Responses come from the DeepSeek model via OpenRouter.
            </p>
          </div>
          <p className="text-xs text-slate-400">
            Set OPENROUTER_API_KEY in .env.local before chatting.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="max-h-80 space-y-4 overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <p className="text-sm text-slate-400">
                Conversation history will appear here. Try one of the quick prompts below to get started.
              </p>
            ) : (
              messages.map((message, index) => {
                const alignRight = message.role === "user";
                return (
                  <div
                    key={`${message.role}-${index}`}
                    className={`flex ${alignRight ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
                        alignRight
                          ? "bg-sky-500/80 text-white"
                          : "bg-slate-100/90 text-slate-900"
                      }`}
                    >
                      {message.content}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-500/60 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Ask the DeepSeek assistant about CALM"
            className="flex-1 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
            disabled={isLoading}
          />
          <button
            type="submit"
            className="rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/30 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isLoading || !question.trim()}
          >
            {isLoading ? "Thinking..." : "Ask"}
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => handleSuggestionClick(suggestion)}
              className="rounded-full border border-white/15 px-4 py-2 text-xs text-slate-200 transition hover:border-sky-400 hover:text-white"
              disabled={isLoading}
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
