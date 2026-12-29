import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';

export interface InlineDisclosureProps {
  label?: string;
  openLabel?: string;
  tone?: 'teal' | 'navy' | 'amber' | 'neutral';
  defaultOpen?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Compact inline disclosure control used across Tool 1 and Tool 2 to keep
 * detailed guidance, examples, and "How to answer?" explanations collapsed
 * by default while preserving 100% of the original text verbatim.
 */
export const InlineDisclosure: React.FC<InlineDisclosureProps> = ({
  label = 'How to answer?',
  openLabel,
  tone = 'neutral',
  defaultOpen = false,
  className = '',
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className={`inline-disc inline-disc--${tone} ${open ? 'is-open' : ''} ${className}`.trim()}>
      <button
        type="button"
        className="inline-disc-trigger"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <ChevronRight size={12} className="inline-disc-chevron" />
        <span>{open && openLabel ? openLabel : label}</span>
      </button>
      <div className="inline-disc-panel" aria-hidden={!open}>
        <div className="inline-disc-inner">
          <div className="inline-disc-content">{children}</div>
        </div>
      </div>
    </div>
  );
};
