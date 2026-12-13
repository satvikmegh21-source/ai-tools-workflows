import {
  AGENT_CATEGORIES,
  AGENT_CATEGORY_TO_TOOL_CATEGORY,
  type AgentCategory,
  type AgentSyncSourceReport,
  type AgentSyncSummary,
  type CreateToolPayload,
  type GuideStep,
  type PricingModel,
} from '../../shared/types';
import { inferDeveloperMetadata } from '../../shared/developerMeta';
import {
  normalizeDedupUrl,
  sanitizeHttpUrl,
  sanitizePublicHttpUrl,
  stripDangerousHtml,
} from '../../shared/security';
import {
  slugify,
  type ToolDatabase,
  type UpsertAgentInput,
} from '../db';

export const GITHUB_SEARCH_AGENTS_URL =
  'https://api.github.com/search/repositories?q=topic:ai-agent+stars:%3E500&sort=stars&per_page=50';
export const ALOTH_AWESOME_AGENTS_URL =
  'https://raw.githubusercontent.com/aloth/awesome-ai-agents/main/README.md';
export const E2B_AWESOME_AGENTS_URL =
  'https://raw.githubusercontent.com/e2b-dev/awesome-ai-agents/main/README.md';

export interface RawFetchedAgent {
  name: string;
  websiteUrl: string | null;
  repoUrl: string | null;
  tagline: string;
  description: string;
  rawCategory?: string;
  frameworkOrStack?: string | null;
  starsCount?: number;
  pricingModel?: PricingModel;
  license?: string | null;
}

export interface AgentSyncOptions {
  fetchFn?: typeof fetch;
  maxAgents?: number;
}

function cleanText(input: string): string {
  const stripped = input
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_~]+/g, '');
  return stripDangerousHtml(stripped);
}

