import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";

const app = express();
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MODEL = process.env.MODEL || "claude-sonnet-5-5";
const allowed = (process.env.ALLOWED_ORIGINS || "").split(",").filter(Boolean);

app.use(helmet());
app.use(cors({ origin: allowed.length ? allowed : true }));
app.use(express.json({ limit: "200kb" }));
app.use("/api/", rateLimit({ windowMs: 60_000, max: 20 }));

const Body = z.object({
  chat: z.string().min(3).max(6000),
  relationship: z.enum(["Crush / Dating", "Dost", "Family", "College / Work", "Other"]).default("Dost"),
  goal: z.string().max(40).default("Natural"),
  language: z.enum(["Hinglish", "Hindi", "English"]).default("Hinglish"),
  styleExamples: z.array(z.string().max(300)).max(10).default([]),
});

// Ek call: system + user -> JSON object
async function ask(system, user, temperature) {
  const r = await client.messages.create({
    model: MODEL,
    max_tokens: 1500,
    temperature,
    system,
    messages: [{ role: "user", content: user }],
  });
  const text = r.content.map((b) => b.text || "").join("");
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("Model ne JSON nahi diya");
  return JSON.parse(m[0]);
}

const CORE = `Tum VingAI ho. Tum user ki jagah reply likhte ho, bilkul waise jaise wo khud chat par likhta.
Rules: chhote natural messages (aam taur par 1-2 lines), user ke message jitni lambai. Koi formal ya robotic line nahi.
Emoji sirf tab jab user ke style examples mein ho. Flirt ya joke zabardasti nahi. Samne wale ki feelings ke baare mein pakka mat bolo.
Consent aur boundaries ka dhyan rakho. Manipulation, dabav ya jhooth nahi.
Example: chat "kal free hai?" -> achha "haan hu, bol kya plan hai", bura "Haan, main kal free hoon. Aap kya plan banana chahte hain?"`;

app.post("/api/reply", async (req, res) => {
  const p = Body.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: "Galat input", details: p.error.flatten() });
  const { chat, relationship, goal, language, styleExamples } = p.data;
  const style = styleExamples.length ? styleExamples.join("\n") : "(nahi diye, simple natural rakho)";

  try {
    // Step 1: chat samjho
    const analysis = await ask(
      "Tum conversation analyst ho. Sirf JSON do.",
      `Chat:\n${chat}\n\nJSON: {"summary":"","last_message":"","intent":"","vibe":"","momentum":"High|Healthy|Neutral|Cooling|Low|Unclear","unanswered_questions":[]}\nVibe ek andaza hai, pakka nahi. Jo chat mein nahi hai wo mat banao.`,
      0.2
    );

    // Step 2: 5 draft replies
    const drafts = await ask(
      CORE,
      `Relationship: ${relationship}\nGoal: ${goal}\nLanguage: ${language} (Hinglish = Roman script)\n\nUser ke style examples:\n${style}\n\nChat analysis:\n${JSON.stringify(analysis)}\n\nChat:\n${chat}\n\nSirf JSON: {"replies":[{"style":"Natural|Funny|Flirty|Confident|Like Me","text":""}]} exactly 5 replies.`,
      0.9
    );

    // Step 3: humanizer + critic (rewrite + score)
    const final = await ask(
      CORE + "\nTum ab humanizer aur critic ho.",
      `Neeche drafts hain. Har reply ko asli Indian insaan ke WhatsApp message jaisa banao: AI-jaisa ya polished ho to saral karo, lamba ho to chhota karo, user ke style se words/emoji match karo, chat ke last message ka seedha jawab ho, zabardasti ka flirt/joke/filmy dialogue hatao. Language: ${language}.\nPhir har reply ko score do (1-10): human, style_match, context_match.\n\nStyle examples:\n${style}\n\nChat:\n${chat}\n\nDrafts:\n${JSON.stringify(drafts.replies)}\n\nSirf JSON: {"replies":[{"style":"","text":"","human":0,"style_match":0,"context_match":0}]}`,
      0.4
    );

    const replies = (final.replies || [])
      .map((r) => ({ ...r, score: r.human + r.style_match + r.context_match }))
      .sort((a, b) => b.score - a.score);

    res.json({ analysis, replies });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Reply nahi ban paya, dobara koshish karein." });
  }
});

app.get("/health", (_, res) => res.json({ ok: true }));
app.listen(process.env.PORT || 3000, () => console.log("VingAI agent chal raha hai"));
