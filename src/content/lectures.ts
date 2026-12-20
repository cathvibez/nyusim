// The board supplies the topic, the notebook asks for a key term, and
// participation asks students to apply it to a different example.
export type Prompt = [topic: string, note: string, term: string, distractor: string, question: string, answer: string, other: string];
const calculus: Prompt[] = [
  ['Rates of change', 'A derivative gives the ___ rate of change.', 'instantaneous', 'average', 'What does the derivative of position give?', 'Velocity', 'Distance traveled'],
  ['Reading graphs', 'A horizontal tangent has slope ___.', 'zero', 'one', 'At the top of a smooth hill, what is the slope?', '0', '1'],
  ['The power rule', 'Differentiating x³ gives ___.', '3x²', 'x²', 'What is the derivative of x⁴?', '4x³', '3x⁴'],
];
const lectures: Record<string, Prompt[]> = {
  calc8: calculus, calc12: calculus,
  cs101: [
    ['Algorithms', 'An algorithm is a sequence of ___.', 'steps', 'screens', 'A recipe tells you exactly what to do. What does it resemble?', 'An algorithm', 'A variable'],
    ['Loops', 'A loop lets a program ___ instructions.', 'repeat', 'erase', 'How would you greet every student on a list?', 'Loop over the list', 'Read the first name'],
    ['Conditions', 'An if statement tests a ___.', 'condition', 'comment', 'Which test includes a score of exactly 90?', 'score ≥ 90', 'score > 90'],
  ],
  expos: [
    ['Sensory detail', 'Concrete details engage the reader’s ___.', 'senses', 'opinions', 'Which opening lets you hear the street?', 'The bus hissed at the curb.', 'The city was interesting.'],
    ['Point of view', 'A narrator who says “I” uses ___ person.', 'first', 'third', 'Which line puts the reader in second person?', 'You turn the corner.', 'She turns the corner.'],
    ['Revision', 'A strong verb can replace a weak verb and an ___.', 'adverb', 'article', 'Which revision keeps the meaning of “walked slowly and heavily”?', 'Trudged', 'Darted'],
  ],
  core: [
    ['Primary sources', 'An eyewitness account is a ___ source.', 'primary', 'secondary', 'Which gives firsthand evidence of a voyage?', 'A sailor’s diary', 'A modern textbook'],
    ['Epic poetry', 'An epic traditionally tells a long story in ___.', 'verse', 'footnotes', 'Which work is an ancient Greek epic?', 'The Odyssey', 'Hamlet'],
    ['Reading critically', 'A writer’s audience can shape their ___.', 'tone', 'birthplace', 'What helps explain a speech praising a ruler?', 'Who commissioned it', 'The page number'],
  ],
  psych: [
    ['Attention', 'Selective attention filters out ___.', 'distractions', 'all sound', 'You follow one voice in a noisy café. What helps?', 'Selective attention', 'Muscle memory'],
    ['Memory', 'Holding a number briefly uses ___ memory.', 'working', 'long-term', 'Which task involves retrieval?', 'Recalling a name', 'Hearing a new name'],
    ['Learning', 'Reinforcement makes a behavior ___ likely.', 'more', 'less', 'Praise increases participation. What is the praise?', 'Reinforcement', 'Punishment'],
  ],
  econ: [
    ['Opportunity cost', 'The next best alternative you give up is a ___.', 'cost', 'profit', 'You skip a paid shift to study. What do you give up?', 'The wages', 'The study time'],
    ['Demand', 'All else equal, a price rise tends to ___ quantity demanded.', 'lower', 'raise', 'Coffee gets cheaper. What usually happens to cups bought?', 'More cups', 'Fewer cups'],
    ['Inflation', 'Inflation is a rise in the general ___ level.', 'price', 'employment', 'Prices rise while your income stays flat. What falls?', 'Purchasing power', 'Your dollar income'],
  ],
  arth: [
    ['Composition', 'The main area of interest is the ___ point.', 'focal', 'vanishing', 'What draws the eye to a bright figure on a dark wall?', 'Contrast', 'Uniformity'],
    ['Perspective', 'Parallel lines appear to converge at a ___ point.', 'vanishing', 'starting', 'Which can suggest distance in a street painting?', 'Smaller figures far away', 'Equal size at every depth'],
    ['Medium', 'Fresco uses pigment on wet ___.', 'plaster', 'canvas', 'Which work is made of small pieces fitted together?', 'A mosaic', 'A charcoal sketch'],
  ],
  french: [
    ['Greetings', 'In the morning, greet someone with ___.', 'bonjour', 'bonne nuit', 'How do you say thank you?', 'Merci', 'Au revoir'],
    ['Introductions', 'Je ___ Maya.', 'm’appelle', 't’appelles', 'Which means “my name is Jo”?', 'Je m’appelle Jo.', 'Tu t’appelles Jo.'],
    ['The classroom', 'Un livre is a ___.', 'book', 'chair', 'What would you use to write?', 'Un stylo', 'Une fenêtre'],
  ],
  climb: [
    ['Partners', 'Before a climb, partners check each other’s ___.', 'equipment', 'grades', 'Who checks the setup before you start?', 'Both partners', 'Only the climber'],
    ['Movement', 'Strong footwork reduces strain on the ___.', 'arms', 'shoes', 'What helps conserve grip strength?', 'Pushing with your legs', 'Pulling only with your arms'],
    ['Communication', 'Partners should agree on clear ___ before starting.', 'signals', 'scores', 'You cannot hear your partner. What do you do?', 'Pause and clarify', 'Guess their meaning'],
  ],
};
export const promptsFor = (id: string) => lectures[id] ?? lectures.core;
export const texts = [
  ['Coffee after class?', 'yes!! meet you by the fountain ☕'],
  ['I’m trying so hard to stay awake.', 'same 😭 go drink some water'],
  ['Study at Bobst later?', 'deal. i’ll find us a table'],
];