function clampString(value: string, max: number): string {
  const cleaned = cleanText(value);
  if (cleaned.length <= max) return cleaned;
  const sliced = cleaned.slice(0, max - 3).trimEnd();
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > Math.floor(max * 0.6) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut}...`;
}

function isGitHubRepoUrl(url: string | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const parts = parsed.pathname.split('/').filter(Boolean);
    return host === 'github.com' && parts.length >= 2;
  } catch {
    return false;
  }
}

function isNonProductLink(url: string | null): boolean {
  if (!url) return true;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return (
      host.includes('twitter.com') ||
      host.includes('x.com') ||
      host.includes('discord.gg') ||
      host.includes('discord.com') ||
      host.includes('youtube.com') ||
      host.includes('youtu.be') ||
      host.includes('shields.io') ||
      host.includes('arxiv.org')
    );
  } catch {
    return true;
  }
}

function matchAgentCategory(text: string): AgentCategory | null {
  const lower = text.toLowerCase();
  if (
    /\b(multi-agent|multiagent|swarm|orchestrat|crew|team of agents|autogen|langgraph|supervisor|collaboration|agent framework|cognitive architecture)\b/.test(
      lower,
    )
  ) {
    return 'Multi-Agent Orchestration';
  }
  if (
    /\b(code|coding|developer|swe|software engineer|pull request|repo|ide|cli|terminal|debug|refactor|devin|aider|openhands|copilot)\b/.test(
      lower,
    )
  ) {
    return 'Coding';
  }
  if (
    /\b(browser|computer use|gui|desktop|playwright|selenium|puppeteer|scraping|web navigation|screen|mouse|keyboard|dom)\b/.test(
      lower,
    )
  ) {
    return 'Browser & Computer Use';
  }
  if (
    /\b(research|search|rag|retrieval|deep research|paper|citation|knowledge base|analyst|scrape|crawl)\b/.test(
      lower,
    )
  ) {
    return 'Research & Search';
  }
  if (
    /\b(workflow|automation|zapier|n8n|schedule|pipeline|cron|webhook|integration|data engineering|etl)\b/.test(
      lower,
    )
  ) {
    return 'Workflow Automation';
  }
  if (
    /\b(assistant|chat|personal|companion|voice|email|calendar|memory|desktop app)\b/.test(
      lower,
    )
  ) {
    return 'Personal Assistant';
  }
  return null;
}

export function inferAgentCategory(
  rawCategory: string,
  fallbackText = '',
): AgentCategory {
  return (
    matchAgentCategory(rawCategory) ??
    matchAgentCategory(fallbackText) ??
    'Multi-Agent Orchestration'
  );
}

function inferFrameworkOrStack(raw: RawFetchedAgent): string {
  if (raw.frameworkOrStack && raw.frameworkOrStack.trim()) {
    return clampString(raw.frameworkOrStack, 60);
  }
  const haystack = `${raw.rawCategory ?? ''} ${raw.tagline} ${raw.description}`.toLowerCase();
  const matches: string[] = [];
  if (haystack.includes('python')) matches.push('Python');
  if (haystack.includes('typescript') || haystack.includes('node')) matches.push('TypeScript');
  if (haystack.includes('langgraph')) matches.push('LangGraph');
  else if (haystack.includes('langchain')) matches.push('LangChain');
  if (haystack.includes('crewai')) matches.push('CrewAI');
  if (haystack.includes('autogen')) matches.push('AutoGen');
  if (haystack.includes('mcp') || haystack.includes('model context protocol')) matches.push('MCP');
  if (haystack.includes('docker')) matches.push('Docker');
  if (matches.length > 0) {
    return clampString(matches.slice(0, 3).join(' · '), 60);
  }
  return raw.repoUrl ? 'GitHub Open Source' : 'Autonomous Agent';
}

function buildStarterHowToUse(
  name: string,
  agentCategory: AgentCategory,
  repoUrl: string | null,
  officialUrl: string,
  stack: string,
): CreateToolPayload['usage_guide'] {
  const hasRepo = Boolean(repoUrl);
  const cloneTarget = repoUrl ?? officialUrl;
  const steps: GuideStep[] = hasRepo
    ? [
        {
          step_number: 1,
          title: 'Clone & Inspect Repository',
          instruction: `Clone ${name} from \`${cloneTarget}\` and review its README requirements (${stack}).`,
        },
        {
          step_number: 2,
          title: 'Configure LLM Keys & Environment',
          instruction:
            'Copy `.env.example` to `.env`, configure your model provider API key or local Ollama endpoint, and keep sandbox permissions least-privilege.',
        },
        {
          step_number: 3,
          title: 'Run a Scoped Starter Task',
          instruction: `Start ${name} on a small, verifiable ${agentCategory.toLowerCase()} goal first and inspect every tool/action trace before enabling unattended loops.`,
        },
        {
          step_number: 4,
          title: 'Add Guardrails & Verification',
          instruction:
            'Set maximum iteration/cost caps, pin tool allowlists, and verify outputs with tests or human approval before committing side effects.',
        },
      ]
    : [
        {
          step_number: 1,
          title: 'Open Official Workspace',
          instruction: `Visit \`${officialUrl}\` to create a workspace or launch the hosted ${name} agent runtime.`,
        },
        {
          step_number: 2,
          title: 'Connect Scope & Credentials',
          instruction:
            'Grant access only to the repositories, browsers, or integrations required for your target workflow.',
        },
        {
          step_number: 3,
          title: 'Run & Audit Agent Steps',
          instruction: `Define clear acceptance criteria for your ${agentCategory.toLowerCase()} task and review each intermediate action taken by ${name}.`,
        },
      ];

  const promptByCategory: Record<AgentCategory, string> = {
    Coding: `Inspect {{TARGET_REPO}}, propose a minimal fix with tests for {{ISSUE_OR_GOAL}}, and stop for review before pushing changes.`,
    'Browser & Computer Use': `Navigate to {{TARGET_URL}}, extract {{TARGET_FIELDS}} into structured JSON, and report any login or anti-bot gates cleanly.`,
    'Multi-Agent Orchestration': `Coordinate a planner, executor, and verifier agent to break down {{GOAL}} into verifiable milestones.`,
    'Research & Search': `Gather primary sources on {{TOPIC}}, compare conflicting findings, and output a cited brief with direct links.`,
    'Personal Assistant': `Triage my pending {{TASK_SOURCE}} items for today, draft concise replies, and flag high-priority actions.`,
    'Workflow Automation': `Watch {{TRIGGER_EVENT}}, validate incoming payload schema, and execute {{DOWNSTREAM_ACTION}} with error retries.`,
  };

  const starterPrompts = [
    {
      label: `${agentCategory} Starter Goal`,
      prompt_text: promptByCategory[agentCategory],
    },
    ...(repoUrl
      ? [
          {
            label: 'Quickstart Setup (Bash)',
            prompt_text: `git clone ${repoUrl} {{LOCAL_DIR}}\ncd {{LOCAL_DIR}}\n# Configure provider key or local Ollama endpoint before running\nexport LLM_MODEL="{{MODEL_NAME}}"`,
          },
        ]
      : []),
  ];

  return {
    overview: `${name} is an indexed ${agentCategory} AI agent (${stack}). Review its repository or official documentation, start with tightly scoped permissions, and validate each workflow step.`,
    steps,
    starter_prompts: starterPrompts,
    best_practices: [
      'Always constrain file, shell, and network tool permissions when testing autonomous agents.',
      'Set explicit max-step or token budgets to prevent runaway retry loops.',
      'Limitation: Capabilities and dependencies evolve quickly; check upstream releases before production deployment.',
    ],
    agents: [
      {
        name,
        role: agentCategory,
        use_case: `${agentCategory} workflows (${stack})`,
      },
    ],
    video_tutorial_url: null,
  };
}

