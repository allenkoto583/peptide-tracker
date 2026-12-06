# AI Photo-Based Calorie Estimation: Reverse-Engineering the Pipeline for an iPhone PWA

> **How reliable these notes are.** There were two research rounds. The first was cut short by a tool usage limit. The second checked the important items in full (about 25 web calls). Each source is tagged:
> - **[verified]**: the claim was read this session, either in the full fetched page or in a search-result summary (marked "snippet" where only that was available).
> - **[skill-doc]**: taken from Anthropic's bundled Claude API reference or the live Claude docs.
> - **[prior knowledge, not re-verified]**: from the researcher's background knowledge, with the URL being the best-known canonical location. Only a few minor items still carry this tag; confirm them before relying on them.

## Q1. What does each app actually use?

### Takeaway
- **Cal AI** wraps frontier LLMs from both OpenAI and Anthropic, plus RAG over open food and calorie databases. MyFitnessPal acquired it in March 2026.
- **SnapCalorie** comes from a Google Lens co-founder. It uses its own computer-vision model trained on about 5,000 meals with every ingredient weighed (the Nutrition5k methodology), depth sensors on supported phones, and human reviewers.
- **MyFitnessPal Meal Scan** (2020) is built on Passio's Nutrition-AI. Passio's current platform is a cloud API that routes requests to third-party LLMs.
- **Lose It! Snap It** (2016) is a classifier that shows its top guesses, with the user picking the food and entering the serving size.

The industry has moved from custom CNN classifiers to "vision LLM + nutrient database + user confirmation".

