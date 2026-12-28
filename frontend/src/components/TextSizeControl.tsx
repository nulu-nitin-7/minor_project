import React, { useState } from 'react';
import { TEXT_SIZES, TEXT_SIZE_LABEL, getTextSize, saveTextSize } from '../lib/textSize';
import type { TextSize } from '../lib/textSize';

/** One button that steps through three reading sizes. Shows the current size. */
const TextSizeControl: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [size, setSize] = useState<TextSize>(getTextSize);
  const next = TEXT_SIZES[(TEXT_SIZES.indexOf(size) + 1) % TEXT_SIZES.length]!;
  const glyph = size === 'standard' ? 'A' : size === 'large' ? 'A+' : 'A++';

  return (
    <button
      type="button"
      onClick={() => {
        saveTextSize(next);
        setSize(next);
      }}
      className={`pressable grid h-11 min-w-11 cursor-pointer place-items-center rounded-full px-2 text-base font-semibold text-ink-soft hover:bg-primary-soft hover:text-ink ${className}`}
      aria-label={`Text size: ${TEXT_SIZE_LABEL[size]}. Press to change to ${TEXT_SIZE_LABEL[next]}.`}
      title={`Text size: ${TEXT_SIZE_LABEL[size]} (press for ${TEXT_SIZE_LABEL[next]})`}
    >
      <span aria-hidden="true">{glyph}</span>
    </button>
  );
};

export default TextSizeControl;
