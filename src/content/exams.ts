// One application question for each lecture topic, in syllabus order.
type Question = [question: string, answer: string, other: string, distractor: string];
const calculus: Question[] = [
  ['Which instrument shows an instantaneous rate?', 'Speedometer', 'Odometer', 'Fuel gauge'],
  ['A curve flattens at a local minimum. Its tangent is…', 'Horizontal', 'Vertical', 'Undefined'],
  ['Differentiate x⁵.', '5x⁴', '4x⁵', '5x⁵'],
];
const exams: Record<string, Question[]> = {
  calc8: calculus, calc12: calculus,
  cs101: [
    ['What would let a robot retrace your walk to Bobst?', 'An ordered list of turns', 'The total distance', 'A photo of Bobst'],
    ['Print all 30 names on a roster. Which structure repeats the print step?', 'A loop', 'A comment', 'A constant'],
    ['A ride is free for ages under 6. Which test works?', 'age < 6', 'age ≤ 6', 'age > 6'],
  ],
  expos: [
    ['Which line evokes the smell of breakfast?', 'Burnt toast hung in the air.', 'Breakfast was good.', 'I ate at eight.'],
    ['“We missed our train.” Who is telling the story?', 'A participant', 'A third-person observer', 'The reader in second person'],
    ['Replace “said very quietly” with one precise verb.', 'Whispered', 'Shouted', 'Replied'],
  ],
  core: [
    ['Which source puts you closest to an ancient market?', 'A vendor’s receipt', 'A modern documentary', 'A history textbook'],
    ['Which form best fits a hero’s long journey told in verse?', 'Epic', 'Stage direction', 'Travel guide'],
    ['A poet flatters a king. Which detail might explain the tone?', 'The king paid the poet', 'The book has 80 pages', 'The ink is black'],
  ],
  psych: [
    ['You tune out traffic to follow a lecture. What are you using?', 'Selective attention', 'Long-term memory', 'Reinforcement'],
    ['You mentally rearrange digits as you dial. Which memory helps?', 'Working memory', 'Muscle memory', 'Autobiographical memory'],
    ['A reward reinforces daily reading. What should follow?', 'More reading', 'Less reading', 'No change in reading'],
  ],
  econ: [
    ['You use your only free hour to nap instead of tutoring for $20. What is the opportunity cost?', '$20 in lost pay', 'The nap', 'Nothing'],
    ['Only the price of bagels rises. What should happen to quantity demanded?', 'It falls', 'It rises', 'It doubles'],
    ['Which change best signals inflation?', 'A broad basket costs more', 'One café raises prices', 'One student earns more'],
  ],
  arth: [
    ['One red umbrella stands out in a gray crowd. It forms the…', 'Focal point', 'Horizon', 'Frame'],
    ['Train tracks appear to meet on the horizon. Where do they meet in the drawing?', 'Vanishing point', 'Foreground', 'Border'],
    ['Which surface would a buon fresco artist prepare?', 'Wet plaster', 'Dry paper', 'Polished metal'],
  ],
  french: [
    ['Greet your professor at 9 AM.', 'Bonjour !', 'Bonne nuit !', 'Au revoir !'],
    ['Complete “Je ___ Alex.”', 'm’appelle', 't’appelles', 's’appelle'],
    ['Your professor says “Ouvrez vos livres.” What do you open?', 'Books', 'Doors', 'Windows'],
  ],
  climb: [
    ['Before leaving the ground, what do partners verify together?', 'Their equipment', 'Their grades', 'Their speed'],
    ['Your forearms tire on a route. Which muscles can share the load?', 'Legs', 'Fingers', 'Wrists'],
    ['A partner’s call is unclear. What comes first?', 'Stop and clarify', 'Assume it means go', 'Ignore it'],
  ],
};
export const examFor = (id: string) => exams[id] ?? exams.core;
