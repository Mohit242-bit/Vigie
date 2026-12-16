// The three signals on the hero's sea, one per lens. Plain data (no three.js) so the page can render their labels before the
// 3D code loads. Positions are world metres: x to the right, y up, -z ahead of the viewer.
export const SIGNALS = [
  { id: "rival", kind: "Rival", text: "Brightloom raised Pro to $25", meta: "Quoted word for word", color: "#e2603e", pos: [3.2, 0.7, -16] },
  { id: "event", kind: "Event", text: "An online hackathon fits your hours", meta: "Go · Maybe · Skip", color: "#3fae7a", pos: [41, 0.7, -95] },
  { id: "customer", kind: "Customer", text: "A hiring post matches your customer", meta: "Matching sentence quoted", color: "#5a92dc", pos: [-3.7, 0.7, -24] },
] as const;

export type SignalId = (typeof SIGNALS)[number]["id"];
