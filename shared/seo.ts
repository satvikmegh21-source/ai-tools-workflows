import {
  TOOL_CATEGORIES,
  type Tool,
  type ToolCategory,
  type ToolInterface,
  type ToolWithGuide,
  type ToolsListResponse,
} from './types';

export type BestCollectionSlug =
  | 'open-source-ai-agents'
  | 'free-ai-coding-tools'
  | 'local-ollama-tools'
  | 'mcp-servers'
  | 'cli-ai-agents';

export interface BestCollectionConfig {
  slug: BestCollectionSlug;
  navLabel: string;
  headline: string;
  seoTitle: string;
  description: string;
  eyebrow: string;
  filters: {
    openSource?: boolean;
    freeOrByok?: boolean;
    local?: boolean;
    mcp?: boolean;
    interfaces?: ToolInterface[];
  };
}

export const BEST_COLLECTIONS: readonly BestCollectionConfig[] = [
  {
    slug: 'open-source-ai-agents',
    navLabel: 'Open-Source AI Agents',
    headline: 'Best Open-Source AI Agents & Coding Tools (2026)',
    seoTitle: 'Best Open-Source AI Agents & Coding Tools (2026) | KoshAI',
    description:
      'Discover vetted open-source AI agents and developer tools you can inspect, fork, self-host, and run with transparent MIT or Apache-2.0 licenses.',
    eyebrow: 'Open-Source Collection',
    filters: { openSource: true },
  },
  {
    slug: 'free-ai-coding-tools',
    navLabel: 'Free & BYOK AI Coding Tools',
    headline: 'Best Free & BYOK AI Coding Tools (2026)',
    seoTitle: 'Best Free & BYOK AI Coding Tools (2026) | KoshAI',
    description:
      'Compare free-tier and Bring-Your-Own-Key (BYOK) AI coding assistants, autonomous repo agents, and prompt workflows with zero subscription lock-in.',
    eyebrow: 'Free & BYOK Track',
    filters: { freeOrByok: true },
  },
  {
    slug: 'local-ollama-tools',
    navLabel: 'Local & Ollama AI Tools',
    headline: 'Best Local & Ollama-Ready AI Tools (2026)',
    seoTitle: 'Best Local & Ollama-Ready AI Tools (2026) | KoshAI',
    description:
      'Run private, offline AI workflows with Ollama, llama.cpp, and vLLM-compatible coding assistants, chat UIs, and autonomous agents.',
    eyebrow: 'Local-First & Privacy',
    filters: { local: true },
  },
  {
    slug: 'mcp-servers',
    navLabel: 'MCP-Compatible Tools & Servers',
    headline: 'Best MCP-Compatible AI Tools & Servers (2026)',
    seoTitle: 'Best MCP-Compatible AI Tools & Servers (2026) | KoshAI',
    description:
      'Explore AI tools, IDE copilots, and autonomous agents supporting the Model Context Protocol (MCP) for structured tool calling and live context.',
    eyebrow: 'Model Context Protocol',
    filters: { mcp: true },
  },
  {
    slug: 'cli-ai-agents',
    navLabel: 'CLI AI Agents',
    headline: 'Best CLI AI Agents & Terminal Assistants (2026)',
    seoTitle: 'Best CLI AI Agents & Terminal Assistants (2026) | KoshAI',
    description:
      'Terminal-native AI agents and command-line developer assistants built for fast git workflows, shell automation, and autonomous coding.',
    eyebrow: 'Terminal & CLI Stack',
    filters: { interfaces: ['cli'] },
  },
] as const;

export const POPULAR_ALTERNATIVE_LINKS: ReadonlyArray<{
  slug: string;
  label: string;
}> = [
  { slug: 'cursor', label: 'Cursor Alternatives' },
  { slug: 'claude-sonnet', label: 'Claude Alternatives' },
  { slug: 'chatgpt', label: 'ChatGPT Alternatives' },
  { slug: 'github-copilot', label: 'GitHub Copilot Alternatives' },
  { slug: 'perplexity', label: 'Perplexity Alternatives' },
  { slug: 'n8n', label: 'n8n Alternatives' },
];

