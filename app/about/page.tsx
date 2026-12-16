import { Card, H1 } from "@/components/ui/bits";

export default function About() {
  return (
    <div className="max-w-2xl space-y-4 text-sm leading-relaxed">
      <H1 sub="One weekly scan for a founder: rivals, opportunities, customers.">About Vigie</H1>
      <Card><h2 className="font-medium">What it does</h2><p className="mt-1">Vigie reads public pages and listings, drops the noise, and shows you only what needs a decision. Each item comes with proof you can check: the exact quote from the page, a link to the archived version, and a list of what would prove each explanation wrong.</p></Card>
      <Card><h2 className="font-medium">Where you decide</h2><p className="mt-1">You choose whether to act, watch or ignore a rival change, and how sure you are. You choose which events are worth your hours. You choose which companies fit. Vigie never sends, posts or contacts anyone for you.</p></Card>
      <Card><h2 className="font-medium">What it can get wrong</h2><ul className="mt-1 list-disc pl-5"><li>Explanations of rival changes are hypotheses. Check the quotes.</li><li>Job-board and event data can be stale or incomplete.</li><li>Pages that need a real browser (heavy JavaScript) can't be read.</li><li>Free AI models make mistakes. Vigie falls back to plain rules when they fail, and says so.</li></ul></Card>
      <Card><h2 className="font-medium">Data and privacy</h2><p className="mt-1">Your profile and decisions stay in your browser. Only public company pages are read. Customer leads are company-level; names and contact details are stripped. Free-tier AI providers may log prompts; don't put secrets in your profile. With On-device AI set to First (Settings), the model built into Chrome reads the pages on this computer instead.</p></Card>
    </div>
  );
}
