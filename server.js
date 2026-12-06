import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();

app.use(cors({
  origin: "http://localhost:5173"
}));

app.use(express.json());

if (!process.env.GEMINI_API_KEY) {
  console.error("Missing GEMINI_API_KEY in .env file");
  process.exit(1);
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

app.get("/", (req, res) => {
  res.send("Reachly Gemini AI server is running!");
});

app.post("/api/generate-email", async (req, res) => {
  try {
    const { name, company, role, product, tone } = req.body;

    if (!name || !company || !product) {
      return res.status(400).json({
        error: "Name, company and product are required."
      });
    }

    const prompt = `
Write a personalized, concise cold email.

Prospect: ${name}
Company: ${company}
Job role: ${role || "Not specified"}
Product or service: ${product}
Tone: ${tone || "Professional"}

Include:
- A compelling subject line
- A personalized greeting
- A clear value proposition
- A short, natural message
- A simple call to action

Do not invent facts about the prospect or company.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: prompt
    });

    res.json({
      email: response.text
    });

  } catch (error) {
    console.error("GEMINI ERROR:", error.message);

    res.status(500).json({
      error: error.message || "Email generation failed."
    });
  }
});

const PORT = 5000;

app.listen(PORT, () => {
  console.log(`Reachly Gemini server running at http://localhost:${PORT}`);
});