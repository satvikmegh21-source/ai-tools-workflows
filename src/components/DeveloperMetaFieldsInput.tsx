import {
  PRICING_TIERS,
  TOOL_INTERFACES,
  type PricingTier,
  type ToolInterface,
} from '@shared/types';
import {
  formatInterfaceLabel,
  formatPricingTierLabel,
} from '@shared/developerMeta';

export interface DeveloperMetaDraft {
  isOpenSource: boolean;
  pricingTier: PricingTier;
  supportsLocalModels: boolean;
  supportsMcp: boolean;
  interfaces: ToolInterface[];
  license: string;
}

interface DeveloperMetaFieldsInputProps {
  value: DeveloperMetaDraft;
  onChange: (next: DeveloperMetaDraft) => void;
  variant?: 'theme' | 'light';
}

export function DeveloperMetaFieldsInput({
  value,
  onChange,
  variant = 'theme',
}: DeveloperMetaFieldsInputProps) {
  const inputClass =
    variant === 'light'
      ? 'h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none'
      : 'h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 text-sm';

  const labelClass =
    variant === 'light'
      ? 'mb-1.5 block text-xs font-medium text-[#0F172A]'
      : 'mb-1 block text-xs font-medium';

  const toggleInterface = (iface: ToolInterface) => {
    const exists = value.interfaces.includes(iface);
    if (exists && value.interfaces.length === 1) {
      return; // Keep at least 1 interface selected
    }
    const nextIfaces = exists
      ? value.interfaces.filter((item) => item !== iface)
      : [...value.interfaces, iface];
    onChange({ ...value, interfaces: nextIfaces });
  };

  return (
    <div className="space-y-3 rounded-xl border border-[var(--border-subtle)]/80 bg-[var(--surface-subtle)]/40 p-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelClass}>Developer Pricing Tier</label>
          <select
            value={value.pricingTier}
            onChange={(e) =>
              onChange({
                ...value,
                pricingTier: e.target.value as PricingTier,
              })
            }
            className={inputClass}
          >
            {PRICING_TIERS.map((tier) => (
              <option key={tier} value={tier}>
                {formatPricingTierLabel(tier)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClass}>License (optional)</label>
          <input
            type="text"
            maxLength={60}
            value={value.license}
            onChange={(e) => onChange({ ...value, license: e.target.value })}
            placeholder="MIT, Apache-2.0, Proprietary..."
            className={inputClass}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-4 pt-0.5 text-xs font-medium">
        <label className="flex cursor-pointer items-center gap-1.5">
          <input
            type="checkbox"
            checked={value.isOpenSource}
            onChange={(e) =>
              onChange({ ...value, isOpenSource: e.target.checked })
            }
          />
          <span>Open Source</span>
        </label>

        <label className="flex cursor-pointer items-center gap-1.5">
          <input
            type="checkbox"
            checked={value.supportsLocalModels}
            onChange={(e) =>
              onChange({ ...value, supportsLocalModels: e.target.checked })
            }
          />
          <span>Local / Ollama Support</span>
        </label>

        <label className="flex cursor-pointer items-center gap-1.5">
          <input
            type="checkbox"
            checked={value.supportsMcp}
            onChange={(e) =>
              onChange({ ...value, supportsMcp: e.target.checked })
            }
          />
          <span>MCP Support</span>
        </label>
      </div>

      <div>
        <span className={labelClass}>Supported Interfaces</span>
        <div className="flex flex-wrap gap-1.5">
          {TOOL_INTERFACES.map((iface) => {
            const active = value.interfaces.includes(iface);
            return (
              <button
                key={iface}
                type="button"
                aria-pressed={active}
                onClick={() => toggleInterface(iface)}
                className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)]'
                }`}
              >
                {formatInterfaceLabel(iface)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
