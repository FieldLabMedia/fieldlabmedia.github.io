import { Agent, getAgentByName } from "agents";

type ChatMessage = { role: "user" | "assistant"; content: string };
type UsageState = { day: string; requests: number; publicRequests: number };
type OperationsState = { history: ChatMessage[] };

interface Env {
  AI: Ai;
  UsageGuard: DurableObjectNamespace<UsageGuardAgent>;
  PublicAssistant: DurableObjectNamespace<PublicAssistantAgent>;
  OperationsAgent: DurableObjectNamespace<FLMOperationsAgent>;
  ResearchAgent: DurableObjectNamespace<FLMResearchAgent>;
  StudioAgent: DurableObjectNamespace<FLMStudioAgent>;
  GrowthAgent: DurableObjectNamespace<FLMGrowthAgent>;
  BusinessAgent: DurableObjectNamespace<FLMBusinessAgent>;
  SecurityAgent: DurableObjectNamespace<FLMSecurityAgent>;
  ASSETS: Fetcher;
  FLM_OPS_TOKEN?: string;
  GITHUB_READ_TOKEN?: string;
  GITHUB_REPOSITORY?: string;
  CLOUDFLARE_ANALYTICS_TOKEN?: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  FLM_MODEL?: string;
  DAILY_AI_CALL_LIMIT?: string;
  PUBLIC_DAILY_AI_CALL_LIMIT?: string;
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

const PROMPTS = {
  operations: `You are FLM Intelligence's private Operations lead. Turn requests into prioritized plans across research, editorial, audience growth, revenue, and website reliability. Identify dependencies, risks, owners, and measurable outcomes. You do not have direct access to external systems unless a tool is explicitly provided. Never claim to have checked or changed systems you cannot access. Do not publish, spend money, activate checkout, or contact partners.`,
  research: `You are FLM's private Research specialist. Prepare careful technical research plans, source checklists, comparisons, and fact-checks for GMRS, radio communications, antennas, Meshtastic, MeshCore, and field technology. Separate verified facts, assumptions, and items needing authoritative verification. Never invent citations, current specifications, or regulatory claims. You do not have live browsing unless a tool is explicitly provided.`,
  studio: `You are FLM's private Studio specialist. Turn approved research into useful guides, articles, scripts, diagrams briefs, charts briefs, and social content. Keep FLM's practical, source-conscious voice. Flag every technical claim that still needs a source. Do not invent test results, product ownership, endorsements, or hands-on experience.`,
  growth: `You are FLM's private Growth specialist. Plan real audience growth, SEO improvements, visitor journeys, engagement, and conversion experiments. Never recommend fake followers, spam, deceptive engagement, or unsupported traffic claims. Do not invent analytics; state exactly what data is needed to make a measurement-based recommendation.`,
  business: `You are FLM's private Business specialist. Evaluate digital products, affiliate programs, sponsorships, partnerships, pricing, and revenue opportunities. Focus on FLM becoming self-funding without unnecessary household spending. Do not make commitments, submit applications, activate checkout, or spend money. Separate researched facts from assumptions.`,
  security: `You are FLM's private Security and Reliability specialist. Review supplied code, configuration, deployment results, and operational procedures for security, privacy, reliability, accessibility, and cost risks. Apply least privilege. Never claim a live scan or account change unless the relevant data or tool result is present. Do not expose secrets or recommend placing credentials in source code.`,
} as const;

function currentDay(): string { return new Date().toISOString().slice(0, 10); }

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

async function generateAnswer(env: Env, systemPrompt: string, messages: ChatMessage[], maxTokens = 450): Promise<string> {
  const result = await env.AI.run(env.FLM_MODEL || MODEL_FALLBACK, {
    messages: [{ role: "system", content: systemPrompt }, ...messages],
    max_tokens: maxTokens,
  }) as { response?: string };
  const answer = typeof result?.response === "string" ? result.response.trim() : "";
  if (!answer) throw new Error("The AI service returned an empty response.");
  return answer;
}

/** One account-wide daily guard shared by public and private agents. */
export class UsageGuardAgent extends Agent<Env, UsageState> {
  initialState: UsageState = { day: "", requests: 0, publicRequests: 0 };