/**
 * Parses `https://api.github.com/search/repositories` JSON results.
 */
export function parseGitHubSearchAgents(json: unknown): RawFetchedAgent[] {
  if (!json || typeof json !== 'object' || !('items' in json)) return [];
  const items = (json as { items?: unknown }).items;
  if (!Array.isArray(items)) return [];

  const results: RawFetchedAgent[] = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const repo = item as Record<string, unknown>;
    const rawName = typeof repo.name === 'string' ? repo.name : '';
    const fullName = typeof repo.full_name === 'string' ? repo.full_name : '';
    const repoUrl = sanitizeHttpUrl(
      typeof repo.html_url === 'string' ? repo.html_url : null,
    );
    const homepage = sanitizeHttpUrl(
      typeof repo.homepage === 'string' ? repo.homepage : null,
    );
    const rawDesc = typeof repo.description === 'string' ? repo.description : '';
    const stars = Number(repo.stargazers_count ?? 0);
    const language = typeof repo.language === 'string' ? repo.language : null;
    const topics = Array.isArray(repo.topics)
      ? repo.topics.filter((t): t is string => typeof t === 'string')
      : [];
    const rawLicense =
      repo.license && typeof repo.license === 'object'
        ? ((repo.license as Record<string, unknown>).spdx_id ??
            (repo.license as Record<string, unknown>).name)
        : null;
    const license =
      typeof rawLicense === 'string' &&
      rawLicense !== 'NOASSERTION' &&
      rawLicense.trim().length > 0
        ? rawLicense.trim()
        : null;

    if (!rawName || !repoUrl) continue;

    const cleanName = cleanText(rawName.replace(/[-_]+/g, ' '));
    const description =
      cleanText(rawDesc) ||
      `${rawName} (${fullName}) is an open-source AI agent repository on GitHub.`;
    const stackTokens = [language, ...topics.slice(0, 3)].filter(Boolean);

    results.push({
      name: cleanName.length >= 2 ? cleanName : rawName,
      repoUrl,
      websiteUrl:
        homepage && !isNonProductLink(homepage) ? homepage : repoUrl,
      tagline: description,
      description: `${description}${fullName ? ` Maintained at ${fullName}.` : ''}`,
      rawCategory: topics.join(' '),
      frameworkOrStack: stackTokens.join(' · ') || 'GitHub Open Source',
      starsCount: Number.isFinite(stars) ? stars : 0,
      pricingModel: 'Open Source',
      license,
    });
  }

  return results;
}

