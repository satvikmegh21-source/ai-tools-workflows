import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isSafeHttpUrl } from '@shared/security';
import {
  PRICING_MODELS,
  TOOL_CATEGORIES,
  type CreateToolPayload,
  type PricingModel,
  type ToolCategory,
  type ToolWithGuide,
} from '@shared/types';
import { createTool, submitCommunityTool } from '@/api/client';
import { ShimmerButton } from '@/components/watermelon/ShimmerButton';

interface SubmitToolModalProps {
  isOpen: boolean;
  isAdmin: boolean;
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

export function SubmitToolModal({
  isOpen,
  isAdmin,
  onClose,
  onSuccess,
}: SubmitToolModalProps) {
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ToolCategory>('LLMs & Chat');
  const [pricingModel, setPricingModel] = useState<PricingModel>('Freemium');
  const [officialUrl, setOfficialUrl] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [overview, setOverview] = useState('');
  const [videoUrl, setVideoUrl] = useState('');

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
  const [error, setError] = useState<string | null>(null);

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
    setName('');
    setTagline('');
    setDescription('');
    setCategory('LLMs & Chat');
    setPricingModel('Freemium');
    setOfficialUrl('');
    setLogoUrl('');
    setOverview('');
    setVideoUrl('');
    setSteps([
      { title: '', instruction: '' },
      { title: '', instruction: '' },
    ]);
    setPrompts([{ label: '', prompt_text: '' }]);
    setAgents([{ name: '', role: '', use_case: '' }]);
    setBestPracticesText('');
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

    if (logoUrl.trim() && !isSafeHttpUrl(logoUrl)) {
      setError('Logo URL must start with https:// or http://.');
      return;
    }
    if (videoUrl.trim() && !isSafeHttpUrl(videoUrl)) {
      setError('Video tutorial URL must start with https:// or http://.');
      return;
    }

    const payload: CreateToolPayload = {
      name: name.trim(),
      tagline: tagline.trim(),
      description: description.trim(),
      category,
      pricing_model: pricingModel,
      official_url: officialUrl.trim(),
      logo_url: logoUrl.trim() || null,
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
      const created = isAdmin
        ? await createTool(payload)
        : await submitCommunityTool(payload);
      resetForm();
      onSuccess(created);
    } catch (err) {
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

          {/* Tool Identity */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              1. Tool Metadata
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
                className="tactile-press rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#475569] hover:bg-[#F9FAFB] hover:text-[#0F172A]"
              >
                Cancel
              </button>
              <ShimmerButton
                type="submit"
                disabled={submitting}
                className="cursor-pointer px-4 py-2 text-sm disabled:opacity-60"
              >
                {submitting
                  ? isAdmin
                    ? 'Publishing...'
                    : 'Submitting...'
                  : isAdmin
                    ? 'Publish Tool & Guide'
                    : 'Submit for Review'}
              </ShimmerButton>
            </div>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
