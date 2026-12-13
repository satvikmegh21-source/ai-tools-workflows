import {
  TOOL_INTERFACES,
  PRICING_TIERS,
  type EntryType,
  type PricingModel,
  type PricingTier,
  type ToolInterface,
} from './types';

export interface DeveloperMetaFields {
  is_open_source: boolean;
  pricing_tier: PricingTier;
  supports_local_models: boolean;
  supports_mcp: boolean;
  interfaces: ToolInterface[];
  license: string | null;
}

const KNOWN_SEEDED_METADATA: Record<string, Partial<DeveloperMetaFields>> = {
  'claude-sonnet': {
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: true,
    interfaces: ['web', 'desktop', 'cli', 'api'],
    license: 'Proprietary',
  },
  chatgpt: {
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'desktop', 'api'],
    license: 'Proprietary',
  },
  gemini: {
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: true,
    interfaces: ['web', 'cli', 'api'],
    license: 'Proprietary',
  },
  deepseek: {
    is_open_source: true,
    pricing_tier: 'free',
    supports_local_models: true,
    supports_mcp: false,
    interfaces: ['web', 'api', 'cli'],
    license: 'MIT',
  },
  midjourney: {
    is_open_source: false,
    pricing_tier: 'paid',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web'],
    license: 'Proprietary',
  },
  flux: {
    is_open_source: true,
    pricing_tier: 'free',
    supports_local_models: true,
    supports_mcp: false,
    interfaces: ['cli', 'api', 'web'],
    license: 'Apache-2.0',
  },
  ideogram: {
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'api'],
    license: 'Proprietary',
  },
  'runway-gen': {
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'api'],
    license: 'Proprietary',
  },
  sora: {
    is_open_source: false,
    pricing_tier: 'paid',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web'],
    license: 'Proprietary',
  },
  'kling-ai': {
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web'],
    license: 'Proprietary',
  },
  cursor: {
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: true,
    interfaces: ['ide', 'desktop'],
    license: 'Proprietary',
  },
  'github-copilot': {
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: true,
    interfaces: ['ide', 'cli', 'web'],
    license: 'Proprietary',
  },
  'v0-vercel': {
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'cli'],
    license: 'Proprietary',
  },
  elevenlabs: {
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: true,
    interfaces: ['web', 'api'],
    license: 'Proprietary',
  },
  suno: {
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web'],
    license: 'Proprietary',
  },
  whisper: {
    is_open_source: true,
    pricing_tier: 'free',
    supports_local_models: true,
    supports_mcp: false,
    interfaces: ['cli', 'api'],
    license: 'MIT',
  },
  perplexity: {
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'desktop', 'api'],
    license: 'Proprietary',
  },
  notebooklm: {
    is_open_source: false,
    pricing_tier: 'free',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web'],
    license: 'Proprietary',
  },
  elicit: {
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web'],
    license: 'Proprietary',
  },
  'notion-ai': {
    is_open_source: false,
    pricing_tier: 'paid',
    supports_local_models: false,
    supports_mcp: true,
    interfaces: ['web', 'desktop'],
    license: 'Proprietary',
  },
  'raycast-ai': {
    is_open_source: false,
    pricing_tier: 'byok',
    supports_local_models: true,
    supports_mcp: true,
    interfaces: ['desktop'],
    license: 'Proprietary',
  },
  n8n: {
    is_open_source: true,
    pricing_tier: 'byok',
    supports_local_models: true,
    supports_mcp: true,
    interfaces: ['web', 'cli', 'api'],
    license: 'Fair-code / Apache-2.0',
  },
};

export function normalizePricingTier(
  tier: unknown,
  fallbackPricingModel?: PricingModel,
  hasRepo?: boolean,
): PricingTier {
  if (typeof tier === 'string') {
    const normalized = tier.trim().toLowerCase() as PricingTier;
    if ((PRICING_TIERS as readonly string[]).includes(normalized)) {
      return normalized;
    }
  }
  if (fallbackPricingModel === 'Free') return 'free';
  if (fallbackPricingModel === 'Open Source') return hasRepo ? 'byok' : 'free';
  if (fallbackPricingModel === 'Paid') return 'paid';
  return 'freemium';
}

export function normalizeToolInterfaces(value: unknown): ToolInterface[] {
  let rawList: unknown[] = [];
  if (Array.isArray(value)) {
    rawList = value;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) rawList = parsed;
      } catch {
        rawList = trimmed.split(',');
      }
    } else if (trimmed.length > 0) {
      rawList = trimmed.split(',');
    }
  }

  const seen = new Set<ToolInterface>();
  for (const item of rawList) {
    if (typeof item !== 'string') continue;
    const candidate = item.trim().toLowerCase() as ToolInterface;
    if ((TOOL_INTERFACES as readonly string[]).includes(candidate)) {
      seen.add(candidate);
    }
  }

  return Array.from(seen);
}

