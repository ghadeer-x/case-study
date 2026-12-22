# A27 - Co-Founder & CTO Case Study

> Confidential candidate exercise · v1.0

## 1. Business Overview

A27 is a Sanabil Studio venture building the infrastructure for the future of structured finance. The question we ask ourselves is simple: how do we make the end-to-end asset lifecycle in private capital markets more efficient, accurate, and fast for borrowers and lenders?

Private credit runs on documents: credit agreements, term sheets, amendment letters, covenant compliance certificates, collateral schedules. The facts that drive decisions (how much is lent, at what margin, against which collateral, under which covenants) live inside unstructured PDFs and spreadsheets. Today they are re-keyed by hand, tracked in spreadsheets, and checked late. Errors are expensive: a missed covenant threshold or a superseded amendment can mean a mispriced loan, a missed breach, or a failed audit.

A27 combines AI, financial infrastructure, and deep domain expertise to turn that information into structured, auditable, decision-ready data, and to build the platform that manages the asset lifecycle on top of it. Over time, the platform will extend into the tokenization of real-world assets.

**Where we are**. We have validated promising demand in the market and are entering the next stage of growth. Sanabil Studio, our venture builder, backs the company with pre-seed capital (via SAFE at spin-out), legal, finance, HR and admin support, and Investment Committee oversight ahead of a Seed round.

**The role**. You would join as Co-Founder & CTO, owning architecture and engineering from early product to a scalable, secure platform; leading AI-enabled product development; building the team in Riyadh; and staying hands-on with architecture and code in the early phase.

**Representative stack** (judgment matters more than any specific tool): Python, Go, Node.js; Kafka-style event streaming; GCP with regional data-residency requirements; LLM APIs, orchestration frameworks and OCR; relational and NoSQL stores.

### Assumptions for this exercise

Use these as your starting point. You may challenge or extend them, but state when you do.

* A27 has a CEO and no engineers. You are the first technical hire and co-founder.
* Several lenders and borrowers have confirmed the pain point; two have agreed to pilot once there is something usable.
* Pre-seed capital is available but finite. Seed fundraising is expected in roughly 12 months.
* The team is on-site in Riyadh. Pilot customers are Saudi financial institutions and corporates with enterprise procurement and data-residency expectations.
* Tokenization is a long-term direction, not a day-one product.

## 2. The Exercise at a Glance

| Focus | What you submit |
| :--- | :---: |
| Part 1 | Product & technology leadership: vision, strategy, plan, execution (first 90 days and 270 days) Report + 10–12 slide deck |
| Part 2 | Hands-on design and engineering on an AI problem from A27's core platform 10–12 slide architecture deck + GitHub repository |

You will present both parts to a panel (CEO, Sanabil Studio partners, and an external technical advisor) in one ~90-minute session: about 45 minutes per part, including Q&A.

## 3. Ground Rules

* **Time.** You have 72 hours to submit your solution. We expect roughly 8–12 hours of focused work in total. This is deliberately bounded, so scope your work and tell us what you cut.
* **AI tools.** You may use AI assistants, including for code. You must be able to explain and defend every decision and every line. Add a short note in your README on how you used them.
* **Data.** No real A27, client or counterparty data is provided or should be used. Part 2 uses synthetic documents.
* **Originality and IP.** The work is yours. A27 and Sanabil Studio will not use your submission commercially without your consent.
* **Questions.** Send clarifying questions to the hiring contact. Answers that change the brief are shared with all candidates.

## 4. Part 1 - Product & Technology Leadership

**Scenario.** It is your first day as CTO. Using the business overview and assumptions above, tell us how you would lead A27's product and technology from here.

Structure your report around these five sections.

4.1 Vision

* Your 3-year technical vision for A27's platform. What does "infrastructure for the future of structured finance" look like when built well?
* How AI, deterministic logic and human review fit together to turn messy financial information into decision-ready intelligence, and where each is and is not appropriate.
* How the architecture keeps a credible path to real-world-asset tokenization open without over-building for it now.

