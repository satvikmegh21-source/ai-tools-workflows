import type { CreateToolPayload } from '../shared/types';

export interface SeedToolEntry extends CreateToolPayload {
  slug: string;
  upvotes_count: number;
  created_at: string;
}

export const SEED_TOOLS: SeedToolEntry[] = [
  {
    slug: 'claude-sonnet',
    name: 'Claude',
    tagline: 'High-context reasoning assistant for nuanced writing, analysis, and code architecture.',
    description:
      'Built by Anthropic, Claude excels at long-document synthesis, structured reasoning, and clean software engineering. Features Artifacts for live code/document previews and Projects for persistent workspace context.',
    category: 'LLMs & Chat',
    pricing_model: 'Freemium',
    official_url: 'https://claude.ai',
    logo_url: null,
    is_featured: true,
    upvotes_count: 127,
    created_at: '2026-01-10T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: true,
    interfaces: ['web', 'api', 'cli'],
    license: null,
    usage_guide: {
      overview:
        'Get the highest quality outputs from Claude by structuring prompts with clear XML-style delimiters (<context>, <task>, <constraints>) and using Projects when working repeatedly across the same codebase or style guide.',
      steps: [
        {
          step_number: 1,
          title: 'Create a dedicated Project for recurring context',
          instruction:
            'Open Projects in the left sidebar and upload reference docs, architecture specs, or tone guidelines once so every chat inherits them automatically.',
        },
        {
          step_number: 2,
          title: 'Structure complex prompts with explicit tags',
          instruction:
            'Separate background material from instructions using <context>, <rules>, and <output_format> blocks so the model never confuses source data with commands.',
        },
        {
          step_number: 3,
          title: 'Iterate visually with Artifacts',
          instruction:
            'Ask for an interactive HTML prototype, Mermaid diagram, or React component to render it side-by-side and request targeted diffs rather than full rewrites.',
        },
        {
          step_number: 4,
          title: 'Verify edge cases with a critique pass',
          instruction:
            'Follow up with a short prompt asking Claude to audit its own output for logical gaps, security assumptions, or missing constraints.',
        },
      ],
      starter_prompts: [
        {
          label: 'Architecture Review',
          prompt_text:
            '<context>\nProject: {{PROJECT_NAME}}\nStack: {{TECH_STACK}}\nTarget Spec: {{TARGET_FILE}}\n</context>\nIdentify the top 5 failure modes, data consistency risks, and concrete simplifications. Format as a prioritized table.',
        },
        {
          label: 'MCP Server Setup (JSON)',
          prompt_text:
            '{\n  "mcpServers": {\n    "filesystem": {\n      "command": "npx",\n      "args": ["-y", "@modelcontextprotocol/server-filesystem", "{{WORKSPACE_PATH}}"]\n    }\n  }\n}',
        },
      ],
      best_practices: [
        'Tip: Provide 2–3 concrete input/output examples when you need a strict JSON or markdown format.',
        'Tip: Start a fresh thread when switching topics so stale reasoning tokens do not bias new answers.',
        'Limitation: Long single-session chats degrade recall near the middle; summarize key decisions before continuing.',
      ],
      agents: [
        {
          name: 'Claude Opus 4',
          role: 'Deep Reasoning Model',
          use_case: 'Complex system architecture, multi-document legal/research synthesis, and hard debugging.',
        },
        {
          name: 'Claude Sonnet 4',
          role: 'Primary Workhorse Model',
          use_case: 'Everyday software engineering, structured writing, and interactive Artifacts generation.',
        },
        {
          name: 'Claude Haiku',
          role: 'Low-Latency Model',
          use_case: 'High-volume text classification, quick summaries, and fast JSON extraction.',
        },
        {
          name: 'Claude Code',
          role: 'Terminal Coding Agent',
          use_case: 'Autonomous multi-file repository edits, running test suites, and git workflows from the CLI.',
        },
      ],
      video_tutorial_url: 'https://www.youtube.com/@anthropic-ai',
    },
  },
  {
    slug: 'chatgpt',
    name: 'ChatGPT',
    tagline: 'Multimodal conversational workspace with Canvas editing, vision, and custom GPTs.',
    description:
      'OpenAI’s conversational assistant combines reasoning models, live web search, image input, Python code execution, and Canvas for inline co-editing of prose and code.',
    category: 'LLMs & Chat',
    pricing_model: 'Freemium',
    official_url: 'https://chatgpt.com',
    logo_url: null,
    is_featured: true,
    upvotes_count: 98,
    created_at: '2026-01-11T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: true,
    interfaces: ['web', 'api', 'cli'],
    license: null,
    usage_guide: {
      overview:
        'Use ChatGPT as an interactive co-editor rather than a one-shot generator. Pair Custom Instructions with Canvas mode to refine specific paragraphs or functions without regenerating entire drafts.',
      steps: [
        {
          step_number: 1,
          title: 'Configure Custom Instructions once',
          instruction:
            'Open Settings → Personalization to specify your role, preferred tech stack, and concise formatting defaults.',
        },
        {
          step_number: 2,
          title: 'Trigger Canvas for long-form writing or code',
          instruction:
            'Ask ChatGPT to open the draft in Canvas, then highlight individual sections to adjust reading level, add comments, or refactor a single function.',
        },
        {
          step_number: 3,
          title: 'Attach CSVs or screenshots for multimodal analysis',
          instruction:
            'Drop spreadsheets or UI screenshots directly into the composer and ask for trend summaries, SQL queries, or layout critiques.',
        },
      ],
      starter_prompts: [
        {
          label: 'CSV Data Explorer',
          prompt_text:
            'Analyze the attached dataset. Report row count, missing values, top 3 statistical anomalies, and generate a clean summary chart.',
        },
        {
          label: 'Socratic Spec Builder',
          prompt_text:
            'Ask me 5 targeted questions—one at a time—to clarify scope, edge cases, and success metrics before writing a product requirements doc for: [Feature Idea].',
        },
      ],
      best_practices: [
        'Tip: Turn on Search when asking about recent API changes, pricing, or current events.',
        'Tip: Use Temporary Chat when pasting sensitive or unindexed exploratory drafts.',
        'Limitation: Always verify generated citations and numerical calculations from raw tables.',
      ],
      agents: [
        {
          name: 'GPT-4o',
          role: 'Multimodal Model',
          use_case: 'Real-time voice, screenshot analysis, general drafting, and fast conversational tasks.',
        },
        {
          name: 'o3 / o4-mini',
          role: 'Reasoning Models',
          use_case: 'Multi-step math, algorithmic problem solving, root-cause debugging, and data analysis.',
        },
        {
          name: 'Deep Research Agent',
          role: 'Autonomous Web Researcher',
          use_case: 'Multi-step browsing across dozens of web pages to compile cited technical or market reports.',
        },
        {
          name: 'Canvas & Custom GPTs',
          role: 'Co-Editing & Task Agents',
          use_case: 'Inline section-by-section document/code editing and reusable domain-specific workflows.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'gemini',
    name: 'Google Gemini',
    tagline: 'Multimodal AI with massive context windows and native Google Workspace integration.',
    description:
      'Google’s Gemini processes multi-hour video, audio, large PDFs, and repository-scale context windows while reading directly from Docs, Gmail, Drive, and Search.',
    category: 'LLMs & Chat',
    pricing_model: 'Freemium',
    official_url: 'https://gemini.google.com',
    logo_url: null,
    is_featured: false,
    upvotes_count: 67,
    created_at: '2026-01-12T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: true,
    interfaces: ['web', 'api', 'cli'],
    license: null,
    usage_guide: {
      overview:
        'Leverage Gemini’s huge context capacity to ingest entire slide decks, codebase bundles, or video recordings in one prompt, then cross-check claims with built-in Google Search verification.',
      steps: [
        {
          step_number: 1,
          title: 'Attach full source bundles from Drive or local disk',
          instruction:
            'Upload large PDFs, code archives, or video files directly into Gemini instead of pre-chunking them manually.',
        },
        {
          step_number: 2,
          title: 'Create reusable Gems for repeat workflows',
          instruction:
            'Save a custom Gem with fixed persona rules—such as a QA test-case generator or meeting-note formatter.',
        },
        {
          step_number: 3,
          title: 'Double-check factual responses',
          instruction:
            'Use the Double-check response button below outputs to highlight statements corroborated or contradicted by live web results.',
        },
      ],
      starter_prompts: [
        {
          label: 'Long PDF Synthesis',
          prompt_text:
            'Read the full attached document. Extract every quantitative claim with its exact page or section reference, and list 3 open questions the report leaves unanswered.',
        },
        {
          label: 'Workspace Action Plan',
          prompt_text:
            'Summarize the attached meeting notes into: (1) Decisions made, (2) Owners & deadlines table, and (3) Risks requiring escalation.',
        },
      ],
      best_practices: [
        'Tip: Export structured tables directly to Google Sheets with a single click.',
        'Tip: Specify exact output schemas when summarizing multi-hundred-page PDFs.',
        'Limitation: Workspace extensions require explicit permission toggling in Settings.',
      ],
      agents: [
        {
          name: 'Gemini 2.5 Pro',
          role: 'Long-Context Model',
          use_case: 'Repository-scale code review, multi-hour video/audio analysis, and dense PDF reasoning.',
        },
        {
          name: 'Gemini 2.5 Flash',
          role: 'High-Speed Multimodal Model',
          use_case: 'Low-latency Q&A, quick document summarization, and fast Workspace lookups.',
        },
        {
          name: 'Deep Research',
          role: 'Research Agent',
          use_case: 'Automated multi-query web exploration returning structured, exportable research briefs.',
        },
        {
          name: 'Gems & Workspace Extensions',
          role: 'Custom Workflow Agents',
          use_case: 'Reusable custom assistants connected directly to Gmail, Drive, Docs, and Calendar.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'deepseek',
    name: 'DeepSeek',
    tagline: 'Open-weight reasoning and coding model with explicit chain-of-thought traces.',
    description:
      'DeepSeek provides transparent reasoning traces for mathematics, algorithmic problem-solving, and backend debugging, with open weights available for local or private cloud hosting.',
    category: 'LLMs & Chat',
    pricing_model: 'Free',
    official_url: 'https://chat.deepseek.com',
    logo_url: null,
    is_featured: false,
    upvotes_count: 156,
    created_at: '2026-01-13T09:00:00.000Z',
    repo_url: 'https://github.com/deepseek-ai/DeepSeek-V3',
    agent_category: null,
    framework_or_stack: 'DeepSeek-V3',
    stars_count: 42800,
    is_open_source: true,
    pricing_tier: 'free',
    supports_local_models: true,
    supports_mcp: false,
    interfaces: ['web', 'api', 'cli'],
    license: 'MIT',
    usage_guide: {
      overview:
        'Enable DeepThink (R1) mode specifically for multi-constraint logic, math proofs, and tricky concurrency bugs; use the standard chat mode for fast everyday drafting.',
      steps: [
        {
          step_number: 1,
          title: 'Toggle DeepThink for hard reasoning tasks',
          instruction:
            'Activate DeepThink when solving algorithm design, SQL query optimization, or multi-step financial modeling.',
        },
        {
          step_number: 2,
          title: 'State constraints upfront and keep prompts concise',
          instruction:
            'Reasoning models perform best with crisp problem statements and explicit acceptance criteria rather than verbose roleplay.',
        },
        {
          step_number: 3,
          title: 'Inspect the thought trace to catch wrong assumptions',
          instruction:
            'Expand the thinking block if an answer misses the mark—you can immediately spot which premise it misinterpreted and correct just that line.',
        },
      ],
      starter_prompts: [
        {
          label: 'SQL Query Optimizer',
          prompt_text:
            'Here is my PostgreSQL schema and slow query. Explain why the current execution plan performs poorly and propose the minimal index + query rewrite:\n\n[Paste schema & query]',
        },
        {
          label: 'Algorithm Complexity Audit',
          prompt_text:
            'Prove the time and space complexity of this function, identify worst-case input patterns, and provide an O(n log n) or better alternative.',
        },
      ],
      best_practices: [
        'Tip: Avoid over-prompting reasoning models with "think step by step"—they already do it natively.',
        'Limitation: Hosted web sessions should not be used with proprietary secrets; self-host open weights for private data.',
      ],
      agents: [
        {
          name: 'DeepSeek-R1 (DeepThink)',
          role: 'Chain-of-Thought Model',
          use_case: 'Visible step-by-step reasoning for math proofs, SQL tuning, and hard logic puzzles.',
        },
        {
          name: 'DeepSeek-V3',
          role: 'General & Coding Model',
          use_case: 'Fast everyday code generation, refactoring, and structured technical writing.',
        },
        {
          name: 'Search Mode',
          role: 'Web-Grounded Agent',
          use_case: 'Augmenting model responses with live web lookup for recent documentation and facts.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'midjourney',
    name: 'Midjourney',
    tagline: 'Art-directed image generation with granular lighting, texture, and composition control.',
    description:
      'Midjourney turns concise descriptive prompts into editorial photography, industrial design concepts, and cohesive brand illustrations via its web studio and style reference parameters.',
    category: 'Image Generation',
    pricing_model: 'Paid',
    official_url: 'https://www.midjourney.com',
    logo_url: null,
    is_featured: true,
    upvotes_count: 203,
    created_at: '2026-01-14T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'paid',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'api'],
    license: null,
    usage_guide: {
      overview:
        'Describe subject, medium, lighting, and camera framing cleanly—then rely on Midjourney’s `--sref` (style reference), `--ar` (aspect ratio), and `Vary (Region)` tools instead of keyword stuffing.',
      steps: [
        {
          step_number: 1,
          title: 'Draft a clean 4-part prompt',
          instruction:
            'Follow the formula: [Subject & Action] + [Environment] + [Lighting/Color Palette] + [Camera/Medium], ending with parameters like `--ar 16:9`.',
        },
        {
          step_number: 2,
          title: 'Lock visual consistency with Style Reference',
          instruction:
            'Drag a moodboard image into the prompt bar and mark it as Style Reference (`--sref`) so an entire campaign shares identical color and texture.',
        },
        {
          step_number: 3,
          title: 'Refine details with Editor & Vary Region',
          instruction:
            'Open the best candidate in the Web Editor to repaint specific objects, extend the canvas (`Zoom / Pan`), or upscale for print.',
        },
      ],
      starter_prompts: [
        {
          label: 'Editorial Product Shot',
          prompt_text:
            'Minimalist matte anodized aluminum headphones resting on travertine stone, soft morning window shadow, shot on medium format 80mm lens, clean studio editorial --ar 4:5 --style raw',
        },
        {
          label: 'Isometric UI Illustration',
          prompt_text:
            'Clean vector editorial illustration of modular geometric blocks connecting in perspective, off-white paper background, slate blue and warm terracotta accents --ar 16:9 --stylize 150',
        },
      ],
      best_practices: [
        'Tip: Add `--style raw` when you want natural photography without default cinematic polish.',
        'Tip: Use `--no text, watermark, blur` sparingly to suppress unwanted artifacts.',
        'Limitation: Complex multi-line typography inside scenes still requires manual cleanup or Ideogram.',
      ],
      agents: [
        {
          name: 'Midjourney v7',
          role: 'Core Image Model',
          use_case: 'High-detail photography, lighting coherence, and editorial concept art generation.',
        },
        {
          name: 'Niji v6',
          role: 'Illustration Model',
          use_case: 'Anime, editorial character design, and stylized 2D graphic aesthetics.',
        },
        {
          name: 'Web Editor & Vary (Region)',
          role: 'Inpainting & Outpainting Mode',
          use_case: 'Selective object replacement, canvas extension, and style/character reference locking.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'flux',
    name: 'FLUX.1 (Black Forest Labs)',
    tagline: 'Open-weight image synthesis engine with crisp anatomy, photorealism, and text rendering.',
    description:
      'Created by the original Stable Diffusion architects, FLUX.1 delivers sharp prompt adherence, accurate hands, and reliable embedded typography across Dev, Schnell, and Pro variants.',
    category: 'Image Generation',
    pricing_model: 'Open Source',
    official_url: 'https://blackforestlabs.ai',
    logo_url: null,
    is_featured: false,
    upvotes_count: 312,
    created_at: '2026-01-15T09:00:00.000Z',
    repo_url: 'https://github.com/blackforestlabs/flux',
    agent_category: null,
    framework_or_stack: 'FLUX.1',
    stars_count: 18900,
    is_open_source: true,
    pricing_tier: 'free',
    supports_local_models: true,
    supports_mcp: false,
    interfaces: ['api', 'cli'],
    license: 'Apache-2.0',
    usage_guide: {
      overview:
        'FLUX understands natural full-sentence descriptions far better than comma-separated tags. Choose `Schnell` for rapid 4-step ideation and `Dev` or `Pro` for final production assets.',
      steps: [
        {
          step_number: 1,
          title: 'Pick the right FLUX variant for your stage',
          instruction:
            'Use FLUX.1 Schnell for near-instant layout exploration, then switch to FLUX.1 Dev (local ComfyUI) or Pro (API) for fine detail.',
        },
        {
          step_number: 2,
          title: 'Write natural prose with spatial cues',
          instruction:
            'Explicitly state foreground, midground, background, and exact quoted text you want rendered on signage or packaging.',
        },
        {
          step_number: 3,
          title: 'Pair with LoRA or ControlNet for brand control',
          instruction:
            'In ComfyUI or Replicate, attach depth/canny ControlNet maps or a trained product LoRA to preserve exact geometry.',
        },
      ],
      starter_prompts: [
        {
          label: 'Packaging Mockup with Text',
          prompt_text:
            'A studio photograph of a minimal white ceramic coffee canister on an oak counter. Printed cleanly on the front label in black grotesque sans-serif is "MORNING ROAST". Soft diffused daylight from the left.',
        },
        {
          label: 'Architectural Interior',
          prompt_text:
            'Natural daylight photograph of a serene Japanese-Scandinavian reading room, birch shelving, linen sofa, soft shadows across limewash walls, 35mm architectural lens.',
        },
      ],
      best_practices: [
        'Tip: Enclose desired rendered words in double quotes inside your sentence.',
        'Tip: Set guidance scale around 3.0–3.5 on FLUX.1 Dev to prevent oversaturated contrast.',
        'Limitation: FLUX.1 Dev weights carry a non-commercial license unless licensed or run via commercial Pro APIs.',
      ],
      agents: [
        {
          name: 'FLUX.1 Pro / Ultra',
          role: 'Commercial API Model',
          use_case: 'Highest-resolution commercial rendering with strict prompt and typography adherence.',
        },
        {
          name: 'FLUX.1 Dev',
          role: 'Open-Weight Base Model',
          use_case: 'Local ComfyUI pipelines, LoRA fine-tuning, and ControlNet depth/edge workflows.',
        },
        {
          name: 'FLUX.1 Schnell',
          role: 'Distilled 4-Step Model',
          use_case: 'Sub-second local concept previews and rapid layout iteration.',
        },
        {
          name: 'FLUX.1 Kontext',
          role: 'Instruction Editing Model',
          use_case: 'Text-driven image editing while preserving character identity and background geometry.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'ideogram',
    name: 'Ideogram',
    tagline: 'Graphic-design AI generator specialized in legible typography, posters, and wordmarks.',
    description:
      'Ideogram solves AI’s toughest flaw—garbled text—making it ideal for book covers, event posters, UI stickers, apparel graphics, and rapid brand identity exploration.',
    category: 'Image Generation',
    pricing_model: 'Freemium',
    official_url: 'https://ideogram.ai',
    logo_url: null,
    is_featured: false,
    upvotes_count: 89,
    created_at: '2026-01-16T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'api'],
    license: null,
    usage_guide: {
      overview:
        'Keep quoted text short (1–5 words), specify font personality (bold geometric sans, vintage serif), and toggle Magic Prompt on or off depending on whether you want creative expansion.',
      steps: [
        {
          step_number: 1,
          title: 'Isolate exact text inside quotation marks',
          instruction:
            'Put every word you want rendered in double quotes and state its placement (top-centered, badge emblem, neon sign).',
        },
        {
          step_number: 2,
          title: 'Choose Design or Typography style preset',
          instruction:
            'Select the Design preset and a curated color palette in the composer to enforce clean vector-like margins.',
        },
        {
          step_number: 3,
          title: 'Remix winning layouts into variations',
          instruction:
            'Use Remix with adjusted image weight to swap colorways or tweak copy while retaining strong composition.',
        },
      ],
      starter_prompts: [
        {
          label: 'Minimalist Conference Poster',
          prompt_text:
            'Swiss modernist typography poster on warm off-white paper. Bold black headline "DESIGN SYSTEMS 2026" aligned top-left, subtle grid lines, single vermilion circle accent.',
        },
        {
          label: 'App Icon Badge',
          prompt_text:
            'Clean flat vector app icon showing a minimalist folded paper compass in slate navy on pure white background, centered symmetrical composition.',
        },
      ],
      best_practices: [
        'Tip: Turn Magic Prompt OFF when following strict brand color hexes or exact layout geometry.',
        'Limitation: Very long paragraphs of text still break letterforms; composite body copy in Figma afterward.',
      ],
      agents: [
        {
          name: 'Ideogram 3.0',
          role: 'Typography & Layout Model',
          use_case: 'Posters, packaging labels, T-shirt graphics, and sharp embedded text.',
        },
        {
          name: 'Magic Prompt',
          role: 'Prompt Expansion Assistant',
          use_case: 'Automatically enriches short concepts with lighting, texture, and composition details.',
        },
        {
          name: 'Canvas & Remix',
          role: 'Iterative Layout Mode',
          use_case: 'Adjusting color palettes, aspect ratios, and copy inside existing generations.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'runway-gen',
    name: 'Runway',
    tagline: 'Browser-based AI video studio with Gen-4 generation, camera sliders, and Act-One.',
    description:
      'Runway combines text-to-video, image-to-video, localized motion painting, background removal, and character performance transfer inside a browser-based timeline editor.',
    category: 'Video & Motion',
    pricing_model: 'Freemium',
    official_url: 'https://runwayml.com',
    logo_url: null,
    is_featured: true,
    upvotes_count: 145,
    created_at: '2026-01-17T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'api'],
    license: null,
    usage_guide: {
      overview:
        'Generate your base keyframes in a still-image tool first, then animate them in Runway using Image-to-Video + Camera Controls for predictable visual continuity across shots.',
      steps: [
        {
          step_number: 1,
          title: 'Anchor shots with a clean starting frame',
          instruction:
            'Upload a crisp 16:9 or 9:16 keyframe image rather than relying on text-only video prompts when brand consistency matters.',
        },
        {
          step_number: 2,
          title: 'Describe motion—not what is already in the image',
          instruction:
            'Focus your prompt exclusively on movement, wind, lighting shift, and subtle camera motion (e.g., "slow dolly forward, hair moves gently in breeze").',
        },
        {
          step_number: 3,
          title: 'Direct trajectories with Camera Control',
          instruction:
            'Dial in Pan, Tilt, Zoom, or Roll sliders modestly (2–4 out of 10) to avoid warping backgrounds.',
        },
      ],
      starter_prompts: [
        {
          label: 'Product Hero Reveal',
          prompt_text:
            'Slow smooth orbital camera glide right around the product, subtle specular light sweep across brushed metal surface, shallow depth of field, 24fps filmic motion.',
        },
        {
          label: 'Atmospheric Establishing Shot',
          prompt_text:
            'Gentle handheld push-in toward rain-speckled glass window at dusk, warm interior lamp reflection remains steady, soft bokeh traffic lights outside.',
        },
      ],
      best_practices: [
        'Tip: Keep single clips to 5 seconds and assemble multi-shot sequences in an NLE.',
        'Limitation: Rapid character turns or multiple interacting hands can still produce temporal flicker.',
      ],
      agents: [
        {
          name: 'Gen-4 / Gen-4 Turbo',
          role: 'Video Synthesis Model',
          use_case: 'Consistent character and scene video generation from reference keyframes.',
        },
        {
          name: 'Act-One',
          role: 'Performance Transfer Mode',
          use_case: 'Driving expressive facial animation on stylized characters from a single webcam recording.',
        },
        {
          name: 'Camera Control & Motion Brush',
          role: 'Trajectory Tools',
          use_case: 'Controlling pan/tilt/zoom paths and isolating motion to specific masked regions.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'sora',
    name: 'Sora',
    tagline: 'Physics-aware video synthesis with multi-cut Storyboard editing and Remix tools.',
    description:
      'OpenAI’s Sora generates coherent video clips from text, images, or existing footage, featuring a frame-by-frame Storyboard timeline to choreograph scene transitions.',
    category: 'Video & Motion',
    pricing_model: 'Paid',
    official_url: 'https://sora.com',
    logo_url: null,
    is_featured: false,
    upvotes_count: 78,
    created_at: '2026-01-18T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'paid',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'api'],
    license: null,
    usage_guide: {
      overview:
        'Use Sora’s Storyboard view to place beat cards along a timeline so the model transitions smoothly between two distinct camera angles or lighting states.',
      steps: [
        {
          step_number: 1,
          title: 'Choose resolution & aspect preset upfront',
          instruction:
            'Start with 480p or 720p drafts while testing motion pacing, then re-render winners at 1080p.',
        },
        {
          step_number: 2,
          title: 'Choreograph pacing in Storyboard mode',
          instruction:
            'Place card 1 at 0s (wide establishing) and card 2 at 3s (close-up detail) with clear spacing between keyframes.',
        },
        {
          step_number: 3,
          title: 'Use Remix & Re-cut to salvage strong takes',
          instruction:
            'Trim off end-of-clip artifacts with Re-cut or issue targeted Remix tweaks ("change overcast sky to golden hour") instead of rolling from scratch.',
        },
      ],
      starter_prompts: [
        {
          label: 'Macro Nature Sequence',
          prompt_text:
            'Macro 100mm lens tracking shot along a moss-covered cedar branch after rain, single water droplet catches morning sunlight, crisp natural bokeh, realistic physics.',
        },
        {
          label: 'Studio Kinetic Loop',
          prompt_text:
            'Loopable overhead studio shot of frosted glass spheres rolling steadily across matte slate tiles, soft diffused architectural lighting.',
        },
      ],
      best_practices: [
        'Tip: Use Loop mode for website background ambience and motion-design textures.',
        'Limitation: Complex physical collisions or fast sports motion still benefit from shorter 5s durations.',
      ],
      agents: [
        {
          name: 'Sora Turbo',
          role: 'Video Generation Model',
          use_case: 'Text-to-video and image-to-video generation up to 1080p across wide or vertical ratios.',
        },
        {
          name: 'Storyboard Timeline',
          role: 'Sequencing Mode',
          use_case: 'Pinning multiple text or image beat cards at exact timestamps for controlled transitions.',
        },
        {
          name: 'Remix & Loop',
          role: 'Refinement Modes',
          use_case: 'Modifying lighting/subjects in existing clips or creating continuous background loops.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'kling-ai',
    name: 'Kling AI',
    tagline: 'High-motion cinematic video generator with Motion Brush, Lip Sync, and 3D camera paths.',
    description:
      'Developed by Kuaishou, Kling AI excels at fluid human motion, natural facial expressions, multi-element image-to-video synthesis, and precise trajectory control.',
    category: 'Video & Motion',
    pricing_model: 'Freemium',
    official_url: 'https://klingai.com',
    logo_url: null,
    is_featured: false,
    upvotes_count: 92,
    created_at: '2026-01-19T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'api'],
    license: null,
    usage_guide: {
      overview:
        'Combine Start + End frame interpolation in Kling to lock both the opening and closing composition of a shot, eliminating unpredictable drift.',
      steps: [
        {
          step_number: 1,
          title: 'Supply both Start and End keyframes',
          instruction:
            'In Image-to-Video mode, upload both the opening and target ending frame to guarantee clean morphs or camera reveals.',
        },
        {
          step_number: 2,
          title: 'Paint Motion Brush paths for localized movement',
          instruction:
            'Mask only the water, fabric, or vehicle you want moving while pinning static architecture in place.',
        },
        {
          step_number: 3,
          title: 'Use Elements for multi-subject consistency',
          instruction:
            'Combine a character portrait, outfit reference, and background scene into one coherent video prompt.',
        },
      ],
      starter_prompts: [
        {
          label: 'Start-to-End Camera Reveal',
          prompt_text:
            'Smooth continuous crane upward from coffee cup on desk to wide sunlit studio loft view, natural motion blur, zero flicker.',
        },
        {
          label: 'Subtle Portrait Motion',
          prompt_text:
            'Subject blinks naturally, slight head tilt and calm smile, soft breeze moves collar fabric, studio key light stays steady.',
        },
      ],
      best_practices: [
        'Tip: Switch to Professional Mode when rendering subtle human facial expressions.',
        'Limitation: Queue wait times on the free tier peak during global daytime hours.',
      ],
      agents: [
        {
          name: 'Kling 2.0 / 1.6 Pro',
          role: 'Video Synthesis Model',
          use_case: 'High-motion human action, natural camera physics, and start-to-end keyframe interpolation.',
        },
        {
          name: 'Motion Brush',
          role: 'Path Masking Mode',
          use_case: 'Painting directional movement trajectories onto static regions while keeping backgrounds locked.',
        },
        {
          name: 'Lip Sync & Elements',
          role: 'Character Continuity Tools',
          use_case: 'Matching character speech to audio tracks and combining multiple reference assets in one scene.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'cursor',
    name: 'Cursor',
    tagline: 'AI-native code editor with full-repo indexing, Tab prediction, and multi-file Agent mode.',
    description:
      'Forked from VS Code, Cursor pairs instant multi-line cursor-jump autocomplete with an Agent workflow capable of reading docs, editing multiple files, and running tests.',
    category: 'Coding & Dev',
    pricing_model: 'Freemium',
    official_url: 'https://www.cursor.com',
    logo_url: null,
    is_featured: true,
    upvotes_count: 412,
    created_at: '2026-01-20T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: true,
    interfaces: ['ide', 'web', 'cli'],
    license: null,
    usage_guide: {
      overview:
        'Teach Cursor your repository conventions via `.cursor/rules`, scope context with `@Files` or `@Docs`, and always pair Agent edits with an automated test or typecheck command.',
      steps: [
        {
          step_number: 1,
          title: 'Define project conventions in .cursor/rules',
          instruction:
            'Add concise markdown rules detailing your folder layout, test command, and error-handling conventions so every session starts aligned.',
        },
        {
          step_number: 2,
          title: 'Pin exact context using @ symbols',
          instruction:
            'Reference `@src/api/client.ts` or `@Docs` in chat so the agent reads authoritative files instead of guessing interfaces.',
        },
        {
          step_number: 3,
          title: 'Review diffs hunk-by-hunk before accepting',
          instruction:
            'Use Cmd+K for small inline edits and Agent mode for cross-file features, inspecting the git diff and running tests before committing.',
        },
      ],
      starter_prompts: [
        {
          label: 'Scoped Feature Implementation',
          prompt_text:
            'Read @{{SCHEMA_FILE}} and @{{ROUTE_FILE}}. Implement {{FEATURE_NAME}} without breaking existing response keys, then update the unit tests and run `{{TEST_COMMAND}}`.',
        },
        {
          label: 'Root-Cause Bug Triage',
          prompt_text:
            'Trace why {{ENDPOINT_OR_SYMBOL}} fails when given {{EDGE_CASE}}. Propose the smallest fix, add a regression test, and verify typecheck passes.',
        },
      ],
      best_practices: [
        'Tip: Start a fresh Composer thread after finishing each logical PR or ticket.',
        'Tip: Index third-party documentation URLs once under Features → Docs.',
        'Limitation: Large multi-file refactors without test coverage can silently break edge cases.',
      ],
      agents: [
        {
          name: 'Agent Mode (Composer)',
          role: 'Autonomous Coding Agent',
          use_case: 'Multi-file feature implementation, reading terminal errors, and running tests iteratively.',
        },
        {
          name: 'Tab Prediction',
          role: 'Next-Edit Autocomplete',
          use_case: 'Predicting multi-line diffs and jumping cursor position across related edits.',
        },
        {
          name: 'Ask / Chat Mode',
          role: 'Read-Only Codebase Q&A',
          use_case: 'Exploring architecture, tracing bugs with @Files/@Docs without modifying files.',
        },
        {
          name: 'Inline Edit (Cmd+K)',
          role: 'Scoped Transform Mode',
          use_case: 'Targeted in-file refactors or regex/SQL generation on highlighted code.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'github-copilot',
    name: 'GitHub Copilot',
    tagline: 'In-IDE coding companion, pull-request reviewer, and workspace-aware developer agent.',
    description:
      'Integrated natively across VS Code, JetBrains, Neovim, and GitHub.com, Copilot accelerates boilerplate, unit test generation, PR summaries, and security remediation.',
    category: 'Coding & Dev',
    pricing_model: 'Freemium',
    official_url: 'https://github.com/features/copilot',
    logo_url: null,
    is_featured: false,
    upvotes_count: 287,
    created_at: '2026-01-21T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: true,
    interfaces: ['ide', 'web', 'cli'],
    license: null,
    usage_guide: {
      overview:
        'Write descriptive function signatures and docstrings first to steer inline completions, and use `/tests` or `@workspace` in Copilot Chat for structured codebase tasks.',
      steps: [
        {
          step_number: 1,
          title: 'Seed intent via clear types and docstrings',
          instruction:
            'Write the TypeScript interface or Python function docstring before the body—Copilot’s inline ghost text immediately aligns with your contract.',
        },
        {
          step_number: 2,
          title: 'Use slash commands in Copilot Chat',
          instruction:
            'Highlight a function and run `/explain`, `/fix`, or `/tests` to scaffold edge-case unit tests matching your test framework.',
        },
        {
          step_number: 3,
          title: 'Enable Copilot code review on PRs',
          instruction:
            'Request Copilot as a reviewer on GitHub pull requests to catch null checks, race conditions, and unused imports before human review.',
        },
      ],
      starter_prompts: [
        {
          label: 'Edge-Case Test Suite',
          prompt_text:
            '@workspace Generate unit tests for the selected module covering happy paths, malformed payloads, and boundary values using our existing test runner.',
        },
        {
          label: 'PR Diff Summary',
          prompt_text:
            'Summarize the behavioral changes, database migrations, and rollback considerations in this branch diff.',
        },
      ],
      best_practices: [
        'Tip: Keep related open editor tabs visible—Copilot uses open neighbor tabs as lightweight context.',
        'Limitation: Always double-check suggested third-party package flags against your installed library version.',
      ],
      agents: [
        {
          name: 'Copilot Coding Agent',
          role: 'Async GitHub PR Agent',
          use_case: 'Assigned GitHub issues are implemented autonomously in a sandboxed branch and opened as PRs.',
        },
        {
          name: 'VS Code Agent Mode',
          role: 'IDE Autonomous Agent',
          use_case: 'Iterating across workspace files, running terminal commands, and fixing test failures.',
        },
        {
          name: 'Next Edit Suggestions',
          role: 'Inline Completion Engine',
          use_case: 'Predicting follow-up edits across a file after renaming symbols or updating types.',
        },
        {
          name: 'Copilot Code Review',
          role: 'PR Reviewer Agent',
          use_case: 'Automated pull-request diff checks for null safety, logic errors, and style issues.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'v0-vercel',
    name: 'v0 by Vercel',
    tagline: 'Prompt-to-React UI builder producing accessible Tailwind components with live preview.',
    description:
      'v0 turns text prompts, wireframes, or Figma screenshots into modular React, Tailwind CSS, and shadcn/ui components with instant interactive browser previews and one-command CLI export.',
    category: 'Coding & Dev',
    pricing_model: 'Freemium',
    official_url: 'https://v0.dev',
    logo_url: null,
    is_featured: false,
    upvotes_count: 189,
    created_at: '2026-01-22T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'api'],
    license: null,
    usage_guide: {
      overview:
        'Start from a rough layout screenshot or strict design-token prompt (colors, spacing, radius) rather than vague aesthetics, then iterate section-by-section before exporting.',
      steps: [
        {
          step_number: 1,
          title: 'Anchor with a wireframe or design tokens',
          instruction:
            'Upload a napkin sketch or specify exact hex surfaces, border radius, and typography scale in your opening prompt.',
        },
        {
          step_number: 2,
          title: 'Select specific elements in preview to refine',
          instruction:
            'Click individual cards or navbars in the live viewport to request micro-adjustments without regenerating the page.',
        },
        {
          step_number: 3,
          title: 'Export cleanly via npx shadcn add',
          instruction:
            'Copy the generated `npx` installation command to pull the component and its dependencies straight into your Next.js or Vite repo.',
        },
      ],
      starter_prompts: [
        {
          label: 'Mobbin-Style Directory Shell',
          prompt_text:
            'Build a crisp light-mode directory layout (#FFFFFF canvas, #F9FAFB cards, 1px #E5E7EB borders, #0F172A text) with sticky search bar, horizontal category pills, and 3-column responsive card grid.',
        },
        {
          label: 'Interactive Pricing Table',
          prompt_text:
            'Create an accessible billing toggle (Monthly/Annual) and 3-tier comparison grid with keyboard navigation and clear focus rings.',
        },
      ],
      best_practices: [
        'Tip: Explicitly forbid generic gradients or excessive shadows if you want restrained Swiss/editorial UI.',
        'Limitation: Generated backend/API hooks use mock data—wire them to real typed endpoints in your repo.',
      ],
      agents: [
        {
          name: 'v0 UI Generator',
          role: 'React & Tailwind Builder',
          use_case: 'Turning text specs or screenshots into live-rendered React + shadcn/ui components.',
        },
        {
          name: 'Element Inspector',
          role: 'Targeted Edit Mode',
          use_case: 'Selecting individual DOM nodes in preview to adjust layout, spacing, or states.',
        },
        {
          name: 'Design Mode & CLI Export',
          role: 'Token & Repo Sync',
          use_case: 'Pulling generated components straight into a Next.js or Vite repo via `npx shadcn add`.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'elevenlabs',
    name: 'ElevenLabs',
    tagline: 'Studio-grade neural voice synthesis, multilingual dubbing, and conversational audio.',
    description:
      'ElevenLabs generates lifelike narration across 30+ languages with fine-grained stability, similarity, and style sliders, plus instant voice cloning and sound-effect generation.',
    category: 'Audio & Voice',
    pricing_model: 'Freemium',
    official_url: 'https://elevenlabs.io',
    logo_url: null,
    is_featured: true,
    upvotes_count: 156,
    created_at: '2026-01-23T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'api'],
    license: null,
    usage_guide: {
      overview:
        'Write scripts for the ear—not the eye—using punctuation, ellipses, and short sentences to control cadence, and lock a clean Studio project when producing multi-minute voiceovers.',
      steps: [
        {
          step_number: 1,
          title: 'Normalize punctuation for natural pacing',
          instruction:
            'Spell out acronyms phonetically when needed and use commas, em-dashes, or `<break time="0.6s" />` tags for deliberate pauses.',
        },
        {
          step_number: 2,
          title: 'Tune Stability vs. Expressiveness sliders',
          instruction:
            'Keep Stability around 45–60% for warm storytelling, or raise to 75%+ for calm, consistent product tutorials.',
        },
        {
          step_number: 3,
          title: 'Regenerate individual sentences in Studio',
          instruction:
            'Use Projects/Studio to re-roll a single mispronounced line without burning credits on the entire chapter.',
        },
      ],
      starter_prompts: [
        {
          label: 'Product Walkthrough Script',
          prompt_text:
            'Welcome to KoshAI. Let’s walk through how to find the right model, test starter prompts, and ship faster—in under sixty seconds.',
        },
        {
          label: 'Sound Effect Prompt',
          prompt_text:
            'Subtle tactile mechanical keyboard click followed by a soft warm wooden desk tap, dry studio recording, no reverb.',
        },
      ],
      best_practices: [
        'Tip: Record at least 2–3 minutes of noise-free speech before creating an Instant Voice Clone.',
        'Limitation: Higher Style Exaggeration values can introduce pronunciation artifacts on technical jargon.',
      ],
      agents: [
        {
          name: 'Multilingual v2 & Flash v2.5',
          role: 'Speech Synthesis Models',
          use_case: 'Expressive narration across 30+ languages or sub-100ms real-time voice streaming.',
        },
        {
          name: 'Conversational AI Agent',
          role: 'Realtime Voice Agent',
          use_case: 'Building low-latency phone and web voice bots with turn-taking and tool calls.',
        },
        {
          name: 'Dubbing Studio & Sound Effects',
          role: 'Localization & Foley Tools',
          use_case: 'Translating video dialogue while preserving speaker timbre and generating studio SFX.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'suno',
    name: 'Suno',
    tagline: 'Full-track AI music production generating vocals, lyrics, stems, and arrangement.',
    description:
      'Suno transforms genre prompts and custom lyrics into mastered multi-instrument tracks with vocal harmonies, structural tags like `[Chorus]` and `[Bridge]`, and audio stem separation.',
    category: 'Audio & Voice',
    pricing_model: 'Freemium',
    official_url: 'https://suno.com',
    logo_url: null,
    is_featured: false,
    upvotes_count: 67,
    created_at: '2026-01-24T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'api'],
    license: null,
    usage_guide: {
      overview:
        'Switch immediately to Custom Mode so you control exact song sections (`[Intro]`, `[Verse]`, `[Chorus]`), tempo, and vocal timbre instead of generic auto-lyrics.',
      steps: [
        {
          step_number: 1,
          title: 'Switch to Custom Mode and add structural metatags',
          instruction:
            'Wrap arrangement cues in square brackets like `[Instrumental Intro]`, `[Verse 1]`, `[Pre-Chorus]`, and `[Outro]`.',
        },
        {
          step_number: 2,
          title: 'Specify BPM, instruments, and vocal delivery',
          instruction:
            'In Style of Music, combine 3–4 crisp descriptors (e.g., "108 bpm, warm analog synth, crisp dry snare, intimate female alto").',
        },
        {
          step_number: 3,
          title: 'Extend or Replace Sections iteratively',
          instruction:
            'If the chorus hits well but the bridge drifts, use Replace Section to regenerate only bars 33–48.',
        },
      ],
      starter_prompts: [
        {
          label: 'Focus Lo-Fi Instrumental',
          prompt_text:
            'Style: 84 bpm instrumental lo-fi jazzhop, muted Rhodes electric piano, brushed acoustic drums, subtle vinyl warmth, no vocals',
        },
        {
          label: 'Indie Synth-Pop Hook',
          prompt_text:
            '[Verse]\nLate train humming past the glass\nCity lights blur super fast\n[Chorus]\nHold the signal in the static tonight',
        },
      ],
      best_practices: [
        'Tip: Keep lyric lines around 6–10 syllables per bar for natural vocal phrasing.',
        'Limitation: Commercial usage rights require an active paid plan at the time of generation.',
      ],
      agents: [
        {
          name: 'Suno v4 / v4.5',
          role: 'Full-Track Audio Model',
          use_case: 'Generating mastered songs with arrangement, instrumentation, and vocal harmonies.',
        },
        {
          name: 'Custom Mode & Personas',
          role: 'Structured Songwriter',
          use_case: 'Controlling exact `[Verse]` / `[Chorus]` lyrics, BPM, and consistent vocal timbre.',
        },
        {
          name: 'Stem Splitter & Replace Section',
          role: 'Track Editing Tools',
          use_case: 'Separating vocals from instrumentals and regenerating specific bars cleanly.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'whisper',
    name: 'OpenAI Whisper',
    tagline: 'Open-source multilingual speech recognition and translation model you can run locally.',
    description:
      'Whisper delivers near-human transcription accuracy across 99 languages—even with accents, technical vocabulary, and background noise—and runs completely offline via whisper.cpp or faster-whisper.',
    category: 'Audio & Voice',
    pricing_model: 'Open Source',
    official_url: 'https://github.com/openai/whisper',
    logo_url: null,
    is_featured: false,
    upvotes_count: 234,
    created_at: '2026-01-25T09:00:00.000Z',
    repo_url: 'https://github.com/openai/whisper',
    agent_category: null,
    framework_or_stack: 'whisper.cpp',
    stars_count: 65200,
    is_open_source: true,
    pricing_tier: 'free',
    supports_local_models: true,
    supports_mcp: false,
    interfaces: ['cli', 'api'],
    license: 'MIT',
    usage_guide: {
      overview:
        'Run `faster-whisper` or `whisper.cpp` locally with an `initial_prompt` containing domain-specific product names and acronyms to boost transcription precision without cloud uploads.',
      steps: [
        {
          step_number: 1,
          title: 'Install faster-whisper or whisper.cpp',
          instruction:
            'Install locally via `pip install faster-whisper` (CUDA/CPU) or `brew install whisper-cpp` on Apple Silicon for Metal acceleration.',
        },
        {
          step_number: 2,
          title: 'Pick large-v3-turbo for speed and accuracy',
          instruction:
            'Use `large-v3-turbo` for fast near-SOTA transcription, or `small.en` for lightweight real-time English dictation.',
        },
        {
          step_number: 3,
          title: 'Seed jargon with --initial_prompt',
          instruction:
            'Pass custom proper nouns (e.g., "Kubernetes, PostgreSQL, Mobbin, Anthropic") in `initial_prompt` so technical names spell accurately.',
        },
      ],
      starter_prompts: [
        {
          label: 'CLI Transcription with Jargon',
          prompt_text:
            'whisper interview.mp4 --model turbo --language en --output_format srt --initial_prompt "KoshAI, TypeScript, Zod, SQLite, Tailwind"',
        },
        {
          label: 'Python faster-whisper Snippet',
          prompt_text:
            'from faster_whisper import WhisperModel\nmodel = WhisperModel("large-v3-turbo", compute_type="int8")\nsegments, info = model.transcribe("audio.wav", vad_filter=True)',
        },
      ],
      best_practices: [
        'Tip: Enable `vad_filter=True` to skip silence and avoid hallucinated phrases on silent audio gaps.',
        'Limitation: Whisper does not perform speaker diarization natively—pair with PyAnnote when you need speaker labels.',
      ],
      agents: [
        {
          name: 'large-v3-turbo',
          role: 'Fast Transcription Model',
          use_case: 'High-accuracy multilingual speech-to-text at a fraction of full large-v3 latency.',
        },
        {
          name: 'small.en / base.en',
          role: 'Lightweight Local Models',
          use_case: 'Real-time CPU/laptop dictation and offline voice notes with minimal RAM usage.',
        },
        {
          name: 'Translate Task Mode',
          role: 'Speech Translation Mode',
          use_case: 'Direct transcription and translation from 99 spoken languages into English text.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'perplexity',
    name: 'Perplexity',
    tagline: 'Real-time answer engine pairing live web search with inline source citations.',
    description:
      'Perplexity replaces multi-tab web browsing by synthesizing live primary sources into concise, footnote-linked briefs, with Deep Research mode for multi-step competitive and technical audits.',
    category: 'Research & Search',
    pricing_model: 'Freemium',
    official_url: 'https://www.perplexity.ai',
    logo_url: null,
    is_featured: true,
    upvotes_count: 178,
    created_at: '2026-01-26T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'api'],
    license: null,
    usage_guide: {
      overview:
        'Constrain Focus modes (Academic, Web, or SEC/Social) and ask for comparison matrices with publication dates so you can audit every cited primary source in one click.',
      steps: [
        {
          step_number: 1,
          title: 'Select Focus or Deep Research before querying',
          instruction:
            'Use Academic focus for peer-reviewed papers or Deep Research when you want dozens of sources synthesized into an executive memo.',
        },
        {
          step_number: 2,
          title: 'Request date-bounded, tabular comparisons',
          instruction:
            'Ask for exact dates, pricing tiers, or benchmark footnotes in a table so stale blog posts are easy to spot.',
        },
        {
          step_number: 3,
          title: 'Click inline citation badges to verify primary docs',
          instruction:
            'Always open the linked primary documentation or paper directly before quoting statistics in external deliverables.',
        },
      ],
      starter_prompts: [
        {
          label: 'Technical Vendor Comparison',
          prompt_text:
            'Compare the current pricing, rate limits, SOC2 status, and SDK language support for [Tool A] vs [Tool B] as of 2026. Cite official documentation pages only.',
        },
        {
          label: 'Deep Research Market Brief',
          prompt_text:
            'Run a Deep Research brief on open-source local speech-to-text benchmarks published in the last 12 months. Include WER metrics and hardware requirements.',
        },
      ],
      best_practices: [
        'Tip: Organize ongoing research threads into Spaces with shared system instructions.',
        'Limitation: Search snippets can occasionally miss paywalled nuance—inspect primary PDFs when stakes are high.',
      ],
      agents: [
        {
          name: 'Pro Search',
          role: 'Multi-Step Search Agent',
          use_case: 'Clarifies query intent, runs follow-up searches, and synthesizes cited answers.',
        },
        {
          name: 'Deep Research',
          role: 'Autonomous Research Agent',
          use_case: 'Executes dozens of iterative searches and reads sources to write detailed market/tech briefs.',
        },
        {
          name: 'Focus Modes (Academic / Web / Finance)',
          role: 'Scoped Retrieval Filters',
          use_case: 'Restricting retrieval strictly to peer-reviewed papers, SEC filings, or developer docs.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'notebooklm',
    name: 'NotebookLM',
    tagline: 'Source-grounded research notebook turning uploaded docs into cited Q&A and Audio Overviews.',
    description:
      'Google’s NotebookLM locks every answer strictly to the PDFs, Docs, YouTube links, and web pages you upload—minimizing hallucinations and generating interactive study guides and podcasts.',
    category: 'Research & Search',
    pricing_model: 'Free',
    official_url: 'https://notebooklm.google.com',
    logo_url: null,
    is_featured: true,
    upvotes_count: 95,
    created_at: '2026-01-27T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'free',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'api'],
    license: null,
    usage_guide: {
      overview:
        'Curate 5–30 high-signal primary sources inside a single notebook, check only the relevant sources in the left rail per query, and pin high-value syntheses to Notes.',
      steps: [
        {
          step_number: 1,
          title: 'Upload trusted primary sources into a Notebook',
          instruction:
            'Add PDFs, Google Docs, slide decks, or lecture URLs—NotebookLM cites exact passages from these files only.',
        },
        {
          step_number: 2,
          title: 'Filter active sources with checkboxes',
          instruction:
            'Toggle specific files on or off in the left panel to compare two contracts or isolate one research paper without cross-talk.',
        },
        {
          step_number: 3,
          title: 'Generate custom Audio Overviews or Mind Maps',
          instruction:
            'Use Customize before generating an Audio Overview to instruct hosts to focus strictly on methodology, risks, or exam prep.',
        },
      ],
      starter_prompts: [
        {
          label: 'Cross-Document Contradiction Finder',
          prompt_text:
            'Compare all selected sources and list every point where they disagree on timeline, metrics, or root cause, citing exact source passages.',
        },
        {
          label: 'Audio Overview Custom Focus',
          prompt_text:
            'Focus exclusively on practical engineering trade-offs and deployment constraints mentioned in Chapters 3–5; skip introductory history.',
        },
      ],
      best_practices: [
        'Tip: Save strong Q&A answers via "Save to note", then convert selected notes into a new unified source.',
        'Limitation: NotebookLM will intentionally refuse answers not supported by your uploaded sources.',
      ],
      agents: [
        {
          name: 'Source-Grounded Q&A',
          role: 'Citation-Locked RAG Agent',
          use_case: 'Answering questions strictly from uploaded PDFs, Docs, and transcripts with passage links.',
        },
        {
          name: 'Audio Overview Studio',
          role: 'Two-Host Podcast Generator',
          use_case: 'Turning dense technical docs or study notes into focused audio discussions.',
        },
        {
          name: 'Mind Map & Study Guide',
          role: 'Synthesis Modes',
          use_case: 'Generating interactive topic graphs, glossaries, and briefing docs from selected sources.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'elicit',
    name: 'Elicit',
    tagline: 'Automated academic literature review and structured data extraction from scientific papers.',
    description:
      'Elicit searches over 125 million peer-reviewed papers, screens abstracts by inclusion criteria, and populates structured comparison tables with sample sizes, interventions, and outcomes.',
    category: 'Research & Search',
    pricing_model: 'Freemium',
    official_url: 'https://elicit.com',
    logo_url: null,
    is_featured: false,
    upvotes_count: 112,
    created_at: '2026-01-28T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'api'],
    license: null,
    usage_guide: {
      overview:
        'Formulate specific PICO-style research questions, upload your own full-text PDFs when available, and add custom extraction columns to build exportable CSV literature matrices.',
      steps: [
        {
          step_number: 1,
          title: 'Ask an empirical research question',
          instruction:
            'Frame queries around interventions, populations, and measurable outcomes rather than broad single-word keywords.',
        },
        {
          step_number: 2,
          title: 'Add custom extraction columns',
          instruction:
            'Add columns like "Sample Size", "Study Design", "Primary Metric", and "Key Limitation" to inspect dozens of papers at a glance.',
        },
        {
          step_number: 3,
          title: 'Upload full-text PDFs and export BibTeX/CSV',
          instruction:
            'Attach full PDFs for closed-access articles so extraction reads methods sections—not just abstracts—then export cleanly.',
        },
      ],
      starter_prompts: [
        {
          label: 'Clinical / Empirical Query',
          prompt_text:
            'What is the effect of spaced repetition intervals on long-term retention in undergraduate STEM courses? Prioritize randomized controlled trials.',
        },
        {
          label: 'Custom Extraction Column Prompt',
          prompt_text:
            'Extract exact participant count (n), control group condition, follow-up duration in weeks, and effect size reported.',
        },
      ],
      best_practices: [
        'Tip: Filter results by publication year and study type (RCT, Meta-analysis) early to keep tables clean.',
        'Limitation: Abstract-only extraction may miss subgroup caveats buried in supplementary tables.',
      ],
      agents: [
        {
          name: 'Systematic Review Agent',
          role: 'Literature Screening Agent',
          use_case: 'Searching Semantic Scholar papers, filtering by inclusion rules, and synthesizing findings.',
        },
        {
          name: 'Data Extraction Matrix',
          role: 'Structured Table Extractor',
          use_case: 'Extracting sample sizes, interventions, and metrics into exportable CSV/BibTeX columns.',
        },
        {
          name: 'Concepts & PDF Chat',
          role: 'Full-Text Analysis Mode',
          use_case: 'Checking methods sections and empirical claims directly inside uploaded full-text PDFs.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'notion-ai',
    name: 'Notion AI',
    tagline: 'Workspace-native Q&A, database property autofill, and structured document drafting.',
    description:
      'Embedded directly inside Notion docs, wikis, and databases, Notion AI answers questions across team pages, extracts action items from meeting transcripts, and populates database columns automatically.',
    category: 'Productivity',
    pricing_model: 'Paid',
    official_url: 'https://www.notion.so/product/ai',
    logo_url: null,
    is_featured: false,
    upvotes_count: 56,
    created_at: '2026-01-29T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'paid',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'api'],
    license: null,
    usage_guide: {
      overview:
        'The highest-leverage feature in Notion AI is Database Autofill—configure Summary, Tags, or Action Items properties once so every newly captured note self-organizes.',
      steps: [
        {
          step_number: 1,
          title: 'Configure AI Autofill properties in Databases',
          instruction:
            'Add an AI Summary or Custom Autofill text/select property to your Meeting Notes or Feedback Tracker database.',
        },
        {
          step_number: 2,
          title: 'Use @-mentions in Notion AI Q&A',
          instruction:
            'Open the bottom-right AI assistant and scope queries to specific teamspaces or pages for fast policy and spec lookup.',
        },
        {
          step_number: 3,
          title: 'Press Space on an empty block for inline edits',
          instruction:
            'Convert messy bullet dumps into crisp PRDs, tables, or customer-ready release notes without leaving the page.',
        },
      ],
      starter_prompts: [
        {
          label: 'Database Custom Autofill',
          prompt_text:
            'Extract 3 concise product insights and 1 urgency rating (Low/Medium/High) from the page body. Use plain bullet points.',
        },
        {
          label: 'Workspace Spec Lookup',
          prompt_text:
            'Based on our Engineering Onboarding and Deployment pages, list the exact steps and required approvals to ship a database migration.',
        },
      ],
      best_practices: [
        'Tip: Keep canonical wikis cleanly titled and archived pages marked so Q&A surfaces up-to-date answers.',
        'Limitation: Database Autofill works best on text properties under ~10,000 words per row.',
      ],
      agents: [
        {
          name: 'Workspace Q&A',
          role: 'Internal Knowledge Agent',
          use_case: 'Answering policy, roadmap, and engineering spec questions across linked Notion pages and Slack.',
        },
        {
          name: 'Database Autofill',
          role: 'Row Property Agent',
          use_case: 'Automatically populating summaries, tags, and action items on every new database entry.',
        },
        {
          name: 'AI Meeting Notes & Writer',
          role: 'Inline Document Assistant',
          use_case: 'Turning raw notes or transcripts into structured PRDs and release summaries.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'raycast-ai',
    name: 'Raycast AI',
    tagline: 'Keyboard-first launcher bringing instant AI commands, clipboard context, and custom scripts.',
    description:
      'Raycast embeds customizable AI Commands, Quick AI, and multi-model chat directly into your OS launcher—letting you rewrite selected text, explain errors, or query models via global hotkeys.',
    category: 'Productivity',
    pricing_model: 'Freemium',
    official_url: 'https://www.raycast.com/pro',
    logo_url: null,
    is_featured: false,
    upvotes_count: 143,
    created_at: '2026-01-30T09:00:00.000Z',
    repo_url: null,
    agent_category: null,
    framework_or_stack: null,
    stars_count: 0,
    is_open_source: false,
    pricing_tier: 'freemium',
    supports_local_models: false,
    supports_mcp: false,
    interfaces: ['web', 'cli'],
    license: null,
    usage_guide: {
      overview:
        'Turn repetitive clipboard workflows into 1-keystroke AI Commands using `{selection}` and `{clipboard}` placeholders so you never copy-paste into a browser tab again.',
      steps: [
        {
          step_number: 1,
          title: 'Create a custom AI Command with {selection}',
          instruction:
            'Open Create AI Command, write your reusable prompt using `{selection}` or `{clipboard}`, and assign a global alias or hotkey.',
        },
        {
          step_number: 2,
          title: 'Use Quick AI straight from the launcher bar',
          instruction:
            'Invoke Raycast, type a question, and press `Tab` to get an instant overlaid answer without breaking focus.',
        },
        {
          step_number: 3,
          title: 'Pin specialized AI Presets per task',
          instruction:
            'Configure separate presets (e.g., Code Reviewer using Claude, Fast Copywriter using GPT) with tailored system instructions.',
        },
      ],
      starter_prompts: [
        {
          label: 'Fix Grammar & Tone Command',
          prompt_text:
            'Fix spelling, grammar, and clarity in {selection} while preserving my original voice and formatting. Return only the revised text.',
        },
        {
          label: 'JSON to TypeScript Command',
          prompt_text:
            'Convert the JSON payload in {clipboard} into clean strict TypeScript interfaces with PascalCase names. Output code only.',
        },
      ],
      best_practices: [
        'Tip: End text-replacement AI Commands with "Return only the transformed text" so pasting back into your editor stays clean without extra wrapper prose.',
        'Limitation: Desktop app is currently native to macOS with Windows support rolling out separately.',
      ],
      agents: [
        {
          name: 'Quick AI',
          role: 'Launcher Instant Query',
          use_case: 'Pressing Tab inside the OS launcher for sub-second answers without opening a browser.',
        },
        {
          name: 'AI Commands',
          role: 'Hotkey Prompt Macros',
          use_case: 'Transforming `{selection}` or `{clipboard}` text in-place for code, SQL, or writing fixes.',
        },
        {
          name: 'AI Chat & Presets',
          role: 'Multi-Model Workspace',
          use_case: 'Switching between Claude, GPT, and Gemini presets with custom system instructions.',
        },
      ],
      video_tutorial_url: null,
    },
  },
  {
    slug: 'n8n',
    name: 'n8n',
    tagline: 'Fair-code visual workflow automation connecting 400+ apps with custom AI agent nodes.',
    description:
      'n8n lets engineering and ops teams visually orchestrate APIs, webhooks, vector stores, and LLM chains—deployable locally via Docker or managed in the cloud with full JavaScript/Python code nodes.',
    category: 'Productivity',
    pricing_model: 'Open Source',
    official_url: 'https://n8n.io',
    logo_url: null,
    is_featured: false,
    upvotes_count: 356,
    created_at: '2026-01-31T09:00:00.000Z',
    repo_url: 'https://github.com/n8n-io/n8n',
    agent_category: null,
    framework_or_stack: 'n8n',
    stars_count: 48500,
    is_open_source: true,
    pricing_tier: 'free',
    supports_local_models: true,
    supports_mcp: false,
    interfaces: ['web', 'api', 'cli'],
    license: 'Sustainable Use License',
    usage_guide: {
      overview:
        'Build deterministic data pipelines first (Trigger → HTTP/DB → Transform) and insert an AI Agent or Structured Output Parser node only where fuzzy classification or synthesis is needed.',
      steps: [
        {
          step_number: 1,
          title: 'Start with a Webhook or Schedule Trigger',
          instruction:
            'Anchor every workflow with an explicit trigger and pin sample test JSON so you can replay downstream nodes without re-calling live APIs.',
        },
        {
          step_number: 2,
          title: 'Enforce JSON schema on AI Agent nodes',
          instruction:
            'Attach a Structured Output Parser sub-node to your LLM chain so Slack, Linear, or Postgres nodes always receive predictable typed fields.',
        },
        {
          step_number: 3,
          title: 'Add an Error Trigger fallback workflow',
          instruction:
            'Wire a dedicated Error Workflow to alert Slack or email with the failed execution URL whenever rate limits or schema mismatches occur.',
        },
      ],
      starter_prompts: [
        {
          label: 'Local Docker Self-Host (Bash)',
          prompt_text:
            'docker run -it --rm --name n8n \\\n  -p {{PORT}}:5678 \\\n  -e N8N_HOST="{{DOMAIN}}" \\\n  -e GENERIC_TIMEZONE="{{TIMEZONE}}" \\\n  -v n8n_data:/home/node/.n8n \\\n  docker.n8n.io/n8nio/n8n',
        },
        {
          label: 'Support Ticket Triage System Prompt',
          prompt_text:
            'Classify the incoming customer message for {{PRODUCT_NAME}} into category (billing | bug | feature_request), urgency (p1 | p2 | p3), and draft a concise 2-sentence engineering summary.',
        },
      ],
      best_practices: [
        'Tip: Pin test node outputs during development to avoid burning LLM API tokens on every step.',
        'Limitation: Fair-code Sustainable Use License restricts reselling hosted n8n directly as a competing SaaS.',
      ],
      agents: [
        {
          name: 'AI Agent Node (ReAct / Tools)',
          role: 'Workflow Tool-Calling Agent',
          use_case: 'Autonomous multi-step tool execution calling HTTP APIs, Postgres, Slack, and code nodes.',
        },
        {
          name: 'Information Extractor & Parser',
          role: 'Structured JSON Node',
          use_case: 'Enforcing strict typed JSON schemas on unstructured emails, tickets, or webhooks.',
        },
        {
          name: 'Vector Store & RAG Chain',
          role: 'Retrieval Pipeline Nodes',
          use_case: 'Chunking, embedding, and querying private documents via Qdrant, Pinecone, or pgvector.',
        },
      ],
      video_tutorial_url: null,
    },
  },
];
