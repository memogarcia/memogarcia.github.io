import { Chat, LMStudioClient } from "@lmstudio/sdk";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync
} from "node:fs";
import { join } from "node:path";
import setup from "./run-configuration.json";

function object(properties) {
  return {
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false
  };
}

function schema(job) {
  if (job.fields) {
    return object(Object.fromEntries(job.fields.map((field) => [field, { type: "string" }])));
  }
  if (job.task === "layout") {
    return object({
      currentHeading: {
        type: "string",
        enum: job.choices,
        description: "The heading for this visit’s result, or ? if unclear."
      }
    });
  }
  const text = { type: "string" };
  const row = object({ name: text, value: text, unit: text, range: text });
  return object({
    kind: { type: "string", enum: ["results", "other"] },
    date: text,
    rows: { type: "array", items: row }
  });
}

function save(path, value) {
  writeFileSync(path + ".part", JSON.stringify(value, null, 2) + "\n");
  renameSync(path + ".part", path);
}

export async function main() {
  // LM Studio issues credentials to this local development session and retires them when it ends.
  const client = new LMStudioClient({
    clientIdentifier: process.env.LMS_PLUGIN_CLIENT_IDENTIFIER,
    clientPasskey: process.env.LMS_PLUGIN_CLIENT_PASSKEY,
    baseUrl: process.env.LMS_PLUGIN_BASE_URL
  });
  const out = join(setup.root, "raw", setup.model);
  mkdirSync(out, { recursive: true });
  try {
    const models = await client.llm.listLoaded();
    const model = models.find((m) => m.identifier === setup.instance);
    if (!model)
      throw new Error(
        "Named benchmark instance is not loaded: " + setup.instance
      );
    const info = await model.getModelInfo();
    if (!info.vision)
      throw new Error("Loaded instance did not advertise image support");
    if (info.path !== setup.expectedPath)
      throw new Error("LM Studio selected a different weight file");
    const prefix = setup.prefix || "";
    save(join(out, prefix + "model.json"), info);
    const jobs = JSON.parse(
      readFileSync(join(setup.root, setup.requests || "requests.json"), "utf8")
    );
    for (const job of jobs) {
      const filename = join(
        out,
        [job.phase, job.id, job.task].join("_") + ".json"
      );
      if (existsSync(filename)) continue;
      const chat = Chat.empty();
      chat.append("system", job.instructions);
      if (job.file) {
        const data = readFileSync(join(setup.root, job.file));
        const image = await client.files.prepareImageBase64("page.png", data.toString("base64"));
        chat.append("user", job.prompt, { images: [image] });
      } else {
        chat.append("user", job.prompt);
      }
      const record = {
        id: job.id,
        phase: job.phase,
        task: job.task,
        model: setup.model,
        startUTC: new Date().toISOString()
      };
      const start = performance.now();
      try {
        const result = await model.respond(chat, {
          temperature: 0,
          maxTokens: job.limit,
          ...(setup.thinkingOff ? { enableThinking: false } : {}),
          structured: { type: "json", jsonSchema: schema(job) }
        });
        record.seconds = (performance.now() - start) / 1000;
        record.content = result.nonReasoningContent;
        record.stats = result.stats;
        if (setup.thinkingOff)
          record.reasoningCharacters = (result.reasoningContent || "").length;
        if (job.phase.endsWith("warmup")) {
          save(join(out, prefix + "settings.json"), {
            load: result.loadConfig,
            prediction: result.predictionConfig
          });
        }
      } catch (e) {
        record.seconds = (performance.now() - start) / 1000;
        record.error = String(e);
      }
      save(filename, record);
      if (job.phase.endsWith("warmup") && record.error)
        throw new Error(record.error);
    }
    save(join(out, prefix + "completed.json"), {
      complete: true,
      count: jobs.length
    });
  } catch (e) {
    save(join(out, (setup.prefix || "") + "run-error.json"), {
      error: String(e)
    });
  }
}
