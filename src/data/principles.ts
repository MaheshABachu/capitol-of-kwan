// Source: docs/2027-goals.md (local copy of the "2027 Goals" Google Doc) — Guiding Principles section.
// Edit here to change what the home page shows.

export type Scroll = { number: number; text: string }

export const scrollsTitle = 'Scrolls of the Greatest Salesman'

export const scrolls: Scroll[] = [
  { number: 1, text: 'I will form good habits and become their slave.' },
  { number: 2, text: 'I will greet this day with love in my heart.' },
  { number: 3, text: 'I will persist until I succeed.' },
  { number: 4, text: 'I am nature’s greatest miracle.' },
  { number: 5, text: 'I will live every day as if it’s my last.' },
  { number: 6, text: 'I will be the master of my own emotions.' },
  { number: 7, text: 'I will laugh at the world.' },
  { number: 8, text: 'Today I will multiply my value.' },
  { number: 9, text: 'I will act now.' },
  { number: 10, text: 'I will pray for guidance.' },
]

export const prayer = {
  title: 'Prayer of St. Francis',
  stanzas: [
    [
      'Lord, make me an instrument of your peace.',
      'Where there is hatred, let me sow love;',
      'where there is injury, pardon;',
      'where there is doubt, faith;',
      'where there is despair, hope;',
      'where there is darkness, light;',
      'and where there is sadness, joy.',
    ],
    [
      'O Divine Master, grant that I may not so much seek',
      'to be consoled as to console;',
      'to be understood as to understand;',
      'to be loved as to love.',
      'For it is in giving that we receive;',
      'it is in pardoning that we are pardoned;',
      'and it is in dying that we are born to eternal life.',
    ],
  ],
  closing: 'Amen.',
}

export const aims = {
  title: 'Karma Artha Dama Moksha',
  items: [
    {
      name: 'Dharma',
      gloss: 'ethics & duty',
      text: 'Living in alignment with integrity, truth, responsibility, and cosmic order. It acts as the guardrail for the other aims.',
    },
    {
      name: 'Artha',
      gloss: 'prosperity & security',
      text: 'Earning a living, building stability, and acquiring resources or influence—ideally without greed or harming others.',
    },
    {
      name: 'Kama',
      gloss: 'pleasure & desire',
      text: 'Sensory enjoyment, romance, aesthetics, art, and everyday delights within healthy, ethical bounds.',
    },
    {
      name: 'Moksha',
      gloss: 'liberation',
      text: 'Freedom from attachment, ego, and the cycle of rebirth (samsara), or deeper inner clarity and self-realization.',
    },
  ],
}

export type Goal = { pillar: string; items: string[] }

export const goals2027: Goal[] = [
  {
    pillar: 'Career',
    items: ['Find a job I am happy with — distributed, FDE, or environmental work where I give back'],
  },
  {
    pillar: 'Health',
    items: [
      'Latitude 29.2 Triathlon',
      '2 hour half marathon',
      '4½ hour marathon',
      'San Jose Bodybuilding Show',
    ],
  },
  {
    pillar: 'Religious',
    items: [
      'Read the Bible in completion and go to the Feast of Our Lady of Guadalupe',
      'Fast through Ramadan',
    ],
  },
  { pillar: 'Adventure', items: ['Go to Mexico, Guatemala, Colombia, Argentina, and Peru'] },
  { pillar: 'Rooted', items: ['Raise 100k'] },
  { pillar: 'Money', items: ['Make 100k for myself'] },
  {
    pillar: 'Language',
    items: ['Fluent in Spanish', 'Conversational in Telugu', 'Basics of Tagalog'],
  },
  { pillar: 'Chess', items: ['Hit 1200'] },
]
