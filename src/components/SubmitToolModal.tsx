import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isSafeHttpUrl } from '@shared/security';
import {
  AGENT_CATEGORIES,
  PRICING_MODELS,
  TOOL_CATEGORIES,
  type AgentCategory,
  type CreateToolPayload,
  type PricingModel,
  type ToolCategory,
  type ToolWithGuide,
} from '@shared/types';
import { createTool, submitCommunityTool } from '@/api/client';
import {
  DeveloperMetaFieldsInput,
  type DeveloperMetaDraft,
} from '@/components/DeveloperMetaFieldsInput';
import {
  DEFAULT_KOSHAI_DISCLOSURE_ITEMS,
  type AddNewEntityKind,
} from '@/components/watermelon/create-new-disclosure';
import {
  InlineAction,
  type InlineActionStatus,
} from '@/components/watermelon/inline-action';

interface SubmitToolModalProps {
  isOpen: boolean;
  isAdmin: boolean;
  initialPreset?: AddNewEntityKind | null;
  onClose: () => void;
  onSuccess: (created: ToolWithGuide) => void;
}

interface StepDraft {
  title: string;
  instruction: string;
}

interface PromptDraft {
  label: string;
  prompt_text: string;
}

interface AgentDraft {
  name: string;
  role: string;
  use_case: string;
}

const PRESET_CONFIGS: Record<
  AddNewEntityKind,
  {
    label: string;
    category: ToolCategory;
    pricingModel: PricingModel;
    entryType: 'tool' | 'agent';
    agentCategory: AgentCategory | null;
    repoLabel: string;
    stackPlaceholder: string;
    devMeta: DeveloperMetaDraft;
  }
> = {
  agent: {
    label: 'AI Agent',
    category: 'Coding & Dev',
    pricingModel: 'Open Source',
    entryType: 'agent',
    agentCategory: 'Coding',
    repoLabel: 'GitHub Repo URL (optional)',
    stackPlaceholder: 'e.g., Python · LangGraph · MCP',
    devMeta: {
      isOpenSource: true,
      pricingTier: 'byok',
      supportsLocalModels: true,
      supportsMcp: true,
      interfaces: ['cli', 'api'],
      license: 'MIT',
    },
  },
  llm: {
    label: 'LLM / Model',
    category: 'LLMs & Chat',
    pricingModel: 'Freemium',
    entryType: 'tool',
    agentCategory: null,
    repoLabel: 'Weights / Model Repo URL (optional)',
    stackPlaceholder: 'e.g., GGUF · vLLM · Ollama · 128K Context',
    devMeta: {
      isOpenSource: false,
      pricingTier: 'freemium',
      supportsLocalModels: true,
      supportsMcp: false,
      interfaces: ['web', 'api'],
      license: '',
    },
  },
  chatbot: {
    label: 'Chatbot / Assistant',
    category: 'Research & Search',
    pricingModel: 'Freemium',
    entryType: 'tool',
    agentCategory: null,
    repoLabel: 'GitHub Repo URL (optional)',
    stackPlaceholder: 'e.g., Web Workspace · RAG · Copilot',
    devMeta: {
      isOpenSource: false,
      pricingTier: 'freemium',
      supportsLocalModels: false,
      supportsMcp: false,
      interfaces: ['web'],
      license: 'Proprietary',
    },
  },
  workflow: {
    label: 'Workflow / MCP Tool',
    category: 'Productivity',
    pricingModel: 'Open Source',
    entryType: 'tool',
    agentCategory: null,
    repoLabel: 'MCP Server / Repo URL (optional)',
    stackPlaceholder: 'e.g., MCP Server · TypeScript · CLI',
    devMeta: {
      isOpenSource: true,
      pricingTier: 'byok',
      supportsLocalModels: false,
      supportsMcp: true,
      interfaces: ['cli', 'ide', 'web'],
      license: 'MIT',
    },
  },
};

