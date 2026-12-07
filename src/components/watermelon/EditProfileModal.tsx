import React, { useEffect, useState } from 'react';
import { ChevronDown, Clock, Pencil, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { sanitizeHttpUrl } from '@shared/security';
import type { ProfileData } from '@/context/WorkspaceContext';

interface EditProfileProps {
  isOpen: boolean;
  onClose: () => void;
  initialData: ProfileData;
  onSave: (data: ProfileData) => void;
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/**
 * Adapted from Watermelon UI `edit-profile`
 * (`https://registry.watermelon.sh/r/edit-profile.json`).
 * Features a live side-by-side profile card preview with spring modal transitions.
 */
export const EditProfileModal: React.FC<EditProfileProps> = ({
  isOpen,
  onClose,
  initialData,
  onSave,
}) => {
  const [formData, setFormData] = useState<ProfileData>(initialData);
  const [editingAvatar, setEditingAvatar] = useState(false);

  useEffect(() => {
    if (isOpen) {
      requestAnimationFrame(() => {
        setFormData(initialData);
        setEditingAvatar(false);
      });
    }
  }, [isOpen, initialData]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const safeAvatarUrl = sanitizeHttpUrl(formData.avatarUrl) ?? '';
    onSave({ ...formData, avatarUrl: safeAvatarUrl });
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-profile-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/35 backdrop-blur-[2px] dark:bg-black/65"
          />

          <div className="pointer-events-none relative z-10 my-auto w-full max-w-3xl">
            <motion.form
              onSubmit={handleSubmit}
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              transition={{
                type: 'spring',
                damping: 22,
                stiffness: 320,
                mass: 0.85,
              }}
              className="pointer-events-auto w-full overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] shadow-2xl"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 md:px-8">
                <div>
                  <h2
                    id="edit-profile-title"
                    className="text-base font-semibold text-[var(--ink-primary)] sm:text-lg"
                  >
                    Edit your profile
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Personalize your IndexAI workspace identity
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close profile dialog"
                  className="cursor-pointer rounded-full p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-card)] hover:text-[var(--ink-primary)]"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Body */}
              <div className="mx-2 flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] md:flex-row">
                {/* Form Section */}
                <div className="flex-1 space-y-4 p-6">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-fullname"
                      className="text-xs font-medium text-[var(--ink-secondary)]"
                    >
                      Full name
                    </label>
                    <input
                      id="profile-fullname"
                      name="fullName"
                      required
                      placeholder="Enter your name"
                      value={formData.fullName}
                      onChange={handleChange}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2 text-sm font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors outline-none focus:border-[var(--ink-primary)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-email"
                      className="text-xs font-medium text-[var(--ink-secondary)]"
                    >
                      Email
                    </label>
                    <input
                      id="profile-email"
                      name="email"
                      type="email"
                      required
                      placeholder="you@domain.com"
                      value={formData.email}
                      onChange={handleChange}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2 text-sm font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors outline-none focus:border-[var(--ink-primary)]"
                    />
                  </div>

                  <div className="flex flex-col gap-3.5 sm:flex-row">
                    <div className="flex-1 space-y-1.5">
                      <label
                        htmlFor="profile-timezone"
                        className="text-xs font-medium text-[var(--ink-secondary)]"
                      >
                        Timezone
                      </label>
                      <div className="relative">
                        <select
                          id="profile-timezone"
                          name="timezone"
                          value={formData.timezone}
                          onChange={handleChange}
                          className="w-full appearance-none truncate rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2 pr-9 text-sm font-medium text-[var(--ink-primary)] outline-none focus:border-[var(--ink-primary)]"
                        >
                          <option value="UTC-8">UTC-8 · PST</option>
                          <option value="UTC-5">UTC-5 · EST</option>
                          <option value="UTC+0">UTC+0 · GMT</option>
                          <option value="UTC+1">UTC+1 · CET</option>
                          <option value="UTC+5:30">UTC+5:30 · IST</option>
                          <option value="UTC+9">UTC+9 · JST</option>
                        </select>
                        <ChevronDown
                          size={16}
                          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[var(--ink-muted)]"
                        />
                      </div>
                    </div>

                    <div className="flex-1 space-y-1.5">
                      <label
                        htmlFor="profile-hours"
                        className="text-xs font-medium text-[var(--ink-secondary)]"
                      >
                        Working hours
                      </label>
                      <div className="relative">
                        <input
                          id="profile-hours"
                          name="workingHours"
                          placeholder="e.g. 09:00 – 18:00"
                          value={formData.workingHours}
                          onChange={handleChange}
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2 pr-9 text-sm font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none focus:border-[var(--ink-primary)]"
                        />
                        <Clock
                          size={15}
                          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[var(--ink-muted)]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-title"
                      className="text-xs font-medium text-[var(--ink-secondary)]"
                    >
                      Role / Title
                    </label>
                    <input
                      id="profile-title"
                      name="title"
                      placeholder="e.g. Software Engineer"
                      value={formData.title}
                      onChange={handleChange}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2 text-sm font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors outline-none focus:border-[var(--ink-primary)]"
                    />
                  </div>

                  {editingAvatar && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="profile-avatar"
                        className="text-xs font-medium text-[var(--ink-secondary)]"
                      >
                        Avatar Image URL (optional)
                      </label>
                      <input
                        id="profile-avatar"
                        name="avatarUrl"
                        type="url"
                        placeholder="https://..."
                        value={formData.avatarUrl}
                        onChange={handleChange}
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3.5 py-2 text-xs text-[var(--ink-primary)] transition-colors outline-none focus:border-[var(--ink-primary)]"
                      />
                    </div>
                  )}
                </div>

                {/* Divider */}
                <div className="h-px w-full border-t border-dashed border-[var(--border-subtle)] md:h-auto md:w-px md:border-t-0 md:border-l" />

                {/* Live Preview Section */}
                <div className="flex flex-1 flex-col items-center justify-center bg-[var(--surface-subtle)] p-6 text-center">
                  <span className="mb-4 text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    Live Preview
                  </span>
                  <div className="relative mb-4">
                    {sanitizeHttpUrl(formData.avatarUrl) ? (
                      <img
                        src={sanitizeHttpUrl(formData.avatarUrl) ?? undefined}
                        alt={`${formData.fullName} profile avatar`}
                        width={112}
                        height={112}
                        loading="lazy"
                        decoding="async"
                        className="h-28 w-28 rounded-full object-cover object-top ring-2 ring-[var(--border-subtle)]"
                      />
                    ) : (
                      <div className="flex h-28 w-28 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--accent-primary)] text-2xl font-semibold tracking-tight text-[var(--accent-contrast)] shadow-sm">
                        {getInitials(formData.fullName)}
                      </div>
                    )}
                    <button
                      type="button"
                      title="Edit avatar URL"
                      aria-label="Edit avatar URL"
                      onClick={() => setEditingAvatar((v) => !v)}
                      className="absolute right-0 bottom-0 cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2 text-[var(--ink-secondary)] shadow-md transition-colors hover:text-[var(--ink-primary)]"
                    >
                      <Pencil size={15} />
                    </button>
                  </div>

                  <h3 className="text-base font-semibold text-[var(--ink-primary)]">
                    {formData.fullName || 'Your Name'}
                  </h3>
                  <p className="mt-0.5 mb-3 text-xs text-[var(--ink-secondary)]">
                    {formData.title || 'Add your role'}
                  </p>
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1 text-[11px] font-medium text-[var(--ink-secondary)] shadow-2xs">
                    <Clock size={12} />
                    <span>
                      {formData.workingHours
                        ? `${formData.workingHours} (${formData.timezone})`
                        : formData.timezone}
                    </span>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="flex flex-col-reverse items-center justify-between gap-3 px-6 py-4 sm:flex-row md:px-8">
                <span className="text-xs text-[var(--ink-muted)]">
                  Last updated:{' '}
                  <span className="font-medium text-[var(--ink-secondary)]">
                    {formData.lastUpdated}
                  </span>
                </span>
                <div className="flex w-full gap-2.5 sm:w-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="tactile-press flex-1 cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-5 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-page)] sm:flex-none"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="tactile-press flex-1 cursor-pointer rounded-full bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--accent-contrast)] shadow-sm hover:opacity-90 sm:flex-none"
                  >
                    Save changes
                  </button>
                </div>
              </div>
            </motion.form>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
};
