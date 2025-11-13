// server.js — توقعات المباريات الحقيقية 2025 (إصدار منقح)
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const fetch = (...args) => import("node-fetch").then(({ default: fetch }) => fetch(...args));

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const FOOTBALL_API_KEY = process.env.FOOTBALL_API_KEY;

if (!OPENAI_API_KEY) console.log("⚠️ لم يتم العثور على مفتاح OpenAI في .env");
if (!FOOTBALL_API_KEY) console.log("⚠️ لم يتم العثور على مفتاح كرة القدم في .env");

// 🔍 دالة للحصول على المباراة القادمة (إذا أمكن)
async function getNextMatch(teamName) {
  try {
    const response = await fetch(
      `https://v3.football.api-sports.io/fixtures?search=${encodeURIComponent(teamName)}&next=1`,
      {
        headers: { "x-apisports-key": FOOTBALL_API_KEY },
      }
    );

    const data = await response.json();
    if (!data.response || data.response.length === 0) return null;

    const match = data.response[0];
    return {
      home: match.teams.home.name,
      away: match.teams.away.name,
      date: match.fixture.date,
      venue: match.fixture.venue.name || "ملعب غير محدد",
    };
  } catch (err) {
    console.error("❌ خطأ في جلب المباراة:", err);
    return null;
  }
}

// 🔮 تحليل الذكاء الاصطناعي
app.post("/predict", async (req, res) => {
  const { team1, team2 } = req.body;
  if (!team1 || !team2)
    return res.status(400).json({ error: "يرجى إدخال اسم الفريقين!" });

  // نحاول نحصل على مباراة قادمة
  const matchInfo = await getNextMatch(team1);
  let matchDate = "تاريخ غير معروف";
  let venue = "ملعب غير محدد";

  if (matchInfo) {
    matchDate = new Date(matchInfo.date).toLocaleDateString("ar-EG", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    venue = matchInfo.venue;
  }

  const prompt = `
أنت المحلل الرياضي "أنتن ميلر".
يوجد لقاء قادم بين "${team1}" و "${team2}" في المستقبل القريب.
إذا عثرت على بيانات مباراة حقيقية، استخدمها، وإلا اختر تاريخًا منطقيًا (مثل نوفمبر أو ديسمبر 2025).
اعطني:
- النتيجة المتوقعة
- نجم المباراة
- نسبة الثقة
- تحليل رياضي مختصر بالعربية الفصحى.
- مكان وزمان المباراة إن أمكن.
`;

  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content:
              "أنت محلل رياضي ذكي باسم (أنتن ميلر). اكتب التحليل بأسلوب واقعي ومنطقي، وتجنب التواريخ القديمة.",
          },
          { role: "user", content: prompt },
        ],
        max_tokens: 600,
      }),
    });

    const data = await r.json();
    const reply =
      data.choices?.[0]?.message?.content ||
      "❌ لم يتم الحصول على رد من الذكاء الاصطناعي.";

    res.json({ reply });
  } catch (err) {
    console.error("❌ خطأ:", err);
    res.status(500).json({ error: "حدث خطأ في الخادم", details: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () =>
  console.log(`✅ خادم التوقعات الذكية يعمل على المنفذ ${PORT}`)
);