## 4.2 Strategy

* **Build vs. buy:** what you build, what you buy or integrate (OCR/LLM infrastructure, data providers, KYC/compliance tooling), and why.
* **Data platform:** ingestion, processing, structuring, serving and monitoring of financial data.
Responsible AI: how accuracy, explainability, model monitoring and human-in-the-loop review are designed in.
* **Security, privacy and governance:** what is needed to pass enterprise procurement now and to support regulatory and licensing requirements later.
* **Integration:** how A27 connects to financial institutions, market participants and third-party data providers.

## 4.3 Plan

* A phased roadmap tied to business milestones: pilot success, enterprise readiness, Seed readiness.
* Team plan: which roles you hire, in what order, and what you outsource early.
* Key stack decisions and rationale.
* Top technical and organizational risks and how you mitigate them.

## 4.4 Execution: First 90 Days

Be specific. **For Day 30, Day 60 and Day 90**, give the deliverables, decisions made, hires made or in progress, and how you will know it worked. Include:

* The first architecture decisions you lock in.
* The first AI workflow you put in front of a pilot customer, even in narrow form.
* How you work with the CEO, pilot customers and compliance.

## 4.5 Execution: Day 91–270

* Milestones for team shape, product maturity, security and compliance work (for example, early steps toward SOC 2 or ISO 27001) and tokenization groundwork.
* The metrics you track to show progress toward Seed and enterprise-grade reliability.
* What you deliberately do not do yet, and why.

### Part 1 deliverables

Report, roughly 5–8 pages (2,500–4,000 words), following sections 4.1–4.5.
Slide deck, 10–12 slides summarizing the report for discussion. Suggested flow: framing, vision, strategy (2 slides), roadmap (2), 90-day plan (2), 270-day plan (2), risks, and questions you want the panel to debate.

## 5. Part 2 - Hands-On Design & Engineering

**Problem: Facility Terms Extraction & Review.**

A pilot lender sends A27 a credit facility agreement and its amendment letters. Build a scoped prototype that turns them into **structured, trustworthy, reviewable data** that a downstream covenant-monitoring or credit-risk workflow could rely on.

### 5.1 What the prototype must do

1. Ingest unstructured facility documents (PDF or text) for a facility, including amendments
2. Extract the fields in Appendix B into a structured record.
3. Evidence every field. Each value carries its source (document, location, supporting text) and a confidence score.
4. Apply amendments correctly. The record reflects the currently effective value, with provenance back to the original and the amendment.
5. Validate with deterministic checks where rules exist (formats, currency, date logic, internal consistency) rather than relying on a model.
6. Route to human review. Low-confidence, conflicting or unresolvable fields go to a review queue. A reviewer can accept or correct a value. The system should flag ambiguity rather than guess.
7. Keep an append-only audit trail of every extraction, validation result, review action and change: what, who or which process, when, and why.
8. Serve the data through a simple API (for example: get facility record, list review queue, submit correction, get audit history).
9. Measure accuracy. Include a small evaluation set (at least 3 synthetic facilities, one with an amendment) and report field-level results.

You choose the language, models, OCR approach and framework. A command-line or minimal UI for review is fine. Spend your effort on correctness and design, not polish.

**Alternative problem.** If another AI problem from A27's scope better shows your strengths (for example covenant-breach monitoring or collateral checks), you may substitute it, provided it exercises equivalent skills. Say why in your deck.

### 5.2 Design questions your deck must answer

* What is the data model, and how are evidence, confidence and history represented?
* Where do you use deterministic logic and where an LLM or ML component, and why?
* How is confidence produced, and how do you know it is calibrated?
* How would you measure and improve accuracy over time, including feedback from reviewers?
* What are the failure modes that matter most in a financial setting, and how does the design handle them?
* How are sensitive documents protected (access, residency, retention, model-provider exposure)?
* What changes if this must process thousands of documents per day?
What did you cut to fit the time box, and what do you build next?

