import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

interface SeverityRequestBody {
  peakGForce?: number;
  rotationDegPerSec?: number;
  speedBeforeImpactKmh?: number;
  timeOfDay?: string;
  locationType?: string;
}

interface SeverityResponseBody {
  severity: "Low" | "Medium" | "High";
  reason: string;
  firstAidTips: string[];
}

function isValidSeverityPayload(val: unknown): val is SeverityResponseBody {
  if (!val || typeof val !== "object") return false;
  const obj = val as Record<string, unknown>;
  return (
    (obj.severity === "Low" || obj.severity === "Medium" || obj.severity === "High") &&
    typeof obj.reason === "string" &&
    obj.reason.trim().length > 0 &&
    Array.isArray(obj.firstAidTips) &&
    obj.firstAidTips.length === 3 &&
    obj.firstAidTips.every((t) => typeof t === "string" && t.trim().length > 0)
  );
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "64kb" }));

  app.post("/api/assess-severity", async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured on the server.",
        code: "MISSING_API_KEY",
      });
      return;
    }

    const body = (req.body ?? {}) as SeverityRequestBody;
    const peakG = Number.isFinite(Number(body.peakGForce)) ? Number(body.peakGForce) : 0;
    const rotation = Number.isFinite(Number(body.rotationDegPerSec))
      ? Number(body.rotationDegPerSec)
      : 0;
    const speed = Number.isFinite(Number(body.speedBeforeImpactKmh))
      ? Number(body.speedBeforeImpactKmh)
      : 0;
    const timeOfDay =
      typeof body.timeOfDay === "string" && body.timeOfDay.trim()
        ? body.timeOfDay.trim().slice(0, 60)
        : "Daytime";
    const locationType =
      typeof body.locationType === "string" && body.locationType.trim()
        ? body.locationType.trim().slice(0, 60)
        : "Urban road";

    const prompt = [
      "Assess this two-wheeler motorcycle crash telemetry and return JSON only.",
      `Peak impact acceleration: ${peakG.toFixed(1)} g`,
      `Peak rotational velocity (fall/tumble): ${rotation.toFixed(0)} deg/s`,
      `Speed immediately before impact: ${speed.toFixed(0)} km/h`,
      `Time of day: ${timeOfDay}`,
      `Location type: ${locationType}`,
      "Output rules:",
      "- severity: exactly one of Low, Medium, High",
      "- reason: one concise sentence citing the strongest crash factor",
      "- firstAidTips: exactly 3 short, calm, plain-language steps a bystander can safely do right now while waiting for the 108 ambulance (do not advise removing a helmet unless airway is blocked)",
    ].join("\n");

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "You are an emergency triage assistant for two-wheeler road crashes in India. Respond strictly with valid JSON matching the schema. Keep language simple and calm.",
        input: prompt,
        generation_config: {
          thinking_level: "minimal",
        },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              severity: {
                type: "string",
                enum: ["Low", "Medium", "High"],
                description: "Estimated crash severity level.",
              },
              reason: {
                type: "string",
                description: "One-line reason explaining the severity rating.",
              },
              firstAidTips: {
                type: "array",
                minItems: 3,
                maxItems: 3,
                items: { type: "string" },
                description: "Three short bystander first-aid tips in plain language.",
              },
            },
            required: ["severity", "reason", "firstAidTips"],
          },
        },
      });

      const rawText = interaction.output_text?.trim() ?? "";
      const parsed: unknown = JSON.parse(rawText);

      if (!isValidSeverityPayload(parsed)) {
        res.status(502).json({
          error: "Model returned an unexpected JSON shape.",
          code: "INVALID_RESPONSE",
        });
        return;
      }

      res.json({
        severity: parsed.severity,
        reason: parsed.reason.trim(),
        firstAidTips: parsed.firstAidTips.map((t) => t.trim()),
        source: "gemini",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gemini request failed.";
      console.error("[/api/assess-severity] error:", message);
      res.status(502).json({
        error: message,
        code: "UPSTREAM_ERROR",
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`RiderSOS server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start RiderSOS server:", err);
  process.exit(1);
});
