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

export const PRICING_MODELS = [
  'Free',
  'Freemium',
  'Paid',
  'Open Source',
] as const;

export type PricingModel = (typeof PRICING_MODELS)[number];

export type SortOption = 'popular' | 'newest';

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
  agents?: ToolAgent[];
}

export interface ToolWithGuide extends Tool {
  usage_guide: UsageGuide;
  related_tools?: Tool[];
}

export interface ToolsListResponse {
  tools: Tool[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  categoryCounts: Record<string, number>;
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
  usage_guide: {
    overview: string;
    steps: GuideStep[];
    starter_prompts: StarterPrompt[];
    best_practices: string[];
    agents?: ToolAgent[];
    video_tutorial_url?: string | null;
  };
}

export type ToolStatus = 'approved' | 'pending' | 'rejected';

export interface AdminAuthState {
  isAdmin: boolean;
  email: string | null;
  username: string | null;
}
