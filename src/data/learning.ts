import type { Lesson, Question, Topic } from '../types'

export const subjects = [
  { id: 'english', name: 'Use of English', short: 'English', color: 'orange' },
  { id: 'mathematics', name: 'Mathematics', short: 'Maths', color: 'blue' },
  { id: 'physics', name: 'Physics', short: 'Physics', color: 'purple' },
  { id: 'chemistry', name: 'Chemistry', short: 'Chemistry', color: 'green' },
  { id: 'biology', name: 'Biology', short: 'Biology', color: 'pink' },
  { id: 'economics', name: 'Economics', short: 'Economics', color: 'teal' },
  { id: 'government', name: 'Government', short: 'Government', color: 'blue' },
  { id: 'literature', name: 'Literature in English', short: 'Literature', color: 'purple' },
  { id: 'accounting', name: 'Financial Accounting', short: 'Accounting', color: 'green' },
  { id: 'geography', name: 'Geography', short: 'Geography', color: 'teal' },
  { id: 'crs', name: 'Christian Religious Studies', short: 'CRS', color: 'orange' },
] as const

export const courses = [
  'Medicine & Surgery', 'Nursing', 'Pharmacy', 'Engineering', 'Computer Science',
  'Law', 'Accounting', 'Economics', 'Mass Communication', 'Education', 'Other',
]

