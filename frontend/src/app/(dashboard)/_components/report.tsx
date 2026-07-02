"use client";

import { useId, useState } from "react";
import ReactMarkdown from "react-markdown";

interface ReportProps {
  report: string;
  title?: string;
  defaultOpen?: boolean;
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      className={`h-3.5 w-3.5 shrink-0 text-white/35 transition-transform duration-300 ${
        open ? "rotate-180" : ""
      }`}
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden
    >
      <path
        d="M2.5 4.5L6 8l3.5-3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function reportPreview(report: string): string {
  return (
    report
      .replace(/^#+\s+/gm, "")
      .replace(/\*\*/g, "")
      .trim()
      .split("\n")
      .find((line) => line.trim()) ?? ""
  );
}

const markdownComponents = {
  h1: ({ ...props }) => (
    <h3
      className="mt-4 mb-2 text-sm font-semibold text-white/80 first:mt-0"
      {...props}
    />
  ),
  h2: ({ ...props }) => (
    <h4
      className="mt-3 mb-1.5 text-sm font-semibold text-white/75 first:mt-0"
      {...props}
    />
  ),
  p: ({ ...props }) => (
    <p className="mb-2 text-sm leading-relaxed text-white/65 last:mb-0" {...props} />
  ),
  ul: ({ ...props }) => (
    <ul className="mb-2 list-disc space-y-1 pl-4 text-sm text-white/65" {...props} />
  ),
  ol: ({ ...props }) => (
    <ol className="mb-2 list-decimal space-y-1 pl-4 text-sm text-white/65" {...props} />
  ),
  li: ({ ...props }) => <li className="leading-relaxed" {...props} />,
  strong: ({ ...props }) => (
    <strong className="font-semibold text-white/80" {...props} />
  ),
};

export default function Report({
  report,
  title = "AI Report",
  defaultOpen = false,
}: ReportProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const preview = reportPreview(report);

  return (
    <div className="border-t border-white/[0.06] pt-4">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={panelId}
        className="group flex w-full cursor-pointer items-start justify-between gap-3 text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium uppercase tracking-widest text-white/40 transition group-hover:text-white/55">
              {title}
            </span>
            <Chevron open={open} />
          </div>
          {!open && preview && (
            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-white/30">
              {preview}
            </p>
          )}
        </div>
      </button>

      <div
        id={panelId}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <div className="pt-4">
            <ReactMarkdown components={markdownComponents}>{report}</ReactMarkdown>
          </div>
        </div>
      </div>
    </div>
  );
}
