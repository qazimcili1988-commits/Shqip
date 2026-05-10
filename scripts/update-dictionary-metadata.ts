
import { sampleDictionary } from "../src/assets/data/sample_dictionary";
import * as fs from "fs";

const updatedWords = sampleDictionary.words.map(word => {
  const category = word.category_id;
  const id = word.id;
  return {
    ...word,
    audio: `audio/${category}/word_${id}.wav`,
    audio_example: `audio/${category}/example_${id}.wav`
  };
});

const updatedDictionary = {
  ...sampleDictionary,
  app_info: {
    ...sampleDictionary.app_info,
    version: "1.49.0",
    last_updated: "2026-05-07"
  },
  words: updatedWords
};

const output = `export const sampleDictionary = ${JSON.stringify(updatedDictionary, null, 2)};`;
fs.writeFileSync("./src/assets/data/sample_dictionary_updated.ts", output);
console.log("Dictionary updated and saved to temporary file.");
