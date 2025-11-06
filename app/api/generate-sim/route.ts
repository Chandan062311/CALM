import { NextResponse } from "next/server";

type RequestPayload = {
  prompt?: string;
  maxTokens?: number;
};

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL_ID = "deepseek/deepseek-chat";
const REQUEST_TIMEOUT_MS = 45000;

const buildMessages = (prompt: string, maxTokens: number): ChatMessage[] => [
  {
    role: "system",
    content:
      "You are a decoding engine showcasing the CALM paper. Write a vivid continuation that feels like a single, flowing sentence or two. Keep the response around " +
      `${maxTokens} tokens and avoid preambles, lists, or explanations.`,
  },
  {
    role: "user",
    content: prompt,
  },
];

export async function POST(request: Request) {
  let timeoutHandle: NodeJS.Timeout | undefined;

  try {
    const body = (await request.json()) as RequestPayload;
    const prompt = body.prompt?.trim();
    const maxTokens = Math.max(12, Math.min(body.maxTokens ?? 60, 120));

    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
    }

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Missing OPENROUTER_API_KEY server environment variable." },
        { status: 500 },
      );
    }

    const controller = new AbortController();
    timeoutHandle = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    const referer = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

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
        messages: buildMessages(prompt, maxTokens),
        temperature: 0.6,
        max_tokens: maxTokens,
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

      return NextResponse.json({ error: message }, { status: response.status });
    }

    const payload = await response.json();
    const choice = payload?.choices?.[0];
    const text: string | undefined = choice?.message?.content?.trim();

    if (!text) {
      return NextResponse.json(
        { error: "The model returned an empty completion." },
        { status: 502 },
      );
    }

    return NextResponse.json({ generation: text });
  } catch (error) {
    if (timeoutHandle) {
      clearTimeout(timeoutHandle);
    }

    if (error instanceof Error && error.name === "AbortError") {
      return NextResponse.json(
        { error: "The generation request timed out. Please try again." },
        { status: 504 },
      );
    }

    console.error("/api/generate-sim error", error);
    return NextResponse.json(
      { error: "Unexpected error while contacting the model." },
      { status: 500 },
    );
  }
}