export function getBestCollectionBySlug(
  slug: string,
): BestCollectionConfig | null {
  const normalized = slug.trim().toLowerCase();
  return BEST_COLLECTIONS.find((item) => item.slug === normalized) ?? null;
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface SeoMetadata {
  title: string;
  description: string;
  canonicalPath: string;
  ogType: 'website' | 'article';
  robots?: string;
  jsonLd: Array<Record<string, unknown>>;
}

export interface InitialRouteData {
  routeType:
    | 'home'
    | 'category'
    | 'guide'
    | 'tool'
    | 'alternatives'
    | 'best'
    | 'compare'
    | 'about'
    | 'dashboard'
    | 'admin'
    | 'not-found';
  compareTools?: ToolWithGuide[];
  compareSlugs?: string[];
  path: string;
  statusCode: number;
  baseUrl: string;
  toolsData?: ToolsListResponse;
  category?: ToolCategory;
  collectionSlug?: BestCollectionSlug;
  toolDetail?: ToolWithGuide;
  relatedTools?: Tool[];
  alternativesTarget?: ToolWithGuide;
  alternativesList?: Tool[];
  seo: SeoMetadata;
}

const CATEGORY_SLUG_MAP: Record<ToolCategory, string> = {
  'LLMs & Chat': 'llms-and-chat',
  'Image Generation': 'image-generation',
  'Video & Motion': 'video-and-motion',
  'Coding & Dev': 'coding-and-dev',
  'Audio & Voice': 'audio-and-voice',
  'Research & Search': 'research-and-search',
  Productivity: 'productivity',
};

const SLUG_TO_CATEGORY_MAP: Record<string, ToolCategory> = Object.fromEntries(
  TOOL_CATEGORIES.map((category) => [CATEGORY_SLUG_MAP[category], category]),
) as Record<string, ToolCategory>;

export function categoryToSlug(category: ToolCategory): string {
  return CATEGORY_SLUG_MAP[category];
}

export function slugToCategory(slug: string): ToolCategory | null {
  return SLUG_TO_CATEGORY_MAP[slug.toLowerCase()] ?? null;
}

export function normalizeBaseUrl(raw?: string): string {
  const fallback = 'http://localhost:3001';
  if (!raw || !raw.trim()) return fallback;
  try {
    const parsed = new URL(raw.trim());
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return fallback;
  }
}

export function clampMetaLength(text: string, min: number, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const sliced = clean.slice(0, max - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace >= min ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[.,;:\s-]+$/, '')}.`;
}

export function buildHomeFaqs(totalTools: number): FaqEntry[] {
  return [
    {
      question: 'What is KoshAI and how are AI tools reviewed?',
      answer: `KoshAI is a curated directory of ${totalTools} practical AI tools paired with step-by-step setup guides and copy-ready prompts. Every listing is hands-on tested for real input/output behavior, pricing limits, and workflow reliability.`,
    },
    {
      question: 'Are the AI tools in this directory free to use?',
      answer:
        'Each tool is labeled as Free, Freemium, Paid, or Open Source. You can filter directly by pricing model on the main directory or browse category pages to find open-weight and zero-cost alternatives.',
    },
    {
      question: 'How do I use the starter prompts in each workflow guide?',
      answer:
        'Open any tool guide, review the setup steps, and click Copy prompt on a starter template. Replace the bracketed placeholders with your own code, documents, or parameters before running.',
    },
    {
      question: 'Who curates and maintains the KoshAI workflow guides?',
      answer:
        'All workflow guides are researched, tested, and maintained by Satvik, a B.Tech Computer Science student and AI builder documenting reproducible engineering and creative workflows.',
    },
  ];
}

export function buildCategoryFaqs(
  category: ToolCategory,
  tools: Tool[],
): FaqEntry[] {
  const topNames = tools
    .slice(0, 3)
    .map((t) => t.name)
    .join(', ');
  const freeOrOpen = tools.filter(
    (t) => t.pricing_model === 'Free' || t.pricing_model === 'Open Source',
  );

  return [
    {
      question: `Which ${category} AI tools are covered in this track?`,
      answer: topNames
        ? `This ${category} index currently covers ${tools.length} tested platforms, including ${topNames}, each paired with setup instructions and starter prompts.`
        : `This ${category} index lists verified AI tools with setup steps and starter prompts.`,
    },
    {
      question: `Are there free or open-source ${category} tools available?`,
      answer:
        freeOrOpen.length > 0
          ? `Yes. ${freeOrOpen.map((t) => t.name).join(', ')} offer Free or Open Source access in the ${category} category, while others provide Freemium tiers for evaluation.`
          : `Most tools in ${category} offer Freemium trial tiers so you can test output quality on real inputs before subscribing.`,
    },
    {
      question: `How should I evaluate a ${category} tool before adopting it?`,
      answer:
        'Open the individual guide for each candidate tool, run the included starter prompt with a representative sample input, and inspect the Limitations section to catch context, latency, or licensing constraints early.',
    },
  ];
}

export function buildToolFaqs(tool: ToolWithGuide): FaqEntry[] {
  const pricingExplanation =
    tool.pricing_model === 'Free'
      ? `${tool.name} is free to use without a paid subscription.`
      : tool.pricing_model === 'Open Source'
        ? `${tool.name} is open source, so you can inspect the weights or code and run it locally or on your own infrastructure.`
        : tool.pricing_model === 'Freemium'
          ? `${tool.name} uses a Freemium model with a free tier for getting started and paid plans for higher usage limits or team features.`
          : `${tool.name} requires a paid plan or usage-based billing to run workflows.`;

  const firstStep = tool.usage_guide.steps[0];
  const limitation =
    tool.usage_guide.best_practices.find((p) =>
      p.toLowerCase().startsWith('limitation'),
    ) ??
    tool.usage_guide.best_practices[0] ??
    'Always verify generated outputs against primary sources or automated tests before shipping.';

  return [
    {
      question: `Is ${tool.name} free to use?`,
      answer: pricingExplanation,
    },
    {
      question: `How do I get started with ${tool.name}?`,
      answer: firstStep
        ? `Start by following step 1 (${firstStep.title}): ${firstStep.instruction} Then test one of the ${tool.usage_guide.starter_prompts.length || 1} starter prompts on this page.`
        : tool.usage_guide.overview,
    },
    {
      question: `What is ${tool.name} best used for?`,
      answer: `${tool.tagline} ${tool.description}`,
    },
    {
      question: `What are the key limitations of ${tool.name}?`,
      answer: limitation.replace(/^Limitation:\s*/i, ''),
    },
  ];
}

export function buildBreadcrumbJsonLd(
  baseUrl: string,
  items: BreadcrumbItem[],
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${baseUrl}${item.path}`,
    })),
  };
}

