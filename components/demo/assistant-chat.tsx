"use client";

import "@tensorpass/aiconnect-react/styles.css";
import "./assistant.css";
import { AiConnect } from "@tensorpass/aiconnect";
import { AiChatPopup, AiConnectProvider } from "@tensorpass/aiconnect-react";
import { ASSISTANT_SYSTEM } from "@/lib/demo/system";
import { useT } from "../ui";

// One client per page. The site key is public: it only names this site to TensorPass (free answers, sign-in).
const client = new AiConnect({ siteKey: process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY || undefined });

export default function AssistantChat({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useT();
  const a = t.demo.assistant;
  return (
    <AiConnectProvider client={client} locale="en">
      <AiChatPopup
        open={open}
        onOpenChange={(o) => onOpenChange(o)}
        hideLauncher
        system={ASSISTANT_SYSTEM}
        mcp="/api/mcp/demo"
        title={a.title}
        intro={a.intro}
        placeholder={a.placeholder}
        suggestions={a.suggestions}
        toolLabels={a.tools}
      />
    </AiConnectProvider>
  );
}
