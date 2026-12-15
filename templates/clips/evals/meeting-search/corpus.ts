/**
 * Invented meetings at an invented company, Brightwater Supply, for the
 * meeting search eval. Nothing here is real, so it can be sent to an
 * embedding model. Plain data with no imports: the eval's helper scripts
 * read it with Node alone.
 */

export interface EvalMeeting {
  /** Stable id the cases name. */
  key: string;
  title: string;
  /** The meeting's AI summary. */
  summary: string;
  /** What was said, one segment every 20 seconds. */
  segments: string[];
  /**
   * Filler segments said before `segments`, so they start this many
   * segments, 20 seconds each, into the call.
   */
  delay?: number;
}

/** One segment of a call every 20 seconds. */
export const SEGMENT_MS = 20_000;

/**
 * Chatter about nothing the cases ask, said at the start of long calls so
 * their answers come 45 minutes in, past the first 15 minutes that meaning
 * search embedded by default.
 */
export const FILLER = [
  "The design team finished the new icon set and is waiting for a last round of comments from the support leads before it goes into the next release.",
  "Somebody asked whether the third floor printer has been fixed, and facilities said the replacement part arrives on Thursday, so please keep using the one by the kitchen.",
  "We renamed the small meeting rooms after rivers, so if your calendar still says Room 4B it now means the Danube, and the signs go up next week.",
  "The documentation cleanup is about halfway done; the old setup guides are archived and the remaining pages need an owner before the end of the month.",
  "There is a reminder that team photos are on Wednesday morning, and the photographer will be in the lobby from nine until noon.",
  "The internal wiki search was slow for a few hours yesterday because of a misconfigured cache, which has been rolled back and is back to normal.",
  "Two people from the platform group will give a talk at the regional developer meetup, and they would love a few volunteers to sit in on a dry run.",
  "The slide template got a refresh with the new colors, and the old one will stop showing up in the shared drive after Friday.",
  "We are moving the weekly standup fifteen minutes later on Mondays so that people who commute by train can make it on time.",
  "The plants on the second floor need someone to water them while the usual volunteer is out, so there is a sign-up sheet by the window.",
  "Support closed more tickets than it opened for the fourth week running, mostly thanks to the new macros for common questions.",
  "The coffee machine on the fourth floor now takes the new badge, and the old punch cards will keep working until they run out.",
  "We ordered more whiteboard markers because every room seems to have only the dried-out ones, and there will be a basket in the supply closet.",
  "The analytics dashboards were moved to a new folder structure, so bookmarks to the old links will redirect for a while and then stop.",
  "Someone proposed a book club for the engineering team, and the first pick is a history of the shipping container, which seems fitting.",
  "The visitor badge printer at reception is working again after the driver update, so guests should no longer wait at the front desk.",
  "There is a new channel for sharing photos of pets, and it is already the busiest channel in the company by a wide margin.",
  "The quarterly volunteering day is set for the community garden, and buses leave from the parking lot at eight in the morning.",
  "Legal finished reviewing the updated website footer, and the new copyright line goes live with the next content deploy.",
  "The bike racks in the garage are full most mornings, so facilities is looking at adding another row near the elevator.",
];