export function inferDeveloperMetadata(input: {
  slug?: string;
  name?: string;
  tagline?: string;
  description?: string;
  pricing_model?: PricingModel;
  entry_type?: EntryType;
  repo_url?: string | null;
  framework_or_stack?: string | null;
  category?: string;
  agent_category?: string | null;
  is_open_source?: boolean;
  pricing_tier?: PricingTier;
  supports_local_models?: boolean;
  supports_mcp?: boolean;
  interfaces?: ToolInterface[] | string;
  license?: string | null;
}): DeveloperMetaFields {
  const known = input.slug ? KNOWN_SEEDED_METADATA[input.slug] : undefined;
  const corpus = [
    input.name ?? '',
    input.tagline ?? '',
    input.description ?? '',
    input.framework_or_stack ?? '',
    input.agent_category ?? '',
    input.category ?? '',
  ]
    .join(' ')
    .toLowerCase();

  const hasRepo = Boolean(input.repo_url && input.repo_url.trim().length > 0);
  const inferredOpenSource =
    input.pricing_model === 'Open Source' ||
    hasRepo ||
    /\b(open[- ]?source|mit license|apache[- ]?2\.0|self-host)\b/.test(corpus);

  const is_open_source =
    typeof input.is_open_source === 'boolean'
      ? input.is_open_source
      : (known?.is_open_source ?? inferredOpenSource);

  const pricing_tier: PricingTier =
    input.pricing_tier && (PRICING_TIERS as readonly string[]).includes(input.pricing_tier)
      ? input.pricing_tier
      : (known?.pricing_tier ??
          ( /\b(byok|bring your own key|api key)\b/.test(corpus)
            ? 'byok'
            : normalizePricingTier(undefined, input.pricing_model, hasRepo)));

  const supports_local_models =
    typeof input.supports_local_models === 'boolean'
      ? input.supports_local_models
      : (known?.supports_local_models ??
          (is_open_source ||
            /\b(ollama|llama\.cpp|vllm|local model|local llm|gguf|self-host)\b/.test(corpus)));

  const supports_mcp =
    typeof input.supports_mcp === 'boolean'
      ? input.supports_mcp
      : (known?.supports_mcp ??
          /\b(mcp|model context protocol)\b/.test(corpus));

  const explicitInterfaces = normalizeToolInterfaces(input.interfaces);
  let interfaces: ToolInterface[] =
    explicitInterfaces.length > 0
      ? explicitInterfaces
      : known?.interfaces && known.interfaces.length > 0
        ? [...known.interfaces]
        : [];

  if (interfaces.length === 0) {
    const inferred = new Set<ToolInterface>();
    if (/\b(cli|terminal|command[- ]line|shell|npm|pip|brew)\b/.test(corpus) || is_open_source) {
      inferred.add('cli');
    }
    if (/\b(ide|vs ?code|vscode|neovim|jetbrains|cursor|extension|editor)\b/.test(corpus)) {
      inferred.add('ide');
    }
    if (/\b(desktop|macos|windows app|electron|tauri|raycast)\b/.test(corpus)) {
      inferred.add('desktop');
    }
    if (/\b(api|sdk|python|typescript|node\.js|rest|fastapi)\b/.test(corpus) || input.entry_type === 'agent') {
      inferred.add('api');
    }
    if (/\b(web|browser|saas|cloud|dashboard)\b/.test(corpus) || inferred.size === 0) {
      inferred.add('web');
    }
    interfaces = Array.from(inferred);
  }

  const license =
    typeof input.license === 'string' && input.license.trim().length > 0
      ? input.license.trim()
      : (known?.license ?? (is_open_source ? 'Open Source' : 'Proprietary'));

  return {
    is_open_source,
    pricing_tier,
    supports_local_models,
    supports_mcp,
    interfaces,
    license,
  };
}

export function formatPricingTierLabel(tier?: PricingTier | null): string {
  switch (tier) {
    case 'free':
      return 'Free';
    case 'byok':
      return 'BYOK / Free Core';
    case 'paid':
      return 'Paid';
    case 'freemium':
    default:
      return 'Freemium';
  }
}

export function formatInterfaceLabel(iface: ToolInterface): string {
  switch (iface) {
    case 'cli':
      return 'CLI';
    case 'ide':
      return 'IDE';
    case 'web':
      return 'Web';
    case 'desktop':
      return 'Desktop';
    case 'api':
      return 'API';
  }
}