export const lessons: Lesson[] = [
  {
    id: 'lesson-english-agreement', subjectId: 'english', topicId: 'concord', title: 'Concord: making subjects and verbs agree',
    summary: 'Learn the patterns that JAMB often tests, including neither/nor and each/every.', estimatedMinutes: 8, level: 'beginner', status: 'published',
    body: `## The basic rule\nA singular subject takes a singular verb; a plural subject takes a plural verb.\n\n## Watch the nearest subject\nWith **either…or** and **neither…nor**, the verb usually agrees with the subject nearest to it.\n\nExample: “Neither the coach nor the players **are** ready.” The nearer subject, “players”, is plural.\n\n## Indefinite pronouns\n**Each**, **every**, **everybody** and **someone** are grammatically singular: “Each of the candidates **has** a card.”\n\n## Quick check\nCross out phrases beginning with “of” and find the true subject before choosing a verb. Do not let a nearby plural noun distract you.`,
  },
  {
    id: 'lesson-maths-linear', subjectId: 'mathematics', topicId: 'linear-equations', title: 'Linear equations in one variable',
    summary: 'Solve one-step and two-step equations while keeping both sides balanced.', estimatedMinutes: 7, level: 'beginner', status: 'published',
    body: `## Keep the equation balanced\nWhatever operation you perform on one side, perform on the other. The goal is to isolate the unknown.\n\nExample: **2x + 5 = 17**. Subtract 5 from both sides: **2x = 12**. Divide both sides by 2: **x = 6**.\n\n## Check your answer\nSubstitute 6 back into the original equation: 2(6) + 5 = 17. The statement is true.\n\n## Common trap\nWhen moving a term across the equals sign, its operation changes. Showing the inverse operation on both sides is safer and reduces sign errors.`,
  },
  {
    id: 'lesson-physics-motion', subjectId: 'physics', topicId: 'uniform-acceleration', title: 'Uniform acceleration and motion graphs',
    summary: 'Connect change in velocity, time and the gradient of a velocity–time graph.', estimatedMinutes: 9, level: 'beginner', status: 'published',
    body: `## Acceleration\nAcceleration is the rate of change of velocity: **a = (v − u) / t**. Use metres per second squared (m/s²) when velocity is in m/s and time is in seconds.\n\nIf a body changes velocity from 2 m/s to 14 m/s in 4 s, then a = (14 − 2) / 4 = **3 m/s²**.\n\n## Graph connection\nThe gradient of a velocity–time graph gives acceleration. The area beneath that graph gives displacement.\n\n## Exam habit\nWrite down u, v and t first, convert units where needed, then choose the relation. A negative result can indicate deceleration; it is not automatically an error.`,
  },
  {
    id: 'lesson-chem-atomic', subjectId: 'chemistry', topicId: 'atomic-structure', title: 'Atomic number, mass number and isotopes',
    summary: 'Read particle numbers from nuclide notation and distinguish isotopes.', estimatedMinutes: 8, level: 'beginner', status: 'published',
    body: `## The three subatomic particles\nProtons have a positive charge, electrons a negative charge and neutrons no charge. In a neutral atom, the number of electrons equals the number of protons.\n\n## Atomic and mass numbers\nThe **atomic number (Z)** is the number of protons. The **mass number (A)** is protons plus neutrons, so neutrons = A − Z.\n\n## Isotopes\nIsotopes are atoms of the same element with the same number of protons but different numbers of neutrons. Their atomic numbers match; their mass numbers differ.`,
  },
  {
    id: 'lesson-bio-osmosis', subjectId: 'biology', topicId: 'osmosis', title: 'Osmosis and water potential',
    summary: 'Predict the direction of water movement across a selectively permeable membrane.', estimatedMinutes: 8, level: 'beginner', status: 'published',
    body: `## Definition\nOsmosis is the net movement of water molecules from a region of higher water potential (more dilute solution) to lower water potential (more concentrated solution) through a selectively permeable membrane.\n\n## In plant cells\nA cell placed in a dilute solution can gain water and become turgid. In a very concentrated solution it can lose water; the cell membrane may pull away from the wall (plasmolysis).\n\n## Do not confuse\nDiffusion describes net particle movement down a concentration gradient. Osmosis specifically concerns water and requires a selectively permeable membrane.`,
  },
  {
    id: 'lesson-econ-demand', subjectId: 'economics', topicId: 'demand', title: 'Demand: movement versus shift',
    summary: 'Separate a change in quantity demanded from a shift of the whole demand curve.', estimatedMinutes: 7, level: 'beginner', status: 'published',
    body: `## Movement along the curve\nA change in the good’s own price causes a change in **quantity demanded**: a price fall usually extends demand, while a price rise contracts it. This is a movement along the existing curve.\n\n## Shift of the curve\nA change in income, tastes, population, expectations or the price of a related good can change demand at every price. That shifts the entire curve.\n\n## Test yourself\nAsk: “Did this good’s own price change?” If yes, think movement. If a non-price determinant changed, think shift.`,
  },
  {
    id: 'lesson-government-powers', subjectId: 'government', topicId: 'separation-of-powers', title: 'Separation of powers and checks',
    summary: 'Identify the core roles of the legislative, executive and judicial branches.', estimatedMinutes: 8, level: 'beginner', status: 'published',
    body: `## Three branches\nThe legislature makes laws, the executive implements laws and directs public administration, and the judiciary interprets laws and settles disputes.\n\n## Why separate them?\nSeparating state powers limits the concentration of authority. In practice, checks and balances allow branches to restrain one another while remaining institutionally distinct.\n\n## Exam distinction\nDo not confuse separation of powers with federalism. Separation divides functions among branches of government; federalism shares governmental powers between levels such as federal and state governments.`,
  },
  {
    id: 'lesson-literature-metaphor', subjectId: 'literature', topicId: 'figures-of-speech', title: 'Metaphor, simile and personification',
    summary: 'Recognise three common figures of speech by how they make comparisons.', estimatedMinutes: 6, level: 'beginner', status: 'published',
    body: `## Metaphor\nA metaphor describes one thing as another to suggest a quality: “Time is a thief.” It makes a direct, implied comparison.\n\n## Simile\nA simile makes an explicit comparison, often with **like** or **as**: “Her voice was like a bell.”\n\n## Personification\nPersonification gives a non-human thing human qualities: “The wind whispered.”\n\n## Reading tip\nRead the surrounding lines. A figure of speech can create mood or emphasise an idea, not merely decorate a sentence.`,
  },
]

const q = (item: Omit<Question, 'sourceClassification' | 'verificationStatus' | 'status'>): Question => ({
  ...item,
  sourceClassification: 'original_practice',
  verificationStatus: 'verified',
  status: 'published',
  tags: [item.topicId],
})

