import {
  LLMMessage,
  LLMGenerateOptions,
  LLMResponse,
  AIProviderType,
  AI_PROVIDERS,
} from '../../core/domain';
import { BaseProvider } from './base-provider';
import { getModelConfig, buildGrokBody, getGrokHeaders, parseGrokResponse } from 'obsidian-llm-shared';

export class GrokProvider extends BaseProvider {
  readonly name = 'xAI Grok';
  readonly providerType: AIProviderType = 'grok';

  constructor() {
    super();
    this.model = AI_PROVIDERS.grok.defaultModel;
  }

  async generate(messages: LLMMessage[], options?: LLMGenerateOptions): Promise<LLMResponse> {
    if (!this.isAvailable()) {
      return { success: false, content: '', error: 'API key not configured.' };
    }

    try {
      const model = this.model;
      const body = buildGrokBody(messages, model, {
        reasoningEffort: this.reasoningEffort,
        maxTokens: options?.maxTokens,
        temperature: options?.temperature,
      });

      if (options?.topP !== undefined && !getModelConfig(model)) body.top_p = options.topP;
      if (options?.stopSequences) body.stop = options.stopSequences;

      const json = await this.makeRequest<Record<string, unknown>>({
        url: `${AI_PROVIDERS.grok.endpoint}/chat/completions`,
        method: 'POST',
        headers: getGrokHeaders(this.apiKey),
        body: JSON.stringify(body),
      });

      const result = parseGrokResponse(json);
      return this.toResponse(result, model);
    } catch (error) {
      return this.handleError(error);
    }
  }

  async testApiKey(apiKey: string): Promise<boolean> {
    try {
      const json = await this.makeRequest<{ data?: unknown[] }>({
        url: `${AI_PROVIDERS.grok.endpoint}/models`,
        method: 'GET',
        headers: getGrokHeaders(apiKey),
      });
      return Array.isArray(json?.data);
    } catch {
      return false;
    }
  }
}
