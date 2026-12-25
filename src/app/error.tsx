"use client";
import { Button, ButtonLink, Message } from "@/components/ui";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <Message title="This page stopped working"><p>Your saved conversations are still in this browser.</p><div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}><Button onClick={reset}>Try again</Button><ButtonLink kind="secondary" href="/scenarios">Go to conversations</ButtonLink></div></Message>;
}
