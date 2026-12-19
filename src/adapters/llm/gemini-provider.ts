import {
  LLMMessage,
  LLMGenerateOptions,
  LLMResponse,
  AIProviderType,
  AI_PROVIDERS,
} from '../../core/domain';
import { BaseProvider } from './base-provider';
import { getModelConfig, buildGeminiBody, parseGeminiResponse, getGeminiHeaders, getGeminiGenerateUrl } from 'obsidian-llm-shared';

export class GeminiProvider extends BaseProvider {
  readonly name = 'Google Gemini';
  readonly providerType: AIProviderType = 'gemini';

  constructor() {
    super();
    this.model = AI_PROVIDERS.gemini.defaultModel;
  }

  async generate(messages: LLMMessage[], options?: LLMGenerateOptions): Promise<LLMResponse> {
    if (!this.isAvailable()) {
      return { success: false, content: '', error: 'API key not configured.' };
    }

    try {
      const model = this.model;
      const body = buildGeminiBody(messages, model, {
        maxTokens: options?.maxTokens,
        temperature: options?.temperature,
      });

      const genConfig = body.generationConfig as Record<string, unknown> | undefined;
      if (genConfig) {
        if (options?.topP !== undefined && !getModelConfig(model)) genConfig.topP = options.topP;
        if (options?.stopSequences) genConfig.stopSequences = options.stopSequences;
      }

      const url = getGeminiGenerateUrl(model);

      const json = await this.makeRequest<Record<string, unknown>>({
        url,
        method: 'POST',
        headers: getGeminiHeaders(this.apiKey),
        body: JSON.stringify(body),
      });

      const result = parseGeminiResponse(json);
      return this.toResponse(result, model);
    } catch (error) {
      return this.handleError(error);
    }
  }

  async testApiKey(apiKey: string): Promise<boolean> {
    try {
      const json = await this.makeRequest<{ models?: unknown[] }>({
        url: `${AI_PROVIDERS.gemini.endpoint}/models`,
        headers: getGeminiHeaders(apiKey),
        method: 'GET',
      });
      return Array.isArray(json?.models);
    } catch {
      return false;
    }
  }
}
