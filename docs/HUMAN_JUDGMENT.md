# Where a human decides

Vigie is built so the founder keeps the decisions and the machine does the reading. The goal is not "AI that decides faster" but a founder who **thinks better**: who can see why a change matters, what would prove the explanation wrong, and how often their own calls turn out right.

## What the agent does, what the human decides, and why

| Decision | Who decides | How the product supports it | Why it stays human |
|---|---|---|---|
| Is this rival change worth acting on? | **Founder** (Act / Keep watching / Ignore) | Verified quotes, archived before/after links, the raw diff on demand | Only the founder knows their strategy and appetite for risk |
| Why did the rival do it? | **Founder** picks one of the explanations or writes their own | Explanations are labelled as hypotheses, and each lists the tripwires that would back or weaken it | A model can propose causes; it cannot know the rival's intent |
| How sure am I? | **Founder** sets 50–95% | The number is recorded and scored later (Brier score), so overconfidence becomes visible | Calibration only works if the confidence is the founder's own |
| Am I too sure? | **Founder**, prompted | **Devil's advocate**: at 80% or more, the card first shows the two strongest competing explanations, what the founder would expect to see if one were true, and their own track record at that confidence. They can keep the number, lower it, or go back | The machine argues the other side; it never changes the number for them |
| Did my call hold up? | **Evidence** | When a tripwire fires, the call it relates to is settled for the founder ("held up" or "a different explanation was backed") with the date and the change that triggered it. A fired tripwire supports an explanation; the card says it does not prove it | Settling by evidence, not by memory, is what makes the score honest |
| Is this event worth my hours? | **Founder** (Go / Maybe / Skip) | A monthly hour budget warns, in hours and days lost, before a "Go" overruns it | Time is the founder's to spend |
| Is this company my customer? | **Founder** (Good fit / Not a fit) | Matches are shown as verbatim snippets; Vigie later compares what you *say* you want with what you *pick* and proposes rubric changes you can decline | The rubric is theirs to change |
| Was a filter wrong? | **Founder** | The Decision log lists everything dropped, by rule or by AI, with a reason and a "Put back" button; overturns feed back into filtering | A silent filter is a hidden decision |

## The human checkpoints, in the order a reviewer meets them
1. A change reaches the founder only after rules and a cheap model have dropped the noise, and **every drop is listed**.
2. The founder reads the evidence (verified quotes) and **chooses an explanation and a confidence**. Nothing happens on its own.
3. At high confidence the founder is **asked to argue the other side** first.
4. Later, **tripwires fire and settle the call**. After three settled calls the calibration meter shows how sure the founder was against how often they were right.

## Not automated, by design
Sending messages, posting, submitting applications, spending money, and ranking people. Drafts are labelled drafts, and the founder sends them from their own tools.
