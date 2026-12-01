import '../src/config/env.js';
import { readFileSync } from 'node:fs';
import { initializeDatabase, openDatabase } from '../src/config/database.js';

const stories = JSON.parse(readFileSync(new URL('./officialStories.json', import.meta.url), 'utf8'));
const db = initializeDatabase(openDatabase());
try {
  const insertStory = db.prepare(`INSERT INTO stories
    (type,title,description,question,category,difficulty,initial_clue_limit,first_wrong_clue_bonus,
     second_wrong_clue_bonus,explanation,thumbnail,status,created_at,updated_at,published_at)
    VALUES ('OFFICIAL',?,?,?,?,?,?,?,?,?,?,'PUBLISHED',?,?,?)`);
  const insertClue = db.prepare('INSERT INTO clues (story_id,title,content,display_order) VALUES (?,?,?,?)');
  const insertChoice = db.prepare('INSERT INTO choices (story_id,content,display_order,is_correct) VALUES (?,?,?,?)');
  const exists = db.prepare("SELECT id FROM stories WHERE type='OFFICIAL' AND title=?");
  const seed = db.transaction(() => {
    let inserted = 0;
    for (const story of stories) {
      if (exists.get(story.title)) continue;
      const { initial, afterFirstWrong, afterSecondWrong } = story.cluePolicy;
      if (!Array.isArray(story.clues) || story.clues.length < 3 || story.clues.length > 12 ||
          !Array.isArray(story.choices) || story.choices.length !== 6 ||
          !Number.isInteger(story.correctChoiceIndex) || story.correctChoiceIndex < 0 || story.correctChoiceIndex > 5 ||
          ![initial, afterFirstWrong, afterSecondWrong].every((n) => Number.isInteger(n) && n >= 1) ||
          initial >= story.clues.length || initial + afterFirstWrong + afterSecondWrong > story.clues.length) {
        throw new Error(`Invalid official story: ${story.title}`);
      }
      const now = new Date().toISOString();
      const id = insertStory.run(story.title, story.description, story.question, story.category, story.difficulty,
        initial, afterFirstWrong, afterSecondWrong, story.explanation, story.thumbnail || null, now, now, now).lastInsertRowid;
      story.clues.forEach((clue, index) => insertClue.run(id, clue.title, clue.content, index + 1));
      story.choices.forEach((choice, index) => insertChoice.run(id, choice, index + 1, Number(index === story.correctChoiceIndex)));
      inserted++;
    }
    return inserted;
  });
  console.log(`공식 스토리 삽입: ${seed.immediate()}건 (현재 콘텐츠 파일: ${stories.length}건)`);
} finally {
  db.close();
}
