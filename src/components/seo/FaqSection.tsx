import type { FaqEntry } from '@shared/seo';
import { HelpCircle } from 'lucide-react';

interface FaqSectionProps {
  heading?: string;
  faqs: FaqEntry[];
}

export function FaqSection({
  heading = 'Frequently Asked Questions',
  faqs,
}: FaqSectionProps) {
  if (faqs.length === 0) return null;

  return (
    <section
      aria-labelledby="faq-section-heading"
      className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 sm:p-8"
    >
      <div className="flex items-center gap-2">
        <HelpCircle
          className="h-4 w-4 text-[var(--ink-primary)]"
          aria-hidden="true"
        />
        <h2
          id="faq-section-heading"
          className="text-lg font-semibold tracking-tight text-[var(--ink-primary)]"
        >
          {heading}
        </h2>
      </div>

      <dl className="divide-y divide-[var(--border-subtle)]">
        {faqs.map((faq) => (
          <div key={faq.question} className="py-4 first:pt-1 last:pb-0">
            <dt className="text-sm font-semibold text-[var(--ink-primary)]">
              {faq.question}
            </dt>
            <dd className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {faq.answer}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
