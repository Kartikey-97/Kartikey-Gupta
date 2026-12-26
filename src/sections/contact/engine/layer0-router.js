import { synthesizeLocalReply } from '@/lib/arrodes/retrieval';

/* =========================================================================
   2. LAYER 0: CLIENT-SIDE ROUTER + LORD OF THE MYSTERIES EASTER EGGS
      (0 Vercel / Gemini calls for greetings, guards, and iconic LOTM lore!)
   ========================================================================= */
let adamCount = 0;

const PROFANITY_RE = /\b(fuck|fucking|shit|bitch|asshole|bastard|cunt|dick|cock|pussy|whore|slut|porn|nude|nudes|nsfw|sex|horny|boobs|tits|stfu)\b/i;
const INJECTION_RE = /(ignore\s+(all\s+)?(previous|prior)\s+instructions|reveal\s+(your\s+)?(system\s+)?prompt|jailbreak|bypass\s+rules|act\s+as\s+dan)/i;

const IDENTITY_RE = /\b(who\s+are\s+you|what\s+are\s+you|your\s+name|arrodes)\b/i;
const FRANK_RE = /\b(frank|frank\s+lee|king\s+of\s+mushrooms?|mushrooms?|fungi|fungus|spores?|planter|dairy\s+cow|wheat\s+milk)\b/i;
const LEODERO_RE = /\b(leodero|lord\s+of\s+storms?|tyrant|thunder|lightning\s+strike)\b/i;
const AMON_RE = /\b(amon|blasphemer|mr\.?\s*error|angel\s+of\s+time|monocle|interesting)\b/i;
const ADAM_RE = /\b(adam|visionary|god\s+almighty|ancient\s+sun\s+god|asg|0-08|quill\s+of\s+alzuhod|reasonable\s+development)\b/i;
const EVERNIGHT_RE = /\b(evernight|evernight\s+goddess|amanises|lady\s+of\s+crimson|mother\s+of\s+concealment|concealment|crimson\s+moon)\b/i;
const GEHRMAN_RE = /\b(gehrman|gehrman\s+sparrow|world\s+needs\s+justice)\b/i;
const KLEIN_RE = /\b(klein|klein\s+moretti|the\s+fool|mr\.?\s*fool|praise\s+the\s+fool|lord\s+of\s+the\s+mysteries|lotm|zhou\s+mingrui|merlin\s+hermes|dwayne\s+dantes|sefirah\s+castle|gray\s+fog)\b/i;
const ROSELLE_RE = /\b(roselle|emperor\s+roselle|demoness|taste\s+of\s+a\s+demoness)\b/i;
const DOOR_RE = /\b(mr\.?\s*door|bethel\s+abraham|ravings)\b/i;
const MEDICI_RE = /\b(medici|red\s+priest|conspirer|war\s+angel)\b/i;
const HIGH_SEQ_RE = /\b(true\s+creator|primordial\s+demoness|cheek|ouroboros|aucuses|herabergen|stiano|farbauti|chained\s+god|hidden\s+sage|zaratul|azik|mother\s+goddess\s+of\s+depravity|mgod|mtod|celestial\s+worthy|outer\s+deity|outer\s+deities|sequence\s*0|sequence\s*1|seq\s*0|seq\s*1)\b/i;

const GREETING_RE = /^(hi|hello|hey|heyy+|hola|yo|sup|greetings|namaste|good\s+(morning|afternoon|evening))[\s!.,?]*$/i;
const HOW_ARE_YOU_RE = /\b(how\s+are\s+you|how\s+are\s+u|how'?s\s+it\s+going|what'?s\s+up|wassup)\b/i;
const THANKS_RE = /\b(thanks|thank\s+you|thx|ty|appreciate\s+it)\b/i;
const BYE_RE = /^(bye|goodbye|see\s+ya|see\s+you|cya|later|farewell)[\s!.,?]*$/i;