const IGNORED_SECTIONS = new Set([
  'contents',
  'research papers',
  'tutorials & courses',
  'tutorials',
  'courses',
  'use cases & case studies',
  'community',
  'contributing',
  'license',
  'benchmarks & datasets',
]);

/**
 * Parses classic bullet-list Markdown (`aloth/awesome-ai-agents` style):
 * `- [AgentName](url) — Description`
 */
export function parseAwesomeBulletsMarkdown(markdown: string): RawFetchedAgent[] {
  const cleaned = markdown.replace(/<!--[\s\S]*?-->/g, '');
  const lines = cleaned.split(/\r?\n/);
  const results: RawFetchedAgent[] = [];

  let currentSection = '';
  let ignoreSection = false;

  for (const line of lines) {
    const headingMatch = line.match(/^(#{2,3})\s+(.+?)\s*$/);
    if (headingMatch) {
      const headingText = cleanText(headingMatch[2]);
      const normalized = headingText.toLowerCase();
      if (headingMatch[1] === '##') {
        ignoreSection = IGNORED_SECTIONS.has(normalized);
      }
      currentSection = headingText;
      continue;
    }

    if (ignoreSection) continue;

    const bulletMatch = line.match(
      /^\s*[-*]\s+\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)\s*(?:[—–-]|[:])\s+(.+)$/,
    );
    if (!bulletMatch) continue;

    const name = cleanText(bulletMatch[1]);
    const rawUrl = sanitizeHttpUrl(bulletMatch[2]);
    const desc = cleanText(bulletMatch[3]);
    if (!name || !rawUrl || isNonProductLink(rawUrl) || desc.length < 15) {
      continue;
    }

    const isRepo = isGitHubRepoUrl(rawUrl);
    results.push({
      name,
      repoUrl: isRepo ? rawUrl : null,
      websiteUrl: rawUrl,
      tagline: desc,
      description: desc,
      rawCategory: currentSection,
      pricingModel: isRepo ? 'Open Source' : 'Freemium',
    });
  }

  return results;
}

/**
 * Parses structured section Markdown (`e2b-dev/awesome-ai-agents` style):
 * `## [AgentName](url)` with `### Category`, `### Description`, `### Links`.
 */
export function parseE2bAwesomeMarkdown(markdown: string): RawFetchedAgent[] {
  const cleaned = markdown.replace(/<!--[\s\S]*?-->/g, '');
  const blocks = cleaned.split(/\n(?=##\s+\[)/);
  const results: RawFetchedAgent[] = [];

  let isClosedSourceSection = false;

  for (const block of blocks) {
    if (/#+\s+closed[- ]source/i.test(block)) {
      isClosedSourceSection = true;
    }

    const headerMatch = block.match(/^##\s+\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/);
    if (!headerMatch) continue;

    const name = cleanText(headerMatch[1]);
    const headerUrl = sanitizeHttpUrl(headerMatch[2]);
    if (!name || !headerUrl) continue;

    const afterHeader = block.slice(headerMatch[0].length);
    const firstNonEmptyLine = afterHeader
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(
        (l) =>
          l.length > 0 &&
          !l.startsWith('<details') &&
          !l.startsWith('![') &&
          !l.startsWith('###'),
      );

    const catMatch = block.match(/###\s+Category\s+([\s\S]*?)(?=\n###|\n<\/details>|$)/i);
    const descMatch = block.match(
      /###\s+Description\s+([\s\S]*?)(?=\n###|\n<\/details>|$)/i,
    );
    const linksMatch = block.match(/###\s+Links\s+([\s\S]*?)(?=\n###|\n<\/details>|$)/i);

    let repoUrl: string | null = isGitHubRepoUrl(headerUrl) ? headerUrl : null;
    let websiteUrl: string | null = !isNonProductLink(headerUrl) ? headerUrl : null;

    if (linksMatch) {
      const linkMatches = linksMatch[1].matchAll(
        /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
      );
      for (const m of linkMatches) {
        const label = m[1].toLowerCase();
        const url = sanitizeHttpUrl(m[2]);
        if (!url || isNonProductLink(url)) continue;
        if (label.includes('github') || isGitHubRepoUrl(url)) {
          repoUrl = repoUrl ?? url;
        } else if (label.includes('web') || label.includes('site') || label.includes('doc')) {
          websiteUrl = websiteUrl ?? url;
        }
      }
    }

    const primaryUrl = websiteUrl ?? repoUrl;
    if (!primaryUrl) continue;

    const rawCategory = catMatch ? cleanText(catMatch[1]) : '';
    const rawBullets = descMatch
      ? descMatch[1]
          .split(/\r?\n/)
          .map((l) => cleanText(l.replace(/^\s*[-*]\s*/, '')))
          .filter((l) => l.length > 6)
      : [];

    const tagline = cleanText(firstNonEmptyLine ?? '') || rawBullets[0] || `${name} autonomous AI agent.`;
    const description =
      rawBullets.length > 0
        ? rawBullets.slice(0, 3).join(' ')
        : tagline;

    if (description.length < 15) continue;

    results.push({
      name,
      repoUrl,
      websiteUrl: primaryUrl,
      tagline,
      description,
      rawCategory,
      pricingModel: repoUrl
        ? 'Open Source'
        : isClosedSourceSection
          ? 'Freemium'
          : 'Free',
    });
  }

  return results;
}

function normalizeCandidateAgent(raw: RawFetchedAgent): UpsertAgentInput | null {
  const safeWeb = sanitizeHttpUrl(raw.websiteUrl) ?? sanitizeHttpUrl(raw.repoUrl);
  const safeRepo = sanitizeHttpUrl(raw.repoUrl);
  if (!safeWeb) return null;

  const name = clampString(raw.name, 80);
  const slug = slugify(name);
  if (!name || name.length < 2 || !slug) return null;

  let tagline = clampString(raw.tagline || raw.description, 175);
  if (tagline.length < 10) {
    tagline = `${name} AI agent for autonomous workflows.`;
  }

  let description = clampString(raw.description || raw.tagline, 1800);
  if (description.length < 20) {
    description = `${tagline} Built for automated multi-step AI tasks.`;
  }

  const agentCategory = inferAgentCategory(
    raw.rawCategory ?? '',
    `${raw.name} ${tagline} ${description}`,
  );
  const category = AGENT_CATEGORY_TO_TOOL_CATEGORY[agentCategory];
  const stack = inferFrameworkOrStack(raw);
  const pricingModel: PricingModel =
    raw.pricingModel ?? (safeRepo ? 'Open Source' : 'Freemium');
  const devMeta = inferDeveloperMetadata({
    slug,
    name,
    tagline,
    description,
    pricing_model: pricingModel,
    entry_type: 'agent',
    repo_url: safeRepo,
    framework_or_stack: stack,
    category,
    agent_category: agentCategory,
    license: raw.license ?? null,
  });

  return {
    slug,
    name,
    tagline,
    description,
    category,
    agent_category: agentCategory,
    pricing_model: pricingModel,
    official_url: safeWeb,
    repo_url: safeRepo,
    logo_url: null,
    framework_or_stack: stack,
    stars_count: Math.max(0, Math.floor(raw.starsCount ?? 0)),
    is_open_source: devMeta.is_open_source,
    pricing_tier: devMeta.pricing_tier,
    supports_local_models: devMeta.supports_local_models,
    supports_mcp: devMeta.supports_mcp,
    interfaces: devMeta.interfaces,
    license: devMeta.license,
    usage_guide: buildStarterHowToUse(
      name,
      agentCategory,
      safeRepo,
      safeWeb,
      stack,
    ),
  };
}

export function deduplicateFetchedAgents(
  rawAgents: RawFetchedAgent[],
  maxAgents = 80,
): UpsertAgentInput[] {
  const byKey = new Map<string, UpsertAgentInput>();
  const slugToKey = new Map<string, string>();
  const urlToKey = new Map<string, string>();

  for (const raw of rawAgents) {
    const normalized = normalizeCandidateAgent(raw);
    if (!normalized) continue;

    const repoKey = normalizeDedupUrl(normalized.repo_url);
    const webKey = normalizeDedupUrl(normalized.official_url);
    const existingKey =
      (repoKey && urlToKey.get(repoKey)) ||
      (webKey && urlToKey.get(webKey)) ||
      slugToKey.get(normalized.slug);

    if (existingKey && byKey.has(existingKey)) {
      const prev = byKey.get(existingKey)!;
      const mergedStars = Math.max(prev.stars_count, normalized.stars_count);
      const mergedRepo = prev.repo_url ?? normalized.repo_url;
      const mergedWeb =
        prev.official_url !== prev.repo_url
          ? prev.official_url
          : normalized.official_url;
      const mergedDesc =
        normalized.description.length > prev.description.length
          ? normalized.description
          : prev.description;
      const mergedStack =
        prev.framework_or_stack && prev.framework_or_stack !== 'GitHub Open Source'
          ? prev.framework_or_stack
          : normalized.framework_or_stack;

      byKey.set(existingKey, {
        ...prev,
        stars_count: mergedStars,
        repo_url: mergedRepo,
        official_url: mergedWeb,
        description: mergedDesc,
        framework_or_stack: mergedStack,
        is_open_source: prev.is_open_source || normalized.is_open_source,
        supports_local_models:
          prev.supports_local_models || normalized.supports_local_models,
        supports_mcp: prev.supports_mcp || normalized.supports_mcp,
        interfaces: Array.from(
          new Set([...prev.interfaces, ...normalized.interfaces]),
        ),
        license:
          prev.license && prev.license !== 'Open Source'
            ? prev.license
            : normalized.license,
      });
      if (repoKey) urlToKey.set(repoKey, existingKey);
      if (webKey) urlToKey.set(webKey, existingKey);
      continue;
    }

    const key = repoKey || webKey || normalized.slug;
    byKey.set(key, normalized);
    slugToKey.set(normalized.slug, key);
    if (repoKey) urlToKey.set(repoKey, key);
    if (webKey) urlToKey.set(webKey, key);
  }

  return Array.from(byKey.values())
    .sort((a, b) => b.stars_count - a.stars_count)
    .slice(0, maxAgents);
}

interface FetchedSourcePayload {
  text: string;
  status: number;
  contentType: string;
}

function stripUtf8Bom(text: string): string {
  return text.replace(/^\uFEFF/, '');
}

export function safeParseJsonPayload(
  rawText: string,
  sourceName: string,
  status = 200,
  contentType = 'application/json',
): unknown {
  const cleanText = stripUtf8Bom(rawText).trim();
  const lowerType = contentType.toLowerCase();

  if (
    lowerType &&
    !lowerType.includes('application/json') &&
    !lowerType.includes('+json')
  ) {
    console.warn(
      `[agent-sync] Non-JSON content-type (${contentType}) from ${sourceName} (HTTP ${status})`,
    );
    throw new Error(
      `Unexpected non-JSON response (${contentType}) from ${sourceName} (HTTP ${status})`,
    );
  }

  if (!cleanText) {
    console.warn(
      `[agent-sync] Empty JSON payload from ${sourceName} (HTTP ${status})`,
    );
    throw new Error(`Empty response from ${sourceName} (HTTP ${status})`);
  }

  try {
    return JSON.parse(cleanText) as unknown;
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Invalid JSON';
    console.warn(
      `[agent-sync] Malformed JSON from ${sourceName} (HTTP ${status}, content-type: ${contentType || 'unknown'}): ${reason}`,
    );
    throw new Error(`Invalid JSON payload from ${sourceName} (HTTP ${status})`);
  }
}

async function fetchSourceText(
  fetchFn: typeof fetch,
  sourceName: string,
  url: string,
  accept: string,
): Promise<FetchedSourcePayload> {
  const safeUrl = sanitizePublicHttpUrl(url);
  if (!safeUrl) {
    throw new Error(`Blocked unsafe or private SSRF URL for ${sourceName}`);
  }

  const signal =
    typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(10000)
      : undefined;

  const res = await fetchFn(safeUrl, {
    headers: {
      'User-Agent': 'KoshAI-Directory',
      Accept: accept,
    },
    ...(signal ? { signal } : {}),
  });
  const contentType = res.headers.get('content-type') ?? '';
  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    throw new Error(
      `Failed reading body from ${sourceName} (HTTP ${res.status})`,
    );
  }

  const cleanPayload = stripUtf8Bom(rawText);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${sourceName}`);
  }
  if (!cleanPayload.trim()) {
    throw new Error(`Empty response body from ${sourceName} (HTTP ${res.status})`);
  }
  return {
    text: cleanPayload,
    status: res.status,
    contentType,
  };
}

export async function syncAgentsFromFreeRegistries(
  toolDb: ToolDatabase,
  options: AgentSyncOptions = {},
): Promise<AgentSyncSummary> {
  const fetchFn = options.fetchFn ?? fetch;
  const maxAgents = Math.min(120, Math.max(10, options.maxAgents ?? 75));

  const sources: AgentSyncSourceReport[] = [];
  const collected: RawFetchedAgent[] = [];

  const tasks: Array<{
    name: string;
    url: string;
    accept: string;
    parse: (payload: FetchedSourcePayload) => RawFetchedAgent[];
  }> = [
    {
      name: 'GitHub Search API (topic:ai-agent, stars>500)',
      url: GITHUB_SEARCH_AGENTS_URL,
      accept: 'application/vnd.github+json',
      parse: (payload) =>
        parseGitHubSearchAgents(
          safeParseJsonPayload(
            payload.text,
            'GitHub Search API',
            payload.status,
            payload.contentType,
          ),
        ),
    },
    {
      name: 'aloth/awesome-ai-agents',
      url: ALOTH_AWESOME_AGENTS_URL,
      accept: 'text/plain',
      parse: (payload) => parseAwesomeBulletsMarkdown(payload.text),
    },
    {
      name: 'e2b-dev/awesome-ai-agents',
      url: E2B_AWESOME_AGENTS_URL,
      accept: 'text/plain',
      parse: (payload) => parseE2bAwesomeMarkdown(payload.text),
    },
  ];

  const settled = await Promise.all(
    tasks.map(async (src) => {
      try {
        const payload = await fetchSourceText(
          fetchFn,
          src.name,
          src.url,
          src.accept,
        );
        const parsed = src.parse(payload);
        return {
          report: {
            name: src.name,
            url: src.url,
            fetched: parsed.length,
            ok: true,
          } satisfies AgentSyncSourceReport,
          items: parsed,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Fetch failed';
        console.warn(`[agent-sync] Source "${src.name}" failed: ${message}`);
        return {
          report: {
            name: src.name,
            url: src.url,
            fetched: 0,
            ok: false,
            error: message,
          } satisfies AgentSyncSourceReport,
          items: [] as RawFetchedAgent[],
        };
      }
    }),
  );

  for (const outcome of settled) {
    sources.push(outcome.report);
    collected.push(...outcome.items);
  }

  const deduped = deduplicateFetchedAgents(collected, maxAgents);
  if (deduped.length === 0 && sources.every((s) => !s.ok)) {
    throw new Error(
      'Unable to fetch agent registries from GitHub. Please retry shortly.',
    );
  }

  const dbSummary = await toolDb.upsertSyncedAgents(deduped);

  return {
    imported: dbSummary.imported,
    updated: dbSummary.updated,
    skipped: dbSummary.skipped,
    totalFetched: deduped.length,
    sources,
  };
}

export function isValidAgentCategory(value: string): value is AgentCategory {
  return (AGENT_CATEGORIES as readonly string[]).includes(value);
}
