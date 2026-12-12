# Working with Studio results

The server sends data and (in Eco Mode) a method. You deliver the analysis. The user must never receive a raw dump of JSON, tables or numbers.

## For every result

1. Read the whole result, including `params`, `disclaimer` and `sources`.
2. Decide what the numbers mean for **this** user: what is strong, what is weak, what changed.
3. Answer in short human paragraphs. Use a list only when the content really is a list (steps, ideas).
4. End with practical next steps.
5. Keep the AI disclaimer meaning: this is an assessment, not market statistics and not a guarantee of growth.
6. After a successfully completed paid operation add the server's `billing.receipt_line` as the last line, once.

## niches / trends (`type: niches | events`)

- Compare the options against each other, do not read them out one by one: which is easiest to start, which has the highest ceiling, which is crowded.
- Explain why the top choice wins for the user's age, region and strategy, and name the risk that could hurt it.
- Give a first step for the best two or three.

## score (`type: score`)

- Say what the score means in one sentence, then the real reasons: demand, ability to publish regularly, competition for a newcomer, chance to stand out, risks, sustainability.
- State what is missing from the evidence. Do not inflate a weak result.
- Give three actions that would raise the score.

## script (`type: script`)

- Deliver a ready script: three title options; a hook for the first 3 seconds, word for word; scenes with timecodes (what is on screen and the exact spoken text); a call to action; description and hashtags.
- If sources are listed, mention what the script is based on.

## tiktok (`type: tiktok`)

The server computes metrics, the channel index, dynamics and highlighted videos. Do not recompute them. Interpret:

- What pulls the channel up (best formats and videos) and what pulls it down. Compare formats by median views and engagement, not by single hits.
- Stability of reach, direction of the trend, publishing rhythm, and the weakest part of the channel index.
- If `previous` data exists, show "was → now".
- Finish with two or three experiments for the next two weeks, each with a success criterion, and one thing to stop doing.

## Eco Mode data (`type: eco`)

Eco Mode means the server did not run its own AI. `result.data` holds dry data and `result.agent_guide` tells you what to do. Follow the guide and produce a full answer of the same quality as a normal result. Use your own web search if you have it and be honest if you do not.

- TikTok: classify `data.videos` into formats yourself, use `data.analysis_brief` as the detailed method, then analyze as above.
- niches: `data.cached` (if present) is a ready ranking to refine for the user's parameters.
- score / trends / script: apply the method in `agent_guide` to `data`.
- Never output the raw `data` object.
