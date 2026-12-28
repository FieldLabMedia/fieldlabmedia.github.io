import { Agent, callable, getAgentByName } from "agents";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type UsageState = {
  day: string;
  requests: number;
};

type OperationsState = UsageState & {
  history: ChatMessage[];
};

interface Env {
  AI: Ai;
  PublicAssistant: DurableObjectNamespace<PublicAssistantAgent>;
  OperationsAgent: DurableObjectNamespace<FLMOperationsAgent>;
  FLM_OPS_TOKEN?: string;
  FLM_MODEL?: string;
  PUBLIC_DAILY_LIMIT?: string;
  OPS_DAILY_LIMIT?: string;
  ASSETS: Fetcher;
}

const MODEL_FALLBACK = "@cf/meta/llama-3.1-8b-instruct";
const PUBLIC_SYSTEM_PROMPT = `You are the public Field Lab Media assistant.
Help visitors navigate Field Lab Media's public radio and field-technology resources.
Use only the approved public knowledge supplied below. Do not claim access to live radio networks, telemetry, user accounts, private FLM operations, or current equipment prices.
Do not invent technical specifications, frequencies, legal permissions, coverage predictions, or safety instructions. When a question needs current or location-specific technical facts not present in the approved knowledge, say what is missing and direct the visitor to authoritative sources or the relevant FLM guide.
Be concise, practical, and transparent about uncertainty.

APPROVED PUBLIC KNOWLEDGE:
- Field Lab Media is an independent technical publication focused on GMRS, radio communications, antennas, Meshtastic, MeshCore, and practical field technology.
- Public resources include the GMRS guide at /gmrs-guide/, antenna resources at /antenna-field-guide/, Meshtastic at /meshtastic-guide/, MeshCore at /meshcore-guide/, free tools at /resources/, the radio coverage mapper at /radio-coverage-mapper/, and equipment research at /gear/.
- FLM's planning tools are aids, not guarantees of real-world coverage or legal compliance. Users should verify current rules and technical details with authoritative sources, including the FCC where applicable.
- JAMMAR86 is a separate gaming and streaming creator brand. Do not merge its identity with FLM's technical publication.`;

const OPS_SYSTEM_PROMPT = `You are FLM Intelligence, the private internal planning assistant for Field Lab Media.
You support research planning, technical editorial review, product development, website operations, audience growth, and revenue planning.
Protect internal plans and information. Never produce private information for public visitors.
You do not currently have direct access to GitHub, Cloudflare analytics, email, social accounts, payment systems, or live website telemetry unless a tool integration is explicitly provided in the current request. Never claim that you checked or changed an external system when you did not.
Do not publish content, activate checkout, spend money, change account settings, or contact partners. Prepare recommendations and drafts for human approval.
Distinguish verified facts from assumptions. For radio and safety-critical topics, flag facts requiring authoritative verification.`;

function currentDay(): string {
  return new Date().toISOString().slice(0, 10);
}

function configuredLimit(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 25) : fallback;
}

function validatePrompt(value: unknown): string {
  if (typeof value !== "string") throw new Error("A message is required.");
  const prompt = value.trim();
  if (!prompt) throw new Error("A message is required.");
  if (prompt.length > 1600) throw new Error("Messages are limited to 1,600 characters.");
  return prompt;
}

async function generateAnswer(
  env: Env,
  systemPrompt: string,
  messages: ChatMessage[],
  maxTokens = 450,
): Promise<string> {
  const result = await env.AI.run(env.FLM_MODEL || MODEL_FALLBACK, {
    messages: [{ role: "system", content: systemPrompt }, ...messages],
    max_tokens: maxTokens,
  }) as { response?: string };

  const answer = typeof result?.response === "string" ? result.response.trim() : "";
  if (!answer) throw new Error("The AI service returned an empty response.");
  return answer;
}

export class PublicAssistantAgent extends Agent<Env, UsageState> {
  initialState: UsageState = { day: "", requests: 0 };