export const questions: Question[] = [
  q({ id: 'q-eng-concord-1', subjectId: 'english', topicId: 'concord', prompt: 'Neither the teacher nor the students ___ aware of the change in venue.', options: ['was', 'were', 'is', 'has been'], correctOption: 1, explanation: 'With neither…nor, the verb normally agrees with the nearer subject. “Students” is plural, so “were” is correct.', difficulty: 'standard' }),
  q({ id: 'q-eng-vocabulary-1', subjectId: 'english', topicId: 'vocabulary', prompt: 'Choose the word nearest in meaning to “concise”.', options: ['Brief', 'Confusing', 'Careless', 'Repeated'], correctOption: 0, explanation: 'Concise means brief but clear, using few words. The other options do not express that meaning.', difficulty: 'foundation' }),
  q({ id: 'q-maths-linear-1', subjectId: 'mathematics', topicId: 'linear-equations', prompt: 'Solve for x: 2x + 5 = 17.', options: ['5', '6', '11', '12'], correctOption: 1, explanation: 'Subtract 5 from both sides to get 2x = 12, then divide by 2. Therefore x = 6.', difficulty: 'foundation' }),
  q({ id: 'q-maths-area-1', subjectId: 'mathematics', topicId: 'area', prompt: 'A rectangle is 12 cm long and 5 cm wide. What is its area?', options: ['17 cm²', '34 cm²', '60 cm²', '120 cm²'], correctOption: 2, explanation: 'Area of a rectangle = length × width = 12 × 5 = 60 cm². The unit is squared because two lengths are multiplied.', difficulty: 'foundation' }),
  q({ id: 'q-physics-motion-1', subjectId: 'physics', topicId: 'uniform-acceleration', prompt: 'A car increases its speed from 2 m/s to 14 m/s in 4 s. What is its average acceleration?', options: ['2 m/s²', '3 m/s²', '4 m/s²', '6 m/s²'], correctOption: 1, explanation: 'Use a = (v − u) / t = (14 − 2) / 4 = 3 m/s².', difficulty: 'standard' }),
  q({ id: 'q-physics-electricity-1', subjectId: 'physics', topicId: 'ohms-law', prompt: 'A 4 Ω resistor is connected across a 12 V supply. What current flows through it?', options: ['0.33 A', '3 A', '8 A', '48 A'], correctOption: 1, explanation: 'Ohm’s law gives I = V/R = 12/4 = 3 A.', difficulty: 'foundation' }),
  q({ id: 'q-chem-atomic-1', subjectId: 'chemistry', topicId: 'atomic-structure', prompt: 'The atomic number of an element is equal to the number of its…', options: ['Neutrons', 'Protons', 'Protons and neutrons', 'Electron shells'], correctOption: 1, explanation: 'Atomic number is defined as the number of protons in the nucleus. In a neutral atom it also equals the number of electrons.', difficulty: 'foundation' }),
  q({ id: 'q-chem-mole-1', subjectId: 'chemistry', topicId: 'chemical-equations', prompt: 'In the balanced equation 2H₂ + O₂ → 2H₂O, what is the mole ratio of hydrogen to oxygen?', options: ['1:2', '2:1', '2:3', '1:1'], correctOption: 1, explanation: 'The coefficients show that 2 moles of hydrogen react with 1 mole of oxygen, so the ratio is 2:1.', difficulty: 'standard' }),
  q({ id: 'q-bio-osmosis-1', subjectId: 'biology', topicId: 'osmosis', prompt: 'Osmosis is the net movement of water molecules across a selectively permeable membrane from…', options: ['Lower to higher water potential', 'Higher to lower water potential', 'Higher to lower temperature', 'Lower to higher pressure only'], correctOption: 1, explanation: 'Water moves down its water-potential gradient, from higher water potential (more dilute) to lower water potential (more concentrated), through a selectively permeable membrane.', difficulty: 'standard' }),
  q({ id: 'q-bio-cell-1', subjectId: 'biology', topicId: 'cell-biology', prompt: 'Which organelle is the principal site of aerobic respiration in a eukaryotic cell?', options: ['Ribosome', 'Mitochondrion', 'Golgi apparatus', 'Lysosome'], correctOption: 1, explanation: 'Most stages of aerobic respiration in eukaryotic cells occur in mitochondria, where ATP is produced.', difficulty: 'foundation' }),
  q({ id: 'q-econ-demand-1', subjectId: 'economics', topicId: 'demand', prompt: 'A change in the price of a good itself causes which of the following, other things being equal?', options: ['A shift of the demand curve', 'A movement along the demand curve', 'A shift of the supply curve', 'A change in consumer income'], correctOption: 1, explanation: 'A change in the good’s own price changes quantity demanded and produces movement along the existing demand curve. Non-price determinants shift the curve.', difficulty: 'standard' }),
  q({ id: 'q-econ-elasticity-1', subjectId: 'economics', topicId: 'elasticity', prompt: 'Price elasticity of demand measures the responsiveness of quantity demanded to a change in…', options: ['Consumer income', 'The good’s own price', 'The number of firms', 'Production cost'], correctOption: 1, explanation: 'Price elasticity of demand is the percentage change in quantity demanded divided by the percentage change in the good’s own price.', difficulty: 'foundation' }),
  q({ id: 'q-gov-powers-1', subjectId: 'government', topicId: 'separation-of-powers', prompt: 'Which branch of government is primarily responsible for interpreting laws?', options: ['Legislature', 'Executive', 'Judiciary', 'Civil service'], correctOption: 2, explanation: 'The judiciary interprets laws and adjudicates disputes. The legislature makes laws; the executive implements them.', difficulty: 'foundation' }),
  q({ id: 'q-gov-federalism-1', subjectId: 'government', topicId: 'federalism', prompt: 'The defining feature of a federal system is the constitutional sharing of power between…', options: ['Political parties', 'Levels of government', 'Courts and voters', 'The military and police'], correctOption: 1, explanation: 'Federalism constitutionally distributes governmental powers between a central authority and constituent units, such as states.', difficulty: 'standard' }),
  q({ id: 'q-lit-figures-1', subjectId: 'literature', topicId: 'figures-of-speech', prompt: '“The old house groaned in the storm” is an example of…', options: ['Personification', 'Hyperbole', 'Euphemism', 'Onomatopoeia'], correctOption: 0, explanation: 'The house is given a human action—groaning—so the line uses personification.', difficulty: 'standard' }),
  q({ id: 'q-lit-drama-1', subjectId: 'literature', topicId: 'dramatic-techniques', prompt: 'A speech in which a character, alone on stage, reveals private thoughts is a…', options: ['Dialogue', 'Soliloquy', 'Aside', 'Chorus'], correctOption: 1, explanation: 'A soliloquy is an extended speech delivered by a character alone on stage, revealing thoughts to the audience.', difficulty: 'standard' }),
  q({ id: 'q-acc-equation-1', subjectId: 'accounting', topicId: 'accounting-equation', prompt: 'Which equation expresses the basic accounting relationship?', options: ['Assets = Capital − Liabilities', 'Assets = Capital + Liabilities', 'Capital = Assets + Liabilities', 'Liabilities = Assets + Capital'], correctOption: 1, explanation: 'The basic accounting equation is Assets = Capital (or equity) + Liabilities.', difficulty: 'foundation' }),
  q({ id: 'q-geo-map-1', subjectId: 'geography', topicId: 'map-reading', prompt: 'On a map with scale 1:50,000, what ground distance is represented by 2 cm?', options: ['0.1 km', '0.5 km', '1 km', '10 km'], correctOption: 2, explanation: 'At 1:50,000, 1 cm represents 50,000 cm = 0.5 km. Therefore 2 cm represents 1 km.', difficulty: 'standard' }),
  q({ id: 'q-crs-parable-1', subjectId: 'crs', topicId: 'new-testament', prompt: 'In the parable of the Good Samaritan, the neighbour is chiefly identified by…', options: ['Tribe or nationality', 'An act of compassion', 'Social rank', 'Religious office'], correctOption: 1, explanation: 'The parable emphasises compassionate action toward a person in need, rather than identity or status.', difficulty: 'foundation' }),
]

