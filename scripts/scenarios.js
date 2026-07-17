// Diverse founder-pitch scenarios used to bootstrap a fine-tuning dataset.
// Spans industry, stage, data-richness, and red/green-flag mix so the
// resulting model generalizes rather than memorizing one shape of pitch.

export const SCENARIOS = [
  "10-minute grocery delivery app for tier-2 Indian cities. We're 4 months in, burning $80K/month, 15% week-over-week order growth, but gross margin per order is -$2 after discounts and delivery cost.",
  "B2B SaaS for construction project managers, $49/mo per seat. 200 signups from a Reddit post 3 months ago, 30% still active at week 8. No paid marketing yet.",
  "AI copilot for lawyers that drafts contracts. $299/mo, 12 law firms as paying pilots, all 12 renewed after month 1. Founders are ex-BigLaw associates who spent 6 years drafting these exact contracts.",
  "Social app for college students only, invite-only per campus. 40% of invited users are DAU, but we've only launched at 2 campuses and growth outside our founders' own schools has been zero.",
  "We have 40,000 free signups on our habit-tracking app but only 400 converted to the $8/mo plan, and half of those churned within 60 days.",
  "My cofounder wants to pivot to enterprise sales, I want to stay self-serve PLG. We've been stuck on this disagreement for 6 weeks and haven't shipped anything.",
  "Fintech app for gig workers to get instant pay advances. We charge a flat $2 fee per advance. Default rate is 4%, average advance is $60, users request 3x/month.",
  "Hardware startup: a smart water bottle that tracks hydration. We raised $1.2M on Kickstarter, but our contract manufacturer says per-unit cost is 40% higher than quoted and we've already spent half the funding.",
  "D2C skincare brand, $6M revenue last year, 65% of it from one influencer's TikTok videos. That influencer just signed an exclusive deal with a competitor.",
  "We built an AI wrapper around GPT-4 for resume writing, $19 one-time fee, no subscription. 3,000 purchases in 2 months, no marketing spend, all organic from a viral tweet.",
  "Marketplace connecting freelance nurses with hospitals for shift coverage. Take rate is 15%, GMV is $180K/month growing 25% MoM, but our biggest hospital customer just built an internal tool that does the same thing.",
  "Climate tech: direct air capture startup, pre-revenue, 18 months of R&D, need $8M to build a pilot plant. Two PhD founders, no prior startup experience, strong patent portfolio.",
  "We're a Y Combinator company, 3 weeks post-demo-day. $40K MRR growing 8% week over week for the last 6 weeks straight, in enterprise data infrastructure. CAC payback is 4 months.",
  "Edtech app teaching coding to kids, freemium with $15/mo family plan. 100K downloads, 2% conversion to paid, but 70% of paid users are still subscribed after 6 months.",
  "We pivoted twice already — started as a dating app, became a scheduling tool, now we're doing AI meeting notes. Current version is 6 weeks old, 200 users, no revenue yet.",
  "Vertical SaaS for dental clinics, $199/mo. We're the only founder with domain expertise (I ran a dental billing company for 10 years). 85 clinics paying, 2% monthly churn, NRR 118%.",
  "We're spending $40 to acquire each customer via Instagram ads, and average customer lifetime value is $55, with a 3-month average retention before churn on our subscription box.",
  "AI voice agent for restaurant phone orders. 30 restaurants live, saving them an average of 12 hours/week in staff time, but 6 of the 30 have already churned citing 'too many wrong orders.'",
  "Biotech: early-stage diagnostics company, exclusive license to a Stanford lab's IP, need $15M Series A for clinical trials, no revenue for at least 3 years, founders are first-time but the science lead has 2 prior successful exits.",
  "We're an on-demand laundry pickup service in one city, 12% month-over-month revenue growth, but unit economics are break-even at best and require dense population to work — nearest expansion city has half our current city's density.",
];
