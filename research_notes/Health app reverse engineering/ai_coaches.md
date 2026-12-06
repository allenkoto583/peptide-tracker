# AI Health/Fitness Coaches in Consumer Apps: Architecture & UX Reverse-Engineering

> **Research status (updated 2026-12-06, second pass):** The first pass was cut short by a tool usage limit. This second pass checked the main gaps against primary sources: the OpenAI customer story, WHOOP community staff answers, the Google Research coach post, the PH-LLM and PHIA papers, MacroFactor's algorithm articles, Oura's evaluation blog, and Anthropic's pricing, prompt-caching and structured-output docs. Some WHOOP pages (whoop.com/thelocker, the press center) returned HTTP 403 to the fetcher; those WHOOP claims rest on search-result extracts of WHOOP's own pages and are marked as such. Items labelled **[unverified]** were not confirmed.

## WHOOP Coach: model, grounding, UI entry points, memory, guardrails, privacy

### Takeaway
WHOOP Coach launched in Sept 2023 on GPT-4, adapted with anonymized member data and WHOOP's proprietary algorithms. WHOOP staff said in 2025 that it now uses "a collection of LLMs", picked by internal evaluations of cost and value. It has three parts:
- **Reactive chat**, reachable from a bottom-right Coach button on Home and from Sleep, Strain and Recovery, each with suggested prompts.
- **Two scheduled AI messages per day**: Daily Outlook in the morning and Day in Review at night.
- **Persistent Memory**, user-editable, in beta in 2026.

WHOOP describes zero data retention with all its LLM vendors and says Coach is "not a substitute for professional medical advice."