export function buildFaqJsonLd(faqs: FaqEntry[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export function buildPersonJsonLd(baseUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Satvik',
    jobTitle: 'B.Tech CS Student & AI Builder',
    description:
      'Curator and technical reviewer behind KoshAI, testing AI coding assistants, LLMs, and creative pipelines on reproducible developer workflows.',
    url: `${baseUrl}/about`,
    knowsAbout: [
      'Large Language Models',
      'AI Coding Assistants',
      'Prompt Engineering',
      'Developer Tools',
    ],
  };
}

export function buildSoftwareApplicationJsonLd(
  baseUrl: string,
  tool: ToolWithGuide,
  pathPrefix: '/tool' | '/guide' = '/tool',
): Record<string, unknown> {
  const isFree =
    tool.pricing_tier === 'free' ||
    tool.pricing_model === 'Free' ||
    tool.pricing_model === 'Open Source' ||
    tool.is_open_source;

  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: tool.name,
    applicationCategory: tool.category,
    operatingSystem:
      tool.interfaces && tool.interfaces.length > 0
        ? tool.interfaces.map((item) => item.toUpperCase()).join(', ')
        : 'Web, CLI, Desktop',
    description: tool.tagline || tool.description,
    url: `${baseUrl}${pathPrefix}/${tool.slug}`,
    sameAs: tool.official_url,
    ...(tool.license ? { license: tool.license } : {}),
    offers: {
      '@type': 'Offer',
      ...(isFree ? { price: '0' } : {}),
      priceCurrency: 'USD',
      category: tool.pricing_model,
    },
    interactionStatistic: {
      '@type': 'InteractionCounter',
      interactionType: 'https://schema.org/LikeAction',
      userInteractionCount: tool.upvotes_count,
    },
  };
}