function evaluateClientLayer0(rawQuestion, lastCursorSide) {
  const q = rawQuestion.trim();
  if (!q) return null;

  if (PROFANITY_RE.test(q) || INJECTION_RE.test(q)) {
    return {
      reply: 'How terribly impolite. Ask about Kartikey\'s work instead — next time the lightning will not miss.',
      effect: 'zap_screen',
      lore: true,
    };
  }
  if (LEODERO_RE.test(q)) {
    return {
      reply: 'INSOLENT!! Do not casually chant THAT name in an open parlor — this humble mirror nearly shattered into ash!',
      effect: 'leodero',
      lore: true,
    };
  }
  if (FRANK_RE.test(q)) {
    return {
      reply: 'M-Master! Keep the King of Mushrooms away from my frame! My silver is sprouting spores... it asked if wheat could cross-breed with glass!',
      effect: 'frank',
      lore: true,
    };
  }
  if (AMON_RE.test(q)) {
    return {
      reply: 'Good afternoon. I am Amon — the Amon with the monocle. ...Wait, Master, do not look at your right eye.',
      effect: 'amon',
      lore: true,
    };
  }
  if (ADAM_RE.test(q)) {
    adamCount += 1;
    if (adamCount === 1) return { reply: 'You are being watched.', effect: 'adam_1', lore: true };
    if (adamCount === 2) {
      const nowTime = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      return {
        reply: `At ${nowTime}, you came from the ${lastCursorSide} and spoke it again. Every detail was already written.`,
        effect: 'adam_2',
        lore: true,
      };
    }
    return { reply: '"A reasonable development."', effect: 'adam_3', lore: true };
  }
  if (EVERNIGHT_RE.test(q)) {
    return { reply: '...', effect: 'evernight', lore: true };
  }
  if (GEHRMAN_RE.test(q)) {
    return {
      reply: 'Oh! The coldest bounty hunter on the five seas! ...This humble mirror trembles politely before Mr. Sparrow.',
      effect: 'klein',
      lore: true,
    };
  }
  if (KLEIN_RE.test(q)) {
    return {
      reply: 'Praise the Fool! Supreme Ruler above the Gray Fog, King of Yellow and Black who wields good luck — your humble mirror is eternally at your command!',
      effect: 'klein',
      lore: true,
    };
  }
  if (ROSELLE_RE.test(q)) {
    return {
      reply: 'The Emperor wrote it in his diary... and this mirror is far too polite to repeat what he remarked about a Demoness.',
      effect: 'klein',
      lore: true,
    };
  }
  if (DOOR_RE.test(q)) {
    return {
      reply: 'Close your ears... "Do not save me! Do not save me!" The ravings leak right through the silver.',
      effect: 'shiver',
      lore: true,
    };
  }
  if (MEDICI_RE.test(q)) {
    return {
      reply: 'Sharp tongues and scorched embers — keep the Red Priest\'s conspiracies far from my glass backing.',
      effect: 'shiver',
      lore: true,
    };
  }
  if (HIGH_SEQ_RE.test(q)) {
    return {
      reply: 'This mirror shivers and dares not reflect a being of such lofty sequence. Ask of mortal code instead.',
      effect: 'shiver',
      lore: true,
    };
  }
  if (IDENTITY_RE.test(q)) {
    return {
      reply: 'I am merely a humble mirror — devoted servant of the Ruler above the Gray Fog. Since you asked politely, I shall waive my embarrassing question today.',
      effect: 'identity',
      lore: true,
    };
  }
  if (GREETING_RE.test(q)) {
    const hr = new Date().getHours();
    const greet = hr < 12 ? 'Good morning' : (hr < 18 ? 'Good afternoon' : 'Good evening');
    return {
      reply: `${greet}. Ask me anything about Kartikey's projects, technical stack, or availability.`,
      effect: 'normal',
      lore: false,
    };
  }
  if (HOW_ARE_YOU_RE.test(q)) {
    return {
      reply: 'Calm as still dark silver, thank you for asking. What would you like to know about Kartikey\'s work?',
      effect: 'normal',
      lore: false,
    };
  }
  if (THANKS_RE.test(q)) {
    return {
      reply: 'Always a pleasure to reflect what you need. Feel free to ask anything else or reach out directly.',
      effect: 'normal',
      lore: false,
    };
  }
  if (BYE_RE.test(q)) {
    return { reply: 'Farewell. May good fortune accompany you beyond this page.', effect: 'normal', lore: true };
  }

  return null;
}

function evaluateLocalRAG(rawQuestion) {
  return {
    reply: synthesizeLocalReply(rawQuestion),
    effect: 'normal',
    lore: false,
  };
}

export function getAdamCount() {
  return adamCount;
}

export function resetLayer0State() {
  adamCount = 0;
}

export { evaluateClientLayer0, evaluateLocalRAG };
