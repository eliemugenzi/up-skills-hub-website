import { Fragment } from 'react';

/**
 * Renders admin-editable text where `**words**` are shown in bold. Only bold
 * is supported, and the text is never parsed as HTML.
 */
export function BoldText({ text }: { text: string }) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, index) =>
    index % 2 === 1 ? (
      <strong key={index} className="font-bold text-on-surface">
        {part}
      </strong>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}