  @callable()
  async ask(message: string): Promise<string> {
    const prompt = validatePrompt(message);
    const day = currentDay();
    const used = this.state.day === day ? this.state.requests : 0;
    const limit = configuredLimit(this.env.PUBLIC_DAILY_LIMIT, 5);
    if (used >= limit) throw new Error("The public assistant has reached its daily prototype limit. Please try again tomorrow.");

    // Store only a daily counter. Public visitor messages are not persisted.
    this.setState({ day, requests: used + 1 });
    return generateAnswer(this.env, PUBLIC_SYSTEM_PROMPT, [{ role: "user", content: prompt }], 400);
  }
}

export class FLMOperationsAgent extends Agent<Env, OperationsState> {
  initialState: OperationsState = { day: "", requests: 0, history: [] };

  @callable()
  async ask(message: string): Promise<string> {
    const prompt = validatePrompt(message);
    const day = currentDay();
    const used = this.state.day === day ? this.state.requests : 0;
    const limit = configuredLimit(this.env.OPS_DAILY_LIMIT, 5);
    if (used >= limit) throw new Error("The private operations prototype has reached its daily limit. Please try again tomorrow.");

    const history = this.state.history.slice(-8);
    const nextMessages: ChatMessage[] = [...history, { role: "user", content: prompt }];
    this.setState({ day, requests: used + 1, history: nextMessages });

    const answer = await generateAnswer(this.env, OPS_SYSTEM_PROMPT, nextMessages, 650);
    this.setState({
      day,
      requests: used + 1,
      history: [...nextMessages, { role: "assistant", content: answer }].slice(-10),
    });
    return answer;
  }
}

const PUBLIC_ORIGINS = new Set(["https://fieldlabmedia.com", "https://www.fieldlabmedia.com", "https://assistant.fieldlabmedia.com"]);
const PRIVATE_ORIGINS = new Set(["https://ops.fieldlabmedia.com"]);

function corsHeaders(request: Request, allowed: Set<string>): Headers {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  });
  const origin = request.headers.get("Origin");
  if (origin && allowed.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  }
  return headers;
}

function json(request: Request, allowed: Set<string>, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders(request, allowed) });
}

async function readMessage(request: Request): Promise<string> {
  const body = await request.json() as { message?: unknown };
  return validatePrompt(body?.message);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/health" && request.method === "GET") {
      return json(request, PUBLIC_ORIGINS, { ok: true, service: "flm-intelligence", status: "prototype" });
    }

    if (url.pathname === "/api/assistant" && request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, PUBLIC_ORIGINS) });
    }

    if (url.pathname === "/api/assistant" && request.method === "POST") {
      try {
        const message = await readMessage(request);
        const agent = await getAgentByName(env.PublicAssistant, "public-daily-budget");
        const answer = await agent.ask(message);
        return json(request, PUBLIC_ORIGINS, { ok: true, answer });
      } catch (error) {
        const message = error instanceof Error ? error.message : "The assistant could not complete that request.";
        const status = message.includes("daily prototype limit") ? 429 : 400;
        return json(request, PUBLIC_ORIGINS, { ok: false, error: message }, status);
      }
    }

    if (url.pathname === "/api/ops/ask" && request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, PRIVATE_ORIGINS) });
    }

    if (url.pathname === "/api/ops/ask" && request.method === "POST") {
      if (!env.FLM_OPS_TOKEN) {
        return json(request, PRIVATE_ORIGINS, { ok: false, error: "Private operations access is not configured." }, 503);
      }
      if (request.headers.get("Authorization") !== `Bearer ${env.FLM_OPS_TOKEN}`) {
        return json(request, PRIVATE_ORIGINS, { ok: false, error: "Unauthorized." }, 401);
      }
      try {
        const message = await readMessage(request);
        const agent = await getAgentByName(env.OperationsAgent, "private-primary");
        const answer = await agent.ask(message);
        return json(request, PRIVATE_ORIGINS, { ok: true, answer });
      } catch (error) {
        const message = error instanceof Error ? error.message : "The private agent could not complete that request.";
        const status = message.includes("daily limit") ? 429 : 400;
        return json(request, PRIVATE_ORIGINS, { ok: false, error: message }, status);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
