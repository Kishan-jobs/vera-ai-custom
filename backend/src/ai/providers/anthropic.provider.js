export class AnthropicProvider {
  constructor(apiKey, model = 'claude-3-5-haiku-20241022') {
    this.apiKey = apiKey;
    this.model = model || 'claude-3-5-haiku-20241022';
  }

  name() {
    return `anthropic/${this.model}`;
  }

  async complete({ prompt, system, temperature = 0, timeoutMs = 20000 }) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const start = Date.now();

    try {
      const payload = {
        model: this.model,
        max_tokens: 1200,
        temperature,
        messages: [{ role: 'user', content: prompt }],
      };
      if (system) payload.system = system;

      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'x-api-key': this.apiKey,
          'Content-Type': 'application/json',
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`anthropic HTTP ${res.status}: ${errText.slice(0, 200)}`);
      }

      const data = await res.json();
      return {
        text: data?.content?.[0]?.text ?? '',
        latencyMs: Date.now() - start,
        inputTokens: data?.usage?.input_tokens ?? null,
        outputTokens: data?.usage?.output_tokens ?? null,
        model: this.model,
        provider: 'anthropic',
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
