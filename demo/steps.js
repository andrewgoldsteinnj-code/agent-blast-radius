// Generated from build/steps.json by build/record.mjs. Do not edit by hand.
window.DEMO = {
 "recorded": "2026-12-07",
 "steps": [
  {
   "id": "intro",
   "kind": "card",
   "title": "Agent Blast Radius Analyzer: walkthrough",
   "caption": "If a prompt injection fooled your AI agent, what could it reach?",
   "bullets": [
    "Describe an agent's tools, credentials and data in a small file. The page draws everything it can reach and scores the risk.",
    "Everything on screen is a fictional sample. The page runs only in the browser.",
    "Built with Claude Code, reviewed by Andrew Goldstein."
   ],
   "narration": "If a prompt injection fooled your AI agent, what could it reach? This is the Agent Blast Radius Analyzer. Everything here is a fictional sample."
  },
  {
   "id": "load",
   "kind": "shot",
   "title": "1. Describe the agent",
   "caption": "You describe an agent's tools, credentials and data in a small file. The page draws what it can reach.",
   "detail": "Pick a sample, edit the JSON, or load your own file. This sample is a sales assistant at a made-up company that reads an inbox, looks up customers and sends replies.",
   "narration": "You describe an agent's tools, credentials and data in a small file. The page draws everything the agent can reach."
  },
  {
   "id": "trifecta",
   "kind": "shot",
   "title": "2. The score and the lethal trifecta",
   "caption": "75, critical: it reads untrusted input, reads private data and can send data out.",
   "detail": "The lethal trifecta is untrusted input plus private data plus a way to send data out. An agent with all three can be told by planted text to send the private data away.",
   "narration": "This sales assistant scores seventy-five, critical. It has all three parts of the lethal trifecta: it reads untrusted input, it reads private data, and it can send data out."
  },
  {
   "id": "graph",
   "kind": "shot",
   "title": "3. Everything it can touch",
   "caption": "Each tool is drawn with what it reads and writes.",
   "detail": "Orange lines read untrusted input, purple lines read private data, red lines send data out, and grey lines do something else.",
   "narration": "The graph shows each tool and what it touches. One line reads untrusted email, others read customer records, and one sends email to any address."
  },
  {
   "id": "score",
   "kind": "shot",
   "title": "4. Where the score comes from",
   "caption": "Every point comes from a named rule, with the reason beside it.",
   "detail": "Forty points for the trifecta, then smaller ones, such as a credential that never expires. The weights are a documented judgment call.",
   "narration": "Every point comes from a named rule, shown with the reason. Forty points for the trifecta, and smaller ones for things like a credential that never expires."
  },
  {
   "id": "cuts",
   "kind": "shot",
   "title": "5. The smallest cuts that break it",
   "caption": "Removing one permission, send_email to any address, drops the score from 75 to 30.",
   "detail": "The page lists the fewest permission cuts that break the trifecta. Picking one shows the new graph and the new score.",
   "narration": "Then it finds the smallest cuts that break the trifecta. Removing one permission, sending email to any address, drops the score from seventy-five to thirty."
  },
  {
   "id": "chain",
   "kind": "shot",
   "title": "6. Several agents that share a queue",
   "caption": "The ticket queue carries planted text from one agent to the next. Score 72, high.",
   "detail": "A triage bot files contact-form messages as tickets and a refunds agent reads them. Because the queue passes untrusted text along, the refunds agent counts as reading untrusted input.",
   "narration": "It also handles several agents. A triage bot files contact form messages as tickets, and a refunds agent reads them. The queue carries the planted text along, so the refunds agent scores seventy-two, high."
  },
  {
   "id": "evidence",
   "kind": "card",
   "title": "Security evidence",
   "caption": "The page runs only in the browser, and the network log during this recording showed nothing leaving it.",
   "bullets": [
    "The page's security policy blocks network requests and third-party code.",
    "During this recording the browser's network log showed requests only to the page's own address.",
    "Every score rule is named in the code and explained on the page."
   ],
   "narration": "It runs only in your browser. The page policy blocks network calls, and during this recording the network log showed nothing leaving the page."
  },
  {
   "id": "limits",
   "kind": "card",
   "title": "What this is, and is not",
   "caption": "Fictional samples. Scores are a documented judgment call.",
   "bullets": [
    "Recorded from a local run with fictional samples.",
    "Scores are a documented judgment call, not a standard and not calibrated against real incidents."
   ],
   "narration": "The samples are fictional, and the scores are a documented judgment call."
  }
 ]
};