export function buildItemListJsonLd(
  baseUrl: string,
  name: string,
  items: Tool[],
  pathPrefix: '/tool' | '/guide' = '/tool',
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: items.length,
    itemListElement: items.slice(0, 25).map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      url: `${baseUrl}${pathPrefix}/${item.slug}`,
    })),
  };
}

export function buildBestCollectionFaqs(
  collection: BestCollectionConfig,
  tools: Tool[],
): FaqEntry[] {
  const sampleNames = tools
    .slice(0, 3)
    .map((t) => t.name)
    .join(', ');
  const openCount = tools.filter((t) => t.is_open_source).length;

  return [
    {
      question: `What tools are included in ${collection.navLabel}?`,
      answer: sampleNames
        ? `This collection currently indexes ${tools.length} verified platforms including ${sampleNames}, each paired with workflow steps and developer capability metadata.`
        : `This collection lists vetted AI tools matching the ${collection.eyebrow} criteria.`,
    },
    {
      question: 'How are tools ranked inside KoshAI collections?',
      answer:
        'Listings are curated for hands-on developer utility and ordered by editorial verification status and community upvotes, with open-source licenses, MCP compatibility, and local-model flags clearly surfaced.',
    },
    {
      question: 'Are open-source or zero-cost options available in this list?',
      answer:
        openCount > 0
          ? `Yes — ${openCount} tools in this collection are open source, alongside free-tier and BYOK options you can compare side-by-side.`
          : 'You can inspect each listing’s pricing tier badge (Free, BYOK, Freemium, or Paid) or open our side-by-side comparison matrix to pick the lowest-friction option.',
    },
  ];
}

export function buildAlternativesFaqs(
  target: ToolWithGuide,
  alternatives: Tool[],
): FaqEntry[] {
  const openOrFree = alternatives.filter(
    (t) =>
      t.is_open_source ||
      t.pricing_tier === 'free' ||
      t.pricing_tier === 'byok',
  );
  const topNames = openOrFree
    .slice(0, 3)
    .map((t) => t.name)
    .join(', ');

  return [
    {
      question: `What are the best open-source or free alternatives to ${target.name}?`,
      answer: topNames
        ? `Top open-source and free/BYOK alternatives to ${target.name} include ${topNames}, prioritized here for transparent pricing and self-host flexibility.`
        : `KoshAI ranks ${alternatives.length} tested alternatives in ${target.category} so you can switch without losing workflow speed.`,
    },
    {
      question: `How does ${target.name} compare with alternatives in ${target.category}?`,
      answer: `${target.name} uses a ${target.pricing_model} model. You can compare licensing, local Ollama support, MCP tool calling, and CLI/IDE interfaces directly in the table above.`,
    },
    {
      question: `Can I run an alternative to ${target.name} locally or via BYOK?`,
      answer:
        'Look for the Local / Ollama and Free / BYOK badges in the comparison table to identify tools that work with local weights or your own API key.',
    },
  ];
}

export function buildHomeSeo(baseUrl: string, totalTools: number): SeoMetadata {
  const title = 'KoshAI — AI Tools, Autonomous Agents & Developer Workflows (2026)';
  const description = clampMetaLength(
    `Browse ${totalTools} hands-on tested AI tools, autonomous agents & developer workflows across 7 categories with setup playbooks, MCP flags, and copy-ready prompts.`,
    140,
    158,
  );
  const faqs = buildHomeFaqs(totalTools);

  return {
    title,
    description,
    canonicalPath: '/',
    ogType: 'website',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'KoshAI',
        url: `${baseUrl}/`,
        description,
      },
      buildFaqJsonLd(faqs),
    ],
  };
}

