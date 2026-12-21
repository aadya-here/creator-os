"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useT } from "../ui";

// AI Connect reads window (the AI Wallet extension), so the chat only loads in the browser, on first open
const Chat = dynamic(() => import("./assistant-chat"), { ssr: false });

/** "Ask AI" in the creator demo: answers about the sample data, on the visitor's own AI account. */
export function DemoAssistant() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => { setLoaded(true); setOpen((o) => !o); }}
        aria-expanded={open}
        className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-4 z-20 flex min-h-12 items-center gap-2 rounded-full border border-line bg-paper px-4 font-bold text-ink shadow-lg lg:right-6 lg:bottom-6 lg:left-auto"
      >
        <svg viewBox="0 0 24 24" className="size-5 text-marigold" fill="currentColor" aria-hidden>
          <path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9zM19 14l.9 2.6 2.6.9-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9z" />
        </svg>
        {t.demo.assistant.open}
      </button>
      {loaded && <Chat open={open} onOpenChange={setOpen} />}
    </>
  );
}
