interface CopyStatusLineProps {
  text: string;
}

/**
 * One line standing in for copy that isn't available, e.g. "This content has
 * not been published for this dataset yet." (see `@/data/appCopy/copyStatus`).
 */
export function CopyStatusLine({ text }: CopyStatusLineProps) {
  return <p className="m-0 text-sm text-gray-500 italic">{text}</p>;
}
