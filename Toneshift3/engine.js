/**
 * ToneShift Local Rule & Template Engine
 * Runs 100% client-side in the browser with zero external requests or API keys.
 */

const ToneShiftEngine = (() => {
  const QUICK_TWEAKS = [
    "Make Shorter",
    "Softer Opening",
    "Clearer Next Step"
  ];

  const DEMO_PRESETS = {
    academic_extension: {
      label: "Academic Extension Request",
      draft:
        "I won't be able to finish the literature review draft by Friday because the lab dataset took longer to clean. Can I submit it Monday evening instead?",
      context:
        "Reminder: Literature review draft (1,800 words) is due Friday at 5:00 PM on the course portal.",
      domain: "Academic / Mentor",
      tones: ["Polite & Clear", "Warm & Collaborative"]
    },
    team_scope_pushback: {
      label: "Team Scope Pushback",
      draft:
        "Adding CSV export and role permissions to this sprint will break our QA buffer. We need to move them to next sprint or drop the polish items.",
      context:
        "Can we also squeeze CSV export and admin role permissions into Thursday's release?",
      domain: "Team / Work",
      tones: ["Direct & Actionable", "Polite & Clear", "Firm Boundary"]
    },
    support_escalation: {
      label: "Support Escalation",
      draft:
        "My account has been locked for 48 hours after a billing update and the basic support replies haven't fixed it. Please escalate this to a specialist today.",
      context:
        "Ticket #48291: Thanks for your patience, our team is reviewing your billing verification queue.",
      domain: "Support / Follow-Up",
      tones: ["Short & Urgent", "Direct & Actionable"]
    },
    clear_boundary: {
      label: "Setting a Clear Boundary",
      draft:
        "I can't take on weekend calls or last-minute Sunday evening edits. Let's keep reviews inside weekday hours.",
      context:
        "Hey, are you free Sunday around 7pm to hop on a quick call and tweak the deck before Monday?",
      domain: "Boundary / Decline",
      tones: ["Firm Boundary", "Polite & Clear"]
    },
    quick_status_checkin: {
      label: "Quick Status Check-In",
      draft:
        "API integration is 80% done, waiting on the sandbox token to test webhooks. Should have PR ready tomorrow afternoon.",
      context: "Quick update on the webhook integration?",
      domain: "Everyday / Quick",
      tones: ["Short & Urgent", "Warm & Collaborative"]
    }
  };

  function cleanText(str) {
    return (str || "").replace(/\s+/g, " ").trim();
  }

  function firstSentence(text) {
    const cleaned = cleanText(text);
    if (!cleaned) return "";
    const match = cleaned.match(/^[^.!?]+[.!?]?/);
    return match ? match[0].trim() : cleaned;
  }

  function lowercaseFirst(str) {
    if (!str) return "";
    return str.charAt(0).toLowerCase() + str.slice(1);
  }

  /**
   * Detects the user's primary communication intent from draft, context, and domain.
   */
  function detectIntent(draft, context, domain, screenshotMeta) {
    const combined = `${draft} ${context}`.toLowerCase();

    if (
      /\b(can't|cannot|won't|will not|not taking|boundary|weekend|after hours|say no|decline|step back)\b/.test(
        combined
      ) ||
      domain === "Boundary / Decline"
    ) {
      return "Setting a Boundary / Declining Capacity";
    }

    if (
      /\b(escalat|urgent|overdue|locked|unblock|asap|blocker|deadline|critical|stuck|broken|48 hours)\b/.test(
        combined
      )
    ) {
      return "Escalating & Requesting Urgent Resolution";
    }

    if (
      /\b(scope|sprint|pushback|trade-?off|bandwidth|priorit|timeline|buffer)\b/.test(
        combined
      )
    ) {
      return "Negotiating Scope & Timeline Trade-Offs";
    }

    if (
      /\b(extension|deadline|due|submit|late|push back|reschedule|monday|friday)\b/.test(
        combined
      ) ||
      domain === "Academic / Mentor"
    ) {
      return "Requesting Deadline / Schedule Flexibility";
    }

    if (
      /\b(status|update|progress|percent|%|ready|testing|pr|checking in)\b/.test(
        combined
      ) ||
      domain === "Everyday / Quick"
    ) {
      return "Sharing a Concise Status Update";
    }

    if (screenshotMeta) {
      return "Clarifying Visual Context & Next Action";
    }

    return "Aligning on a Request & Next Step";
  }

  /**
   * Extracts and preserves the core ask or boundary so tone shifting never drops the point.
   */
  function extractCoreAskOrBoundary(draft, intent) {
    const cleaned = cleanText(draft);
    if (!cleaned) return "State your main request or boundary clearly.";

    // Look for explicit ask/boundary clauses
    const patterns = [
      /(?:can i|could we|would you|please|let's|we need to|i need to|i can't|i cannot|i won't)\s+[^.?!]+[.?!]?/i,
      /(?:instead|by \w+ \w+|today|tomorrow|next sprint)[^.?!]*[.?!]?/i
    ];

    for (const pat of patterns) {
      const m = cleaned.match(pat);
      if (m && m[0].length >= 12) {
        return cleanText(m[0]);
      }
    }

    const fallback = firstSentence(cleaned);
    return fallback.length > 135 ? `${fallback.slice(0, 132).trim()}...` : fallback;
  }

  function buildContextAnchor(context, screenshotMeta, screenshotNote) {
    const parts = [];
    if (context) {
      const shortCtx = firstSentence(context);
      parts.push(
        `regarding "${shortCtx.length > 75 ? `${shortCtx.slice(0, 72).trim()}...` : shortCtx}"`
      );
    }
    if (screenshotMeta) {
      parts.push(`with the attached screenshot (${screenshotMeta.name})`);
    }
    if (screenshotNote) {
      parts.push(`with this visual context: "${screenshotNote.slice(0, 180)}"`);
    }
    if (screenshotMeta && screenshotMeta.ocrText) {
      parts.push(`the screenshot contains "${screenshotMeta.ocrText.slice(0, 180)}"`);
    }
    return parts.join(" and ");
  }

  function getContextSignals(context) {
    return {
      hasQuestion: /\?/.test(context),
      isUrgent: /\b(asap|urgent|overdue|blocker|blocked|deadline|due today|immediately|time-sensitive)\b/i.test(context)
    };
  }

  function applyIntensity(message, intensity) {
    if (intensity <= 2) {
      return message
        .replace(/Action needed:/g, "Next step:")
        .replace(/I need to hold a clear boundary here:/g, "I want to be clear about my current limit:")
        .replace(/Please confirm as soon as possible/g, "When you can, please confirm")
        .replace(/Could we align on this and confirm the next step\?/g, "Could we please align on the next step when you have a moment?");
    }

    if (intensity >= 4) {
      return message
        .replace(/I wanted to share a quick note/g, "Here is the update")
        .replace(/Could we align on this and confirm the next step\?/g, "Please confirm the next step.")
        .replace(/Action needed:/g, "Please:")
        .replace(/I'd love to team up on this/g, "Let's coordinate on this")
        .replace(/I'd love to partner with you/g, "Let's coordinate");
    }

    return message;
  }

  /**
   * Synthesizes a single tone variant object matching the required schema.
   */
  function buildVariant({
    toneLabel,
    draft,
    context,
    domain,
    intent,
    coreAsk,
    screenshotMeta,
    screenshotNote,
    selectedTones,
    intensity
  }) {
    const ctxNote = buildContextAnchor(context, screenshotMeta, screenshotNote);
    const contextSignals = getContextSignals(context);
    const coreLower = lowercaseFirst(coreAsk.replace(/[.!?]+$/, ""));
    const rawSummary = cleanText(draft).replace(/[.!?]+$/, "");
    const warmBoundaryBlend =
      selectedTones.includes("Firm Boundary") && selectedTones.includes("Warm & Collaborative");
    const politeUrgentBlend =
      selectedTones.includes("Polite & Clear") && selectedTones.includes("Short & Urgent");

    let rewrittenMessage = "";
    let whyItWorks = "";
    let misreadRisk = "";

    const visualSuffix = screenshotMeta
      ? `\n\n(I've also included the screenshot from ${screenshotMeta.name} for reference.)`
      : "";

    switch (toneLabel) {
      case "Polite & Clear": {
        const opening = ctxNote
          ? `Hi — following up ${ctxNote}, I wanted to share a quick note.`
          : `Hi — I wanted to share a quick update for ${domain.toLowerCase()}.`;
        rewrittenMessage = `${opening} ${rawSummary}. Could we align on this and confirm the next step?${visualSuffix}`;
        whyItWorks =
          "Pairs courteous framing with an explicit, easy-to-answer ask so the recipient knows both your intent and what happens next.";
        misreadRisk =
          "Using too many qualifiers can make a firm deadline or boundary sound optional if the reader skims.";
        break;
      }

      case "Direct & Actionable": {
        const lead = ctxNote ? `Context (${ctxNote}): ` : "";
        rewrittenMessage = `${lead}${cleanText(draft)}\n\nAction needed: ${coreAsk}${visualSuffix}`;
        whyItWorks =
          "Puts the core decision or ask front-and-center without burying the takeaway in long background explanation.";
        misreadRisk =
          "Can come across as abrupt to readers who expect warmth or relational context first.";
        break;
      }

      case "Firm Boundary": {
        const ref = ctxNote ? `Regarding ${ctxNote}, ` : "";
        rewrittenMessage = `${ref}I need to hold a clear boundary here: ${coreLower}. ${
          domain === "Team / Work"
            ? "Happy to help prioritize what stays in scope within current capacity."
            : "Thanks for understanding how I'm managing my schedule."
        }${visualSuffix}`;
        whyItWorks =
          "States the limit plainly without apologizing away your position, while offering a constructive path forward.";
        misreadRisk =
          "May feel overly rigid if the relationship relies on informal back-and-forth negotiation.";
        break;
      }

      case "Short & Urgent": {
        const urgentPrefix = screenshotMeta ? `[Screenshot attached] ` : "";
        rewrittenMessage = `${urgentPrefix}${coreAsk}${
          context ? ` (Re: ${firstSentence(context).slice(0, 60)})` : ""
        } Please confirm as soon as possible so nothing stalls.`;
        whyItWorks =
          "Strips extra words so time-sensitive details and immediate action items register in seconds.";
        misreadRisk =
          "Brevity can sometimes be read as impatience or stress rather than urgency of the task itself.";
        break;
      }

      case "Warm & Collaborative":
      default: {
        const collabOpening = ctxNote
          ? `Hey! Looking at ${ctxNote}, I'd love to team up on this.`
          : `Hey! I'd love to partner with you on a quick adjustment.`;
        rewrittenMessage = `${collabOpening} ${rawSummary}. How does that sound on your end, and what works best for you?${visualSuffix}`;
        whyItWorks =
          "Builds goodwill and shared ownership, making it easier for the other person to say yes or co-design a solution.";
        misreadRisk =
          "Collaborative phrasing can soften urgency so deadlines or limits feel looser than intended.";
        break;
      }
    }

    if (screenshotMeta && !rewrittenMessage.includes(screenshotMeta.name)) {
      rewrittenMessage += `\n\nAttached visual context: ${screenshotMeta.name}.`;
    }

    if (warmBoundaryBlend) {
      if (toneLabel === "Firm Boundary") {
        rewrittenMessage += "\n\nI value working together and am happy to find an option that respects this limit.";
        whyItWorks = "Combines an unmistakable limit with a collaborative path forward.";
      } else if (toneLabel === "Warm & Collaborative") {
        rewrittenMessage += ` I do need to keep this boundary in place: ${coreLower}.`;
        whyItWorks = "Keeps a warm, cooperative tone while making the boundary explicit.";
      }
    }

    if (politeUrgentBlend) {
      if (toneLabel === "Polite & Clear") {
        rewrittenMessage = `Hi — ${rawSummary}. ${coreAsk} Please confirm the next step as soon as possible.`;
        whyItWorks = "Keeps a courteous opening while making the request concise and time-aware.";
      } else if (toneLabel === "Short & Urgent") {
        rewrittenMessage = `Thanks for checking in. ${coreAsk} Please confirm the next step as soon as possible.`;
        whyItWorks = "Pairs a brief acknowledgment with a crisp, time-sensitive next step.";
      }
    }

    if (contextSignals.hasQuestion && !/thanks for (your )?question|in response to your question/i.test(rewrittenMessage)) {
      rewrittenMessage = `Thanks for your question. ${rewrittenMessage}`;
    }

    if (contextSignals.isUrgent && toneLabel !== "Short & Urgent") {
      rewrittenMessage += "\n\nGiven the time-sensitive context, please confirm the next step as soon as possible.";
    }

    rewrittenMessage = applyIntensity(rewrittenMessage, intensity);

    if (intent === "Setting a Boundary / Declining Capacity" && toneLabel !== "Firm Boundary") {
      misreadRisk = `${misreadRisk} Because this touches a boundary, be sure the limit itself stays unmistakable.`;
    }

    if (screenshotNote || (screenshotMeta && screenshotMeta.ocrText)) {
      whyItWorks += " Uses the screenshot note or locally detected text as additional context.";
    }

    return {
      toneLabel,
      rewrittenMessage,
      whyItWorks,
      misreadRisk
    };
  }

  /**
   * Generates the full structured JSON payload.
   */
  function generateToneShift({ draft, context, domain, tones, screenshotMeta, screenshotNote, intensity = 3 }) {
    const normalizedDraft = cleanText(draft);
    const normalizedContext = cleanText(context);
    const selectedTones =
      Array.isArray(tones) && tones.length > 0 ? tones : ["Polite & Clear"];

    const detectedIntent = detectIntent(
      normalizedDraft,
      normalizedContext,
      domain,
      screenshotMeta
    );
    const coreAskOrBoundary = extractCoreAskOrBoundary(
      normalizedDraft,
      detectedIntent
    );

    const variants = selectedTones.map((toneLabel) =>
      buildVariant({
        toneLabel,
        draft: normalizedDraft,
        context: normalizedContext,
        domain,
        intent: detectedIntent,
        coreAsk: coreAskOrBoundary,
        screenshotMeta,
        screenshotNote: cleanText(screenshotNote),
        selectedTones,
        intensity: Math.max(1, Math.min(5, Number(intensity) || 3))
      })
    );

    return {
      detectedIntent,
      coreAskOrBoundary,
      variants,
      quickTweaks: [...QUICK_TWEAKS]
    };
  }

  /**
   * Applies a specific Quick Tweak pill to a variant message while preserving the core ask/boundary.
   */
  function applyQuickTweak(variant, tweakName, coreAskOrBoundary) {
    let msg = variant.rewrittenMessage;
    const anchor = coreAskOrBoundary ? coreAskOrBoundary.trim() : "";

    if (tweakName === "Make Shorter") {
      // Condense into a tight, high-signal version preserving core ask/boundary
      const sentences = msg
        .split(/\n+/)
        .join(" ")
        .split(/(?<=[.!?])\s+/)
        .filter(Boolean);
      const first = sentences[0] || msg;
      const coreClause = anchor
        ? anchor.endsWith(".") || anchor.endsWith("?") || anchor.endsWith("!")
          ? anchor
          : `${anchor}.`
        : "";
      msg =
        sentences.length > 1 && coreClause && !first.includes(anchor)
          ? `${first} ${coreClause}`
          : first.length > 160
          ? `${first.slice(0, 156).trim()}...`
          : first;
    } else if (tweakName === "Softer Opening") {
      const softPrefix = "I hope your day is going well — ";
      if (!msg.toLowerCase().startsWith("i hope") && !msg.toLowerCase().startsWith("hi — i hope")) {
        msg = `${softPrefix}${lowercaseFirst(msg)}`;
      }
      if (anchor && !msg.toLowerCase().includes(anchor.toLowerCase().slice(0, 16))) {
        msg = `${msg} (${anchor})`;
      }
    } else if (tweakName === "Clearer Next Step") {
      const nextStepLine = anchor
        ? `\n\nNext step: ${anchor}`
        : "\n\nNext step: Please let me know your thoughts and preferred timing.";
      if (!msg.includes("Next step:")) {
        msg = `${msg}${nextStepLine}`;
      }
    }

    return {
      ...variant,
      rewrittenMessage: msg,
      whyItWorks: `${variant.whyItWorks} [Tweaked with "${tweakName}".]`
    };
  }

  return {
    DEMO_PRESETS,
    QUICK_TWEAKS,
    generateToneShift,
    applyQuickTweak
  };
})();