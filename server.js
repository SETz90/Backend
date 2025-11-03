// server.js — Stable Gemini 2.5 Flash Chat + Image Generator
// npm install express cors dotenv node-fetch

import('node-fetch').then(({ default: fetch }) => {
  const express = require("express");
  const cors = require("cors");
  const dotenv = require("dotenv");

  dotenv.config();
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "10mb" }));

  console.log("🔑 Gemini API Key:", process.env.GEMINI_API_KEY ? "✅ Loaded" : "❌ Missing");

  // ----- Safe JSON parse helper -----
  async function safeJson(response) {
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      console.error("🚨 Response not valid JSON:", text.slice(0, 200));
      return null;
    }
  }

  // ----- Chat Endpoint -----
  app.post("/chat", async (req, res) => {
    const { message } = req.body;
    if (!message) return res.status(400).json({ error: "No message provided" });

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: message }] }],
        }),
      });

      const data = await safeJson(response);
      if (!data || !data.candidates) {
        console.error("⚠️ No data from Gemini:", data);
        return res.status(500).json({ error: "Invalid Gemini response", debug: data });
      }

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "No response from Gemini.";
      res.json({ reply: text });
    } catch (err) {
      console.error("💥 Chat error:", err);
      res.status(500).json({ error: "Server error contacting Gemini" });
    }
  });

  // ----- Image Generation Endpoint (Fixed) -----
app.post("/generate-image", async (req, res) => {
  const { prompt } = req.body;
  if (!prompt) return res.status(400).json({ error: "No prompt provided" });

  try {
    // Using Gemini 1.5 Flash for text-to-image via generateContent
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Generate a single realistic image of: ${prompt}. Return the image in base64 format.`
              }
            ]
          }
        ]
      }),
    });

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      console.error("🚨 Failed to parse image JSON:", text.slice(0, 300));
      return res.status(500).json({ error: "Invalid JSON from Gemini" });
    }

    // ✅ Some Gemini responses store the image inside inline_data.data
    const base64 = data?.candidates?.[0]?.content?.parts?.[0]?.inline_data?.data;

    if (!base64) {
      console.error("⚠️ No image data returned:", data);
      return res.status(500).json({
        error: "No image generated — Gemini may not support this mode yet.",
        debug: data
      });
    }

    res.json({ image: `data:image/png;base64,${base64}` });
  } catch (err) {
    console.error("💥 Image generation failed:", err);
    res.status(500).json({ error: "Failed to generate image" });
  }
});

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`🚀 Server running on http://127.0.0.1:${PORT}`));
});
