# VingAI Agent

## Chalane ke steps
1. `npm install`
2. `.env` file banao (neeche wali values):
```
ANTHROPIC_API_KEY=apni_key_yahan
MODEL=claude-sonnet-5-5
ALLOWED_ORIGINS=https://vingai-web-app-devel-ag11.bolt.host
PORT=3000
```
3. `npm start`
4. Deploy karo (Render, Railway ya Fly.io). Key sirf server ke environment variables mein rakho, kabhi frontend mein nahi.

## Frontend (Bolt) se call
```js
const r = await fetch("https://TUMHARA-BACKEND-URL/api/reply", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    chat, relationship: "Dost", goal: "Natural",
    language: "Hinglish", styleExamples: ["bhai kal milte hain?", "haha pagal hai tu"]
  })
});
const { analysis, replies } = await r.json(); // replies best score ke hisaab se sorted
```

## Agent kaise kaam karta hai
1. Analyst: chat ka summary, intent, vibe (andaza), momentum
2. Writer: 5 draft replies (temperature 0.9)
3. Humanizer + Critic: replies ko asli insaan jaisa banata hai aur score deta hai, best pehle