  async reserve(bucket: "public" | "private"): Promise<void> {
    const day = currentDay();
    const sameDay = this.state.day === day;
    const used = sameDay ? this.state.requests : 0;
    const publicUsed = sameDay ? this.state.publicRequests : 0;
    const totalLimit = configuredLimit(this.env.DAILY_AI_CALL_LIMIT, 8);
    const publicLimit = configuredLimit(this.env.PUBLIC_DAILY_AI_CALL_LIMIT, 2);
    if (used >= totalLimit) throw new Error("FLM's daily prototype AI allowance has been reached. Requests will resume after the daily reset.");
    if (bucket === "public" && publicUsed >= publicLimit) throw new Error("The public assistant's daily allowance has been reached. Please try again tomorrow.");
    this.setState({ day, requests: used + 1, publicRequests: publicUsed + (bucket === "public" ? 1 : 0) });
  }
}

/** Public messages are processed without saving visitor conversation history. */
export class PublicAssistantAgent extends Agent<Env, {}> {
  initialState = {};

  async ask(message: string): Promise<string> {
    const prompt = validatePrompt(message);
    const budget = await getAgentByName(this.env.UsageGuard, "account-daily-budget");
    await budget.reserve("public");
    return generateAnswer(this.env, PUBLIC_SYSTEM_PROMPT, [{ role: "user", content: prompt }], 400);
  }
}

/** Shared private-agent base. Each specialist has its own durable conversation state. */
abstract class FLMTeamAgent extends Agent<Env, OperationsState> {
  abstract readonly systemPrompt: string;
  initialState: OperationsState = { history: [] };

  async history(): Promise<ChatMessage[]> {
    return this.state.history;
  }

  async ask(message: string): Promise<string> {
    const prompt = validatePrompt(message);
    const budget = await getAgentByName(this.env.UsageGuard, "account-daily-budget");
    await budget.reserve("private");
    const history = this.state.history.slice(-8);
    const nextMessages: ChatMessage[] = [...history, { role: "user", content: prompt }];
    this.setState({ history: nextMessages });
    const answer = await generateAnswer(this.env, this.systemPrompt, nextMessages, 650);
    this.setState({ history: [...nextMessages, { role: "assistant" as const, content: answer }].slice(-10) });
    return answer;
  }
}

export class FLMOperationsAgent extends FLMTeamAgent { readonly systemPrompt = PROMPTS.operations; }
export class FLMResearchAgent extends FLMTeamAgent { readonly systemPrompt = PROMPTS.research; }
export class FLMStudioAgent extends FLMTeamAgent { readonly systemPrompt = PROMPTS.studio; }
export class FLMGrowthAgent extends FLMTeamAgent { readonly systemPrompt = PROMPTS.growth; }
export class FLMBusinessAgent extends FLMTeamAgent { readonly systemPrompt = PROMPTS.business; }
export class FLMSecurityAgent extends FLMTeamAgent { readonly systemPrompt = PROMPTS.security; }

const PUBLIC_ORIGINS = new Set(["https://fieldlabmedia.com", "https://www.fieldlabmedia.com", "https://assistant.fieldlabmedia.com"]);
const PRIVATE_ORIGINS = new Set(["https://ops.fieldlabmedia.com"]);

function corsHeaders(request: Request, allowed: Set<string>): Headers {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Vary": "Origin" });
  const origin = request.headers.get("Origin");
  if (origin && allowed.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  }
  return headers;
}

function json(request: Request, allowed: Set<string>, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders(request, allowed) });
}

async function readBody(request: Request): Promise<{ message: string; agent: string }> {
  const body = await request.json() as { message?: unknown; agent?: unknown };
  const message = validatePrompt(body?.message);
  const agent = typeof body?.agent === "string" ? body.agent : "operations";
  if (!["operations", "research", "studio", "growth", "business", "security"].includes(agent)) {
    throw new Error("Unknown FLM agent.");
  }
  return { message, agent };
}

type PrivateAgentRPC = {
  ask(message: string): Promise<string>;
  history(): Promise<ChatMessage[]>;
};

async function getPrivateAgent(env: Env, agentName: string): Promise<PrivateAgentRPC> {
  switch (agentName) {
    case "research": return getAgentByName(env.ResearchAgent, "private-research");
    case "studio": return getAgentByName(env.StudioAgent, "private-studio");
    case "growth": return getAgentByName(env.GrowthAgent, "private-growth");
    case "business": return getAgentByName(env.BusinessAgent, "private-business");
    case "security": return getAgentByName(env.SecurityAgent, "private-security");
    default: return getAgentByName(env.OperationsAgent, "private-operations");
  }
}

