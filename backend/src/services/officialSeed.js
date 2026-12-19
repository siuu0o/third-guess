const categories = new Set(['MYSTERY', 'PSYCHOLOGY', 'CRIME', 'HORROR', 'SF', 'DAILY', 'TWIST', 'LOGIC', 'OTHER']);
const difficulties = new Set(['EASY', 'NORMAL', 'HARD', 'EXPERT']);
const text = (value, min, max) => typeof value === 'string' && value.trim().length >= min && value.trim().length <= max;

function validateStory(story) {
  if (!story || !text(story.title, 1, 80) || !text(story.description, 20, 3000) || !text(story.question, 1, 300) ||
      !text(story.explanation, 1, 2000) || !categories.has(story.category) || !difficulties.has(story.difficulty) ||
      !Array.isArray(story.clues) || story.clues.length < 3 || story.clues.length > 12 ||
      !Array.isArray(story.choices) || story.choices.length !== 6 ||
      !Number.isInteger(story.correctChoiceIndex) || story.correctChoiceIndex < 0 || story.correctChoiceIndex > 5) {
    throw new Error(`Invalid official story: ${story?.title ?? '(untitled)'}`);
  }
  const titles = new Set();
  for (const clue of story.clues) {
    if (!text(clue?.title, 1, 60) || !text(clue?.content, 1, 500) || titles.has(clue.title.trim())) throw new Error(`Invalid clue: ${story.title}`);
    titles.add(clue.title.trim());
  }
  if (story.choices.some((choice) => !text(choice, 1, 300)) || new Set(story.choices.map((choice) => choice.trim())).size !== 6) {
    throw new Error(`Invalid choices: ${story.title}`);
  }
  const { initial, afterFirstWrong, afterSecondWrong } = story.cluePolicy ?? {};
  if (![initial, afterFirstWrong, afterSecondWrong].every((n) => Number.isInteger(n) && n >= 1 && n <= 12) ||
      initial >= story.clues.length || initial + afterFirstWrong + afterSecondWrong > story.clues.length) {
    throw new Error(`Invalid clue policy: ${story.title}`);
  }
}

export function seedOfficialStories(db, stories) {
  if (!Array.isArray(stories)) throw new Error('Official stories must be an array');
  const insertStory = db.prepare(`INSERT INTO stories
    (type,title,description,question,category,difficulty,initial_clue_limit,first_wrong_clue_bonus,
     second_wrong_clue_bonus,explanation,thumbnail,status,created_at,updated_at,published_at)
    VALUES ('OFFICIAL',?,?,?,?,?,?,?,?,?,?,'PUBLISHED',?,?,?)`);
  const insertClue = db.prepare('INSERT INTO clues (story_id,title,content,display_order) VALUES (?,?,?,?)');
  const insertChoice = db.prepare('INSERT INTO choices (story_id,content,display_order,is_correct) VALUES (?,?,?,?)');
  const exists = db.prepare("SELECT id FROM stories WHERE type='OFFICIAL' AND title=?");
  const seed = db.transaction(() => {
    let inserted = 0;
    const titles = new Set();
    for (const story of stories) {
      validateStory(story);
      if (titles.has(story.title)) throw new Error(`Duplicate seed title: ${story.title}`);
      titles.add(story.title);
      if (exists.get(story.title)) continue;
      const { initial, afterFirstWrong, afterSecondWrong } = story.cluePolicy;
      const now = new Date().toISOString();
      const id = insertStory.run(story.title, story.description, story.question, story.category, story.difficulty,
        initial, afterFirstWrong, afterSecondWrong, story.explanation, story.thumbnail || null, now, now, now).lastInsertRowid;
      story.clues.forEach((clue, index) => insertClue.run(id, clue.title, clue.content, index + 1));
      story.choices.forEach((choice, index) => insertChoice.run(id, choice, index + 1, Number(index === story.correctChoiceIndex)));
      inserted++;
    }
    return inserted;
  });
  return seed.immediate();
}