### Cited Findings
**Cal AI**
- TechCrunch (April 2025) reports that Cal AI "uses models from Anthropic and OpenAI and RAG to improve accuracy and is trained on open source food calorie and image databases from sites like GitHub". The founders claimed 90% accuracy in food recognition, and TechCrunch said it could not verify the performance claims. **[verified]** — [TechCrunch](https://techcrunch.com/?p=2979629)
- Co-founders are Zach Yadegari and Henry Langmack, both 18 and in high school at the time. TechCrunch's founder listing also names Jake Castillo and Blake Anderson. The app launched in May 2024 from Roslyn, NY. **[verified]** — [TechCrunch](https://techcrunch.com/?p=2979629); [CBS News](https://www.cbsnews.com/newyork/news/zach-yadegari-cal-ai-founder-long-island)
- **Acquisition confirmed by TechCrunch:** "In March, MyFitnessPal acquired Cal AI for an undisclosed sum after it zoomed ahead of the older calorie app in the app store rankings." MyFitnessPal told TechCrunch that Cal AI "pulled in over $30 million in annual revenue in under two years". The article does not describe Cal AI's technology. **[verified]** — [TechCrunch, 2026-10-08](https://techcrunch.com/2026/10/08/cal-ais-19-year-old-founder-just-raised-10m-for-his-new-ai-startup/)
- The "built on GPT-4o" claim is **not confirmed** by any primary source. TechCrunch only says "models from Anthropic and OpenAI". **[verified absence]**
- A third-party teardown claims Cal AI combines "the phone's depth sensor with an AI model trained on food images". **This is still uncorroborated by any primary source.** The same teardown reports user estimates within about ±20%. **[verified as a claim only]** — [RaftLabs teardown](https://www.raftlabs.com/blog/cal-ai-product-teardown)

**SnapCalorie**
- Co-founder Wade Norris "co-founded Google Lens". The other co-founder, Scott Baron, is "a systems engineer in the aerospace industry". The company raised $3M in June 2023. **[verified]** — [TechCrunch 2023-06-26](https://techcrunch.com/2023/06/26/snapcalorie-computer-vision-health-app-raises-3m/)
- How it works:
  - It "identifies the types of food in a photo and measures the portion size of each to estimate the caloric content".
  - It uses "depth sensors on supported devices for measuring portion size". LiDAR is not named.
  - Norris calls portion estimation "the most important part to reduce error".
  - A "team of human reviewers" adds quality control.

  **[verified]** — [TechCrunch 2023](https://techcrunch.com/2023/06/26/snapcalorie-computer-vision-health-app-raises-3m/)
- Training data: "5,000 meals" photographed by a robotic rig that took "thousands of photos of each meal", with "we weighed out every single ingredient on a scale". Norris argues that labeling food photos after the fact doesn't work because people estimate portions poorly. **[verified]** — [TechCrunch 2023](https://techcrunch.com/2023/06/26/snapcalorie-computer-vision-health-app-raises-3m/)
- Wade Norris is a co-author of Google's Nutrition5k (CVPR 2021, with Thames, Karpur, Xia, Panait, Weyand and Sim). It is a 5,066-dish dataset built with a robotic sensor rig and a scale. SnapCalorie's "5,000 meals, robotic rig, weighed ingredients" description closely matches it. **[verified]** — [arXiv 2103.03375](https://arxiv.org/abs/2103.03375); [Nutrition5k HTML](https://arxiv.org/html/2103.03375v2)
- Claimed accuracy: "reduce the caloric error to under 20%", with no claim of 100% accuracy. The algorithm "may be biased toward American food". Competitors named: Calorie Mama, Lose It, Foodvisor and Bite.AI, which Norris says do not help with portion estimation. **[verified]** — [TechCrunch 2023](https://techcrunch.com/2023/06/26/snapcalorie-computer-vision-health-app-raises-3m/)
- No peer-reviewed SnapCalorie accuracy paper was found, and the July 2026 NIH app comparison did not include SnapCalorie. **[verified absence]**

**MyFitnessPal Meal Scan / Passio**
- Meal Scan launched in 2020, powered by "SRI spin-out Passio". It matches what the camera sees against MyFitnessPal's food database (cited as 14 million verified foods). Users "still need to confirm the foods, portion size, and the nutritional information". A 2024 MyFitnessPal post says it is Premium-only. **[verified, snippet]** — [Passio/Medium launch post](https://medium.com/dish/introducing-myfitnesspal-meal-scan-with-passio-b5f43abbadc); [MyFitnessPal blog](https://blog.myfitnesspal.com/meal-scan/); [Passio case study](https://passio.ai/case-studies/myfitnesspal)
- Passio's member guide for Meal Scan says:
  - Portions are "estimates that the member can adjust before saving".
  - Its notes "are not a measured accuracy claim".
  - Foods filling the frame are easier ("A peach seen only from above can look like an apple").
  - Scanning ingredients before cooking beats scanning a finished mixed dish.

  **[verified]** — [Passio guide](https://passio.ai/blog/essential-guide-to-myfitnesspal-meal-scan)
- Passio's current platform has a photo route ("Identify foods and portions from an image", returning foods, portions and nutrients) and a voice/text route ("Parse spoken or typed meals into foods and portions"). On higher plans the customer picks "the model per request", with "automatic fallback", and "the response names the model used". With Zero Data Retention on, "AI requests go only to Google Vertex AI and to OpenAI GPT text models". Pricing is token-based. **[verified]** — [Passio platform](https://www.passio.ai/platform)
  - This means Passio is now an orchestration layer over third-party LLMs.
- Passio's older Nutrition Hub docs describe remote image recognition that sends a base64 image "to an LLM on Passio's backend". **[verified, snippet]** — [Passio Nutrition AI Hub docs](https://passio.gitbook.io/nutrition-ai-hub)
- Passio's recognition response includes raw AI output fields (name, portion size, weight in grams) plus a list of portions per food, and the docs say to default to 100 g if no portion exists. **[verified, snippet]** — [Passio AI docs summary](https://passio.gitbook.io/nutrition-ai/fundamentals/ai-docs-summary)
- MyFitnessPal's App Store listing says it "updated the brains behind meal scan and voice log for more accurate serving sizes". **[verified, snippet]** — [App Store: MyFitnessPal](https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718)

**Lose It! Snap It**
- Launched in September 2016. The user picks a meal, snaps a photo, and Snap It "presents a few best guesses"; the user then confirms the food and enters the serving size. The company's stated goal was to eventually recognize portion sizes automatically. **[verified, snippet]** — [TechCrunch 2016-09-29](https://techcrunch.com/2016/09/29/lose-it-launches-snap-it-to-let-users-count-calories-in-food-photos/); [Engadget 2016](https://www.engadget.com/2016/09/29/lose-it-snap-it-app/); [MobiHealthNews](https://www.mobihealthnews.com/news/lose-it-now-lets-users-log-foods-their-phones-camera-and-machine-learning-algorithm)
- Launch accuracy figures (87.3%–97.1%) were measured on the Food-101 classification dataset, not on real meals or portions. **[verified, snippet; dated 2016]** — [TechCrunch 2016](https://techcrunch.com/2016/09/29/lose-it-launches-snap-it-to-let-users-count-calories-in-food-photos/)
- Photo logging is still listed as a Premium feature in the current App Store listing. **[verified, snippet]** — [App Store: Lose It!](https://apps.apple.com/app/lose-it-weight-loss-program-and-calorie-counter/id297368629)

**Others**
- SNAQ (Switzerland) built a depth-sensing iPhone X app. A 2020 JMIR mHealth preclinical study found about 12.7% relative error for energy, slightly worse on cooked meals. **[verified, dated 2020]** — [JMIR mHealth 2020;8(3):e15294](https://mhealth.jmir.org/2020/3/e15294)
- Appediet was one of the four apps in the 2026 NIH test (see Q3) and had the smallest underestimate. **[verified]** — [Healio](https://www.healio.com/news/primary-care/20260804/ai-photobased-calorietracking-tools-underestimate-them-by-33)
- Foodvisor (France) offers photo recognition with portion estimation and a correction UI. **[prior knowledge, not re-verified]** — [Foodvisor](https://www.foodvisor.io/)

### Inferences
- **Where the defensible value lies:** (a) a verified nutrient database and the retrieval layer that maps foods to it, (b) the confirm/edit portion UI, and (c) for SnapCalorie, weighed-ground-truth training data, depth sensing and human review. The vision model is now a commodity API call, even for Passio, which routes to Vertex/OpenAI.
- **What a PWA can reproduce:** Cal AI's architecture (frontier vision LLM plus database RAG plus edit UI) almost exactly. It cannot reproduce depth sensing (see Q6).

### Gaps
- No primary engineering write-up of Cal AI's prompt, pipeline or model versions exists publicly, and whether it uses depth data is unconfirmed.
- Which model Passio routes Meal Scan to by default, and whether Meal Scan still uses Passio after the Cal AI acquisition, are unknown.
- Foodvisor's current technology was not verified.

## Q2. Pipeline stages: detection, identification, portion estimation, database mapping, user confirmation, hidden ingredients

### Takeaway
Every app follows the same five stages:
1. Detect and segment the food items.
2. Identify each item.
3. Estimate the portion (volume, then grams).
4. Map each item to a nutrient database entry and scale it.
5. Have the user confirm or edit.

**Portion estimation is the dominant error source.** In Nutrition5k, giving the model the true portion mass cut calorie error from 26.1% to 9.5%, and adding depth or volume cut it to 16.5–18.8%. Hidden fats are the most consistently missed component: apps underestimate fat by about 30 g per meal (NIH 2026).

### Cited Findings
- **Nutrition5k ground truth (Google, CVPR 2021):**
  - Data: 5,066 dishes. One overhead RGB camera and four side-angle RGB cameras at 1920×1080. An Intel RealSense D435 for overhead depth. A scale under the plate recording incremental weight to ±1 g.
  - Nutrition per item = per-gram composition from the USDA Food and Nutrient Database × the incremental weight.

  **[verified]** — [Nutrition5k paper](https://arxiv.org/html/2103.03375v2)
- **Nutrition5k results (Table 3, test set, calorie MAE / % of mean):**

  | Variant | Calorie MAE / % | Mass MAE / % |
  |---|---|---|
  | Predict-the-mean baseline | 150.8 kcal / 60.2% | 124.6 g / 58.5% |
  | 2D direct prediction (RGB only) | 70.6 kcal / 26.1% | 40.4 g / 18.8% |
  | Depth as 4th channel | 47.6 kcal / 18.8% | — |
  | Volume scalar | 41.3 kcal / 16.5% | 29.4 g / 13.7% |
  | **Portion-independent** (true mass supplied, model predicts per-gram density) | **24.1 kcal / 9.5%** | — |

  **[verified]** — [Nutrition5k paper](https://arxiv.org/html/2103.03375v2)
- **Nutrition5k human comparison:** on 10 images, non-nutritionists averaged 53% error estimating mass and nutritionists 41%. The authors call this sample non-exhaustive. **[verified]** — [Nutrition5k paper](https://arxiv.org/html/2103.03375v2)
- Cal AI uses RAG against food calorie databases. This is the "identify, then retrieve database values" pattern. **[verified]** — [TechCrunch](https://techcrunch.com/?p=2979629)
- MyFitnessPal Meal Scan maps recognized foods to MyFitnessPal's database and requires user confirmation of foods and portions. Passio advises scanning ingredients separately because mixed dishes and hidden components are hard. **[verified]** — [Passio guide](https://passio.ai/blog/essential-guide-to-myfitnesspal-meal-scan); [MyFitnessPal blog](https://blog.myfitnesspal.com/meal-scan/)
- SnapCalorie's Norris: portion estimation is "the most important part to reduce error". **[verified]** — [TechCrunch 2023](https://techcrunch.com/2023/06/26/snapcalorie-computer-vision-health-app-raises-3m/)
- Supplying mass to vision LLMs cuts error:
  - Calorie MAPE fell from about 51% (image only) to about 29% with ingredient mass (Virginia Tech thesis, 8 multimodal LLMs).
  - Gemini 2.5 Flash carbohydrate MAPE fell from 56.6% to 39.5% with estimated weight (ACM BCB '25).

  **[verified, snippet]** — [VT thesis](https://vtechworks.lib.vt.edu/items/b67c2a61-f283-41ba-9602-9798306b9529); [ODU / ACM BCB '25](https://digitalcommons.odu.edu/computerscience_fac_pubs/417)
- **Hidden fat:** in the NIH 2026 test, all four commercial apps underestimated fat by about 30 g per meal, and high-fat ketogenic meals caused the most trouble. Carbohydrates were the most consistent. **[verified]** — [News-Medical](https://www.news-medical.net/news/20260726/Photo-based-calorie-tracking-apps-fall-short-in-estimating-meal-nutrition.aspx)
- The Fridolfsson 2025 prompt asked models to "identify components, estimate volume relative to other objects in the image" and output a table. In other words, it used reference objects. **[verified]** — [PMC12513282](https://pmc.ncbi.nlm.nih.gov/articles/PMC12513282/)

### Inferences
- Nutrition5k's 26.1% to 9.5% result says identification and density are relatively easy, and **portion mass is most of the error**. That is why every app ends in a portion-edit step, and why the PWA's portion control is the most important UI element.

**How each stage can be done in a vision-LLM PWA:**
1. **Detect and identify.** One vision-LLM call returns an itemized list. No separate segmentation model is needed.
2. **Portion.** The LLM estimates grams with a range, using plate and utensil priors. The user adjusts.
3. **Database mapping.** Look each item up in USDA FoodData Central (or Open Food Facts for packaged goods) and compute macros = grams × per-100g values.
4. **Confirmation.** Show an editable list before anything is logged.

**Hidden fats.** Given the roughly 30 g fat underestimate, the prompt should emit cooking oil, butter and dressings as separate low-confidence line items. The UI should then ask one-tap questions ("Cooked in oil? About how much?").

### Gaps
- How commercial apps add default fat for cooking methods (e.g., "fried" means +X g oil) is undocumented.
- No source quantifies the gain from multi-angle photos for LLM-based estimation. Nutrition5k captured side angles but its reported benchmarks are overhead-based.

## Q3. Published accuracy: apps and general vision LLMs

### Takeaway
- **Single-photo estimates from frontier vision LLMs typically land at 20–40% MAPE for calories**, depending on dataset and model generation:
  - About 36% for GPT-4o and Claude 3.5 Sonnet on 52 Swedish test photos (2024 models).
  - About 21–24% for Claude 3.7 Sonnet, GPT-4.1 and GPT-4o on 806 controlled-trial meal photos.
- **Errors grow with portion size, toward underestimation.**
- **Commercial apps** (MyFitnessPal, Lose It!, Cal AI, Appediet) **underestimated calories by about 250–345 kcal per meal, roughly a third**, in an NIH study presented July 2026, with Cal AI the worst at −345 kcal.
- **Depth or volume information** gets research systems to about 13–19% error.

### Cited Findings
**Fridolfsson et al. 2025** (*Current Developments in Nutrition* 9(10):107556, University of Gothenburg; analyses run September 2024)
- Setup: 52 standardized photos, each analyzed in a fresh chat. Starch items and meals were shown at 50%, 100% and 150% portions. Ground truth came from weighing, with nutrients from the USDA-based Dietist NET. **[verified]** — [PMC12513282](https://pmc.ncbi.nlm.nih.gov/articles/PMC12513282/)
- MAPE (Table 1):

  | Nutrient | ChatGPT-4o | Claude 3.5 Sonnet | Gemini 1.5 Pro |
  |---|---|---|---|
  | Weight | 36.3% | 37.3% | 65.0% |
  | **Energy** | **35.8%** | **35.8%** | **64.2%** |
  | Carbohydrate | 47.9% | 72.8% | 66.1% |
  | Protein | 60.7% | 61.7% | 109.9% |
  | Fat | 51.8% | 41.7% | 89.6% |

  - Claude's carbohydrate figure is inflated by one error: scrambled eggs read as pasta, giving a 1788% carbohydrate overestimate.
  - Energy correlation (r): Claude 0.78, ChatGPT 0.73, Gemini 0.63.

  **[verified]** — [PMC12513282](https://pmc.ncbi.nlm.nih.gov/articles/PMC12513282/)
- **Bias.** Mean energy bias was small and non-significant for ChatGPT (−10.0 kcal) and Claude (−18.9 kcal). Gemini overestimated (+65.0 kcal). However, "All models exhibited systematic underestimation that increased with portion size", with bias slopes from −0.23 to −0.50. For example, ChatGPT estimated a large lentil curry at 255 g when it weighed 480 g. **[verified]** — [PMC12513282](https://pmc.ncbi.nlm.nih.gov/articles/PMC12513282/)
- **Authors' conclusion:** the models are comparable to traditional self-reported dietary assessment, but "not yet suitable for precise dietary assessment in clinical or athletic populations". **[verified]** — [PMC12513282](https://pmc.ncbi.nlm.nih.gov/articles/PMC12513282/)

**ACETADA benchmark** (Coburn and Zhu, Purdue, arXiv 2507.07048, 2025)
- Setup: 806 pre-meal photos from a controlled feeding trial of 152 adults in Perth. Foods were weighed to 0.1 g and dietitian-verified against AUSNUT. **[verified]** — [arXiv 2507.07048](https://arxiv.org/html/2507.07048v2)
- Baseline calorie MAE / MAPE:

  | Model | Calorie MAE | MAPE |
  |---|---|---|
  | Claude 3.7 Sonnet | 181.7 kcal | 23.9% |
  | GPT-4.1 | 170.0 kcal | 23.3% |
  | GPT-4o | 165.8 kcal | 24.5% |
  | Gemini 2.5 Pro | 211.0 kcal | 34.1% |
  | Qwen2.5-VL 72B | 276.0 kcal | 33.9% |
  | LLaMA-3.2-Vision 90B | 496.5 kcal | 66.2% |

  **[verified]** — [arXiv 2507.07048](https://arxiv.org/html/2507.07048v2)
- **Effect of metadata.** Adding GPS venue, timestamp/meal type and food-list metadata reduced error for every model:
  - Claude 3.7 went to 153.8 kcal / 21.3% (with gps+timestamp+food).
  - GPT-4.1 went to 153.2 kcal / 21.3%.
  - Average reduction was about 76 kcal across models.
  - The "Expert Persona" prompt modifier gave the largest reduction (about 75 kcal on average).

  **[verified]** — [arXiv 2507.07048](https://arxiv.org/html/2507.07048v2)

**NIH / NIDDK commercial app test** (Hengist and Charles, NUTRITION 2026, July 2026; conference abstract, not yet peer-reviewed)
- Setup: 102 meals from a controlled metabolic kitchen (ingredients weighed to 0.1 g) were photographed in a standardized way and run through four apps. **[verified]** — [News-Medical](https://www.news-medical.net/news/20260726/Photo-based-calorie-tracking-apps-fall-short-in-estimating-meal-nutrition.aspx)
- Mean calorie underestimate (95% CI):

  | App | Underestimate |
  |---|---|
  | Appediet | 252 kcal (210–295) |
  | MyFitnessPal | 327 kcal (269–385) |
  | Lose It! | 333 kcal (282–383) |
  | Cal AI | 345 kcal (296–392) |

  **[verified, snippet]** — [Healio](https://www.healio.com/news/primary-care/20260804/ai-photobased-calorietracking-tools-underestimate-them-by-33); [Nutritional Outlook](https://www.nutritionaloutlook.com/view/study-finds-popular-ai-calorie-tracking-apps-underestimate-meal-energy-by-about-a-third)
  - Healio's headline puts the underestimate at about 33%.
- Other findings:
  - All four apps underestimated fat by about 30 g. Cal AI and Lose It! underestimated carbohydrates by about 14 g.
  - MyFitnessPal and Lose It! did better on higher-calorie meals.
  - Ketogenic, high-fat meals were the worst.
  - Hengist: "These apps tend to underestimate calories, especially from fats… so what they actually ate is likely higher than what the app shows."
  - The articles imply, but do not state, that portions were not user-corrected.

  **[verified]** — [News-Medical](https://www.news-medical.net/news/20260726/Photo-based-calorie-tracking-apps-fall-short-in-estimating-meal-nutrition.aspx); [HealthDay](https://www.healthday.com/health-news/nutrition/how-accurate-are-photo-based-calorie-apps-4-are-put-to-the-test)

**Other studies**
- **Nutrients 2026, 18(12):2017**, "Prompt Engineering and Model Selection for LLM-Based Nutritional Estimation from Food Images: A Multi-Dataset Investigation":
  - Compared Claude Haiku 4.5, Sonnet 4.6 and Opus 4.6 on three datasets, including NutriImage (Japanese meals), estimating energy, protein, fat, carbohydrate and salt.
  - Concluded that Sonnet gives the best cost-performance balance.
  - Also tested a "visual estimation" prompt that tells the model not to read text or numbers in the image.
  - The full text returned HTTP 403, so numeric results were not obtained.

  **[verified, snippet]** — [MDPI Nutrients 18:2017](https://www.mdpi.com/2072-6643/18/12/2017/htm); [CiteDrive](https://www.citedrive.com/en/discovery/prompt-engineering-and-model-selection-for-llm-based-nutritional-estimation-from-food-images-a-multi-dataset-investigation/)
- **Virginia Tech thesis (September 2025):** GPT-4o had the lowest MAPE of 8 models. Calorie MAPE was about 51% from the image alone and about 29% with ingredient mass. **[verified, snippet]** — [VTechWorks](https://vtechworks.lib.vt.edu/items/b67c2a61-f283-41ba-9602-9798306b9529)
- **2026 *Scientific Reports* study (reported via a JMIR news item):** across 40 vision-language models, Gemini 3 Pro ranked highest. Claude was not tested. **[verified, snippet only]** — [JMIR 2026;e117100](https://www.jmir.org/2026/1/e117100)
- **Nutrition5k:** RGB-only direct prediction reached 26.1% calorie error, depth or volume input 16.5–18.8%, and true mass supplied 9.5% (see Q2). **[verified]** — [Nutrition5k paper](https://arxiv.org/html/2103.03375v2)
- **SNAQ depth app (2020):** about 12.7% energy error. **[verified, dated]** — [JMIR mHealth 2020](https://mhealth.jmir.org/2020/3/e15294)
- **Vendor claims, not independently validated:** Cal AI says 90% recognition accuracy ([TechCrunch](https://techcrunch.com/?p=2979629)). SnapCalorie says under 20% calorie error with human review ([TechCrunch 2023](https://techcrunch.com/2023/06/26/snapcalorie-computer-vision-health-app-raises-3m/)). Lose It! reported 87–97% recognition on Food-101 in 2016 ([TechCrunch 2016](https://techcrunch.com/2016/09/29/lose-it-launches-snap-it-to-let-users-count-calories-in-food-photos/)). **[verified]**

### Inferences
- **Treat a raw single-photo estimate as roughly ±25–35%, biased low on big or fatty meals.** In a personal app, a "portion correction" step and an explicit "added fats" prompt directly target the two documented failure modes.
- **Cal AI's LLM-based estimates did no better than older-style apps** in the NIH test (−345 kcal versus −252 to −333 kcal). An LLM wrapper by itself is not a fix; the edit and confirm loop matters more.
- **Newer models are untested.** Claude Sonnet and Opus 4.6+ and 5.x, GPT-5/6 and Gemini 3+ are not covered by the numbers above. The Nutrients 2026 paper is the only Claude 4.x evaluation found. A personal eval (10–20 home meals weighed on a kitchen scale) is needed to know real accuracy for whichever model is chosen.

### Gaps
- The Nutrients 2026 Claude 4.5/4.6 numeric results could not be read (HTTP 403).
- No percentage error per app from the NIH study was found, and the mean meal energy was not reported. "About a third" comes from Healio's headline.
- No study tested SnapCalorie.

## Q4. Prompt and structured-output patterns, and accuracy techniques

### Takeaway
Have the vision LLM itemize foods, estimate grams with a range, list hidden fats separately and give a database search term. Compute macros from USDA FoodData Central rather than trusting the LLM's numbers, mirroring Cal AI's RAG and Passio's portion lists. Add cheap context (meal time, venue type, the user's own notes). Always end with an editable confirmation step. Use the API's native JSON-schema structured output.

### Cited Findings
- Claude structured outputs use `output_config: {format: {...}}` with a JSON schema, validated by `client.messages.parse()`. The older `output_format` is deprecated. Assistant prefill returns a 400 on current models. `strict: true` on a tool guarantees schema-valid input. **[skill-doc]** — [Claude structured outputs docs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- Contextual metadata reduced calorie error for all 8 models tested (about 76 kcal on average), and an "Expert Persona" modifier gave about a 75 kcal reduction. **[verified]** — [arXiv 2507.07048](https://arxiv.org/html/2507.07048v2)
- Supplying weight or mass roughly halves the error (Nutrition5k 26.1% to 9.5%; VT thesis about 51% to about 29%). **[verified]** — [Nutrition5k](https://arxiv.org/html/2103.03375v2); [VTechWorks](https://vtechworks.lib.vt.edu/items/b67c2a61-f283-41ba-9602-9798306b9529)
- Asking the model to estimate volume "relative to other objects in the image" was the standard prompt in Fridolfsson 2025. **[verified]** — [PMC12513282](https://pmc.ncbi.nlm.nih.gov/articles/PMC12513282/)
- The Nutrients 2026 study tested a prompt telling the model not to read text or numbers in the image, likely to stop it copying label values. **[verified, snippet]** — [MDPI Nutrients 18:2017](https://www.mdpi.com/2072-6643/18/12/2017/htm)
- Cal AI uses RAG over food databases. Passio returns a portion list per food, with a 100 g default. **[verified]** — [TechCrunch](https://techcrunch.com/?p=2979629); [Passio AI docs](https://passio.gitbook.io/nutrition-ai/fundamentals/ai-docs-summary)
- OpenAI and Gemini support equivalent JSON-schema output (`response_format` json_schema; `responseSchema`). **[prior knowledge, not re-verified]** — [OpenAI structured outputs](https://platform.openai.com/docs/guides/structured-outputs); [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output)
- USDA FoodData Central has a free REST API (with a key) covering Foundation, SR Legacy, FNDDS and Branded foods, and Open Food Facts has a free barcode API. **[prior knowledge, not re-verified]** — [FDC API guide](https://fdc.nal.usda.gov/api-guide); [Open Food Facts API](https://openfoodfacts.github.io/openfoodfacts-server/api/)

### Inferences

**Recommended JSON schema** (design proposal):
```json
{
  "items": [{
    "name": "grilled chicken breast",
    "fdc_search_term": "chicken breast, grilled, skinless",
    "grams_estimate": 150, "grams_low": 110, "grams_high": 200,
    "is_hidden_ingredient": false,
    "confidence": 0.8,
    "llm_kcal": 248, "llm_protein_g": 46, "llm_carbs_g": 0, "llm_fat_g": 5.4,
    "portion_reasoning": "palm-sized, ~2cm thick, on ~27cm plate"
  }],
  "likely_hidden": [{"name": "olive oil (cooking)", "grams_estimate": 10, "confidence": 0.4}],
  "clarifying_questions": ["Was the chicken cooked in oil or butter?"],
  "reference_objects_seen": ["fork", "dinner plate"],
  "image_quality_issues": []
}
```

**Server flow**
1. Send the downscaled image(s) plus the user's note, the time of day, an optional venue type ("home" or "restaurant"), and a saved plate diameter.
2. The vision LLM returns the schema above (expert dietitian persona; tell it to put cooking fats on separate lines and to give ranges).
3. Run parallel FoodData Central searches on `fdc_search_term`, optionally with a cheap LLM picking the best of the top 5 matches.
4. Compute database macros = grams × per-100g values.
5. Flag items where database and LLM values differ by more than 30%.
6. Return both sets of numbers to the client.

**Client confirmation UI**
- A gram slider per item, starting at `grams_estimate` and showing the low–high range.
- One-tap chips for the clarifying questions.
- A "+ added fat" quick button, since fat is the documented weakest macronutrient.
- Nothing is logged until the user confirms.

**Countering the documented biases**
- Nudge the default up for large portions (models underestimate more as portions grow).
- Always surface the fat line items.

**Personal memory**
- Store confirmed meals and offer "same as last time" for repeat meals.
- Include the user's frequent foods and typical portions in the prompt context.

### Gaps
- No published head-to-head comparison of "LLM macros directly" against "LLM itemization plus database lookup" was found.
- No quantified LLM gain from adding a reference card or hand to the photo was found beyond the generic "relative to other objects" prompt.

## Q5. Cost per scan, latency, privacy

### Takeaway
With a photo downscaled to about 1024 px, a scan costs about **$0.0007 on Claude Haiku 5.5, $0.014 on Sonnet 5.5 and $0.027 on Opus 5.5**. Comparable small OpenAI and Gemini models (gpt-6-luna, gpt-5-nano, Gemini 2.5/3.1 Flash-Lite) are in the same fraction-of-a-cent range. Personal use costs pennies to a few dollars a month. For privacy, strip EXIF, keep keys server-side, and review provider retention terms.

### Cited Findings
- Claude image cost is `⌈width/28⌉ × ⌈height/28⌉` visual tokens (28×28-pixel patches).

  | Tier | Models | Max long edge | Max tokens |
  |---|---|---|---|
  | High-resolution | Claude 4.7 and later | 2,576 px | 4,784 |
  | Standard | Other models | 1,568 px | 1,568 |

  - Examples: a 1000×1000 image costs 1,296 tokens; a 1920×1080 image costs 2,691 tokens on the high-resolution tier.
  - The docs advise downsampling when the extra fidelity isn't needed.
  - Formats: JPEG, PNG, GIF, WebP. Limit: 10 MB base64 per image on the Claude API.
  - The docs warn that heavy JPEG compression can introduce harmful artifacts.

  **[verified]** — [Claude vision docs](https://platform.claude.com/docs/en/build-with-claude/vision)
- Claude prices per 1M tokens (input / output), cached 2026-11-03:

  | Model | Input | Output |
  |---|---|---|
  | Haiku 5.5 | $0.10 | $0.50 |
  | Sonnet 5.5 | $2 | $10 |
  | Opus 5.5 | $4 | $20 |

  Opus 5.5 always thinks, defaults to `medium` effort, and bills thinking tokens as output; use `effort: "low"` for extraction tasks. **[skill-doc]** — [Anthropic pricing](https://claude.com/pricing)
- OpenAI API prices per 1M tokens (Standard tier):

  | Model | Input | Output |
  |---|---|---|
  | gpt-6.2-sol | $2.00 | $10.00 |
  | gpt-6.1-terra | $1.00 | $5.00 |
  | gpt-5.4-mini | $0.75 | $4.50 |
  | gpt-5-mini | $0.25 | $2.00 |
  | gpt-5.4-nano | $0.20 | $1.25 |
  | gpt-6-luna | $0.10 | $0.50 |
  | gpt-5-nano | $0.05 | $0.40 |

  The pricing page does not state image-token accounting for these models. **[verified]** — [OpenAI API pricing](https://developers.openai.com/api/docs/pricing)
- Gemini API prices per 1M tokens (paid tier):

  | Model | Input | Output |
  |---|---|---|
  | Gemini 3.1 Pro Preview | $2.00 | $12.00 |
  | Gemini 3 Flash Preview | $0.50 | $3.00 |
  | Gemini 3.8 / 3.6 Flash | $0.75 (rising to $1.50 on 2027-01-01) | $3.75 |
  | Gemini 3.1 Flash-Lite | $0.25 | $1.50 |
  | Gemini 2.5 Flash-Lite | $0.10 | $0.40 |

  An input image costs 560 tokens on Gemini 3 Pro Image; image-token counts for the text models were not stated. **[verified]** — [Gemini pricing](https://aistudio.google.com/docs/pricing)
- Passio's Zero Data Retention mode restricts AI requests to Google Vertex AI and OpenAI GPT text models. This shows commercial vendors treat food-photo retention as a selling point. **[verified]** — [Passio platform](https://www.passio.ai/platform)

### Inferences
**Worked Claude estimate** for a 1024×768 JPEG:

| Component | Tokens |
|---|---|
| Image: ⌈1024/28⌉ × ⌈768/28⌉ = 37 × 28 | 1,036 |
| System prompt and schema | ~800 |
| **Total input** | **~1,840** |
| JSON output | ~600 |
| Thinking at low effort (allowance) | ~400 |
| **Total output** | **~1,000** |

| Model | Input cost | Output cost | Per scan | 5 scans/day for 30 days |
|---|---|---|---|---|
| Haiku 5.5 | $0.00018 | $0.0005 | ≈ $0.0007 | ≈ $0.10/month |
| Sonnet 5.5 | $0.0037 | $0.010 | ≈ $0.014 | ≈ $2/month |
| Opus 5.5 | $0.0074 | $0.020 | ≈ $0.027 | ≈ $4/month |

- A text-only "describe your meal" request on Sonnet 5.5 costs about $0.012.
- **Model choice:** start with Sonnet 5.5 at low effort (consistent with the Nutrients 2026 finding that Sonnet was the best cost-performance among the Claude models tested). A/B test it against Haiku 5.5 on a weighed-meal eval set. At these prices, per-scan cost is not a meaningful constraint for one user.
- **Latency:** not measured. Expect a few seconds per call, dominated by output generation. Keep the output schema compact, use low effort, and run the database lookups in parallel.
- **Privacy:**
  - Re-encode through a canvas, which drops EXIF and GPS data.
  - Send through a personal proxy with an auth token and rate limit.
  - Don't log raw images server-side.
  - Review each provider's API retention terms; these were not verified in this research.

### Gaps
- Measured latency for vision calls was not gathered.
- OpenAI and Gemini image-token rules for their current text models were not found on the pricing pages; check their vision docs.
- Provider data-retention and training policies were not verified.

## Q6. Web/PWA constraints on iPhone Safari

### Takeaway
iOS Safari has supported `<input type="file" accept="image/*" capture="environment">` since iOS 6 (caniuse lists support through 27.2). It is the simplest, most reliable way for a PWA to open the rear camera. No web API exposes LiDAR or depth, so the PWA must rely on the LLM's monocular estimate, context and user correction. A small server proxy is required to hold the LLM and FoodData Central keys. A native wrapper later could add depth (SnapCalorie-style), the one signal shown to cut error substantially (Nutrition5k 26.1% to 16.5–18.8%).

### Cited Findings
- `capture` on `<input type="file">` selects the camera: `environment` means the outward-facing camera and `user` the user-facing one. MDN says it works "better on mobile devices", that it is "not Baseline", and that desktop browsers usually show a normal file picker. **[verified]** — [MDN capture attribute](https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/capture)
- caniuse marks HTML Media Capture as supported on Safari iOS from version 6 through 27.2. **[verified]** — [caniuse: html-media-capture](https://caniuse.com/html-media-capture)
- Claude accepts JPEG, PNG, GIF and WebP (not HEIC), up to 10 MB base64 per image, and downscales anything over the model's limits. Pre-resizing reduces latency and cost. **[verified]** — [Claude vision docs](https://platform.claude.com/docs/en/build-with-claude/vision)
- Depth materially helps portion estimation: in Nutrition5k, calorie error was 26.1% from RGB alone, 18.8% with depth as an input channel and 16.5% with a volume scalar. **[verified]** — [Nutrition5k paper](https://arxiv.org/html/2103.03375v2)
- SnapCalorie uses "depth sensors on supported devices", which is a native-app capability. **[verified]** — [TechCrunch 2023](https://techcrunch.com/2023/06/26/snapcalorie-computer-vision-health-app-raises-3m/)
- `getUserMedia` requires HTTPS and has worked in iOS home-screen PWAs since iOS 13.4. WebXR depth sensing is not available in iOS Safari, and native apps get depth via ARKit and AVDepthData. `createImageBitmap` plus canvas `toBlob('image/jpeg')` re-encodes the image, which drops EXIF and converts HEIC to JPEG. **[prior knowledge, not re-verified]** — [MDN getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia); [Apple AVDepthData](https://developer.apple.com/documentation/avfoundation/avdepthdata); [MDN createImageBitmap](https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap)

### Inferences
**Recommended PWA build**
1. **Capture.** A "Snap meal" button uses `<input type="file" accept="image/*" capture="environment">` (native camera UI). A second button without `capture` picks from the library. Allow 1–2 photos (top-down plus an angled view).
2. **Pre-process in the browser.**
   - `createImageBitmap(file)`.
   - Scale the long edge to about 1024–1280 px.
   - `canvas.toBlob('image/jpeg', 0.85)`.
   - Base64 encode.
   - This produces a JPEG (Claude doesn't take HEIC), strips EXIF and GPS, and keeps the image near 1,000–2,000 visual tokens.
3. **Proxy.** A Cloudflare Worker or Vercel function holds the LLM and FDC keys, validates a personal bearer token, rate-limits requests, calls the LLM with a JSON schema, runs the FDC lookups and returns items.
4. **UI.** Editable items with gram sliders, chips for the clarifying questions and an "added fat" button. Save confirmed meals to the existing local store.
5. **Offline.** Queue unsent photos in IndexedDB and retry when the app is next opened.

**Native-wrapper upgrade path.** Capacitor plus a Swift plugin could capture AVDepthData or ARKit depth on LiDAR iPhones and pass an estimated food height or volume to the LLM as metadata. This is the closest a hobby app can get to SnapCalorie's depth advantage.

### Gaps
- `getUserMedia` behavior in standalone PWAs on current iOS (permission persistence) was not re-verified.
- Whether iOS's `capture` flow delivers HEIC or JPEG to the page on current iOS was not verified. Re-encoding through a canvas makes this moot.

## Q7. Text/voice logging ("describe your meal") as a complementary feature

### Takeaway
Natural-language logging is now standard:
- MyFitnessPal Voice Log launched in December 2024 (prototyped by Tribe AI on Claude via AWS Bedrock).
- Passio sells a voice/text route that parses meals into foods and portions.
- Research shows image-plus-text input beats image alone.

For a PWA, a "describe your meal" text box (with iOS keyboard dictation, so no speech API is needed) that feeds the same LLM-plus-FDC pipeline is cheap and often more accurate than a photo, especially for the hidden fats that photos miss.

### Cited Findings
- MyFitnessPal "Voice Log" went live in December 2024 for US Premium members on iOS and Android, in English. Per the help center it requires app version 24.35.0+ and a connection, and cannot log custom items, Quick Add, weight, exercise or water. **[verified]** — [PR Newswire](https://prnewswire.com/news-releases/say-it-log-it-myfitnesspal-unveils-voice-log-302329040.html); [MyFitnessPal Help: Voice Logging](https://support.myfitnesspal.com/hc/en-us/articles/30332897072269-Voice-Logging)
- Tribe AI built MyFitnessPal's voice-logging prototype in a four-week sprint using AWS Bedrock and Anthropic Claude models. The search summary named Claude 2, which is unconfirmed. The prototype logged multiple items from one utterance. **[verified, snippet]** — [Tribe AI case study](https://www.tribe.ai/case-studies/myfitnesspal-case-study)
- Passio's platform offers a voice/text route: "Parse spoken or typed meals into foods and portions". **[verified]** — [Passio platform](https://www.passio.ai/platform)
- Image-text pairs improve calorie estimation over image alone ("Multimodal ML: Quantifying the Improvement of Calorie Estimation Through Image-Text Pairs"). **[verified, title/snippet]** — [arXiv 2511.11705](https://arxiv.org/pdf/2511.11705)
- Supplying a dietitian-verified food list as metadata reduced LLM calorie error in ACETADA. A user's typed description is a weaker version of the same signal. **[verified]** — [arXiv 2507.07048](https://arxiv.org/html/2507.07048v2)
- A competitor blog (Nutrola) claims MyFitnessPal lacks voice logging. This is contradicted by MyFitnessPal's official sources and should be treated as unreliable marketing. **[verified]** — [Nutrola blog](https://nutrola.app/en/blog/why-does-myfitnesspal-not-have-voice-logging)

### Inferences
- **One endpoint for both.** `/estimate` can accept `{images?: [], text?: string}`. With text only, the same schema applies, and quantities the user states ("2 eggs, 1 tbsp butter") override LLM guesses. This is the most accurate path because the user supplies the mass, the variable Nutrition5k shows matters most.
- **Photo plus note.** Encourage a one-line note with photos ("cooked in olive oil, restaurant"). It directly fixes the fat underestimation documented by NIH.
- **Dictation.** iOS keyboard dictation works in any text field with no API work. The Web Speech API is an option but was not verified for reliability in standalone PWAs.

### Gaps
- Cal AI's and SnapCalorie's current text and voice features were not verified.
- No study was found comparing the accuracy of text-only and photo-only LLM logging.