export const topicNames: Record<string, string> = {
  concord: 'Subject–verb agreement', vocabulary: 'Vocabulary in context', 'linear-equations': 'Linear equations', area: 'Area and measurement',
  'uniform-acceleration': 'Uniform acceleration', 'ohms-law': 'Ohm’s law', 'atomic-structure': 'Atomic structure', 'chemical-equations': 'Chemical equations',
  osmosis: 'Osmosis', 'cell-biology': 'Cell biology', demand: 'Demand', elasticity: 'Price elasticity', 'separation-of-powers': 'Separation of powers',
  federalism: 'Federalism', 'figures-of-speech': 'Figures of speech', 'dramatic-techniques': 'Drama techniques', 'accounting-equation': 'Accounting equation',
  'map-reading': 'Map reading', 'new-testament': 'New Testament',
}

const topicSubjects: Record<string, string> = {
  concord: 'english', vocabulary: 'english', 'linear-equations': 'mathematics', area: 'mathematics',
  'uniform-acceleration': 'physics', 'ohms-law': 'physics', 'atomic-structure': 'chemistry', 'chemical-equations': 'chemistry',
  osmosis: 'biology', 'cell-biology': 'biology', demand: 'economics', elasticity: 'economics',
  'separation-of-powers': 'government', federalism: 'government', 'figures-of-speech': 'literature', 'dramatic-techniques': 'literature',
  'accounting-equation': 'accounting', 'map-reading': 'geography', 'new-testament': 'crs',
}

export const starterTopics: Topic[] = Object.entries(topicNames).map(([id, name]) => ({
  id, name, subjectId: topicSubjects[id] ?? 'english', description: `${name} concept and practice.`, isPublished: true,
}))
