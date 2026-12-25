// The approved Horizon mark. Frozen on 25 December 2026: do not redraw or add variants.
// Every curve is a geodesic of the Poincaré disc leaving one point on the rim.
export const HORIZON = "M19.798 4.594A30 30 0 0 0 6.019 47A33.318 33.318 0 0 0 19.798 4.594zM19.798 4.594A56.422 56.422 0 0 1 16.102 57.441A30 30 0 0 0 43.238 59.816A1718.699 1718.699 0 0 0 19.798 4.594zM19.798 4.594A111.962 111.962 0 0 0 56.271 49.634A30 30 0 0 0 19.798 4.594z";
// The same mark with wider cuts, for 32 pixels and below.
export const HORIZON_SMALL = "M20.762 4.184A30 30 0 0 0 3.809 42.261A28.971 28.971 0 0 0 20.762 4.184zM20.762 4.184A61.509 61.509 0 0 1 17 57.981A30 30 0 0 0 42.261 60.191A1718.699 1718.699 0 0 0 20.762 4.184zM20.762 4.184A78.153 78.153 0 0 0 58.964 45.151A30 30 0 0 0 20.762 4.184z";

/** Decorative: the name always sits beside it as text. */
export function HorizonMark({ className }: { className?: string }) {
  return <svg className={className} viewBox="2 2 60 60" fill="currentColor" aria-hidden="true" focusable="false"><path d={HORIZON_SMALL} /></svg>;
}
