
import fs from 'fs';

const content = fs.readFileSync('src/assets/data/sample_dictionary.ts', 'utf8');

const lines = content.split('\n');
const categoryOrder = [
  "greetings", "numbers", "time", "colors", "verbs", "adjectives", "family", "emotions",
  "personality", "communication", "home", "kitchen", "food", "shopping", "clothing",
  "places", "directions", "transportation", "travel", "nature", "body", "health",
  "sports", "education", "jobs", "technology", "animals", "weather", "law", "abstract"
];

const blocks = {};

let currentCategory = null;
let currentBlock = [];

// This is a bit complex because I need to preserve the comments and structure.
// I'll extract everything between "words: [" and "];" and group them by category_id.

const wordsStartIndex = lines.findIndex(l => l.includes('words: ['));
const wordsEndIndex = lines.lastIndexOf('  ]');

const wordsLines = lines.slice(wordsStartIndex + 1, wordsEndIndex);

let categoryWords = {};

categoryOrder.forEach(cat => {
  categoryWords[cat] = [];
});

let unknownCategories = [];

wordsLines.forEach(line => {
  if (line.includes('category_id: "')) {
    const match = line.match(/category_id: "([^"]+)"/);
    if (match) {
      const catId = match[1];
      if (categoryWords[catId]) {
        categoryWords[catId].push(line);
      } else {
        if (!unknownCategories.includes(catId)) unknownCategories.push(catId);
        if (!categoryWords[catId]) categoryWords[catId] = [];
        categoryWords[catId].push(line);
      }
    }
  }
});

console.log("Current Categories in Words:");
Object.keys(categoryWords).forEach(cat => {
  console.log(`${cat}: ${categoryWords[cat].length} words`);
});

if (unknownCategories.length > 0) {
  console.log("Unknown categories found in words:", unknownCategories);
}