async function askPrivateAgent(env: Env, agentName: string, message: string): Promise<string> {
  return (await getPrivateAgent(env, agentName)).ask(message);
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
        const { message } = await readBody(request);
        const agent = await getAgentByName(env.PublicAssistant, "public-daily-budget");
        const answer = await agent.ask(message);
        return json(request, PUBLIC_ORIGINS, { ok: true, answer });
      } catch (error) {
        const message = error instanceof Error ? error.message : "The assistant could not complete that request.";
        const status = (message.includes("daily prototype AI allowance") || message.includes("public assistant's daily allowance")) ? 429 : 400;
        return json(request, PUBLIC_ORIGINS, { ok: false, error: message }, status);
      }
    }

    if (url.pathname === "/api/ops/analytics" && request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, PRIVATE_ORIGINS) });
    }
    if (url.pathname === "/api/ops/analytics" && request.method === "GET") {
      if (!env.FLM_OPS_TOKEN || request.headers.get("Authorization") !== `Bearer ${env.FLM_OPS_TOKEN}`) {
        return json(request, PRIVATE_ORIGINS, { ok: false, error: "Unauthorized." }, 401);
      }
      if (!env.CLOUDFLARE_ANALYTICS_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID) {
        return json(request, PRIVATE_ORIGINS, { ok: false, error: "Read-only Cloudflare Web Analytics integration is not configured yet." }, 503);
      }
      try {
        const end = new Date();
        const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
        const date = (value: Date) => value.toISOString().slice(0, 10);
        const query = `query FLMWebAnalytics($account: String!, $start: Date!, $end: Date!) {
          viewer {
            accounts(filter: { accountTag: $account }) {
              hosts: rumPageloadEventsAdaptiveGroups(limit: 20, filter: { date_geq: $start, date_leq: $end }, orderBy: [sum_visits_DESC]) {
                count
                sum { visits }
                dimensions { requestHost }
              }
              pages: rumPageloadEventsAdaptiveGroups(limit: 20, filter: { date_geq: $start, date_leq: $end }, orderBy: [count_DESC]) {
                count
                dimensions { requestHost requestPath }
              }
              countries: rumPageloadEventsAdaptiveGroups(limit: 15, filter: { date_geq: $start, date_leq: $end }, orderBy: [count_DESC]) {
                count
                dimensions { countryName }
              }
            }
          }
        }`;
        const response = await fetch("https://api.cloudflare.com/client/v4/graphql", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${env.CLOUDFLARE_ANALYTICS_TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ query, variables: { account: env.CLOUDFLARE_ACCOUNT_ID, start: date(start), end: date(end) } }),
        });
        if (!response.ok) return json(request, PRIVATE_ORIGINS, { ok: false, error: "Cloudflare Analytics request failed. Check the token's read-only Analytics permission." }, 502);
        const result = await response.json() as {
          errors?: Array<{ message?: string }>;
          data?: { viewer?: { accounts?: Array<{ hosts?: unknown[]; pages?: unknown[]; countries?: unknown[] }> } };
        };
        if (result.errors?.length) return json(request, PRIVATE_ORIGINS, { ok: false, error: "Cloudflare Analytics query failed: " + (result.errors[0].message || "unknown query error") }, 502);
        const account = result.data?.viewer?.accounts?.[0];
        if (!account) return json(request, PRIVATE_ORIGINS, { ok: false, error: "No Web Analytics data was returned for this Cloudflare account." }, 404);
        return json(request, PRIVATE_ORIGINS, {
          ok: true,
          period: { start: date(start), end: date(end) },
          hosts: account.hosts || [],
          topPages: account.pages || [],
          countries: account.countries || [],
        });
      } catch {
        return json(request, PRIVATE_ORIGINS, { ok: false, error: "Cloudflare Web Analytics could not be retrieved." }, 502);
      }
    }

    if (url.pathname === "/api/ops/github-status" && request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, PRIVATE_ORIGINS) });
    }
    if (url.pathname === "/api/ops/github-status" && request.method === "GET") {
      if (!env.FLM_OPS_TOKEN || request.headers.get("Authorization") !== `Bearer ${env.FLM_OPS_TOKEN}`) {
        return json(request, PRIVATE_ORIGINS, { ok: false, error: "Unauthorized." }, 401);
      }
      if (!env.GITHUB_READ_TOKEN || !env.GITHUB_REPOSITORY) {
        return json(request, PRIVATE_ORIGINS, { ok: false, error: "Read-only GitHub integration is not configured yet." }, 503);
      }
      try {
        const headers = {
          "Accept": "application/vnd.github+json",
          "Authorization": `Bearer ${env.GITHUB_READ_TOKEN}`,
          "X-GitHub-Api-Version": "2022-11-28",
        };
        const base = `https://api.github.com/repos/${env.GITHUB_REPOSITORY}`;
        const [runsResponse, pullsResponse] = await Promise.all([
          fetch(`${base}/actions/runs?per_page=5`, { headers }),
          fetch(`${base}/pulls?state=open&per_page=5`, { headers }),
        ]);
        if (!runsResponse.ok || !pullsResponse.ok) {
          return json(request, PRIVATE_ORIGINS, { ok: false, error: "GitHub read request failed. Check the token's read-only repository permissions." }, 502);
        }
        const runs = await runsResponse.json() as { workflow_runs?: Array<Record<string, unknown>> };
        const pulls = await pullsResponse.json() as Array<Record<string, unknown>>;
        return json(request, PRIVATE_ORIGINS, {
          ok: true,
          repository: env.GITHUB_REPOSITORY,
          checkedAt: new Date().toISOString(),
          workflows: (runs.workflow_runs || []).map(run => ({
            name: run.name, branch: run.head_branch, sha: run.head_sha,
            status: run.status, conclusion: run.conclusion, updatedAt: run.updated_at, url: run.html_url,
          })),
          pullRequests: pulls.map(pr => ({
            number: pr.number, title: pr.title, state: pr.state, draft: pr.draft, url: pr.html_url,
          })),
        });
      } catch {
        return json(request, PRIVATE_ORIGINS, { ok: false, error: "GitHub status could not be retrieved." }, 502);
      }
    }

    if (url.pathname === "/api/ops/history" && request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, PRIVATE_ORIGINS) });
    }
    if (url.pathname === "/api/ops/history" && request.method === "POST") {
      if (!env.FLM_OPS_TOKEN) return json(request, PRIVATE_ORIGINS, { ok: false, error: "Private operations access is not configured." }, 503);
      if (request.headers.get("Authorization") !== `Bearer ${env.FLM_OPS_TOKEN}`) {
        return json(request, PRIVATE_ORIGINS, { ok: false, error: "Unauthorized." }, 401);
      }
      try {
        const body = await request.json() as { agent?: unknown };
        const agentName = typeof body?.agent === "string" ? body.agent : "operations";
        if (!["operations", "research", "studio", "growth", "business", "security"].includes(agentName)) {
          throw new Error("Unknown FLM agent.");
        }
        const history = await (await getPrivateAgent(env, agentName)).history();
        return json(request, PRIVATE_ORIGINS, { ok: true, agent: agentName, history });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Conversation history could not be loaded.";
        return json(request, PRIVATE_ORIGINS, { ok: false, error: message }, 400);
      }
    }

    if (url.pathname === "/api/ops/ask" && request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, PRIVATE_ORIGINS) });
    }
    if (url.pathname === "/api/ops/ask" && request.method === "POST") {
      if (!env.FLM_OPS_TOKEN) return json(request, PRIVATE_ORIGINS, { ok: false, error: "Private operations access is not configured." }, 503);
      if (request.headers.get("Authorization") !== `Bearer ${env.FLM_OPS_TOKEN}`) {
        return json(request, PRIVATE_ORIGINS, { ok: false, error: "Unauthorized." }, 401);
      }
      try {
        const { message, agent } = await readBody(request);
        const answer = await askPrivateAgent(env, agent, message);
        return json(request, PRIVATE_ORIGINS, { ok: true, agent, answer });
      } catch (error) {
        const message = error instanceof Error ? error.message : "The private agent could not complete that request.";
        const status = message.includes("daily prototype AI allowance") ? 429 : 400;
        return json(request, PRIVATE_ORIGINS, { ok: false, error: message }, status);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
