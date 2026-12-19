import {
  LLMMessage,
  LLMGenerateOptions,
  LLMResponse,
  AIProviderType,
  AI_PROVIDERS,
} from '../../core/domain';
import { BaseProvider } from './base-provider';
import { getModelConfig, buildOpenAIBody, getOpenAIHeaders, parseOpenAIResponse } from 'obsidian-llm-shared';

export class OpenAIProvider extends BaseProvider {
  readonly name = 'OpenAI GPT';
  readonly providerType: AIProviderType = 'openai';

  constructor() {
    super();
    this.model = AI_PROVIDERS.openai.defaultModel;
  }

  async generate(messages: LLMMessage[], options?: LLMGenerateOptions): Promise<LLMResponse> {
    if (!this.isAvailable()) {
      return { success: false, content: '', error: 'API key not configured.' };
    }

    try {
      const model = this.model;
      const body = buildOpenAIBody(messages, model, {
        maxTokens: options?.maxTokens,
        temperature: options?.temperature,
      });

      if (options?.topP !== undefined && !getModelConfig(model)) body.top_p = options.topP;
      if (options?.stopSequences) body.stop = options.stopSequences;

      const json = await this.makeRequest<Record<string, unknown>>({
        url: `${AI_PROVIDERS.openai.endpoint}/chat/completions`,
        method: 'POST',
        headers: getOpenAIHeaders(this.apiKey),
        body: JSON.stringify(body),
      });

      const result = parseOpenAIResponse(json);
      return this.toResponse(result, model);
    } catch (error) {
      return this.handleError(error);
    }
  }

  async testApiKey(apiKey: string): Promise<boolean> {
    try {
      const json = await this.makeRequest<{ data?: unknown[] }>({
        url: `${AI_PROVIDERS.openai.endpoint}/models`,
        method: 'GET',
        headers: getOpenAIHeaders(apiKey),
      });
      return Array.isArray(json?.data);
    } catch {
      return false;
    }
  }
}
