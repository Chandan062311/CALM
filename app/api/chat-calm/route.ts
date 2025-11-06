import { NextResponse } from "next/server";
import { CALM_PAPER_CONTEXT } from "../../../lib/calmPaperContext";

type ChatMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};

type ChatRequestBody = {
  question?: string;
  history?: ChatMessage[];
};

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL_ID = "deepseek/deepseek-chat";
const REQUEST_TIMEOUT_MS = 45000;

const buildMessages = (question: string, history: ChatMessage[] = []): ChatMessage[] => {
  const sanitizedHistory = history.filter((message) =>
    message.role === "user" || message.role === "assistant"
  );

  const trimmedHistory = sanitizedHistory.slice(-8);

  return [
    {
      role: "system",
      content:
        "You are a research assistant helping explain the CALM paper. Ground answers in the provided context.\n" +
        CALM_PAPER_CONTEXT,
    },
    ...trimmedHistory,
    { role: "user", content: question },
  ];
};

export async function POST(request: Request) {
  let timeoutHandle: NodeJS.Timeout | undefined;

  try {
    const body = (await request.json()) as ChatRequestBody;
    const question = body.question?.trim();

    if (!question) {
      return NextResponse.json(
        { error: "Question is required." },
        { status: 400 }
      );
    }

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Missing OPENROUTER_API_KEY server environment variable." },
        { status: 500 }
      );
    }

    const controller = new AbortController();
    timeoutHandle = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    const referer =
      process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

    const response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": referer,
        "X-Title": "The Generative Leap",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: MODEL_ID,
        messages: buildMessages(question, body.history ?? []),
        temperature: 0.2,
        max_tokens: 800,
      }),
    });

    clearTimeout(timeoutHandle);
    timeoutHandle = undefined;

    if (!response.ok) {
      const errorPayload = await response.json().catch(() => null);
      const message =
        typeof errorPayload?.error === "string"
          ? errorPayload.error
          : `OpenRouter request failed with status ${response.status}`;

      return NextResponse.json(
        { error: message },
        { status: response.status }
      );
    }

    const payload = await response.json();
    const choice = payload?.choices?.[0];
    const answer: string = choice?.message?.content?.trim();

    if (!answer) {
      return NextResponse.json(
        { error: "The model returned an empty response." },
        { status: 502 }
      );
    }

    return NextResponse.json({ answer });
  } catch (error) {
    if (timeoutHandle) {
      clearTimeout(timeoutHandle);
    }

    if (error instanceof Error && error.name === "AbortError") {
      return NextResponse.json(
        { error: "The request timed out. Please try again." },
        { status: 504 }
      );
    }

    console.error("/api/chat-calm error", error);
    return NextResponse.json(
      { error: "Unexpected error while contacting the model." },
      { status: 500 }
    );
  }
}
