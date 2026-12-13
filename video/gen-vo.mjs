// Generates one voiceover clip per scene with ElevenLabs. Needs ELEVENLABS_API_KEY in the environment.
import fs from "node:fs";
const VOICE = "XrExE9yKIg1WjnnlVkGX"; // Matilda: upbeat, American
const lines = JSON.parse(fs.readFileSync(new URL("./scenes.json", import.meta.url)));
const only = process.argv[2] ? [Number(process.argv[2])] : lines.map((_, i) => i);
for (const i of only) {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({
      text: lines[i], model_id: "eleven_multilingual_v2",
      previous_text: lines[i - 1], next_text: lines[i + 1],
      voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true },
    }),
  });
  if (!res.ok) throw new Error(`scene ${i + 1}: ${res.status} ${await res.text()}`);
  fs.writeFileSync(new URL(`./public/vo/s${String(i + 1).padStart(2, "0")}.mp3`, import.meta.url), Buffer.from(await res.arrayBuffer()));
  console.log("scene", i + 1, "ok");
}
