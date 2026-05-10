
import { GoogleGenAI, Modality } from "@google/genai";
import { sampleDictionary } from "../src/assets/data/sample_dictionary";
import * as fs from "fs";
import * as path from "path";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("GEMINI_API_KEY is not set.");
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey });

function createWavHeader(dataLength: number, sampleRate: number = 24000): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(dataLength + 36, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // Mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write("data", 36);
  header.writeUInt32LE(dataLength, 40);
  return header;
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function generateAudio(text: string, filePath: string, category: string) {
  if (fs.existsSync(filePath)) {
    console.log(`Skipping existing: ${filePath}`);
    return;
  }

  // Ensure directory exists
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-tts-preview",
      contents: [{ parts: [{ text: `Say clearly in Albanian: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      const pcmData = Buffer.from(base64Audio, 'base64');
      const wavHeader = createWavHeader(pcmData.length);
      fs.writeFileSync(filePath, Buffer.concat([wavHeader, pcmData]));
      console.log(`Generated: ${filePath}`);
    } else {
      console.warn(`No audio generated for: ${text}`);
    }
  } catch (error) {
    console.error(`Error generating audio for "${text}":`, error);
  }
}

async function main() {
  console.log("Starting audio generation...");
  
  // We only process the 'hotel' category first to avoid hitting limits too hard, 
  // but if we want to do all, we can. The user asked for "all Albanian words".
  // Let's do it in batches or just try.
  
  const words = sampleDictionary.words.slice(0, 5);
  console.log(`Testing with ${words.length} words...`);

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const category = word.category_id;
    
    // Word audio
    const wordPath = path.join("public", "audio", category, `word_${word.id}.wav`);
    await generateAudio(word.albanian, wordPath, category);
    await sleep(500); // Throttling

    // Example audio
    const examplePath = path.join("public", "audio", category, `example_${word.id}.wav`);
    await generateAudio(word.example_sq, examplePath, category);
    await sleep(500); // Throttling
    
    if ((i + 1) % 10 === 0) {
      console.log(`Progress: ${i+1}/${words.length}`);
    }
  }

  console.log("Audio generation complete.");
}

main();
