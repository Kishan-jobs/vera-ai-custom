const PROVIDER_CONFIG = {
  openai: {
    url: 'https://api.openai.com/v1/chat/completions',
    defaultModel: 'gpt-4o-mini',
  },
  deepseek: {
    url: 'https://api.deepseek.com/v1/chat/completions',
    defaultModel: 'deepseek-chat',
  },
  groq: {
    url: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'llama-3.1-70b-versatile',
  },
};

export class OpenAICompatProvider {
  constructor(providerName, apiKey, model = '') {
    const cfg = PROVIDER_CONFIG[providerName];
    if (!cfg) {
      throw new Error(`Unsupported OpenAI-compatible provider: ${providerName}`);
    }
    this.providerName = providerName;
    this.url = cfg.url;
    this.apiKey = apiKey;
    this.model = model || cfg.defaultModel;
  }

  name() {
    return `${this.providerName}/${this.model}`;
  }

  async complete({ prompt, system, temperature = 0, timeoutMs = 20000 }) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const start = Date.now();

    try {
      const messages = [];
      if (system) messages.push({ role: 'system', content: system });
      messages.push({ role: 'user', content: prompt });

      const res = await fetch(this.url, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature,
          max_tokens: 1200,
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`${this.providerName} HTTP ${res.status}: ${errText.slice(0, 200)}`);
      }

      const data = await res.json();
      return {
        text: data?.choices?.[0]?.message?.content ?? '',
        latencyMs: Date.now() - start,
        inputTokens: data?.usage?.prompt_tokens ?? null,
        outputTokens: data?.usage?.completion_tokens ?? null,
        model: this.model,
        provider: this.providerName,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
