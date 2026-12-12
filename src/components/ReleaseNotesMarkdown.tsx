"use client";

import ReactMarkdown from "react-markdown";

export default function ReleaseNotesMarkdown({
  markdown,
}: {
  markdown: string;
}) {
  return (
    <ReactMarkdown
      components={{
        h2: ({ children }) => (
          <h3 className="mb-3 text-sm font-semibold text-white">{children}</h3>
        ),
        p: ({ children }) => (
          <p className="mb-3 text-sm leading-6 text-zinc-300">{children}</p>
        ),
        ul: ({ children }) => (
          <ul className="space-y-3 text-sm leading-6 text-zinc-300">
            {children}
          </ul>
        ),
        li: ({ children }) => (
          <li className="ml-5 list-disc marker:text-violet-300">{children}</li>
        ),
        strong: ({ children }) => (
          <strong className="font-semibold text-zinc-100">{children}</strong>
        ),
      }}
    >
      {markdown}
    </ReactMarkdown>
  );
}
