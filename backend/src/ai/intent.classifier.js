const AUTO_REPLY_PATTERNS = [
  /thank you for contacting/i,
  /thanks for contacting/i,
  /thank you for reaching out/i,
  /our team will (respond|get back|reply) (to you )?(shortly|soon)/i,
  /we will (get back|respond|reply) (to you )?(shortly|soon|within)/i,
  /automated (message|assistant|reply|response)/i,
  /this is an automated/i,
  /i am an automated/i,
  /currently (unavailable|away|busy|out of office)/i,
  /business hours.*we'll get back/i,
  /out of office/i,
  /will respond within \d+/i,
  /aapki jaankari ke liye.*shukriya/i,
  /main.*automated/i,
  /team tak pahuncha/i,
  /working hours.*reply/i,
];

const INTENT_HOSTILE = [
  /(stop (bothering|messaging|contacting|harassing)|spam|useless|waste of time|annoying|irritating|don't bother)/i,
  /(stupid|idiot|bakwaas|band karo|chup karo|bhago|niklo)/i,
];

const INTENT_NO = [
  /^(no|nope|nahi|nahi ji|nahin|not interested|no thanks|stop|dont|don't)[\s!.]*$/i,
  /(not interested|stop messaging|don't message|stop sending|not now|not right now|maybe later)/i,
  /(unsubscribe|remove me|opt out|opt-out)/i,
];

const INTENT_WAIT = [
  /(give me (some |a bit of )?time|let me think|i['’]?ll (get back|think about)|will reply later|baad mein|later|thodi der)/i,
  /(busy right now|call you later|not free|kal batata|kal bata)/i,
];

const INTENT_QUESTION_START = /^(how|why|when|where|who|can you|could you|tell me|explain|what is|what's)\b/i;

const INTENT_COMMIT = [
  /(ok(ay)?[,.]?\s*(let'?s?|we can|sure|yes))?\s*\b(let'?s do it|go ahead|proceed|do it|send it|go for it|chalo karte hain|kar do)\b/i,
  /^(start|begin|setup|set up|schedule|confirm|confirmed|karo)[\s!.]*$/i,
  /(what['’]?s next|what do (i|we) do next|next step|aage kya|ab kya)/i,
];

const INTENT_QUESTION = [
  /(what is|what's|kya hai|kaise|how does|tell me more|explain|more info|details|can you tell)/i,
  /(pricing|price|cost|kitna|how much|how many|fee|charges)/i,
  /\?$/,
];

const INTENT_YES = [
  /^(yes|ya|yep|yup|ok|okay|sure|alright|fine|haan|haa|hann|haa ji|haan ji|ji ha|ji haan|theek hai)[\s!.]*$/i,
  /(sounds good|looks good|good idea|great idea|perfect|awesome)/i,
  /\b(confirm|confirmed|approved|approve)\b/i,
];

export function isAutoReply(message) {
  const msg = String(message || '').trim();
  return AUTO_REPLY_PATTERNS.some((re) => re.test(msg));
}

export function classifyIntent(message) {
  const msg = String(message || '').trim();
  if (!msg) return 'unknown';

  if (isAutoReply(msg)) return 'auto_reply';
  if (INTENT_HOSTILE.some((re) => re.test(msg))) return 'hostile';
  if (INTENT_NO.some((re) => re.test(msg))) return 'no';
  if (INTENT_WAIT.some((re) => re.test(msg))) return 'wait';

  // Explicit "what's next" is commit, while general "how/where/what is" questions should be checked carefully
  if (!INTENT_QUESTION_START.test(msg) && INTENT_COMMIT.some((re) => re.test(msg))) {
    return 'commit';
  }
  if (/(what['’]?s next|what do (i|we) do next|next step|aage kya|ab kya)/i.test(msg)) {
    return 'commit';
  }
  if (INTENT_QUESTION_START.test(msg) || INTENT_QUESTION.some((re) => re.test(msg))) {
    return 'question';
  }
  if (INTENT_YES.some((re) => re.test(msg))) return 'yes';

  return 'unknown';
}
