import type { CSSProperties } from "react";
import { splitGlobalNodeText } from "@/lib/global-nodes";

export function GlobalNodeCopy({
  text,
  className,
  style,
}: {
  text: string;
  className?: string;
  style?: CSSProperties;
}) {
  const { paragraphs, items } = splitGlobalNodeText(text);
  return (
    <div className={className} style={style}>
      {paragraphs.map((paragraph) => (
        <p key={paragraph} className="leading-7">
          {paragraph}
        </p>
      ))}
      {items.length > 0 ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 leading-7">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