export function SubmitToolModal({
  isOpen,
  isAdmin,
  initialPreset = null,
  onClose,
  onSuccess,
}: SubmitToolModalProps) {
  const [entityKind, setEntityKind] = useState<AddNewEntityKind>(
    initialPreset ?? 'chatbot',
  );
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ToolCategory>('LLMs & Chat');
  const [agentCategory, setAgentCategory] = useState<AgentCategory>('Coding');
  const [pricingModel, setPricingModel] = useState<PricingModel>('Freemium');
  const [officialUrl, setOfficialUrl] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [frameworkOrStack, setFrameworkOrStack] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [overview, setOverview] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [devMeta, setDevMeta] = useState<DeveloperMetaDraft>({
    isOpenSource: false,
    pricingTier: 'freemium',
    supportsLocalModels: false,
    supportsMcp: false,
    interfaces: ['web'],
    license: '',
  });

  const [steps, setSteps] = useState<StepDraft[]>([
    { title: '', instruction: '' },
    { title: '', instruction: '' },
  ]);
  const [prompts, setPrompts] = useState<PromptDraft[]>([
    { label: '', prompt_text: '' },
  ]);
  const [agents, setAgents] = useState<AgentDraft[]>([
    { name: '', role: '', use_case: '' },
  ]);
  const [bestPracticesText, setBestPracticesText] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<InlineActionStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const applyPreset = (kind: AddNewEntityKind) => {
    const cfg = PRESET_CONFIGS[kind];
    setEntityKind(kind);
    setCategory(cfg.category);
    setPricingModel(cfg.pricingModel);
    if (cfg.agentCategory) {
      setAgentCategory(cfg.agentCategory);
    }
    setDevMeta({
      ...cfg.devMeta,
      interfaces: [...cfg.devMeta.interfaces],
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    if (initialPreset) {
      applyPreset(initialPreset);
    }
    setSubmitStatus('idle');
    setError(null);
  }, [isOpen, initialPreset]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        setError(null);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, submitting]);

  if (!isOpen) return null;

  const resetForm = () => {
    setEntityKind(initialPreset ?? 'chatbot');
    setName('');
    setTagline('');
    setDescription('');
    setCategory('LLMs & Chat');
    setAgentCategory('Coding');
    setPricingModel('Freemium');
    setOfficialUrl('');
    setRepoUrl('');
    setFrameworkOrStack('');
    setLogoUrl('');
    setOverview('');
    setVideoUrl('');
    setDevMeta({
      isOpenSource: false,
      pricingTier: 'freemium',
      supportsLocalModels: false,
      supportsMcp: false,
      interfaces: ['web'],
      license: '',
    });
    setSteps([
      { title: '', instruction: '' },
      { title: '', instruction: '' },
    ]);
    setPrompts([{ label: '', prompt_text: '' }]);
    setAgents([{ name: '', role: '', use_case: '' }]);
    setBestPracticesText('');
    setSubmitStatus('idle');
    setError(null);
  };

  const handleClose = () => {
    if (submitting) return;
    setError(null);
    onClose();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Please enter a tool name (at least 2 characters).');
      return;
    }

    if (!isSafeHttpUrl(officialUrl)) {
      setError('Official URL must start with https:// or http://.');
      return;
    }

    if (tagline.trim().length < 10) {
      setError('Tagline must be at least 10 characters.');
      return;
    }

    if (description.trim().length < 20) {
      setError('Detailed description must be at least 20 characters.');
      return;
    }

    if (overview.trim().length < 10) {
      setError('Workflow overview must be at least 10 characters.');
      return;
    }

    const validSteps = steps
      .map((s) => ({
        title: s.title.trim(),
        instruction: s.instruction.trim(),
      }))
      .filter((s) => s.title.length > 0 && s.instruction.length > 0);

    if (validSteps.length === 0) {
      setError('Please include at least one complete usage step (both title and instruction).');
      return;
    }

    const validPrompts = prompts
      .map((p) => ({
        label: p.label.trim(),
        prompt_text: p.prompt_text.trim(),
      }))
      .filter((p) => p.label.length > 0 && p.prompt_text.length > 0);

    const validAgents = agents
      .map((a) => ({
        name: a.name.trim(),
        role: a.role.trim(),
        use_case: a.use_case.trim(),
      }))
      .filter(
        (a) => a.name.length > 0 && a.role.length > 0 && a.use_case.length > 0,
      );

    const practices = bestPracticesText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length >= 3);

    if (repoUrl.trim() && !isSafeHttpUrl(repoUrl)) {
      setError('Repository URL must start with https:// or http://.');
      setSubmitStatus('error');
      return;
    }
    if (logoUrl.trim() && !isSafeHttpUrl(logoUrl)) {
      setError('Logo URL must start with https:// or http://.');
      setSubmitStatus('error');
      return;
    }
    if (videoUrl.trim() && !isSafeHttpUrl(videoUrl)) {
      setError('Video tutorial URL must start with https:// or http://.');
      setSubmitStatus('error');
      return;
    }

    const activePreset = PRESET_CONFIGS[entityKind];
    const payload: CreateToolPayload = {
      name: name.trim(),
      tagline: tagline.trim(),
      description: description.trim(),
      category,
      pricing_model: pricingModel,
      official_url: officialUrl.trim(),
      logo_url: logoUrl.trim() || null,
      entry_type: activePreset.entryType,
      repo_url: repoUrl.trim() || null,
      agent_category: activePreset.entryType === 'agent' ? agentCategory : null,
      framework_or_stack: frameworkOrStack.trim() || null,
      is_open_source: devMeta.isOpenSource,
      pricing_tier: devMeta.pricingTier,
      supports_local_models: devMeta.supportsLocalModels,
      supports_mcp: devMeta.supportsMcp,
      interfaces: devMeta.interfaces,
      license: devMeta.license.trim() || null,
      usage_guide: {
        overview: overview.trim(),
        steps: validSteps.map((step, index) => ({
          step_number: index + 1,
          title: step.title,
          instruction: step.instruction,
        })),
        starter_prompts: validPrompts,
        best_practices: practices,
        agents: validAgents,
        video_tutorial_url: videoUrl.trim() || null,
      },
    };

    try {
      setSubmitting(true);
      setSubmitStatus('loading');
      const created = isAdmin
        ? await createTool(payload)
        : await submitCommunityTool(payload);
      setSubmitStatus('success');
      window.setTimeout(() => {
        resetForm();
        onSuccess(created);
      }, 650);
    } catch (err) {
      setSubmitStatus('error');
      setError(
        err instanceof Error ? err.message : 'Unable to submit AI tool.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onClick={handleClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-tool-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_24px_60px_-15px_rgba(15,23,42,0.28)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F8FAFC] px-6 py-4">
          <div>
            <h2
              id="submit-tool-title"
              className="text-base font-semibold tracking-tight text-[#0F172A]"
            >
              Submit an AI Tool & Usage Guide
            </h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              Add a real-world tool with structured workflow steps and starter prompts.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F9FAFB] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 space-y-6">

          {/* Entity Type Selector (pre-populated via Add New disclosure) */}
          <div className="space-y-2 rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5">
            <span className="block text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
              Entry Type Preset
            </span>
            <div className="flex flex-wrap gap-1.5">
              {DEFAULT_KOSHAI_DISCLOSURE_ITEMS.map((item) => {
                const kind = item.id as AddNewEntityKind;
                const active = entityKind === kind;
                return (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={active}
                    onClick={() => applyPreset(kind)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#0F172A] bg-[#0F172A] text-white'
                        : 'border-[#E5E7EB] bg-white text-[#475569] hover:border-[#94A3B8] hover:text-[#0F172A]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tool Identity */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              1. {PRESET_CONFIGS[entityKind].label} Metadata
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                  Tool Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Windsurf"
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                  Official URL *
                </label>
                <input
                  type="url"
                  required
                  value={officialUrl}
                  onChange={(e) => setOfficialUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                  Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ToolCategory)}
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                >
                  {TOOL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                  Pricing Model *
                </label>
                <select
                  value={pricingModel}
                  onChange={(e) =>
                    setPricingModel(e.target.value as PricingModel)
                  }
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                >
                  {PRICING_MODELS.map((model) => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                One-Sentence Tagline *
              </label>
              <input
                type="text"
                required
                minLength={10}
                maxLength={180}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Crisp 1-sentence summary shown on directory cards..."
                className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                Detailed Description *
              </label>
              <textarea
                required
                minLength={20}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What makes this tool effective and who is it built for?"
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                  Logo URL (optional)
                </label>
                <input
                  type="url"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="Leave blank for clean monogram"
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                  Video Tutorial URL (optional)
                </label>
                <input
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://youtube.com/..."
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {entityKind !== 'chatbot' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {entityKind === 'agent' && (
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                      Agent Category *
                    </label>
                    <select
                      value={agentCategory}
                      onChange={(e) =>
                        setAgentCategory(e.target.value as AgentCategory)
                      }
                      className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                    >
                      {AGENT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                    {PRESET_CONFIGS[entityKind].repoLabel}
                  </label>
                  <input
                    type="url"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    placeholder="https://github.com/org/repo"
                    className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                    Framework / Stack (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={frameworkOrStack}
                    onChange={(e) => setFrameworkOrStack(e.target.value)}
                    placeholder={PRESET_CONFIGS[entityKind].stackPlaceholder}
                    className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            <DeveloperMetaFieldsInput
              value={devMeta}
              onChange={setDevMeta}
              variant="light"
            />
          </div>

          {/* Usage Guide */}
          <div className="space-y-4 border-t border-[#E5E7EB] pt-6">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              2. How to Use Guide
            </h3>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                Workflow Overview *
              </label>
              <textarea
                required
                minLength={10}
                rows={2}
                value={overview}
                onChange={(e) => setOverview(e.target.value)}
                placeholder="Core mental model for getting high-quality results..."
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Steps Builder */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#0F172A]">
                  Step-by-Step Instructions *
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setSteps((prev) => [...prev, { title: '', instruction: '' }])
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0F172A] hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Step
                </button>
              </div>

              {steps.map((step, index) => (
                <div
                  key={index}
                  className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#475569]">
                      Step {index + 1}
                    </span>
                    {steps.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSteps((prev) =>
                            prev.filter((_, itemIdx) => itemIdx !== index),
                          )
                        }
                        aria-label={`Remove step ${index + 1}`}
                        className="rounded-md p-1 text-[#64748B] hover:bg-white hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={step.title}
                    onChange={(e) =>
                      setSteps((prev) =>
                        prev.map((item, itemIdx) =>
                          itemIdx === index
                            ? { ...item, title: e.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder="Step title (e.g., Configure workspace context)"
                    className="h-9 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    value={step.instruction}
                    onChange={(e) =>
                      setSteps((prev) =>
                        prev.map((item, itemIdx) =>
                          itemIdx === index
                            ? { ...item, instruction: e.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder="Exact actionable instruction..."
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white p-2.5 text-sm text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                  />
                </div>
              ))}
            </div>

            {/* Starter Prompts Builder */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#0F172A]">
                  Starter Prompts (optional)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setPrompts((prev) => [
                      ...prev,
                      { label: '', prompt_text: '' },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0F172A] hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Prompt
                </button>
              </div>

              {prompts.map((prompt, index) => (
                <div
                  key={index}
                  className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={prompt.label}
                      onChange={(e) =>
                        setPrompts((prev) =>
                          prev.map((item, itemIdx) =>
                            itemIdx === index
                              ? { ...item, label: e.target.value }
                              : item,
                          ),
                        )
                      }
                      placeholder="Prompt label (e.g., Code Review)"
                      className="h-9 flex-1 rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                    />
                    {prompts.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPrompts((prev) =>
                            prev.filter((_, itemIdx) => itemIdx !== index),
                          )
                        }
                        aria-label={`Remove prompt ${index + 1}`}
                        className="rounded-md p-1.5 text-[#64748B] hover:bg-white hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    value={prompt.prompt_text}
                    onChange={(e) =>
                      setPrompts((prev) =>
                        prev.map((item, itemIdx) =>
                          itemIdx === index
                            ? { ...item, prompt_text: e.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder="Copy-ready starter prompt text..."
                    className="font-mono-code w-full rounded-lg border border-[#E5E7EB] bg-white p-2.5 text-xs text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                  />
                </div>
              ))}
            </div>

            {/* Agents & Models Builder */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#0F172A]">
                  Models, Agents &amp; Modes (optional)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setAgents((prev) => [
                      ...prev,
                      { name: '', role: '', use_case: '' },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0F172A] hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Agent / Model
                </button>
              </div>

              {agents.map((agent, index) => (
                <div
                  key={index}
                  className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 space-y-2.5"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={agent.name}
                      onChange={(e) =>
                        setAgents((prev) =>
                          prev.map((item, itemIdx) =>
                            itemIdx === index
                              ? { ...item, name: e.target.value }
                              : item,
                          ),
                        )
                      }
                      placeholder="Agent/Model name (e.g., Sonnet 4)"
                      className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={agent.role}
                        onChange={(e) =>
                          setAgents((prev) =>
                            prev.map((item, itemIdx) =>
                              itemIdx === index
                                ? { ...item, role: e.target.value }
                                : item,
                            ),
                          )
                        }
                        placeholder="Role (e.g., Coding Agent)"
                        className="h-9 flex-1 rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                      />
                      {agents.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setAgents((prev) =>
                              prev.filter((_, itemIdx) => itemIdx !== index),
                            )
                          }
                          aria-label={`Remove agent ${index + 1}`}
                          className="rounded-md p-1.5 text-[#64748B] hover:bg-white hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={agent.use_case}
                    onChange={(e) =>
                      setAgents((prev) =>
                        prev.map((item, itemIdx) =>
                          itemIdx === index
                            ? { ...item, use_case: e.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder="What this agent/model is best used for..."
                    className="h-9 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
                  />
                </div>
              ))}
            </div>

            {/* Best Practices */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">
                Best Practices & Limitations (one per line)
              </label>
              <textarea
                rows={3}
                value={bestPracticesText}
                onChange={(e) => setBestPracticesText(e.target.value)}
                placeholder={
                  'Tip: Provide concrete input/output examples.\nLimitation: Always verify generated references.'
                }
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
          </div>

          {/* Footer (pinned below scroll body so errors & submit stay visible) */}
          <div className="shrink-0 space-y-3 border-t border-[#E5E7EB] bg-white px-6 py-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
              >
                {error}
              </div>
            )}
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleClose}
                disabled={submitting}
                className="tactile-press cursor-pointer rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#475569] hover:bg-[#F9FAFB] hover:text-[#0F172A]"
              >
                Cancel
              </button>
              <InlineAction
                type="submit"
                variant="button"
                theme="light"
                status={submitStatus}
                disabled={submitting}
                icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                actionText={isAdmin ? 'Publish Entry & Guide' : 'Submit for Review'}
                successText={isAdmin ? 'Published!' : 'Submitted!'}
              />
            </div>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
