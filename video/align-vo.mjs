// Word timings for each voiceover clip (ElevenLabs forced alignment) -> src/vo.json with durations.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const lines = JSON.parse(fs.readFileSync("scenes.json"));
const out = [];
for (const [i, text] of lines.entries()) {
  const file = `public/vo/s${String(i + 1).padStart(2, "0")}.mp3`;
  const form = new FormData();
  form.append("file", new Blob([fs.readFileSync(file)], { type: "audio/mpeg" }), "a.mp3");
  form.append("text", text);
  const res = await fetch("https://api.elevenlabs.io/v1/forced-alignment", { method: "POST", headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY }, body: form });
  if (!res.ok) throw new Error(`scene ${i + 1}: ${res.status} ${await res.text()}`);
  const j = await res.json();
  const duration = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString());
  out.push({ file: file.replace("public/", ""), text, duration, words: j.words.map((w) => ({ w: w.text, s: +w.start.toFixed(2), e: +w.end.toFixed(2) })).filter((w) => w.w.trim()) });
  console.log("scene", i + 1, "ok");
}
fs.mkdirSync("src", { recursive: true });
fs.writeFileSync("src/vo.json", JSON.stringify(out, null, 1));
