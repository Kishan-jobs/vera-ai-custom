import { GoogleGenAI } from '@google/genai';

export class GeminiProvider {
  constructor(apiKey, model = 'gemini-2.0-flash') {
    this.apiKey = apiKey;
    this.model = model || 'gemini-2.0-flash';
    this.client = new GoogleGenAI({ apiKey });
  }

  name() {
    return `gemini/${this.model}`;
  }

  async complete({ prompt, system, temperature = 0, timeoutMs = 20000, jsonMode = true }) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const start = Date.now();

    try {
      const config = {
        temperature,
        maxOutputTokens: 1200,
        topP: 1,
        topK: 1,
        ...(system ? { systemInstruction: system } : {}),
        ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
        abortSignal: controller.signal,
      };

      const response = await this.client.models.generateContent({
        model: this.model,
        contents: prompt,
        config,
      });

      const text =
        response?.text ??
        response?.candidates?.[0]?.content?.parts?.[0]?.text ??
        '';

      const usage = response?.usageMetadata || {};
      return {
        text,
        latencyMs: Date.now() - start,
        inputTokens: usage.promptTokenCount ?? null,
        outputTokens: usage.candidatesTokenCount ?? null,
        model: this.model,
        provider: 'gemini',
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