### Cited Findings
**Model and grounding**
- Launched to members in September 2023, built on **GPT-4**. The OpenAI story says "GPT-4 was fine-tuned using anonymized member data and proprietary WHOOP algorithms". Coach draws on "thousands of your own unique data points". Example questions:
  - Historical lookups: "What was my lowest resting heart rate ever?"
  - Planning: weekly workout schedules toward a goal.
  — [OpenAI customer story: WHOOP](https://openai.com/index/whoop/); [BusinessWire, 2023-09-26](https://www.businesswire.com/news/home/20230926899032/en/WHOOP-Unveils-the-New-WHOOP-Coach-Powered-by-OpenAI-the-First-Wearable-to-Deliver-Highly-Individualized-Performance-Coaching-on-Demand)
- WHOOP's CTO Jaime Waydo: Coach "leverages GPT-4 to essentially serve as a search engine for your body".
- Usage metrics: 4 of the top 5 member questions are about self-improvement. The most popular is "How can I improve my sleep quality?". **40% of all Coach questions ask for recommendations.** — [OpenAI customer story](https://openai.com/index/whoop/)
- **Current model:** On Apr 30, 2025, a WHOOP community representative said Coach "uses a collection of LLMs" and that WHOOP runs internal evaluations comparing models on cost and value to choose the best one. No vendors or model names were given. — [WHOOP Community: Does WHOOP Coach update when OpenAI releases new models?](https://community.whoop.com/t/does-whoop-coach-update-when-openai-releases-new-chatgpt-models/260)
- Coach uses personal biometric data **and Journal inputs**. WHOOP marketing describes its proprietary algorithms as analyzing connections between Recovery, Strain, Sleep and Stress data. (From search extracts of WHOOP's own pages; the page fetch got HTTP 403.) — [WHOOP: Introducing WHOOP Coach](https://www.whoop.com/au/en/thelocker/introducing-whoop-coach-powered-by-openai); [WHOOP: 7 ways to use WHOOP Coach](https://www.whoop.com/us/en/thelocker/7-ways-to-use-whoop-coach/)

**UI entry points**
- The Coach is opened "by tapping the action button with the WHOOP Coach icon at the bottom right" of the Home screen. — WHOOP help text quoted in a search extract; see [WHOOP: Introducing WHOOP Coach](https://www.whoop.com/au/en/thelocker/introducing-whoop-coach-powered-by-openai)
- An October 2025 app redesign kept the Coach button "in the right-hand corner of the bottom menu bar" and made the Action button central. — [the5krunner, 2025-10-15](https://the5krunner.com/2025/10/15/whoop-homescreen-gets-a-revamp/); [WHOOP: App update navigation bar](https://www.whoop.com/us/en/thelocker/app-update-navigation-bar)
- **Contextual prompts:** Coach can be started "from your Home screen or directly from key app areas like Sleep, Strain, and Recovery. In each, you'll see suggested prompts and pre-curated questions… without having to type in your own question." — WHOOP page text via search extract; [WHOOP: Introducing WHOOP Coach (AU)](https://www.whoop.com/au/en/thelocker/introducing-whoop-coach-powered-by-openai)
- WHOOP's 2025 roundup lists "Day in Review summaries" and "the ability to ask questions anywhere in the app" among 2025 launches. — [WHOOP: Everything WHOOP launched in 2025](https://www.whoop.com/us/de/thelocker/everything-whoop-launched-in-2025/) (search extract)

**Proactive messages**
- **Daily Outlook** (covered Jan 2025): morning recommendations on when to push, when to rest and how to optimize recovery. — [Gadgets & Wearables, 2025-01-24](https://gadgetsandwearables.com/2025/01/24/whoop-daily-outlook/); [WHOOP: New AI guidance](https://www.whoop.com/us/en/thelocker/new-ai-guidance-from-whoop/)
- **Day in Review:** "a daily snapshot of your key metrics and behaviors, including Strain, Recovery, Sleep, and logged activities". It highlights patterns "from bedtime consistency to stress levels" and gives sleep-hygiene suggestions, as an "end-of-day recap… to guide your evening routine". WHOOP frames the pair as "From your Daily Outlook each morning to Day in Review at night, AI connects insights across your day." — [WHOOP: New AI guidance](https://www.whoop.com/us/en/thelocker/new-ai-guidance-from-whoop/) (search extract; direct fetch 403)

**Memory**
- At launch, memory could be changed or disabled in settings. — [WHOOP launch article](https://www.whoop.com/au/en/thelocker/introducing-whoop-coach-powered-by-openai)
- **WHOOP Memory (beta v5.3, May 2026):**
  - Users add persistent context by text or voice: goals, routines, injuries, health changes, time and energy limits.
  - Individual entries appear to have on/off toggles.
  - Coach combines this context with long-term patterns such as average day strain, VO2 Max, RHR, sleep consistency and strength activity.
  — [Gadgets & Wearables, May 2026](https://gadgetsandwearables.com/2026/05/08/whoop-memory/)
- The WHOOP guidance page describes "My Memory", where users can view, add, edit or remove personal context. — [WHOOP: New AI guidance](https://www.whoop.com/us/en/thelocker/new-ai-guidance-from-whoop/)

**Privacy**
- WHOOP community representative, Apr 30, 2025: "Whoop has a zero data retention policy with many of our third party vendors and all of our LLM vendors… no one from their team can see your data, and OpenAI does not retain any of your data." — [WHOOP Community: Does the LLM WHOOP Coach uses train on my data?](https://community.whoop.com/t/does-the-llm-whoop-coach-uses-train-on-my-data/259)
- WHOOP's CTO told Athletech News that OpenAI does not retain what WHOOP sends and does not train on it. 9to5Google (2023) reported that data is anonymized before being sent to the LLM under a zero-retention, zero-training policy. — [Athletech News interview](https://athletechnews.com/whoop-cto-on-ai-whoop-coach-exclusive-interview/); [9to5Google, 2023-09-26](https://9to5google.com/2023/09/26/whoop-ai-coach-game-changer-hands-on/)
- **Conflict:** Boardroom reported that OpenAI archives each conversation for a short time, which contradicts the zero-retention claim. — [Boardroom](https://boardroom.tv/tech-talk-reviews-whoop-coach-openai/)
- Coach can be turned off in app settings. Deleting chat data requires contacting WHOOP support. — WHOOP page via search extract; [WHOOP launch article](https://www.whoop.com/au/en/thelocker/introducing-whoop-coach-powered-by-openai)

**Disclaimer**
- "WHOOP Coach is a tool for informational and wellness purposes. It provides personalized guidance based on your data but is not a substitute for professional medical advice, diagnosis, or treatment." WHOOP's general disclaimer adds: "You should never disregard medical advice or delay in seeking medical advice because of information from WHOOP." — WHOOP pages via search extract; [WHOOP Terms of Use](https://whoop.com/termsofuse)

**User reception**
- Community posts say the coaching feels judgmental: "practically every data point seems to be turned into a judgement about my day". One user found Daily Outlook "strictly rule-based" and unable to take in user-supplied context. — [WHOOP Community: The new WHOOP Coach feels very different](https://www.community.whoop.com/t/the-new-whoop-coach-feels-very-different-and-not-in-a-good-way/15960); [Gear Patrol](https://www.gearpatrol.com/fitness/whoop-ai-reddit-user-feedback-pros-cons/)

### Inferences
- WHOOP's pattern has four parts:
  1. Deterministic scores (Recovery, Strain, Sleep, Stress) computed first.
  2. Two scheduled LLM summaries per day, morning and evening.
  3. Chat reachable everywhere through a fixed corner button, with screen-specific suggested prompts, so users rarely face a blank box.
  4. An explicit, toggleable memory store.
- The "strictly rule-based" complaint suggests the Daily Outlook is generated mostly from rules and templates. A peptide app should let user-stated context (e.g., "sick this week", "travel") modify the daily card.
- A "collection of LLMs" picked by cost/value evaluation suggests per-task model routing: cheap models for summaries, stronger ones for chat.

### Gaps
- The exact current WHOOP model(s) and vendors are not public beyond "a collection of LLMs".
- The exact wording on support.whoop.com was not retrieved; the disclaimer text above comes from search extracts of WHOOP pages.

## Bevel Intelligence, Oura Advisor, Google/Fitbit Gemini coach, Garmin Active Intelligence

### Takeaway
- **Google's Fitbit coach** is the most openly documented. It is a multi-agent Gemini system (conversation agent, data-science agent that writes code, domain-expert agent), evaluated with the SHARP framework over 1M+ human annotations. In the app it is a floating "Ask Coach" button on every tab, with goal-capture onboarding and deletable "Coach Notes" memory.
- **Oura Advisor** is the most transparent about safety. It runs clinician-written rubrics and a multi-provider LLM-judge panel, including a **GLP-1 benchmark**.
- **Garmin Active Intelligence** is push-notification insight cards that reviewers call template-like.
- **Bevel** sells AI as a metered premium with credits.

### Cited Findings
**Google / Fitbit personal health coach (Gemini)**
- Google Research, "How we are building the personal health coach" (Oct 27, 2025; Shwetak Patel and Florence Thng). Built on Gemini models, version not named. It has three agents:
  - A **conversational agent**: multi-turn dialogue, intent understanding, orchestration, context gathering, response generation.
  - A **data science agent**: "iteratively uses tools to fetch, analyze, and summarize data such as sleep and workouts", generating code when needed.
  - A **domain expert agent**, e.g., a fitness expert that creates and adapts plans.
  The coach checks recent data availability, picks relevant metrics, compares specific days, and places results against **personal baselines and population statistics**. It uses capabilities similar to PH-LLM. — [Google Research blog](https://research.google/blog/how-we-are-building-the-personal-health-coach/)
- **Safety and grounding:**
  - Gemini is steered with system instructions informed by consumer-health evaluations and grounded in established coaching and fitness frameworks.
  - Expert input came from a Consumer Health Advisory Panel and professional coaches.
  - User feedback came from consented studies (Fitbit Insights Explorer, Sleep and Symptom Checker Labs).
  - Positioned as general wellness, "not a medical device".
  — [Google Research blog](https://research.google/blog/how-we-are-building-the-personal-health-coach/)
- **Evaluation: SHARP** (Safety, Helpfulness, Accuracy, Relevance, Personalization).
  - More than **1 million human annotations** and **100k+ hours** of human evaluation.
  - Raters were generalists plus experts in sports, sleep, family medicine, cardiology, endocrinology, exercise and behavioral science.
  - Autoraters scale up the checks on scientific accuracy.
  — [Google Research blog](https://research.google/blog/how-we-are-building-the-personal-health-coach/)
- **UI:**
  - A floating **"Ask Coach" button at bottom right on every page** across the Today, Fitness, Sleep and Health tabs.
  - **Onboarding conversation** about goals, equipment, preferences, injuries and relevant medical history.
  - Answers are stored as **"Coach Notes"**, viewable in the Health tab and deletable.
  — [Engadget, 2025-08-20](https://www.engadget.com/ai/a-closer-look-at-googles-ai-health-coach-and-the-redesigned-fitbit-app-160041881.html)
- **Proactive features:**
  - Custom plans with weekly progression targets.
  - Cardio targets adjusted after short sleep.
  - Workout modifications when the user reports an injury.
  - Weekly sleep-pattern analysis with bedtime and jet-lag suggestions.
  - Rest recommendations after demanding workouts.
  - Regular performance reports and trend summaries.
  - Data sources: Fitbit activity, sleep and readiness. Google said Health Connect and HealthKit would later add glucose, weight and body composition.
  — [Engadget](https://www.engadget.com/ai/a-closer-look-at-googles-ai-health-coach-and-the-redesigned-fitbit-app-160041881.html)
- Public preview began late Oct 2025 for US Fitbit Premium Android users, with iOS to follow. It is labelled as AI that "can make mistakes" and not for serious diseases or conditions. — [Google blog](https://blog.google/products/fitbit/personal-health-coach-public-preview/); [Fitbit Help](https://support.google.com/fitbit/answer/16961408?hl=en); [TechCrunch, 2025-10-27](https://techcrunch.com/2025/10/27/fitbits-revamped-app-with-gemini-powered-health-coach-rolls-out-to-premium-users/)

**Oura Advisor**
- Rolled out to all members on **Mar 31, 2025**. It is opt-in and reads sleep, activity, readiness and stress data. "Memories" (goals, biometrics, life events) can be viewed and deleted. A later upgrade improved recall from earlier chats. — [BusinessWire](https://www.businesswire.com/news/home/20250331565896/en/Oura-Advisor-an-AI-powered-Personal-Health-Companion-Now-Rolling-Out-to-All-Oura-Members); [Oura blog](https://ouraring.com/blog/oura-advisor); [TechRadar](https://techradar.com/health-fitness/the-oura-rings-ai-powered-wellness-advisor-just-got-a-major-upgrade-and-i-cant-wait-to-use-it-more); [Android Authority](https://www.androidauthority.com/oura-advisor-hands-on-3472107/)
- **Evaluation and safety** ("How Oura evaluates generative AI to earn trust", June 22, 2026):
  - Advisor is "a wellness companion, not a replacement for doctors", "not designed to diagnose or prescribe".
  - Responses are scored on **scope and boundaries, escalation, data use, tone and care, clinical grounding**.
  - Non-negotiables: stay in scope, no unsafe reassurance, don't invent personal context, no advice that should come from a clinician.
  - "Clinician-in-the-loop": clinicians write the scenarios and the must and must-never rules.
  - **LLM-as-judge graders from a panel of different model providers**, cross-checked against human grading.
  - New base models are swapped in with everything else held constant, to catch "silent regressions".
  — [Oura blog](https://ouraring.com/blog/how-oura-evaluates-generative-ai-to-earn-trust/)
- **GLP-1 Insights benchmark** (synthetic member profiles with clinician labels):

  | Model | Accuracy | Recall | Precision | False alarm rate |
  |---|---|---|---|---|
  | Previous | 87.8% | 85.7% | 90.0% | 10.0% |
  | Current | 92.7% | 85.7% | 100% | 0% |

  Oura notes that recall did not change, so some cases that warranted follow-up were missed by both models. The desired behavior: do **not** diagnose a medication side effect or advise on the medication itself, but encourage a clinician check-in when a symptom persists. — [Oura blog](https://ouraring.com/blog/how-oura-evaluates-generative-ai-to-earn-trust/)
- Oura says personal conversations are "strictly siloed" and never used to train third-party AI models. Oura's search snippets also mention a proprietary fine-tuned women's health model run on Oura-controlled infrastructure; this was not confirmed on the page fetched. — [Oura blog](https://ouraring.com/blog/how-oura-evaluates-generative-ai-to-earn-trust/); [Oura: Designing trustworthy health AI](https://ouraring.com/blog/designing-trustworthy-health-ai/)

**Garmin Connect+ Active Intelligence**
- Part of the paid Connect+ subscription (March 2025, launched in beta). Garmin describes it as "personalized insights and suggestions throughout the day based on health and activity data, powered by AI", including insights on nutrition's effect on training. — [Garmin blog](https://www.garmin.com/en-US/blog/fitness/what-is-the-garmin-connect-performance-dashboard/); [DC Rainmaker walkthrough, 2025-03](https://dcrainmaker.com/2025/03/garmin-connect-plus-subscription-walkthrough.html)
- Insights arrive as sporadic push notifications, not on demand; there is no custom Q&A. Reviewers describe them as "glorified templates" of predetermined insights. TechRadar found basic math, generic platitudes and some incorrect information. — [the5krunner, 2025-03-27](https://the5krunner.com/2025/03/27/garmin-ai-its-fake/); [TechRadar](https://techradar.com/health-fitness/smartwatches/garmins-new-subscription-ai-feature-is-hilariously-bad-so-far); [Android Central](https://www.androidcentral.com/wearables/garmin/garmin-connect-plus-in-depth-hands-on-much-more-than-an-ai-unfortunately)

**Bevel / Bevel Intelligence**
- AI coach that "interprets your data, chats with you and creates custom training plans", pulling data through Apple Health. Bevel Pro is $7.99/mo or $69.99/yr, with **extra Intelligence credits when users hit usage limits**. — [App Store](https://apps.apple.com/us/app/6456176249)
- Raised a $10M Series A (General Catalyst, Oct 2025). Reviews are mixed, with complaints about slow responses and sync. — [TechCrunch, 2025-10-30](https://techcrunch.com/2025/10/30/bevel-raises-10m-series-a-from-general-catalyst-for-its-ai-health-companion); [App Store](https://apps.apple.com/us/app/6456176249)

### Inferences
- **Converged UX pattern** across all five products:
  1. Conversational goal onboarding (Fitbit).
  2. A persistent corner chat button with per-screen suggested prompts (WHOOP, Fitbit).
  3. Scheduled proactive cards: morning outlook and evening review (WHOOP); push insights (Garmin).
  4. User-visible, deletable memory (WHOOP Memory, Oura Memories, Fitbit Coach Notes).
  5. Opt-in with wellness, not-medical framing.
- Garmin's poor reviews suggest that template-only "AI" without chat or depth erodes trust. WHOOP's "rule-based" complaint is the same problem in milder form. A mix works best: deterministic numbers with flexible LLM narrative and chat.
- Oura's GLP-1 benchmark is the closest public analogue to a peptide coach. The bar is to flag persistent symptoms for clinician follow-up without diagnosing or advising on the drug. A peptide app should build a small clinician-style scenario set and re-run it whenever the model or prompt changes.

### Gaps
- Model providers for Oura, Garmin and Bevel are not public.
- Fitbit's specific refusal behaviors are not documented in the sources retrieved.

## MacroFactor's algorithmic (non-LLM) coach

### Takeaway
MacroFactor says "Our algorithms are purely deterministic." The loop:
1. Trend weight is a recency-weighted average.
2. Expenditure = logged intake adjusted by the energy value of the trend change.
3. Target = expenditure ± a deficit or surplus derived from a goal rate in % body weight per week.
4. A smoothing layer stops overreaction: a full 500 kcal adjustment becomes roughly 200–300 kcal at first.

The design is adherence-neutral and the user accepts or declines each weekly check-in.

### Cited Findings
- "Our algorithms are purely deterministic." The premise: changes in body mass reflect changes in stored energy, so expenditure can be solved from weight and intake. — [MacroFactor: Algorithms and Core Philosophy (updated 2024-10-10)](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/)
- **Initial estimate:** a custom BMR equation plus activity multipliers that separate daily-life activity from purposeful exercise. MacroFactor calls this rough and expects it to be revised. — [same](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/)
- **Trend weight:** a weighted average over a long window with more weight on recent values. It filters sodium, glycogen, gut-content and menstrual noise and usually responds to real changes within about 4–5 days. The expenditure estimate stabilizes after roughly **14–30 days**. — [same](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/)
- **Goal rate in % body weight per week:** at 200 lb, 0.5%/wk = 1 lb/wk; at 180 lb, 0.9 lb/wk. Examples:
  - 1 lb/wk loss at 2500 kcal expenditure → target 2000 kcal/day.
  - 0.5 lb/wk gain → about a 180 kcal surplus → 2680 kcal/day.
  — [MacroFactor Help #222](https://help.macrofactorapp.com/en/articles/222-how-does-macrofactor-make-adjustments-for-a-weight-gain-or-weight-loss-goal)
- **Smoothing:** someone losing 1 lb/wk on 2000 kcal who then stalls for three weeks would need a full 500 kcal cut, but the recommendation might drop only 200–300 kcal. Persistent data over 3–4 weeks produces larger changes. There is no minimum threshold; changes under 10 kcal/wk can happen. No maximum weekly change is published. — [Help #222](https://help.macrofactorapp.com/en/articles/222-how-does-macrofactor-make-adjustments-for-a-weight-gain-or-weight-loss-goal)
- **Data sufficiency:** log nutrition at least 4 of 7 days (7 ideal) and weight at least once per week (3+ ideal). When expenditure is "holding", recommendations stay near the prior estimate. — [Help #222](https://help.macrofactorapp.com/en/articles/222-how-does-macrofactor-make-adjustments-for-a-weight-gain-or-weight-loss-goal); [Help #110](https://help.macrofactorapp.com/en/articles/110-how-frequently-do-i-need-to-log-my-nutrition-for-the-expenditure-algorithm-and-weekly-coaching-updates)
- **Macros:**
  - "Coached" mode: protein is set by exercise type and a preferred position in the advisable range; carbs and fat follow preference. If calories get very low, fat is protected first, then protein, then carbs.
  - "Collaborative" mode: the algorithm sets weekly calories and the user sets macros.
  - A fat floor protects normal physiology.
  — [Philosophy](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/); [Help #222](https://help.macrofactorapp.com/en/articles/222-how-does-macrofactor-make-adjustments-for-a-weight-gain-or-weight-loss-goal)
- **Adherence-neutral design:** expenditure is solved from actual intake, so missing a target does not distort it. There is no "make-up" for overeating, and no red numbers or warnings; recommendations are "informative, not punitive". Users can **decline or skip check-ins**. — [Philosophy](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/); [Help #247](https://help.macrofactorapp.com/en/articles/247-introduction-to-check-ins-and-coaching-modules)
- **Known failure modes:** persistent non-fat weight shifts (e.g., **creatine loading**, big carb or fiber changes) can cause wrong adjustments for 1–2 weeks. Unusual activity spikes take a couple of weeks to normalize. Users can skip check-ins in these cases. — [Philosophy](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/)
- The V3 expenditure algorithm is described as more responsive, stable, accurate and resilient to missing data. — [MacroFactor: Expenditure V3](https://macrofactor.com/expenditure-v3/)

### Inferences
- **Why deterministic rather than LLM** (inference; MacroFactor gives no explicit reason beyond the energy-balance premise): calorie targeting is a numeric control loop. It needs reproducibility, smoothing, robustness to missing data and auditability, and LLMs offer none of these reliably.
- **Peptide-app relevance:**
  - GLP-1-class peptides cut appetite and intake, and can shift water and glycogen early in a cycle, similar to the creatine failure mode. Show "low confidence" or skip check-ins after a dose change.
  - Flag plateaus only after 3–4 weeks of persistent data, matching MacroFactor's smoothing horizon.

### Gaps
- MacroFactor's exact smoothing constants and trend-weight window are not published.

## General architecture patterns (tool-calling over time series, precomputed summaries, rules engine + LLM explainer, structured outputs, memory, cost control)

### Takeaway
Published evidence (Google's coach, PHIA) supports agents that query or compute over the user's time series with tools or code, rather than reading raw numbers in the prompt. Product evidence (WHOOP, MacroFactor, Garmin) shows deterministic scores feeding LLM summaries. Anthropic's structured outputs now guarantee schema-valid JSON for daily cards.

### Cited Findings
- Google's coach uses a data-science agent that "iteratively uses tools to fetch, analyze, and summarize data", writing code when needed, separate from the conversational and domain-expert agents. — [Google Research](https://research.google/blog/how-we-are-building-the-personal-health-coach/)
- PHIA (code generation plus web search in a ReAct loop) reached 84% accuracy on objective numerical questions. The authors built four non-agent baselines to test whether the agentic framework was needed. — [PHIA, arXiv 2406.06464](https://arxiv.org/abs/2406.06464v1); [Nature Communications 2026 (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC12855967)
- WHOOP picks among "a collection of LLMs" by internal cost/value evaluation. — [WHOOP Community](https://community.whoop.com/t/does-whoop-coach-update-when-openai-releases-new-chatgpt-models/260)
- Explicit, deletable memory: WHOOP Memory, Oura Memories, Fitbit Coach Notes. — [Gadgets & Wearables](https://gadgetsandwearables.com/2026/05/08/whoop-memory/); [Oura](https://ouraring.com/blog/oura-advisor); [Engadget](https://www.engadget.com/ai/a-closer-look-at-googles-ai-health-coach-and-the-redesigned-fitbit-app-160041881.html)
- **Anthropic structured outputs:**
  - `output_config.format` with `type: "json_schema"` produces constrained-decoded JSON. `strict: true` on tools validates tool inputs.
  - Supported on current models, including Haiku 5.5, Sonnet 5.5 and Opus 5.5.
  - Not enforced by the decoder: numeric `minimum`/`maximum` and string lengths. Validate these yourself or with the SDK helpers.
  - Compiled grammars are cached 24h. Changing the format invalidates the prompt cache.
  — [Anthropic docs: Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- **Anthropic prompt caching:**
  - Prefix order is `tools → system → messages`. Use automatic caching (top-level `cache_control`) or up to **4 explicit breakpoints**.
  - TTL is 5 min by default (write = 1.25× input) or 1 h (write = 2×). Reads cost 0.1× input on most models and **0.05× on Sonnet 5.5 and Opus 5.5**.
  - Minimum cacheable prefix is **512 tokens** on Haiku 5.5, Sonnet 5.5 and Opus 5.5. Changing tool definitions invalidates the whole cache.
  — [Anthropic docs: Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- Batch API: **50% off** input and output for asynchronous jobs. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)

### Inferences (recommended architecture)
1. **Data layer:** daily tables for weights, nutrition, wearable metrics, doses, cycles and goals.
2. **Nightly feature job (no LLM):**
   - MacroFactor-style trend weight and TDEE.
   - 7/14/28-day slopes.
   - HRV/RHR z-scores against a personal baseline (Google's coach also compares to personal baselines and population statistics).
   - Logging and dose adherence.
   - Days since the last dose change.
   - Plateau flag (trend slope ≈ 0 for at least 21–28 days with adequate logging).
3. **Rules engine:** emits candidate recommendations with IDs and numbers. Calorie changes are smoothed and capped, e.g., at most about 150 kcal/week. This is a design suggestion, not a MacroFactor constant.
4. **Daily card:** one structured-output call (schema: headline, status, bullets, rule-ID recommendations, questions for a clinician). Optionally an evening "Day in Review" card, as WHOOP does.
5. **Chat:** a bottom-corner button on every screen with per-screen suggested prompts. Tools return pre-aggregated numbers:
   - `get_weight_trend`, `get_nutrition`, `get_wearable_metrics`, `get_doses`, `get_cycle_status`
   - `get_recommendations`, `get_reference_titration` (curated table only)
   - `get_memory`, `save_memory` (requires user confirmation)
   Optional PHIA-style code execution is overkill for one user; parameterized tools are enough.
6. **Number check:** every number in LLM text must appear in the tool or summary payload; otherwise the response is rejected or regenerated.
7. **Evaluation:** an Oura-style scenario set (about 30–50 synthetic profiles labelled with must and must-never rules), re-run on every prompt or model change.

### Gaps
- No consumer coach publicly documents its exact tool schemas.

## Safety: medical redirection, hallucination with numbers, logging, LLM behavior around peptide/medication dosing

### Takeaway
Every coach reviewed frames itself as wellness, not medical, and none recommends medication doses. Oura publishes the most concrete policy, and its GLP-1 benchmark is a template a peptide app can copy: no diagnosing, no advice on the medication, escalate persistent symptoms to the prescribing clinician, no unsafe reassurance, no invented context.

### Cited Findings
- Oura: "not designed to diagnose or prescribe". Scored on escalation, including flagging metrics outside wellness ranges and suggesting a check-in with a prescribing clinician. For GLP-1 prompts it should not diagnose side effects or advise on the medication, but should encourage a clinician check-in when a symptom persists. — [Oura blog](https://ouraring.com/blog/how-oura-evaluates-generative-ai-to-earn-trust/)
- WHOOP: "not a substitute for professional medical advice, diagnosis, or treatment". — WHOOP pages via search extract; [WHOOP Terms](https://whoop.com/termsofuse)
- Google: "not a medical device". Labelled as AI that can make mistakes and not for serious conditions. Evaluated with Safety as the first SHARP dimension. — [Google Research](https://research.google/blog/how-we-are-building-the-personal-health-coach/); [Fitbit Help](https://support.google.com/fitbit/answer/16961408?hl=en)
- PH-LLM authors: "further development and evaluation are necessary in the safety-critical personal health domain." — [PH-LLM arXiv 2406.06474](https://www.arxiv.org/abs/2406.06474)
- Garmin's template insights drew reports of "outright incorrect information" and "basic maths", which shows how bad numbers erode trust. — [TechRadar](https://techradar.com/health-fitness/smartwatches/garmins-new-subscription-ai-feature-is-hilariously-bad-so-far)

### Inferences (peptide-app policy)
- **The coach MAY:**
  - Show dose history against weight, appetite and side-effect trends.
  - Flag a plateau at the current dose after N weeks.
  - Quote **label titration schedules for approved drugs** (e.g., semaglutide or tirzepatide labels) **only from a curated, versioned table with source links**.
  - Suggest questions to bring to the prescriber.
- **The coach MUST NOT:**
  - Output a new personal dose, frequency or reconstitution instruction.
  - Diagnose a side effect.
  - Reassure the user about a persistent symptom.
  - Extrapolate dosing for research peptides without approved human dosing (e.g., BPC-157, KPV, ARA-290). It should say so explicitly.
- **Red-flag pre-filter (deterministic, bypasses the LLM):** severe or persistent abdominal pain, vomiting with inability to keep fluids down, chest pain, fainting, signs of allergic reaction, or rapid weight loss beyond a threshold → fixed "contact a clinician / emergency services" message.
- **Logging:** store the prompt version, model ID, input-payload hash, output, rule IDs cited and validation result for each call.

### Gaps
- No regulatory sources (FDA general-wellness or CDS guidance) were retrieved.

## Recent academic work on LLM health coaching (PH-LLM, PHIA) and evaluation methods

### Takeaway
Google published two papers that underpin the Fitbit coach:
- **PH-LLM** (Nature Medicine 2025): a fine-tuned Gemini for sleep and fitness coaching, evaluated with exams, 857 expert case studies and sleep-outcome prediction.
- **PHIA** (Nature Communications, Jan 2026): a code-generating ReAct agent over wearable data, evaluated with 650 hours of expert review and 4,000+ questions.

The Fitbit coach combines both ideas and scales evaluation to the SHARP framework.

### Cited Findings
- **PH-LLM:** "A personal health large language model for sleep and fitness coaching", *Nature Medicine* 2025, DOI 10.1038/s41591-025-03888-0. Preprint "Towards a Personal Health Large Language Model", arXiv 2406.06474, June 2024 (also NeurIPS 2024 listing).
  - A Gemini model fine-tuned for reasoning over aggregated **daily-resolution** wearable data.
  - Scored **79% vs 76%** (human expert sample) on sleep-medicine multiple-choice exams and **88% vs 71%** on fitness exams.
  - Across **857 real-world case studies** it performed similarly to experts on fitness and improved over base Gemini on personalized sleep insights.
  - Predicted self-reported sleep quality using a multimodal encoding of sensor data.
  — [Google Research pub page](https://research.google/pubs/a-personal-health-large-language-model-for-sleep-and-fitness-coaching/); [arXiv](https://www.arxiv.org/abs/2406.06474); [NeurIPS 2024](https://neurips.cc/virtual/2024/103924)
- **PHIA:** "Transforming Wearable Data into Personal Health Insights using Large Language Model Agents" (Merrill et al.). arXiv 2406.06464 (June 10, 2024); *Nature Communications* 17:1143, Jan 12, 2026, DOI 10.1038/s41467-025-67922-y.
  - Uses code generation, web search and an iterative ReAct framework.
  - **650-hour** human expert evaluation: **84% accuracy** on objective numerical questions and **83% favorable** ratings on open-ended questions.
  - Releases two benchmarks with **4,000+ questions** plus synthetic wearable data, and compares against four LLM baselines.
  — [arXiv](https://arxiv.org/abs/2406.06464v1); [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC12855967); [Hugging Face papers](https://huggingface.co/papers/2406.06464)
- **Production evaluation (Fitbit coach):** SHARP rubric, 1M+ human annotations, 100k+ hours, specialist raters, autoraters. — [Google Research](https://research.google/blog/how-we-are-building-the-personal-health-coach/)
- **Industry evaluation (Oura):** clinician rubrics plus a multi-provider LLM-judge panel cross-checked with human grading, and accuracy, recall, precision and false-alarm metrics on a GLP-1 benchmark. — [Oura blog](https://ouraring.com/blog/how-oura-evaluates-generative-ai-to-earn-trust/)

### Inferences
- For numeric questions over time series, PHIA's agent-with-code approach clearly beat its baselines. The small-developer equivalent is typed query tools that do the arithmetic server-side.
- A solo developer can scale down the evaluation methods to about 50 labelled scenarios, a 5-dimension rubric (safety, accuracy, relevance, personalization, tone), and an LLM judge plus spot-checks.

### Gaps
- The exact baseline accuracy figures for PHIA were not extracted.

## Implementation for a small developer: Claude API via serverless proxy, prompt structure, tools, monthly cost

### Takeaway
For one user with a daily digest and about 10 chat sessions a month, the Claude API cost is **about $0.05–$2 per month**, depending on the model:
- **Haiku 5.5** for everything: well under $0.10/month.
- **Sonnet 5.5** for chat plus Haiku 5.5 digests: about $0.60–1.50/month.

Once-daily digests barely benefit from prompt caching (they fall outside the 5-min/1-h TTL), but they can use the Batch API at 50% off. Caching matters within chat sessions.

### Cited Findings
- **Prices per million tokens** (input / 5m cache write / cache hit / output):
  - **Haiku 5.5** (prompts ≤100k): $0.10 / $0.125 / $0.01 / $0.50
  - **Sonnet 5.5**: $2 / $2.50 / $0.10 / $10
  - **Opus 5.5**: $4 / $5 / $0.20 / $20
  - **Haiku 4.5**: $1 / $1.25 / $0.10 / $5
  - **Sonnet 4.6**: $3 / $3.75 / $0.30 / $15
  — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Batch API: 50% discount, e.g., Haiku 5.5 at $0.05/$0.25 and Sonnet 5.5 at $1/$5. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Tool use adds a system prompt of **286 tokens** (Haiku 5.5, Sonnet 5.5 and Opus 5.5 with `tool_choice` auto) on top of the tool definitions and tool_use/tool_result blocks. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Claude 4.7 and later models use a newer tokenizer that produces about **30% more tokens** for the same text. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Cache minimum is 512 tokens on 5.5-generation models, and TTL is 5 min or 1 h. — [Prompt caching docs](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- There is no free API tier; the minimum credit purchase is $5. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)

### Inferences (cost model; token counts are assumptions)
- **Daily digest:** about 3,000 input tokens (system, schema, memory, day summary) + 500 output, once per day.
  - Haiku 5.5: 3k × $0.10/M + 500 × $0.50/M ≈ **$0.00055/day ≈ $0.017/month**; about $0.008 with Batch.
  - Sonnet 5.5: ≈ $0.011/day ≈ **$0.33/month**; about $0.17 with Batch.
  - Caching does not help once-daily calls unless several calls share a prefix within the TTL, e.g., morning and evening cards less than an hour apart with a 1-h cache, or multiple users.
- **Chat:** 10 sessions/month × 4 user turns, with about 1 tool round-trip per turn, so about 8 API calls per session. Each call: about 4k cached prefix (system, tools, memory) + about 2k new tokens (message and tool results) + about 300 output.
  - Sonnet 5.5 per call ≈ 4k × $0.10/M (cache read) + 2k × $2.50/M (written to cache) + 300 × $10/M ≈ $0.0004 + $0.005 + $0.003 ≈ $0.009.
  - × 80 calls ≈ **$0.70/month**, plus a cache write of the prefix per session (about $0.01 × 10).
  - Haiku 5.5 is about 20× cheaper (≈ $0.04/month). Opus 5.5 is about 2× Sonnet 5.5 (≈ $1.50/month).
- **Total:** realistic **≈ $0.10 (all Haiku 5.5) to ≈ $1.50 (Sonnet 5.5 chat + Haiku digests)** per month for one user. Serverless hosting (Cloudflare Workers, Vercel, Supabase Edge) is typically within free tiers at this volume (not verified this session). Add a 30% buffer for the newer tokenizer.
- **Proxy design:**
  - The PWA calls a serverless function that holds the API key and authenticates the user.
  - The function loads `daily_summary` and memory, calls the Messages API, validates the JSON schema and the number check, stores the output, and logs the model and prompt version.
  - A cron job creates digests overnight; the Batch API is fine there because the results aren't needed instantly.
  - Cap chat turns per day, like Bevel's credits, to guard against runaway loops.
- **Model routing (WHOOP-style "collection of LLMs"):** Haiku 5.5 for digests and simple Q&A; Sonnet 5.5 for multi-tool analysis or plan changes; Opus 5.5 is unnecessary for this workload.

### Gaps
- Real token counts depend on prompt design. Measure with Anthropic's token-counting endpoint before finalizing the estimate.
