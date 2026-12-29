/** LLM 接続。鍵はブラウザの localStorage にのみ保存し、選んだ API 以外には送らない */
export type ProviderId = 'local' | 'gemini' | 'openai' | 'claude';
export interface ProviderConfig { endpoint: string; key: string; model: string }
export interface LLMSettings { provider: ProviderId; configs: Record<Exclude<ProviderId, 'local'>, ProviderConfig> }

export const PROVIDER_INFO: Record<Exclude<ProviderId, 'local'>, { label: string; endpoint: string; model: string; models: string[]; keyOptional?: boolean; note: string }> = {
  gemini: { label: 'Gemini API', endpoint: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-flash-latest', models: ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'], note: 'Google AI Studio で発行したキーを使います。' },
  openai: { label: 'OpenAI互換', endpoint: 'https://api.openai.com/v1', model: 'gpt-6.1-terra', models: ['gpt-6.1-terra', 'gpt-6-luna', 'gpt-6.2-sol'], keyOptional: true, note: 'ローカルLLMは http://localhost:11434/v1（Ollama）や http://localhost:1234/v1（LM Studio）を指定。サーバ側で CORS の許可が必要です。' },
  claude: { label: 'Claude API', endpoint: 'https://api.anthropic.com', model: 'claude-opus-5-6', models: ['claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5'], note: 'Claude Console で発行したキーを使います。' },
};

export const defaultLLMSettings = (): LLMSettings => ({
  provider: 'local',
  configs: {
    gemini: { endpoint: PROVIDER_INFO.gemini.endpoint, key: '', model: PROVIDER_INFO.gemini.model },
    openai: { endpoint: PROVIDER_INFO.openai.endpoint, key: '', model: PROVIDER_INFO.openai.model },
    claude: { endpoint: PROVIDER_INFO.claude.endpoint, key: '', model: PROVIDER_INFO.claude.model },
  },
});

export interface ChatRequest { system: string; user: string; json: boolean }
const TIMEOUT = 75_000;

async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 200);
    throw new HttpError(res.status, `HTTP ${res.status} ${detail}`);
  }
  return res.json();
}
class HttpError extends Error { constructor(public status: number, m: string) { super(m); } }

const trimSlash = (u: string) => u.trim().replace(/\/+$/, '');

async function callGemini(c: ProviderConfig, r: ChatRequest): Promise<string> {
  const model = c.model.trim().replace(/^models\//, '');
  const out = await postJson(`${trimSlash(c.endpoint)}/models/${encodeURIComponent(model)}:generateContent`, { 'x-goog-api-key': c.key.trim() }, {
    systemInstruction: { parts: [{ text: r.system }] },
    contents: [{ role: 'user', parts: [{ text: r.user }] }],
    ...(r.json ? { generationConfig: { responseMimeType: 'application/json' } } : {}),
  }) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
  return out.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? '').join('') ?? '';
}

async function callOpenAI(c: ProviderConfig, r: ChatRequest): Promise<string> {
  const headers: Record<string, string> = c.key.trim() ? { authorization: `Bearer ${c.key.trim()}` } : {};
  const url = `${trimSlash(c.endpoint)}/chat/completions`;
  const body = { model: c.model.trim(), messages: [{ role: 'system', content: r.system }, { role: 'user', content: r.user }] };
  type Out = { choices?: { message?: { content?: string } }[] };
  let out: Out;
  try {
    out = await postJson(url, headers, r.json ? { ...body, response_format: { type: 'json_object' } } : body) as Out;
  } catch (e) {
    // response_format 非対応のローカルサーバ向けに、指定を外して一度だけ再送する
    if (!r.json || !(e instanceof HttpError) || (e.status !== 400 && e.status !== 422)) throw e;
    out = await postJson(url, headers, body) as Out;
  }
  return out.choices?.[0]?.message?.content ?? '';
}

/** 拒否時に別モデルへ自動で引き継ぐ server-side fallback に対応したモデル */
const FALLBACK_MODELS = /^claude-(opus-5(-[56])?|sonnet-5-[56]|fable-5-[12])$/;

async function callClaude(c: ProviderConfig, r: ChatRequest): Promise<string> {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const official = trimSlash(c.endpoint) === PROVIDER_INFO.claude.endpoint;
  const model = c.model.trim();
  // ユーザー自身のキーを本人のブラウザから直接使う構成のため、明示的に許可する
  const client = new Anthropic({ apiKey: c.key.trim(), baseURL: trimSlash(c.endpoint), dangerouslyAllowBrowser: true, timeout: TIMEOUT, maxRetries: 1 });
  const res = await client.beta.messages.create({
    model, max_tokens: 16000,
    system: [{ type: 'text', text: r.system, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: r.user }],
    // テンポ優先。旧世代モデルは effort 非対応なので送らない
    ...(/^claude-(opus|sonnet|haiku|fable)-5/.test(model) ? { output_config: { effort: 'low' as const } } : {}),
    ...(official && FALLBACK_MODELS.test(model) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
  });
  if (res.stop_reason === 'refusal') throw new Error('この内容の裁定は辞退されました');
  return res.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
}

export async function chat(s: LLMSettings, r: ChatRequest): Promise<string> {
  if (s.provider === 'local') throw new Error('LLM未設定');
  const c = s.configs[s.provider];
  const text = await (s.provider === 'gemini' ? callGemini(c, r) : s.provider === 'openai' ? callOpenAI(c, r) : callClaude(c, r));
  if (!text.trim()) throw new Error('空の応答が返されました');
  return text;
}

export function isConfigured(s: LLMSettings): boolean {
  if (s.provider === 'local') return false;
  const c = s.configs[s.provider];
  return !!c.endpoint.trim() && !!c.model.trim() && (!!c.key.trim() || !!PROVIDER_INFO[s.provider].keyOptional);
}

/** 前置きやコードフェンス、末尾カンマが混じっていても JSON オブジェクトを取り出す */
export function extractJson(text: string): Record<string, unknown> | null {
  const src = text.replace(/<think>[\s\S]*?<\/think>/g, '');
  for (let start = src.indexOf('{'); start >= 0; start = src.indexOf('{', start + 1)) {
    let depth = 0; let inStr = false; let esc = false;
    for (let i = start; i < src.length; i++) {
      const ch = src[i];
      if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') inStr = true;
      else if (ch === '{') depth++;
      else if (ch === '}' && --depth === 0) {
        const body = src.slice(start, i + 1);
        for (const cand of [body, body.replace(/,\s*([}\]])/g, '$1').replace(/:\s*\+(\d)/g, ': $1')]) {
          try { const v: unknown = JSON.parse(cand); if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>; } catch { /* 次の候補へ */ }
        }
        break;
      }
    }
  }
  return null;
}
