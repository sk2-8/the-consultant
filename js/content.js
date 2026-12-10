/* =====================================================================
   CONTENT.JS: EVERY WORD THE PLAYER READS LIVES IN THIS FILE.

   The scenario text, choices, points and tips are copied word for word
   from the script ("Instructions for AI - influence project.docx").

   Anything that says  [YOUR TEXT: ...]  is a placeholder for you to
   write. Placeholders show up in PINK in the game so you can spot any
   you missed. See TODO.md for the full checklist.

   Editing tips:
   - Keep each piece of text inside its quotes: "like this".
   - To use a double quote inside text, write \" or use curly quotes “ ”.
   - Don't change the `id:` values (save files use them).
   - `points` must be numbers.
   ===================================================================== */

window.CONTENT = {

  /* ---------------------------------------------------------------
     TITLE SCREEN
     --------------------------------------------------------------- */
  title: "The Consultant: A Month in the Life",
  subtitle: "Becoming a consultant with a humble touch, who's firm in reshaping their career",

  /* ---------------------------------------------------------------
     SMALL INTERFACE LABELS (buttons, headers). Change freely.
     --------------------------------------------------------------- */
  ui: {
    newGame: "New game",
    continueGame: "Continue",
    credits: "AI disclosure & credits",
    week: "WEEK",
    points: "PTS",
    next: "Next",
    back: "Back",
    backToTitle: "Back to title",
    backToOffice: "Back to office",
    chooseCharacter: "", // optional heading on the character select screen (empty = no heading)
    lessonHeader: "Key tip",
    walkHint: "Walk to the ! with the arrow keys, or tap a spot to walk there.",
    skipWalk: "Take me there",
    ofMax: "of",
    yourChoice: "Your choice",
    playAgain: "Play again",
    downloadCalendar: "Subscribe to receive calendar reminders for your personalized influence tips",
    mute: "Sound",
  },

  /* ---------------------------------------------------------------
     BACKSTORY: shown after "New game". One string per text box page.
     Your notes from the script (rewrite these as the real intro):
       "You are a consultant, introvert, etc. Your leverage inventory is X.
        You work roughly 60-70 hours a week. Talk about role on team
        (informally in charge of junior team members, individual
        contributor with a direct manager and senior partners). All of
        these scenarios are real ones that the game creator has faced and
        none of the options are meant to be facetious – all of these
        options are ones that either the game creator or their peers
        genuinely picked at work."
       + "Month in the life – point system + score"
     --------------------------------------------------------------- */
  backstory: [
    "You are an experienced consultant working mainly as an individual contributor, although you also take on informal leadership and mentorship roles. You work roughly 60-70 hours a week.",
    "Most of your teams consist of a few senior partners, a direct manager, and other consultants like you. On a personal note, your leverage inventory shows spikes in smart power and soft power.",
    "Evaluate the following scenarios and answer honestly based on how you would respond — all scenarios are based on real experiences the creator or their peers have gone through at work.",
    "At the end, we'll go through your influence strengths and opportunities, and set up some actionable reminders!",
  ],

  /* ---------------------------------------------------------------
     SCENARIOS: one per week.
     setup:     the situation (long text is split into pages automatically)
     questions: each has a prompt + options. Options are SHUFFLED in-game.
     outcome:   the line shown for "how your choices played out"
     --------------------------------------------------------------- */
  scenarios: [
    {
      id: "s1",
      scene: "ballroom",
      title: "Scenario 1: The annual training",
      setup: "You’re attending a training event for your firm with consultants from all offices across North America, and you don’t know many people attending. Which of the following would be your approach?",
      questions: [
        {
          id: "s1q1",
          label: "Before the event",
          prompt: "Before the event you…",
          options: [
            { id: "s1q1a", points: 0, text: "Book your flights and focus on the work you have that week.",
              outcome: "You had a productive week but missed out on the chance to prepare for networking at the annual training. Remember that prep is the 1st step in networking’s 3 step process." },
            { id: "s1q1b", points: 5, text: "Think of some conversation topics or questions to ask ahead of time.",
              outcome: "Nice job being proactive! Thinking of discussion material ahead of time will help you hit the ground running at the training, instead of making awkward small talk." },
            { id: "s1q1c", points: 5, text: "Take a look at the list of attendees ahead of time and identify the ones you want to get to know better. Potentially reach out to them in advance via LinkedIn and set up meetings.",
              outcome: "Nice job being proactive! Taking this step will help you be targeted in your networking and make the overall process less overwhelming. It’ll also help you go in already having made some connections." },
          ],
        },
        {
          id: "s1q2",
          label: "During the event",
          prompt: "During the event you…",
          options: [
            { id: "s1q2a", points: 5, text: "When the training moves into breakout groups, volunteer to share your thoughts for a few minutes on the topic at hand.",
              outcome: "Great choice! As Susan Cain said, it’s helpful to “give the speech” — by speaking up, you invite other people to approach you later at the event. This will make networking much easier." },
            { id: "s1q2b", points: 2, text: "Show up, look for the people you know, and spend time talking with them. Speak to new people as they come up to your group.",
              outcome: "Good effort in solidifying your existing connections and occasionally meeting new people. You could be more targeted about who you’re speaking to and have more of a purpose behind your networking." },
            { id: "s1q2c", points: 5, text: "Make an effort to “work the room” and actively meet new people during happy hour, focusing on being genuinely curious about them.",
              outcome: "Great effort with meeting new people! The best way to come across as genuine is to be genuine, and approaching people with curiosity will help you with that." },
            { id: "s1q2d", points: 0, text: "Focus on the training and learn from the content being discussed, and do your work on the side.",
              outcome: "Work can be busy, but this training was a great opportunity to meet folks across offices. Try to take advantage of it next time." },
          ],
        },
        {
          id: "s1q3",
          label: "After the event",
          prompt: "After the event you…",
          options: [
            { id: "s1q3a", points: 5, text: "Email/slack any new connections you made the next day.",
              outcome: "Good choice. Following up in a timely way is the best way to solidify your connections!" },
            { id: "s1q3b", points: 2, text: "Reach out to the few “kindred spirits” you met during the event when you see something that reminds you of a shared interest you discussed with them.",
              outcome: "This will help you solidify your connections with those you have the most in common with. It’s a good intermediate step as you get more comfortable with networking." },
            { id: "s1q3c", points: 0, text: "Reflect on the training content and what you learned.",
              outcome: "While you learned material from the training, you missed out on the opportunity to network." },
            { id: "s1q3d", points: 0, text: "Feel drained and focus on your work to catch up on what you missed with your team.",
              outcome: "Networking events can be draining, but following up is important to solidify your connections." },
          ],
        },
      ],
      endingMessage: "Congratulations! You survived the annual training and somehow stayed on top of all of your work.",
      tips: [
        "Meeting someone is 3 steps: the prep, the meeting itself, and then the follow up!",
        "The best way to come across as genuine and curious is to be genuine and curious. Openly share your agenda upfront, or just meet people agenda-free.",
      ],
    },

    {
      id: "s2",
      scene: "desks",
      title: "Scenario 2: Working with a difficult junior consultant (managing downwards)",
      setup: "You are the most experienced consultant on a team of two, working directly with a manager and one other new hire who has only been at your firm for 3 months. You aren’t in a position of formal authority over the new hire, but you are expected to mentor and guide them as the more experienced team member. The team member is using AI to generate all of their work without making any edits, forcing you to do significant re-work before the work is presented to your manager. You’ve given the new hire feedback asking them to make sure they edit the AI output, but they haven’t listened. You know their work isn’t directly your responsibility, but there is an implicit expectation to manage them, given how busy your manager is with the client.",
      questions: [
        {
          id: "s2q1",
          label: "The new hire",
          prompt: "What do you do?",
          options: [
            { id: "s2q1a", points: 0, text: "Continue to give the new hire feedback, editing their work yourself if it doesn’t meet expectations.",
              outcome: "While you fixed the work product, you will unfortunately have to take on extra work going forward, and the new hire won’t improve." },
            { id: "s2q1b", points: 1, text: "Ask the new hire to send their work directly to your manager without you making any edits. Let your manager see the AI content situation for themselves and let them take action if they think it’s bad enough.",
              outcome: "While you ensured that you didn’t take on unnecessary work, you resolved the situation in a passive way. Your manager may not have time to review the work in detail, or they may not address the new hire’s behavior." },
            { id: "s2q1c", points: 3, text: "Involve your manager by explaining the situation and your approach so far, ask them if they want you to handle formally managing the new hire (which would increase your scope & responsibility) or let them deliver the feedback going forward.",
              outcome: "Good use of initiative to reach out to your manager, but in some ways you diminished your own influence by relying on them to resolve the issue first (either by giving you authority it handling it directly). A more effective potential approach would be to think about how you could resolve this issue first, directly." },
            { id: "s2q1d", points: 5, text: "Sit down with the new hire for an extended discussion, explaining that their work isn’t meeting expectations and that if it continues, you’ll have to have a team discussion with your manager included. Ask them if there’s anything you can help them understand better about expectations, as someone who has been in their shoes before.",
              outcome: "Great job taking a direct approach first. Remember that might isn’t necessarily about telling someone off; it can also be setting expectations and holding people accountable." },
          ],
        },
      ],
      endingMessage: "",
      tips: [
        "Might doesn’t always mean punishing people. It can instead be holding people accountable and giving them honest feedback. Be sure to use it in a relationship-preserving way.",
        "The use of power invokes resistance, especially with coercive power. Use the minimum level of coercion necessary to get the job done. If you attempt to use power that you do not have, you will lose it.",
        "Situational awareness is key – there could technically have been a different ideal answer to this question depending on your relationship with the new hire, manager, and context of the work you were doing. Having an understanding of the bigger picture is key to making sure you choose the right influence tools.",
      ],
    },

    {
      id: "s3",
      scene: "office",
      title: "Scenario 3: Handling a difficult situation with your manager and client (managing upwards)",
      setup: "You’re working with a private equity client looking to acquire a firm, and your responsibility is to estimate the size of the market the firm operates in. You’re the only one on your team who has done extensive research about the industry, and you feel confident about the model you’ve come up with. Your manager, however, tells you that your estimated market size is way too small, and you need to increase it. You’re surprised on hearing this, especially since they haven’t seen your research. You’ve never worked with this manager before and have a key performance evaluation coming up next month – a good review from them is critical. You also find out that the client believes that the market is larger and has a vested interest in representing the market as large, to increase the value of their acquisition.",
      questions: [
        {
          id: "s3q1",
          label: "The market model",
          prompt: "What do you do?",
          options: [
            { id: "s3q1a", points: 0, text: "Accept the changes your manager is suggesting. They’re very experienced with due diligences and know the best way to handle these situations, and they have prior knowledge of the industry from other cases. You also need to make a good impression for the sake of your performance review, and the client making an acquisition based on inflated numbers doesn’t affect you.",
              outcome: "While being concerned about your performance review is important, you compromised your own values / professional integrity by not pointing out something you thought was inaccurate. You also missed a chance to build credibility with your manager, by showing your own thinking." },
            { id: "s3q1b", points: 1, text: "Show your manager the data and all the assumptions behind your model. Explain your calculations and ask them to share any data they find persuasive that could change these calculations.",
              outcome: "Talking to your manager is a good idea. However, this approach prioritizes logos only and is too “in the weeds” for your manager to find persuasive." },
            { id: "s3q1c", points: 5, text: "Given the complexity of your model, work to find an analogy / easy demo that would communicate your assumptions better. Offer to share this updated heuristic with the client and have a discussion. Think about where the client is coming from with their point of view, and build that into your presentation in a way that addresses those concerns.",
              outcome: "This approach is a good use of multiple aspects of persuasion, and you took the initiative to offer to communicate directly with the client. Nice job!" },
            { id: "s3q1d", points: 5, text: "Suggest to your manager that you have a discussion with the senior partner on the model, where you present your findings. They have full client context and expert knowledge of the industry you’re diligencing. Be prepared to justify your approach to the partner at this meeting and get their input on your suggested course of action.",
              outcome: "Good use of initiative to suggest working with the senior partner and take advantage of their expert power and ethos!" },
            { id: "s3q1e", points: 2, text: "Reject any changes to the model and tell your manager that making these changes is dishonest. Explain that it’s better to present the client with an honest picture of the market, or else it could hurt your firm’s reputation.",
              outcome: "Good job speaking up to protect your professional integrity and values. However, you didn’t find a way to move forward besides an ultimatum." },
          ],
        },
      ],
      endingMessage: "",
      tips: [
        "Knowing your audience is a huge part of persuasion – follow the 50-25-25 rule. Spend 50% of your time getting to know your audience, 25% writing your messaging, and 25% editing and practicing it.",
        "Remember the modified golden rule: do as others want to be told (tailor your message)",
        "Remember your audience has 2 systems: System 2 is deliberative, it’s what they need to hear. System 1 is intuitive, it’s what they want to hear. Your messaging should address both systems to be effective.",
        "There are 3 elements of persuasion: logos, ethos, and pathos. It’s important to draw upon multiple / all of these elements to reinforce your messages and appeal to both rationality and intuition.",
        "Sometimes knowing when to make an ultimatum and use might is important, per Donna Dubinsky’s case. But it’s important to make that ultimatum in a way that shows you’re thinking of the team’s best interests, not just your own.",
        "Know what your personal code of ethics is – what would you do if you had to make this decision 10 more times?",
      ],
    },

    {
      id: "s4",
      scene: "lounge",
      title: "Scenario 4: Taking on more voluntary “work” in the office",
      setup: "Your office just launched a new internal initiative to put together a cross-level & cross-functional team that contributes to mental health programming. You’ve been passionate about mental health for a long time and frequently give new hires / mentees tips about managing their well-being and work life balance. This team is unpaid and would require several more hours per month of work, on top of your existing, grueling (70 hr/wk) workload.",
      questions: [
        {
          id: "s4q1",
          label: "The mental health team",
          prompt: "What do you do?",
          options: [
            { id: "s4q1a", points: 0, text: "Don’t apply for the team. You already have enough going on with your own workload, and you can make a big difference with mental health initiatives by continuing your own informal work.",
              outcome: "While work can be busy, you missed out on an opportunity to build cross-functional relationships and broaden your network." },
            { id: "s4q1b", points: 3, text: "Offer to help the team informally but don’t apply for an official role. You’re happy to give advice as they need it or review programming ideas, but you just can’t take on another voluntary non-work role.",
              outcome: "This is a good way to get involved with the team, but you don’t reap the full benefits as an outside advisor. Being directly involved with the work, with a diverse group who is also passionate about the same issues, is a valuable opportunity." },
            { id: "s4q1c", points: 5, text: "Apply for the team and actively build relationships with the other team members. Work to formalize the work you’ve already been doing and push it out to a broader audience in your office.",
              outcome: "Good choice! Although work can be busy, finding ways to build broad networks with folks you would otherwise not work with will help you in the long-term." },
          ],
        },
      ],
      endingMessage: "",
      tips: [
        "Opportunities to build cross-functional relationships with people you would otherwise never work with are critical! These relationships can help you build broader ties and serve as a bridge or “nucleus” that connects several disparate groups (which increases your social capital).",
        "This situation presents a good opportunity to mix the personal and professional, like Heidi Roizen did so effectively. It’s easier to become friends with people you work with, and when you work in a space you’re passionate about it’s easier to build genuine connections.",
        "These weak ties you are building through this initiative can give you diverse sources of information, which you can use to your advantage to build better situational awareness (e.g., what’s going on in your office?). One day, you could even use these relationships to build coalitions if you need to get something done in the office (e.g., launching a new initiative, getting support for participating in a special program, etc.)",
      ],
    },
  ],

  /* Shown before the result animations of every scenario */
  playedOutHeader: "Here’s how your choices played out:",
  /* Header of the recap screen */
  recapHeader: "Here’s a recap of your choices and how many points you earned for each",

  /* ---------------------------------------------------------------
     ENDING: "Making this actionable + feedback"
     --------------------------------------------------------------- */
  ending: {
    scoreHeader: "Your final score:",
    /* Ranking tiers: `min` is the lowest score for that tier (max is 30). */
    rankings: [
      { min: 0,  title: "Novice Influencer",  message: "Good job getting started! Everyone starts somewhere, and hopefully this simulation has helped you identify tangible actions you can take." },
      { min: 11, title: "Intermediate Influencer", message: "You’ve got the right ideas! Keep working on the areas this simulation identified while continuing to build strengths in your existing toolkit." },
      { min: 21, title: "Advanced Influencer", message: "Nice job! You’ve picked up a lot of effective influence habits, just continue working to diversify your strategies." },
      { min: 28, title: "Expert Influencer", message: "Wow! Maybe you should teach a class on influence for consultants? Even Nick the Baboon would be impressed…" },
    ],
    /* Heading above the score bars (one bar per scenario). */
    inventoryHeader: "Your score breakdown by section",
    remindersHeader: "Some final quick reminders:",
    reminders: [
      "Formal authority / being right / working hard is not enough – you need influence tools to succeed",
      "Maintain situational awareness!",
      "Remember all 3 elements of persuasion – there is a time and place for might, and it can be nuanced (have a variety of hammers / a dial you toggle).",
    ],
    /* Personalized tips: the key tips of the player's 2 lowest-scoring
       scenarios (by percentage). A perfect score skips this screen.
       The same tips go into the calendar reminders (every 2 months, 6 times). */
    personalizedHeader: "Your personalized tips",
    calendarEventTitle: "Influence reminder!",
  },

  /* ---------------------------------------------------------------
     CREDITS + AI DISCLOSURE (required by the rubric). Write your own.
     Facts you can draw on: Claude Code (AI) wrote the game's code and
     drew the pixel art in code; all scenario text, choices, points,
     tips and outcome text were written by you. Fonts: "Press Start 2P"
     and "VT323" (SIL Open Font License). Palette: "H16DA" by RABBITKNG on Lospec.
     --------------------------------------------------------------- */
  credits: {
    aiDisclosure: "No AI was used to create the above game script; all words and thoughts are my own based on course materials. \nAI was used to vibe code the game itself. I used Claude Code to build out the game display, and I’ve published the code in my GitHub (linked in project word doc)",
    designNotes: "", // optional: leave empty to hide
    /* Attribution for the free assets used (keep this one). */
    assets: "Fonts: “Press Start 2P” by CodeMan38 and “VT323” by Peter Hull (SIL Open Font License). Color palette: “H16DA” by RABBITKNG on Lospec (https://lospec.com/palette-list/h16da).",
  },
};