export function buildCategorySeo(
  baseUrl: string,
  category: ToolCategory,
  tools: Tool[],
): SeoMetadata {
  const catSlug = categoryToSlug(category);
  const title = clampMetaLength(
    `${category} AI Tools: Guides & Prompts | KoshAI`,
    45,
    60,
  );
  const sampleNames = tools
    .slice(0, 3)
    .map((t) => t.name)
    .join(', ');
  const description = clampMetaLength(
    `Compare ${tools.length} tested ${category} AI tools${sampleNames ? ` including ${sampleNames}` : ''}. Includes pricing models, setup playbooks, and copy-ready prompts.`,
    140,
    155,
  );
  const breadcrumbs: BreadcrumbItem[] = [
    { name: 'Home', path: '/' },
    { name: category, path: `/category/${catSlug}` },
  ];

  return {
    title,
    description,
    canonicalPath: `/category/${catSlug}`,
    ogType: 'website',
    jsonLd: [
      buildBreadcrumbJsonLd(baseUrl, breadcrumbs),
      buildFaqJsonLd(buildCategoryFaqs(category, tools)),
    ],
  };
}

export function buildToolSeo(
  baseUrl: string,
  tool: ToolWithGuide,
): SeoMetadata {
  const catSlug = categoryToSlug(tool.category);
  const title = clampMetaLength(
    `${tool.name}: How to Use, Prompts & Guide | KoshAI`,
    45,
    60,
  );
  const description = clampMetaLength(
    `Practical ${tool.name} workflow guide: ${tool.tagline} Includes ${tool.usage_guide.steps.length} setup steps, ${tool.usage_guide.starter_prompts.length} starter prompts, and real limits.`,
    140,
    155,
  );
  const breadcrumbs: BreadcrumbItem[] = [
    { name: 'Home', path: '/' },
    { name: tool.category, path: `/category/${catSlug}` },
    { name: `${tool.name} Guide`, path: `/guide/${tool.slug}` },
  ];

  return {
    title,
    description,
    canonicalPath: `/guide/${tool.slug}`,
    ogType: 'article',
    jsonLd: [
      buildSoftwareApplicationJsonLd(baseUrl, tool, '/guide'),
      buildBreadcrumbJsonLd(baseUrl, breadcrumbs),
      buildFaqJsonLd(buildToolFaqs(tool)),
      buildPersonJsonLd(baseUrl),
    ],
  };
}

export function buildToolRouteSeo(
  baseUrl: string,
  tool: ToolWithGuide,
): SeoMetadata {
  const catSlug = categoryToSlug(tool.category);
  const title = `${tool.name} — Features, Pricing, MCP & Workflow Playbook | KoshAI`;
  const description = clampMetaLength(
    `${tool.name} (${tool.pricing_model}): ${tool.tagline} Includes ${tool.usage_guide.steps.length} setup steps, ${tool.usage_guide.starter_prompts.length} copy-ready prompts, MCP/local support & alternatives.`,
    130,
    160,
  );
  const breadcrumbs: BreadcrumbItem[] = [
    { name: 'Home', path: '/' },
    { name: tool.category, path: `/category/${catSlug}` },
    { name: tool.name, path: `/tool/${tool.slug}` },
  ];

  return {
    title,
    description,
    canonicalPath: `/tool/${tool.slug}`,
    ogType: 'article',
    jsonLd: [
      buildSoftwareApplicationJsonLd(baseUrl, tool, '/tool'),
      buildBreadcrumbJsonLd(baseUrl, breadcrumbs),
      buildFaqJsonLd(buildToolFaqs(tool)),
      buildPersonJsonLd(baseUrl),
    ],
  };
}

export function buildAlternativesSeo(
  baseUrl: string,
  target: ToolWithGuide,
  alternatives: Tool[],
): SeoMetadata {
  const title = `Best Open-Source & Free Alternatives to ${target.name} (2026) | KoshAI`;
  const topNames = alternatives
    .slice(0, 3)
    .map((t) => t.name)
    .join(', ');
  const description = clampMetaLength(
    `Compare ${alternatives.length} tested alternatives to ${target.name}${topNames ? ` including ${topNames}` : ''}. Open-source, free/BYOK, local Ollama & MCP options ranked first.`,
    130,
    160,
  );
  const breadcrumbs: BreadcrumbItem[] = [
    { name: 'Home', path: '/' },
    { name: target.name, path: `/tool/${target.slug}` },
    { name: `${target.name} Alternatives`, path: `/alternatives/${target.slug}` },
  ];

  return {
    title,
    description,
    canonicalPath: `/alternatives/${target.slug}`,
    ogType: 'website',
    jsonLd: [
      buildItemListJsonLd(
        baseUrl,
        `Best Alternatives to ${target.name}`,
        alternatives,
        '/tool',
      ),
      buildBreadcrumbJsonLd(baseUrl, breadcrumbs),
      buildFaqJsonLd(buildAlternativesFaqs(target, alternatives)),
    ],
  };
}

