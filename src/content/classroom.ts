import type { Course } from './courses';

// Both calculus sections share an instructor. Load only the current class's art.
const faculty: Record<string, string> = {
  cs101: 'chen', expos: 'brooks', core: 'ortiz', calc8: 'kim', calc12: 'kim',
  psych: 'shah', econ: 'ellis', arth: 'lane', french: 'laurent', climb: 'vega',
};
export function instructor(course: Course) {
  const key = faculty[course.id] ?? 'professor';
  return { name: course.professor, sprite: 'portrait_' + key, body: 'npc_' + key };
}

export interface Classmate {
  id: string;
  name: string;
  sprite: string;
  hello: string;
  again: string;
  replies: [string, string][];
}

// Left, center and right in each row. The two seats between them are open.
export const classmates: Classmate[] = [
  { id: 'frosh', name: 'Maya', sprite: 'portrait_maya',
    hello: 'Oh thank goodness, someone I recognize. Did you find the reading?',
    again: 'Saved you a spot! I brought the reading this time.',
    replies: [['Want to share mine?', 'Yes please. I’ll send you my notes after class.'], ['There was a reading?', 'Okay, so we’re both about to become very good listeners.']] },
  { id: 'class-noor', name: 'Noor', sprite: 'portrait_grad',
    hello: 'Hi, I’m Noor. Do you like studying in groups or on your own?',
    again: 'Hey, study buddy. I found a quiet corner upstairs at Bobst.',
    replies: [['Let’s study together.', 'I’ll grab us a table by the windows.'], ['I need quiet first.', 'Same. We could compare notes afterward.']] },
  { id: 'class-luca', name: 'Luca', sprite: 'portrait_skater',
    hello: 'Is my board in your way? I’m Luca, by the way.',
    again: 'Hey! Board’s under my chair this time.',
    replies: [['Do you skate in the park?', 'Mostly by the Arch. The brick paths are brutal.'], ['Could you slide it over?', 'Of course! Last week it rolled all the way up front.']] },
  { id: 'ari', name: 'Ari', sprite: 'portrait_ari',
    hello: 'I can’t decide whether to take notes on paper or my laptop.',
    again: 'Guess who finally remembered a pen today?',
    replies: [['Paper. Fewer distractions.', 'Good call. My laptop is basically a tiny movie theater.'], ['Laptop. Searchable notes!', 'And I can actually read them later. Sold.']] },
  { id: 'class-jo', name: 'Jo', sprite: 'portrait_frosh_customer',
    hello: 'I’m Jo. I’ve got ten minutes after class to find lunch. Any ideas?',
    again: 'Hey! I tried that cart by the park. The white sauce is so good.',
    replies: [['Sami’s cart by the park.', 'Perfect. I can smell it from the corner.'], ['Want to look together?', 'Yes! Meet me at the doors after class.']] },
  { id: 'tiktok', name: 'Brayden', sprite: 'portrait_brayden',
    hello: 'Quick poll. How many alarms did it take to get you here?',
    again: 'Hey, you made it! My fifth alarm just went off.',
    replies: [['Just one.', 'Teach me your ways. Seriously.'], ['I lost count.', 'Finally, an honest answer.']] },
  { id: 'class-sam', name: 'Sam', sprite: 'portrait_sam',
    hello: 'I’m Sam. You can have the outlet if your phone’s dying.',
    again: 'Hey, I brought a spare charger if you need one.',
    replies: [['You’re a lifesaver.', 'Been there. That walk home with one percent is scary.'], ['I’m good, thanks!', 'Cool. My laptop has about three minutes left.']] },
  { id: 'leader', name: 'Jess', sprite: 'portrait_jess',
    hello: 'Off duty, finally. How’s your first week going?',
    again: 'Good to see you! Getting the hang of campus?',
    replies: [['I’m still getting lost.', 'Use the Arch to find north. That saved me my first year.'], ['I’m starting to like it.', 'Wait until you see the park in October.']] },
  { id: 'class-ines', name: 'Ines', sprite: 'portrait_ines',
    hello: 'I’m Ines. The light by this window is perfect for photos.',
    again: 'Hi! I finally got that shot of the skyline.',
    replies: [['What do you shoot?', 'Little things. Shadows on the sidewalks, people reading on the train.'], ['I’m into photography too.', 'Let’s take a photo walk sometime. Bring your camera!']] },
];

const topics: Record<string, string> = {
  cs101: 'How would you give a computer directions from the fountain to this room?',
  expos: 'Describe a sound you heard on your way here. Leave out the name of the thing making it.',
  core: 'Who gets to tell the story of a city? Let’s start with the voices missing from our text.',
  calc8: 'Picture a bike crossing the Square. How fast is it moving at one instant?',
  calc12: 'Picture a bike crossing the Square. How fast is it moving at one instant?',
  psych: 'Close your eyes. How many people in this room are wearing blue? Let’s talk about attention.',
  econ: 'Think about the last dollar you spent. What else could you have done with it?',
  arth: 'Start with the light. Where does your eye land first in this painting?',
  french: 'Bonjour ! Turn to the person beside you and introduce yourself in French.',
  climb: 'Before we head to the wall, let’s practice a partner safety check.',
};
export const openingLine = (course: Course) => topics[course.id] ?? 'Let’s begin. Open your notebooks.';
