import { AI_PROVIDERS, migrateModelId, migrateModelSelection, type AIProviderType } from 'obsidian-llm-shared';

/**
 * Model Configs — Re-exports from shared package (obsidian-llm-shared)
 *
 * All model data is centralized in the shared package.
 * To update models: modify obsidian-llm-shared, then `npm update` here.
 */
export {
  type AIProviderType,
  type AIProviderConfig,
  type ModelConfig,
  AI_PROVIDERS,
  MODEL_CONFIGS,
  getModelsByProvider,
  getModelConfig,
  getProviderConfig,
  isReasoningModel,
  getEffectiveMaxTokens,
  getThinkingConfig,
  calculateCost,
} from 'obsidian-llm-shared';

export function resolveModel(provider: AIProviderType, saved?: string): string {
  return saved ? migrateModelId(provider, saved) : AI_PROVIDERS[provider].defaultModel;
}

// Mutate only explicitly mapped IDs. Keep 'none' when reloading an already migrated selection.
export function migrateSavedModels(ai?: {
  models?: Partial<Record<AIProviderType, string>>;
  grokReasoningEffort?: 'none';
}): boolean {
  if (!ai?.models) return false;
  let changed = false;
  for (const provider of Object.keys(AI_PROVIDERS) as AIProviderType[]) {
    const saved = ai.models[provider];
    if (!saved) continue;
    const selection = migrateModelSelection(provider, saved);
    if (selection.model === saved) continue;
    ai.models[provider] = selection.model;
    if (provider === 'grok') {
      if (selection.reasoningEffort) ai.grokReasoningEffort = selection.reasoningEffort;
      else delete ai.grokReasoningEffort;
    }
    changed = true;
  }
  return changed;
}