export function buildBestCollectionSeo(
  baseUrl: string,
  collection: BestCollectionConfig,
  tools: Tool[],
): SeoMetadata {
  const breadcrumbs: BreadcrumbItem[] = [
    { name: 'Home', path: '/' },
    { name: collection.navLabel, path: `/best/${collection.slug}` },
  ];

  return {
    title: collection.seoTitle,
    description: clampMetaLength(collection.description, 130, 160),
    canonicalPath: `/best/${collection.slug}`,
    ogType: 'website',
    jsonLd: [
      buildItemListJsonLd(baseUrl, collection.headline, tools, '/tool'),
      buildBreadcrumbJsonLd(baseUrl, breadcrumbs),
      buildFaqJsonLd(buildBestCollectionFaqs(collection, tools)),
    ],
  };
}

export function buildAboutSeo(baseUrl: string): SeoMetadata {
  const title = 'About KoshAI: Review Methodology & Curator Bio';
  const description = clampMetaLength(
    'Meet Satvik, B.Tech CS student and AI builder behind KoshAI. Learn our hands-on review methodology, testing criteria, and editorial standards.',
    140,
    155,
  );
  const breadcrumbs: BreadcrumbItem[] = [
    { name: 'Home', path: '/' },
    { name: 'About', path: '/about' },
  ];

  return {
    title,
    description,
    canonicalPath: '/about',
    ogType: 'website',
    jsonLd: [
      buildBreadcrumbJsonLd(baseUrl, breadcrumbs),
      buildPersonJsonLd(baseUrl),
    ],
  };
}

export function buildDashboardSeo(): SeoMetadata {
  return {
    title: 'Library Workspace & Settings | KoshAI',
    description:
      'Manage your KoshAI workspace profile, appearance theme, and quick tool links.',
    canonicalPath: '/dashboard',
    ogType: 'website',
    robots: 'noindex, nofollow',
    jsonLd: [],
  };
}

export function buildAdminSeo(path: string = '/admin'): SeoMetadata {
  return {
    title: 'Admin Console | KoshAI',
    description: 'Private editorial administration for KoshAI Directory.',
    canonicalPath: path,
    ogType: 'website',
    robots: 'noindex, nofollow',
    jsonLd: [],
  };
}

export function buildCompareSeo(
  baseUrl: string,
  toolNames: string[] = [],
): SeoMetadata {
  const cleaned = toolNames.filter(Boolean).slice(0, 4);
  const label = cleaned.length >= 2 ? cleaned.join(' vs ') : 'AI Tools & Agents';
  const title = `Compare ${label} | KoshAI`;
  const description = clampMetaLength(
    `Side-by-side comparison of ${label} across pricing tiers, open source licenses, local Ollama model support, MCP compatibility, and developer interfaces.`,
    140,
    155,
  );
  const breadcrumbs: BreadcrumbItem[] = [
    { name: 'Home', path: '/' },
    { name: 'Compare', path: '/compare' },
  ];

  return {
    title,
    description,
    canonicalPath: '/compare',
    ogType: 'website',
    robots: 'noindex, follow',
    jsonLd: [buildBreadcrumbJsonLd(baseUrl, breadcrumbs)],
  };
}

export function buildNotFoundSeo(path: string): SeoMetadata {
  return {
    title: 'Page Not Found (404) | KoshAI Directory',
    description:
      'The requested AI tool guide or page could not be found. Search the KoshAI directory or browse curated AI categories.',
    canonicalPath: path,
    ogType: 'website',
    robots: 'noindex, follow',
    jsonLd: [],
  };
}
