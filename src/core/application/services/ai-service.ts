/**
 * AI Service
 * LLM Provider management and singleton service
 */

import {
  ILLMProvider,
  LLMMessage,
  LLMGenerateOptions,
  LLMResponse,
  AIProviderType,
  DependencyAnalysisResult,
  KnowledgeGapAnalysisResult,
  LearningPathAnalysisResult,
  ConceptExtractionResult,
  DependencyRelation,
} from '../../domain';
import { resolveModel } from '../../domain/constants/model-configs';

export interface AISettings {
  provider: AIProviderType;
  apiKeys: Partial<Record<AIProviderType, string>>;
  grokReasoningEffort?: 'none';
  models: Partial<Record<AIProviderType, string>>;
  enabled: boolean;
}

export class AIService {
  private providers: Map<AIProviderType, ILLMProvider> = new Map();
  private settings: AISettings;

  constructor(settings: AISettings) {
    this.settings = settings;
  }

  registerProvider(type: AIProviderType, provider: ILLMProvider): void {
    this.providers.set(type, provider);
    this.configureProvider(type, provider);
  }

  private configureProvider(type: AIProviderType, provider: ILLMProvider): void {
    provider.setApiKey(this.settings.apiKeys[type] ?? '');
    provider.setModel(
      resolveModel(type, this.settings.models[type]),
      type === 'grok' ? this.settings.grokReasoningEffort : undefined,
    );
  }

  getProvider(type: AIProviderType): ILLMProvider | undefined {
    return this.providers.get(type);
  }

  getCurrentProvider(): ILLMProvider | undefined {
    return this.providers.get(this.settings.provider);
  }

  updateSettings(settings: AISettings): void {
    this.settings = settings;

    // Update all registered providers
    for (const [type, provider] of this.providers) {
      this.configureProvider(type, provider);
    }
  }

  isAvailable(): boolean {
    if (!this.settings.enabled) return false;

    const provider = this.getCurrentProvider();
    return provider?.isAvailable() ?? false;
  }

  // ============================================
  // Standard LLM Methods
  // ============================================

  async generate(messages: LLMMessage[], options?: LLMGenerateOptions): Promise<LLMResponse> {
    const provider = this.getCurrentProvider();
    if (!provider) {
      return { success: false, content: '', error: 'No provider selected.' };
    }
    if (!this.settings.enabled) {
      return { success: false, content: '', error: 'AI analysis disabled.' };
    }
    if (!provider.isAvailable()) {
      return { success: false, content: '', error: 'API key not configured.' };
    }
    return provider.generate(messages, options);
  }

  async simpleGenerate(
    userPrompt: string,
    systemPrompt?: string,
    options?: LLMGenerateOptions
  ): Promise<LLMResponse> {
    const messages: LLMMessage[] = [];
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: userPrompt });
    return this.generate(messages, options);
  }

  async testApiKey(type: AIProviderType, apiKey: string): Promise<boolean> {
    const provider = this.providers.get(type);
    if (!provider) return false;
    return provider.testApiKey(apiKey);
  }

  // ============================================
  // Learning Path Specific Methods
  // ============================================

  async analyzeDependencies(
    noteContent: string,
    linkedNoteContents: string[]
  ): Promise<LLMResponse<DependencyAnalysisResult>> {
    const provider = this.getCurrentProvider();
    if (!this.settings.enabled || !provider || !provider.isAvailable()) {
      return { success: false, error: 'Provider not available.' };
    }
    return provider.analyzeDependencies(noteContent, linkedNoteContents);
  }

  async identifyKnowledgeGaps(
    pathDescription: string,
    existingConcepts: string[]
  ): Promise<LLMResponse<KnowledgeGapAnalysisResult>> {
    const provider = this.getCurrentProvider();
    if (!this.settings.enabled || !provider || !provider.isAvailable()) {
      return { success: false, error: 'Provider not available.' };
    }
    return provider.identifyKnowledgeGaps(pathDescription, existingConcepts);
  }

  async suggestLearningOrder(
    concepts: string[],
    currentDependencies: DependencyRelation[]
  ): Promise<LLMResponse<string[]>> {
    const provider = this.getCurrentProvider();
    if (!this.settings.enabled || !provider || !provider.isAvailable()) {
      return { success: false, error: 'Provider not available.' };
    }
    return provider.suggestLearningOrder(concepts, currentDependencies);
  }

  async analyzeNotesForLearningPath(
    goalNote: { title: string; content: string },
    relatedNotes: Array<{ title: string; content: string }>
  ): Promise<LLMResponse<LearningPathAnalysisResult>> {
    const provider = this.getCurrentProvider();
    if (!this.settings.enabled || !provider || !provider.isAvailable()) {
      return { success: false, error: 'Provider not available.' };
    }
    return provider.analyzeNotesForLearningPath(goalNote, relatedNotes);
  }

  async extractPrerequisiteConcepts(
    goalNote: { title: string; content: string }
  ): Promise<LLMResponse<ConceptExtractionResult>> {
    const provider = this.getCurrentProvider();
    if (!this.settings.enabled || !provider || !provider.isAvailable()) {
      return { success: false, error: 'Provider not available.' };
    }
    return provider.extractPrerequisiteConcepts(goalNote);
  }
}

// ============================================
// Singleton Management
// ============================================

let aiServiceInstance: AIService | null = null;

export function initializeAIService(settings: AISettings): AIService {
  aiServiceInstance = new AIService(settings);
  return aiServiceInstance;
}

export function getAIService(): AIService | null {
  return aiServiceInstance;
}

export function destroyAIService(): void {
  aiServiceInstance = null;
}
