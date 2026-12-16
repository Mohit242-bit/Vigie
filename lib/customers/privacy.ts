// Company-level data only: strip anything that identifies a person (roadmap §8.3, §16.2).
export function stripPII(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email removed]")
    .replace(/\+?\d[\d\s().-]{7,}\d/g, "[phone removed]")
    .replace(/(^|\s)@\w{2,}/g, "$1[handle removed]")
    .split("\n")
    .filter((l) => {
      const m = /\b(contact|email|reach out to|ping|dm|apply to|send (your )?(cv|resume) to)\b/i.exec(l);
      return !(m && /\b[A-Z][a-z]+ [A-Z][a-z]+\b/.test(l.slice(m.index + m[0].length))); // keyword followed by a "First Last" name
    })
    .join("\n")
    .slice(0, 2000);
}
