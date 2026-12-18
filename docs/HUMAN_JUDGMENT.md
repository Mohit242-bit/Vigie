# Where a human decides

Vigie is built so the founder keeps the decisions and the machine does the reading. The goal is not "AI that decides faster" but a founder who **thinks better**: who can see why a change matters, what would prove the explanation wrong, and how often their own calls turn out right.

## What the agent does, what the human decides, and why

| Decision | Who decides | How the product supports it | Why it stays human |
|---|---|---|---|
| Who are my rivals? | **Founder** | The AI suggests up to six from the founder's profile; each website is checked and shown with what it shares with their product; the top three fill the boxes and the founder changes any before the scan | The founder knows who they lose deals to; a model only knows who is famous |
| Is this rival change worth acting on? | **Founder** (Act / Keep watching / Ignore) | Verified quotes, archived before/after links, the raw diff on demand | Only the founder knows their strategy and appetite for risk |
| Why did the rival do it? | **Founder** picks one of the explanations or writes their own | Explanations are labelled as hypotheses, and each lists the tripwires that would back or weaken it | A model can propose causes; it cannot know the rival's intent |
| Which explanation do I lean towards before I have thought? | **Founder** | Explanations appear in a random order that stays the same for each card, and none is pre-selected: *Act on it* and *Keep watching* stay disabled until the founder picks one or writes their own. *Ignore* needs no stance and records no call | The first item in a list anchors people, and a default turns a suggestion into a decision |
| How sure am I? | **Founder** sets 50–95% | The number is recorded and scored later (Brier score), so overconfidence becomes visible | Calibration only works if the confidence is the founder's own |
| Am I too sure? | **Founder**, prompted | **Devil's advocate**: at 80% or more, the card first shows the two strongest competing explanations, what the founder would expect to see if one were true, and their own track record at that confidence. They can keep the number, lower it, or go back | The machine argues the other side; it never changes the number for them |
| What if I am wrong? | **Founder**, optional | In the same 80% check, one optional line: imagine it is three months on and acting on this was a mistake, what most likely happened? It is stored with the call and shown on the decided card | A pre-mortem only works in the founder's own words; skipping it costs nothing |
| Can I trust my own record? | **Founder** | **Judgment receipts** (Decision log): each decision is stored with the hash of the one before it. The founder can check the chain, download it, or check a downloaded file, all in the browser | It shows casual edits; it is not tamper-proof, and it is the founder's honesty with themselves, not a proof to anyone else |
| Did my call hold up? | **Evidence** | When a tripwire fires, the call it relates to is settled for the founder ("held up" or "a different explanation was backed") with the date and the change that triggered it. A fired tripwire supports an explanation; the card says it does not prove it | Settling by evidence, not by memory, is what makes the score honest |
| Am I leaning on the AI too much? | **Founder**, shown their own pattern | The *How you used the AI* card (Rivals and Brief) counts calls, own explanations, how often the pick was the model's own first explanation, confidence checks kept or lowered, settled calls and how they held up, and filtered items put back. It adds at most two plain nudges, for example "your settled calls averaged 85% confidence but held up 40% of the time" | People rarely notice their own over-reliance; showing it to them is the least intrusive fix |
| Is this event worth my hours? | **Founder** (Go / Maybe / Skip) | A monthly hour budget warns, in hours and days lost, before a "Go" overruns it | Time is the founder's to spend |
| Is this company my customer? | **Founder** (Good fit / Not a fit) | Matches are shown as verbatim snippets; Vigie later compares what you *say* you want with what you *pick* and proposes rubric changes you can decline | The rubric is theirs to change |
| Was a filter wrong? | **Founder** | The Decision log lists everything dropped, by rule or by AI, with a reason and a "Put back" button; overturns feed back into filtering | A silent filter is a hidden decision |

## The human checkpoints, in the order a reviewer meets them
1. A change reaches the founder only after rules and a cheap model have dropped the noise, and **every drop is listed**.
2. Before any AI wording, the founder sees what changed on the page (the changed lines and price signals, straight from the diff) and makes a **one-tap gut call**: act, watch or ignore. The AI's summary and explanations stay hidden until then; *Skip* is always offered.
3. The founder reads the evidence (verified quotes) and **chooses an explanation and a confidence**. The decide step reminds them of their gut call, and the confirmation says whether the evidence changed their mind. Nothing happens on its own.
4. At high confidence the founder is **asked to argue the other side** first.
5. Later, **tripwires fire and settle the call**. After three settled calls the calibration meter shows how sure the founder was against how often they were right, and the **You vs. the AI** score compares the founder's settled picks with what always taking the model's first explanation would have scored. Cards shuffle the explanations, so the founder never knows which one that is; each fired tripwire also says whether it would have held up.

## Why these designs: the research behind them
- **Light cognitive forcing.** Interventions that make people engage before accepting an AI suggestion reduce over-reliance, but people like them less (Buçinca, Malaya and Gajos, CSCW 2021). So Vigie uses light ones: no default pick, a challenge only at 80% or more, and an *Ignore* that needs no stance.
- **AI that challenges.** Sarkar argues that AI for knowledge work should provoke thought rather than obey (Communications of the ACM, 2024). Hence the devil's advocate, and tripwires that would prove each explanation wrong.
- **Confidence in the AI versus in yourself.** In a survey of knowledge workers, more confidence in generative AI went with less critical thinking and more self-confidence with more (Lee et al., CHI 2025). The *How you used the AI* card shows founders their own pattern instead of asking them, in the abstract, to trust the model less.
- **An LLM devil's advocate.** Chiang, Lu, Li and Yin (IUI 2024) found that an LLM arguing against the AI's recommendation can help people rely on the AI more appropriately.
- **Calibration.** Confidence is scored with Brier scores, as in forecasting research (Tetlock and Gardner, *Superforecasting*, 2015); arguing the other side before committing borrows from Klein's pre-mortem (Harvard Business Review, 2007).
- **Pre-mortem.** Klein's project pre-mortem (Harvard Business Review, 2007) asks a team to imagine the plan has failed and explain why; it builds on prospective hindsight (Mitchell, Russo and Pennington, 1989). Vigie asks for one optional line at the 80% check. We make no claim about how much it helps.
- **Uneven benefit.** In the cognitive-forcing study the benefit was uneven: people with a high need for cognition gained most. Every one of these steps is therefore optional or skippable, and none is claimed to help everyone.
- **Decide first, lightly.** Among the cognitive-forcing designs Buçinca et al. tested is "update": decide, then see the AI, then revise. It cut over-reliance, and people liked it less. So the gut call is the lightest version we could make: one tap, skippable, with the page's own facts in view. The *How you used the AI* card counts how often reading the evidence changed it.
- **Outcomes, not opinions.** The *You vs. the AI* score is settled only by tripwires (what the rival did next), never by asking the founder whether the AI was right. It measures the cost or benefit of leaning on the model's first explanation in the founder's own history.
- **What we chose not to do.** Forcing a written explanation before any is shown. It would cost minutes on every card, and the evidence that it pays off is mixed.

## Not automated, by design
Sending messages, posting, submitting applications, spending money, and ranking people. Drafts are labelled drafts, and the founder sends them from their own tools.
