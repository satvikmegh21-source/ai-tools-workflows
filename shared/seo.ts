import {
  TOOL_CATEGORIES,
  type Tool,
  type ToolCategory,
  type ToolWithGuide,
  type ToolsListResponse,
} from './types';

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
  toolDetail?: ToolWithGuide;
  relatedTools?: Tool[];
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

export function buildHomeSeo(baseUrl: string, totalTools: number): SeoMetadata {
  const title = 'KoshAI: Curated AI Tools Directory & Playbooks';
  const description = clampMetaLength(
    `Browse ${totalTools} hands-on tested AI tools across 7 categories with step-by-step setup playbooks, real limitations, and copy-ready starter prompts.`,
    140,
    155,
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
      buildBreadcrumbJsonLd(baseUrl, breadcrumbs),
      buildFaqJsonLd(buildToolFaqs(tool)),
      buildPersonJsonLd(baseUrl),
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
  const label =
    toolNames.length >= 2 ? toolNames.slice(0, 4).join(' vs ') : 'AI Tools & Agents';
  const title = `Compare ${label} | KoshAI Matrix`;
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
