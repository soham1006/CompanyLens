"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";

interface CopyCinButtonProps {
  cin: string;
}

export function CopyCinButton({ cin }: CopyCinButtonProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(cin);
      setCopied(true);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement("textarea");
      textarea.value = cin;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
        setCopied(true);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? `Copied CIN ${cin}` : `Copy CIN ${cin}`}
      className="inline-flex min-h-[28px] items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
    >
      <span className="tracking-tight select-all">{cin}</span>
      {copied ? (
        <Check aria-hidden="true" className="h-3.5 w-3.5 text-emerald-700" />
      ) : (
        <Copy aria-hidden="true" className="h-3 w-3 text-slate-400" />
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? "CIN copied to clipboard" : ""}
      </span>
    </button>
  );
}
