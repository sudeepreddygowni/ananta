import { ButtonLink, Message } from "@/components/ui";
export default function NotFound() { return <Message title="This page doesn't exist"><p>The address may be mistyped, or the page has moved.</p><ButtonLink href="/">Go to the start</ButtonLink></Message>; }
