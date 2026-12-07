import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { google } from "googleapis";
import { readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

const FRONTEND_ORIGINS = [
  "http://localhost:5173",
  "https://aireachly.vercel.app"
];

app.use(cors({
  origin(origin, callback) {
    if (!origin || FRONTEND_ORIGINS.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error("Origin not allowed by CORS"));
  }
}));

app.use(express.json({ limit: "1mb" }));

if (!process.env.GEMINI_API_KEY) {
  console.error("Missing GEMINI_API_KEY in .env file");
  process.exit(1);
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

const TOKEN_FILE = "gmail-token.json";
const DATA_FILE = "reachly-data.json";

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI ||
    "http://localhost:5000/auth/google/callback"
);

async function readData() {
  try {
    return JSON.parse(
      await readFile(DATA_FILE, "utf8")
    );
  } catch {
    return {
      emails: [],
      followUps: []
    };
  }
}

async function writeData(data) {
  await writeFile(
    DATA_FILE,
    JSON.stringify(data, null, 2)
  );
}

async function getGmailClient() {
  const tokenData = await readFile(TOKEN_FILE, "utf8");
  const tokens = JSON.parse(tokenData);

  oauth2Client.setCredentials(tokens);

  return google.gmail({
    version: "v1",
    auth: oauth2Client
  });
}

async function sendThroughGmail({ to, subject, body }) {
  if (!to || !subject || !body) {
    throw new Error(
      "Recipient, subject and body are required."
    );
  }

  const gmail = await getGmailClient();

  const message = [
    `To: ${to}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "",
    body
  ].join("\r\n");

  const raw = Buffer
    .from(message)
    .toString("base64url");

  await gmail.users.messages.send({
    userId: "me",
    requestBody: {
      raw
    }
  });
}

app.get("/", (req, res) => {
  res.send("Reachly API server is running!");
});

// Gmail login
app.get("/auth/google", (req, res) => {
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: [
      "https://www.googleapis.com/auth/gmail.send"
    ],
    prompt: "consent"
  });

  res.redirect(authUrl);
});

// Google authorization callback
app.get("/auth/google/callback", async (req, res) => {
  try {
    const code = req.query.code;

    if (!code) {
      return res.status(400).send(
        "Google authorization code missing."
      );
    }

    const { tokens } = await oauth2Client.getToken(code);

    await writeFile(
      TOKEN_FILE,
      JSON.stringify(tokens, null, 2)
    );

    res.send(
      "Gmail connected successfully to Reachly! You can close this tab."
    );
  } catch (error) {
    console.error("GMAIL AUTH ERROR:", error.message);

    res.status(500).send("Gmail connection failed.");
  }
});

// Send email through Gmail
app.post("/api/send-email", async (req, res) => {
  try {
    const {
      to,
      subject,
      body
    } = req.body;

    await sendThroughGmail({
      to,
      subject,
      body
    });

    const data = await readData();

    const email = {
      id: randomUUID(),
      to,
      subject,
      body,
      sentAt: new Date().toISOString(),
      replied: false
    };

    data.emails.unshift(email);

    await writeData(data);

    res.json({
      success: true,
      message: "Email sent successfully!",
      emailId: email.id
    });
  } catch (error) {
    console.error("GMAIL SEND ERROR:", error.message);

    res.status(500).json({
      error: error.message || "Email sending failed."
    });
  }
});

// Gemini email generator
app.post("/api/generate-email", async (req, res) => {
  try {
    const {
      name,
      company,
      role,
      product,
      tone,
      senderProfile = {}
    } = req.body;

    if (!name || !company || !product) {
      return res.status(400).json({
        error: "Name, company and product are required."
      });
    }

    const senderDetails = [
      senderProfile.name &&
        `Sender name: ${senderProfile.name}`,

      senderProfile.title &&
        `Sender job title: ${senderProfile.title}`,

      senderProfile.company &&
        `Sender company: ${senderProfile.company}`,

      senderProfile.email &&
        `Sender email: ${senderProfile.email}`
    ].filter(Boolean).join("\n");

    const prompt = `
Write a personalized, concise cold email.

Prospect name: ${name}
Prospect company: ${company}
Prospect job role: ${role || "Not specified"}
Product or service offered: ${product}
Tone: ${tone || "Professional"}

${senderDetails
  ? `Sender details:\n${senderDetails}`
  : "No sender profile was provided."}

Include:
- A compelling subject line beginning with "Subject:"
- A personalized greeting
- A clear and truthful value proposition
- A short, natural message
- A simple call to action
- A professional sign-off using the sender details supplied above, if available

Do not invent facts, statistics, customer results, or claims.
If sender details are missing, use editable placeholders.
Return only the email text.
`;

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.6-flash",
      contents: prompt
    });

    res.json({
      email: response.text || ""
    });

  } catch (error) {
    console.error("GEMINI ERROR:", error.message);

    res.status(500).json({
      error: error.message || "Email generation failed."
    });
  }
});

// Analytics
app.get("/api/analytics", async (req, res) => {
  try {
    const data = await readData();

    const totalSent = data.emails.length;

    const replies = data.emails.filter(
      email => email.replied
    ).length;

    res.json({
      totalSent,
      replies,
      recentEmails: data.emails.slice(0, 100)
    });

  } catch (error) {
    res.status(500).json({
      error: "Could not load analytics."
    });
  }
});

// Manually mark an email as replied
app.post("/api/emails/:id/reply", async (req, res) => {
  try {
    const data = await readData();

    const email = data.emails.find(
      item => item.id === req.params.id
    );

    if (!email) {
      return res.status(404).json({
        error: "Email record not found."
      });
    }

    email.replied = true;
    email.repliedAt = new Date().toISOString();

    await writeData(data);

    res.json({
      success: true,
      email
    });

  } catch (error) {
    res.status(500).json({
      error: "Could not update reply status."
    });
  }
});

// Get scheduled follow-ups
app.get("/api/follow-ups", async (req, res) => {
  const data = await readData();

  res.json({
    followUps: data.followUps
  });
});

// Schedule a future email
app.post("/api/follow-ups", async (req, res) => {
  try {
    const {
      to,
      subject,
      body,
      scheduledAt
    } = req.body;

    const date = new Date(scheduledAt);

    if (
      !to ||
      !subject ||
      !body ||
      !scheduledAt ||
      Number.isNaN(date.getTime())
    ) {
      return res.status(400).json({
        error: "Recipient, subject, message and valid date are required."
      });
    }

    if (date.getTime() <= Date.now()) {
      return res.status(400).json({
        error: "Choose a future date and time."
      });
    }

    const data = await readData();

    const followUp = {
      id: randomUUID(),
      to,
      subject,
      body,
      scheduledAt: date.toISOString(),
      status: "scheduled",
      createdAt: new Date().toISOString()
    };

    data.followUps.unshift(followUp);

    await writeData(data);

    res.status(201).json({
      success: true,
      followUp
    });

  } catch (error) {
    res.status(500).json({
      error: "Could not schedule follow-up."
    });
  }
});

// Cancel a scheduled email
app.delete("/api/follow-ups/:id", async (req, res) => {
  try {
    const data = await readData();

    const item = data.followUps.find(
      followUp => followUp.id === req.params.id
    );

    if (!item) {
      return res.status(404).json({
        error: "Follow-up not found."
      });
    }

    if (item.status !== "scheduled") {
      return res.status(400).json({
        error: "Only scheduled follow-ups can be cancelled."
      });
    }

    item.status = "cancelled";

    await writeData(data);

    res.json({
      success: true
    });

  } catch (error) {
    res.status(500).json({
      error: "Could not cancel follow-up."
    });
  }
});

// Basic local scheduler
let schedulerBusy = false;

async function processDueFollowUps() {
  if (schedulerBusy) return;

  schedulerBusy = true;

  try {
    const data = await readData();
    const now = Date.now();

    const dueItems = data.followUps.filter(item =>
      item.status === "scheduled" &&
      new Date(item.scheduledAt).getTime() <= now
    );

    for (const item of dueItems) {
      try {
        await sendThroughGmail(item);

        item.status = "sent";
        item.sentAt = new Date().toISOString();

        data.emails.unshift({
          id: randomUUID(),
          to: item.to,
          subject: item.subject,
          body: item.body,
          sentAt: item.sentAt,
          replied: false
        });

      } catch (error) {
        item.status = "failed";
        item.error = error.message;

        console.error(
          "SCHEDULED FOLLOW-UP ERROR:",
          error.message
        );
      }
    }

    if (dueItems.length) {
      await writeData(data);
    }

  } catch (error) {
    console.error(
      "FOLLOW-UP SCHEDULER ERROR:",
      error.message
    );
  } finally {
    schedulerBusy = false;
  }
}

setInterval(processDueFollowUps, 30000);
processDueFollowUps();

app.listen(PORT, () => {
  console.log(
    `Reachly server running at http://localhost:${PORT}`
  );
});