### 5.3 Repository expectations

* Runs from a clean checkout following the README.
* README covering setup, how to run the demo and tests, design rationale, known limitations, what you would do with more time, and how you used AI tools.
* Reasonable structure and automated tests around extraction and validation logic.
* Your synthetic documents and evaluation set included.

### Part 2 deliverables

1. **Architecture and design-decision deck**, 10–12 slides. Suggested flow: problem and scope, architecture diagram, data model, key decisions and trade-offs (3 slides including deterministic vs. AI and human-in-the-loop), accuracy approach, security and governance, scale and observability, what was cut, what is next, demo output.
2. **GitHub repository link.** Grant read access to the address we provide.

## 6. Submission & Presentation

* **Submit** the Part 1 report and deck, the Part 2 deck, and the repository link by the deadline we confirm with you.

* **Present** in a single ~90-minute session: about 40 minutes presenting across both parts, the rest in discussion. Expect us to probe your trade-offs, ask you to extend your design live, and challenge assumptions.

**What we look for.** Judgment specific to this domain, not generic AI-platform language; clear thinking about where correctness and auditability matter; realistic scope for a small founding team; working, honest engineering; and clear communication to both engineers and non-technical stakeholders such as bankers and credit officers.

## Appendix A - Synthetic Facility Excerpt (fictional)

Use this to start. Generate additional documents for your evaluation set. All names and figures are fictional. The excerpt is intentionally imperfect, as real documents are.
FACILITY AGREEMENT dated 14 March 2025 between Najd Logistics Holdings LLC (the "Borrower") and Al-Waha Commercial Bank (the "Lender").

1. Facilities. (a) Facility A: a term loan of SAR 75,000,000. (b) Facility B: a revolving credit facility of SAR 25,000,000.
2. Utilisation. Facility A shall be drawn in a single amount on the Utilisation Date, being the date the Lender confirms satisfaction of all conditions precedent.
3. Interest. Interest accrues at 3-month SAIBOR plus the Margin. The Margin is 3.25% per annum, reducing to 3.00% per annum for any Interest Period commencing after delivery of a Compliance Certificate showing Leverage below 2.5:1.
4. Repayment. Facility A matures sixty (60) months after the Utilisation Date and is repayable in quarterly instalments as set out in Schedule 2.
5. Financial Covenants. The Borrower shall ensure that, tested quarterly on a rolling twelve-month basis: (a) Leverage shall not exceed 3.50:1; and (b) Debt Service Cover Ratio shall not be less than 1.25:1. "Leverage" and "Debt Service Cover Ratio" have the meanings given in Schedule 4.
6. Security. First-ranking mortgage over the Property at Plot 14, Second Industrial City, Riyadh, and an assignment of the Borrower's receivables under the Material Contracts.
7. Governing law. The laws of the Kingdom of Saudi Arabia.
AMENDMENT LETTER dated 2 September 2025. With effect from the quarter ending 31 December 2025, the maximum Leverage in clause 5(a) is increased to 4.00:1 for the test dates falling on 31 December 2025 and 31 March 2026 only. All other terms remain unchanged.

## Appendix B — Fields to Extract (minimum)

| Field | Notes |
| :--- | :---: |
| Borrower, Lender | Legal names |
| Agreement date | ISO date |
| Facility name, type, amount, currency | Per facility (A and B) |
| Interest benchmark and margin | Including any step-down condition |
| Utilisation date and maturity	| Capture how maturity is defined; do not invent dates the document does not give |
| Repayment profile | Reference to schedule if the schedule is not provided |
| Financial covenants | Metric, operator, threshold, test frequency, test basis |
| Covenant thresholds currently in effect | After amendments, with effective dates |
| Collateral and security | Type, description, ranking |
| Governing law | |
| Amendments | Date, clauses affected, effective period |