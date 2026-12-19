import {
  LLMMessage,
  LLMGenerateOptions,
  LLMResponse,
  AIProviderType,
  AI_PROVIDERS,
} from '../../core/domain';
import { BaseProvider } from './base-provider';
import { getModelConfig, buildAnthropicBody, getAnthropicHeaders, parseAnthropicResponse } from 'obsidian-llm-shared';

export class ClaudeProvider extends BaseProvider {
  readonly name = 'Anthropic Claude';
  readonly providerType: AIProviderType = 'claude';

  constructor() {
    super();
    this.model = AI_PROVIDERS.claude.defaultModel;
  }

  async generate(messages: LLMMessage[], options?: LLMGenerateOptions): Promise<LLMResponse> {
    if (!this.isAvailable()) {
      return { success: false, content: '', error: 'API key not configured.' };
    }

    try {
      const model = this.model;
      const body = buildAnthropicBody(messages, model, {
        maxTokens: options?.maxTokens,
        temperature: options?.temperature,
      });

      if (options?.topP !== undefined && !getModelConfig(model)) body.top_p = options.topP;
      if (options?.stopSequences) body.stop_sequences = options.stopSequences;

      const json = await this.makeRequest<Record<string, unknown>>({
        url: `${AI_PROVIDERS.claude.endpoint}/messages`,
        method: 'POST',
        headers: getAnthropicHeaders(this.apiKey),
        body: JSON.stringify(body),
      });

      const result = parseAnthropicResponse(json);
      return this.toResponse(result, model);
    } catch (error) {
      return this.handleError(error);
    }
  }

  async testApiKey(apiKey: string): Promise<boolean> {
    try {
      const json = await this.makeRequest<{ data?: unknown[] }>({
        url: `${AI_PROVIDERS.claude.endpoint}/models`,
        method: 'GET',
        headers: getAnthropicHeaders(apiKey),
      });
      return Array.isArray(json?.data);
    } catch {
      return false;
    }
  }
}