export const MEETINGS: EvalMeeting[] = [
  {
    key: "it-onboarding",
    title: "IT sync",
    summary:
      "Equipment for people starting next month, and the help desk queue.",
    segments: [
      "Let's start with the starters joining on the third of next month.",
      "Hardware for anyone starting with us now goes out by courier five working days before their first day, so it's waiting at home when they log in.",
      "Each kit is the standard fourteen-inch machine, a charger and a headset; engineers can ask for the bigger screen model.",
      "The help desk queue is down to about thirty open requests, mostly password resets.",
      "We'll check the courier tracking every Friday so nothing gets stuck at a depot.",
    ],
  },
  {
    key: "office-move",
    title: "Facilities planning",
    summary: "Where the team goes when the lease ends, and the timeline.",
    segments: [
      "The lease on the Harbor Street floor ends in April and the landlord won't extend it.",
      "We've signed for two floors at the Mill Yard building across the river, the old textile factory that was converted last year.",
      "Moving day is the second weekend of April, and everybody packs their own desk on the Friday before.",
      "Parking at the new place is in the garage under the building, and there's a bike room on the ground floor.",
      "Desks are assigned by team, and the quiet room ends up on the top floor by the windows.",
    ],
  },
  {
    key: "enterprise-pricing",
    title: "Pricing review",
    summary: "Changes to what the largest accounts are charged from next year.",
    segments: [
      "The top tier hasn't changed price in three years while support costs for those accounts doubled.",
      "From January, accounts on the top tier go from forty to forty-six dollars per seat each month, which is a fifteen percent increase.",
      "Anyone renewing before December keeps the old rate for one more year.",
      "Sales wants a script for the conversations, and finance will send a one-page explanation of what the extra money pays for.",
      "Small and medium plans stay exactly where they are.",
    ],
  },
  {
    key: "churn-analysis",
    title: "Retention deep dive",
    summary: "Exit interviews from accounts that left last quarter.",
    segments: [
      "We talked to twenty-two accounts that didn't renew last quarter.",
      "The biggest reason they gave was that the reporting was too slow for their finance teams at month end.",
      "Second was that a competitor bundled shipping insurance, which we don't offer.",
      "A handful said their champion left and the new person never got trained.",
      "We'll bring the reporting fix forward and look at a partner for insurance.",
    ],
  },
  {
    key: "phishing-incident",
    title: "Security review",
    summary:
      "What happened with last week's suspicious email and what changes now.",
    segments: [
      "On Tuesday about forty people got an email that pretended to be from our single sign-on page.",
      "It linked to a lookalike site that asked for passwords, and three people typed theirs in before we pulled it.",
      "We reset those three accounts within the hour and saw no access from outside.",
      "Starting next week, everyone has to use a hardware key or the authenticator app; text message codes are going away.",
      "There will be a short training on spotting fake sign-in pages.",
    ],
  },
  {
    key: "data-hiring",
    title: "Headcount planning",
    summary: "Open roles for the data platform team this half.",
    segments: [
      "The data platform team gets four new engineering roles this half, two senior and two mid-level.",
      "We want the first two people in seats by the end of March so they can own the pipeline rewrite.",
      "The take-home exercise is being replaced with a paired session, because people kept dropping out.",
      "Each candidate meets the team lead, two engineers and someone from analytics.",
      "Referral bonuses apply to these roles as usual.",
    ],
  },
  {
    key: "holiday-closure",
    title: "December all-hands",
    summary: "End-of-year updates, including when the offices close.",
    delay: 135,
    segments: [
      "One more thing before we go: the offices will be closed from the twenty-fourth of December through the second of January.",
      "Nobody needs to take personal days for that stretch; it's on top of your normal allowance.",
      "Support keeps a skeleton rota, and those people get the time back in January.",
    ],
  },
  {
    key: "travel-per-diem",
    title: "Finance policy update",
    summary: "Changes to travel expenses and how they're approved.",
    segments: [
      "We're simplifying what people can claim when they're on the road for work.",
      "Instead of receipts for every lunch, you get a flat sixty dollars per day for food in most cities and eighty in the expensive ones.",
      "Hotels still need a receipt and should be booked through the travel tool.",
      "Managers approve trips in advance; the expense report itself is approved automatically if it's under the limits.",
      "This starts with trips booked after the first of the month.",
    ],
  },
  {
    key: "database-migration",
    title: "Platform weekly",
    summary: "The plan for moving the main database to the new cluster.",
    segments: [
      "The new database cluster passed its load test on Wednesday.",
      "We'll cut over the primary on Saturday the eighteenth, starting at six in the morning, with about two hours of read-only time.",
      "Customers get an email two days ahead, and the status page will show the maintenance window.",
      "Rollback is to switch the connection string back; we'll keep the old cluster warm for a week.",
      "On-call for that weekend is Priya and Marcus.",
    ],
  },
  {
    key: "android-crash",
    title: "Mobile triage",
    summary: "The top crash in the Android app and the fix.",
    segments: [
      "Crash reports on Android jumped after the latest operating system update.",
      "The app dies when it tries to use the camera for barcode scanning, because the new version changed how permissions are granted in the background.",
      "We have a fix that asks for the permission again in the foreground; it goes out in the next build.",
      "About eight percent of active users are on the new version, so it's worth a hotfix rather than waiting.",
      "iOS is unaffected.",
    ],
  },
  {
    key: "spring-campaign",
    title: "Marketing standup",
    summary: "Launch timing for the spring promotion.",
    segments: [
      "The spring sale creative is done and approved.",
      "We go live on the twentieth of March with twenty percent off annual plans for two weeks.",
      "Email goes first at eight in the morning, then social and paid ads at noon.",
      "The landing page needs one more pass on the mobile layout.",
      "We'll measure against last year's autumn promotion.",
    ],
  },
  {
    key: "parental-leave",
    title: "People team all-hands",
    summary: "Benefits changes for next year.",
    delay: 135,
    segments: [
      "The last item is the family policy, which a lot of you asked about.",
      "Starting in January, every parent gets twenty weeks fully paid after a birth or adoption, up from twelve.",
      "You can take it in up to three blocks within the first year.",
    ],
  },
  {
    key: "quarterly-results",
    title: "Q3 business review",
    summary: "How the quarter closed against plan.",
    segments: [
      "We closed the third quarter at eleven point two million in bookings.",
      "That's eight percent above the number we set in the plan, mostly from expansion in existing accounts.",
      "New logos came in a little under target, which we'll talk about separately.",
      "Gross margin held at seventy-one percent.",
      "The board deck goes out on Monday.",
    ],
  },
  {
    key: "cloud-contract",
    title: "Vendor review",
    summary: "Renewal terms with our infrastructure provider.",
    segments: [
      "The infrastructure contract comes up for renewal in February.",
      "They offered thirty percent off list if we commit to three years instead of renewing annually, and we're inclined to take it.",
      "The commitment is on total spend, so we can still move workloads between services.",
      "Legal wants an exit clause if they get acquired.",
      "We'll sign by the end of January.",
    ],
  },
  {
    key: "accessibility-audit",
    title: "Web quality review",
    summary: "Findings from the outside accessibility audit.",
    segments: [
      "The audit firm sent its report on the customer portal.",
      "The worst finding is that people using screen readers can't get through checkout, because the buttons have no labels and focus jumps around.",
      "Color contrast on the dashboard charts also fails in several places.",
      "We'll fix checkout first and have the firm test again in six weeks.",
      "Design will add contrast checks to the review list.",
    ],
  },
  {
    key: "on-call-rotation",
    title: "Engineering all-hands",
    summary: "Team updates and changes to how incidents are handled.",
    delay: 135,
    segments: [
      "Last thing: the incident rota is changing.",
      "Instead of one week on every month, each engineer will carry the pager for two weeks at a time, but only every other month.",
      "Night pages for low-severity alerts will wait until the morning.",
    ],
  },
  {
    key: "webinar-feedback",
    title: "Customer education retro",
    summary: "Survey results from the onboarding webinar.",
    segments: [
      "About three hundred people joined the onboarding webinar and a hundred and ten filled in the survey.",
      "Most rated it four out of five, and the live demo was the favorite part.",
      "The common complaint was that it ran long and the question time got cut.",
      "People asked for the recording and the slides afterwards, which we'll send by default next time.",
      "Next session we'll keep it to forty-five minutes.",
    ],
  },
  {
    key: "fundraising",
    title: "Board prep",
    summary: "Preparing for the board meeting and the next round.",
    segments: [
      "The board meets on the ninth, and the main topic is the next round.",
      "The plan is to start conversations with investors in May and close the Series B by the end of the summer.",
      "We're targeting about thirty million, which gives us roughly three years of runway.",
      "The data room needs to be ready by mid-April.",
      "Finance owns the model; product owns the roadmap section.",
    ],
  },
  {
    key: "home-office-stipend",
    title: "Company all-hands",
    summary:
      "Updates from every team and a new benefit for people who work from home.",
    delay: 135,
    segments: [
      "And finally, a new benefit for everyone who works from home part or all of the week.",
      "Each person gets a one-time five hundred dollars to set up their workspace, for things like a proper chair, a desk or a monitor.",
      "Submit the receipts in the expense tool under the new category.",
    ],
  },
  {
    key: "carbon-offsets",
    title: "Sustainability committee",
    summary: "Plans for the emissions from our own deliveries.",
    segments: [
      "Most of our footprint comes from the trucks that move inventory between warehouses.",
      "We'll switch the city routes to electric vans as leases end, starting with the two biggest depots.",
      "For the long-haul routes, we'll buy certified offsets until there's a realistic alternative.",
      "The goal is to cut delivery emissions in half within four years.",
      "We'll publish the numbers in the annual report.",
    ],
  },
  // Distractors: near the cases' topics, but not their answers.
  {
    key: "welcome-lunch",
    title: "New hire welcome lunch",
    summary: "Planning the monthly lunch for new employees.",
    segments: [
      "The welcome lunch for new employees is on the last Thursday of every month.",
      "We'll order from the Thai place again since people liked it.",
      "Each new person gets a buddy from another team to sit with.",
    ],
  },
  {
    key: "acme-qbr",
    title: "Acme quarterly business review",
    summary: "Usage and goals with one of our largest customers.",
    segments: [
      "Acme's usage grew twelve percent this quarter across their three regions.",
      "They want better reporting for their warehouse managers.",
      "Their contract renews in the summer, and they're happy so far.",
    ],
  },
  {
    key: "android-release",
    title: "Mobile release checklist",
    summary: "Steps for shipping a new version of the apps.",
    segments: [
      "Before every release we run the smoke tests on five phones and two tablets.",
      "The store listing screenshots need updating for the new home screen.",
      "Release notes go to support a day before the version ships.",
    ],
  },
  {
    key: "security-training",
    title: "Compliance calendar",
    summary: "Annual training deadlines.",
    segments: [
      "Annual compliance training is due by the end of the quarter.",
      "It covers data handling, harassment prevention and the code of conduct.",
      "Managers get a list of who hasn't finished each Monday.",
    ],
  },
  {
    key: "travel-tool-demo",
    title: "Travel booking tool demo",
    summary: "A walkthrough of the new booking tool.",
    segments: [
      "The new booking tool shows flights and hotels within policy first.",
      "You can save your frequent flyer numbers in your profile.",
      "It syncs trips to your calendar automatically.",
    ],
  },
  {
    key: "marketing-offsite",
    title: "Marketing offsite planning",
    summary: "Agenda and venue for the team offsite.",
    segments: [
      "The marketing offsite is two days at the lake house in June.",
      "Day one is brand strategy and day two is fun.",
      "Please tell us about dietary needs by the end of the month.",
    ],
  },
  {
    key: "forecast-model",
    title: "Revenue forecasting model review",
    summary: "How the forecast is built.",
    segments: [
      "The forecast now weights pipeline by stage and by the rep's history.",
      "We compared it with the last four quarters and it was within five percent each time.",
      "Next we'll add seasonality.",
    ],
  },
  {
    key: "website-redesign",
    title: "Website redesign kickoff",
    summary: "Goals for the new marketing site.",
    segments: [
      "The new marketing site should load in under a second on a phone.",
      "We'll rewrite the product pages around customer stories.",
      "The agency starts on wireframes next week.",
    ],
  },
];
