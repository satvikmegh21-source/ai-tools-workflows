export const ENTRY_TYPES = ['tool', 'agent'] as const;

export type EntryType = (typeof ENTRY_TYPES)[number];

export const AGENT_CATEGORIES = [
  'Coding',
  'Browser & Computer Use',
  'Multi-Agent Orchestration',
  'Research & Search',
  'Personal Assistant',
  'Workflow Automation',
] as const;

export type AgentCategory = (typeof AGENT_CATEGORIES)[number];

export const TOOL_CATEGORIES = [
  'LLMs & Chat',
  'Image Generation',
  'Video & Motion',
  'Coding & Dev',
  'Audio & Voice',
  'Research & Search',
  'Productivity',
] as const;

export type ToolCategory = (typeof TOOL_CATEGORIES)[number];

export const AGENT_CATEGORY_TO_TOOL_CATEGORY: Record<AgentCategory, ToolCategory> =
  {
    Coding: 'Coding & Dev',
    'Browser & Computer Use': 'Productivity',
    'Multi-Agent Orchestration': 'Coding & Dev',
    'Research & Search': 'Research & Search',
    'Personal Assistant': 'LLMs & Chat',
    'Workflow Automation': 'Productivity',
  };

export const PRICING_MODELS = [
  'Free',
  'Freemium',
  'Paid',
  'Open Source',
] as const;

export type PricingModel = (typeof PRICING_MODELS)[number];

export const PRICING_TIERS = ['free', 'freemium', 'byok', 'paid'] as const;
export type PricingTier = (typeof PRICING_TIERS)[number];

export const TOOL_INTERFACES = ['cli', 'ide', 'web', 'desktop', 'api'] as const;
export type ToolInterface = (typeof TOOL_INTERFACES)[number];

export type SortOption = 'popular' | 'newest' | 'name' | 'featured';

export interface GuideStep {
  step_number: number;
  title: string;
  instruction: string;
}

export interface StarterPrompt {
  label: string;
  prompt_text: string;
}

export interface ToolAgent {
  name: string;
  role: string;
  use_case: string;
}

export interface UsageGuide {
  id: string;
  tool_id: string;
  guide_slug: string;
  overview: string;
  steps: GuideStep[];
  starter_prompts: StarterPrompt[];
  best_practices: string[];
  agents: ToolAgent[];
  video_tutorial_url: string | null;
}

export interface Tool {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: ToolCategory;
  pricing_model: PricingModel;
  official_url: string;
  logo_url: string | null;
  is_featured: boolean;
  upvotes_count: number;
  created_at: string;
  status?: ToolStatus;
  entry_type?: EntryType;
  repo_url?: string | null;
  agent_category?: AgentCategory | null;
  framework_or_stack?: string | null;
  stars_count?: number;
  is_open_source?: boolean;
  pricing_tier?: PricingTier;
  supports_local_models?: boolean;
  supports_mcp?: boolean;
  interfaces?: ToolInterface[];
  license?: string | null;
  agents?: ToolAgent[];
}

export interface ToolWithGuide extends Tool {
  usage_guide: UsageGuide;
  related_tools?: Tool[];
}

export interface ToolsListResponse {
  tools: Tool[];
  items?: Tool[];
  total?: number;
  page?: number;
  totalPages?: number;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  categoryCounts: Record<string, number>;
  entryCounts?: {
    all: number;
    tool: number;
    agent: number;
  };
}

export type UpdateToolPayload = Partial<
  Pick<
    CreateToolPayload,
    | 'name'
    | 'tagline'
    | 'description'
    | 'category'
    | 'pricing_model'
    | 'official_url'
    | 'logo_url'
    | 'is_featured'
    | 'entry_type'
    | 'repo_url'
    | 'agent_category'
    | 'framework_or_stack'
    | 'stars_count'
    | 'is_open_source'
    | 'pricing_tier'
    | 'supports_local_models'
    | 'supports_mcp'
    | 'interfaces'
    | 'license'
  >
> & {
  status?: ToolStatus;
};

export interface CreateToolPayload {
  name: string;
  slug?: string;
  tagline: string;
  description: string;
  category: ToolCategory;
  pricing_model: PricingModel;
  official_url: string;
  logo_url?: string | null;
  is_featured?: boolean;
  entry_type?: EntryType;
  repo_url?: string | null;
  agent_category?: AgentCategory | null;
  framework_or_stack?: string | null;
  stars_count?: number;
  is_open_source?: boolean;
  pricing_tier?: PricingTier;
  supports_local_models?: boolean;
  supports_mcp?: boolean;
  interfaces?: ToolInterface[];
  license?: string | null;
  usage_guide: {
    overview: string;
    steps: GuideStep[];
    starter_prompts: StarterPrompt[];
    best_practices: string[];
    agents?: ToolAgent[];
    video_tutorial_url?: string | null;
  };
}

export interface AgentSyncSourceReport {
  name: string;
  url: string;
  fetched: number;
  ok: boolean;
  error?: string;
}

export interface AgentSyncSummary {
  imported: number;
  updated: number;
  skipped: number;
  totalFetched: number;
  sources: AgentSyncSourceReport[];
}

export type ToolStatus = 'approved' | 'pending' | 'rejected';

export interface AdminAuthState {
  isAdmin: boolean;
  email: string | null;
  username: string | null;
}
