/**
 * Texts in both languages that are needed before the second language is loaded:
 * to recognise unchanged built-in presets and to repair old meals.
 */
export const presetTexts = {
  en: {
    strength: {
      label: 'Gym',
      description: 'Strength training day',
      notes: 'Protein and glycogen support for lifting.',
    },
    mma: {
      label: 'MMA',
      description: 'Combat training day',
      notes: 'Higher glycogen and electrolyte support.',
    },
    cardio: {
      label: 'Cardio',
      description: 'Conditioning session',
      notes: 'Cardio-focused fuel and hydration.',
    },
    hypertrophy: {
      label: 'Hypertrophy',
      description: 'Muscle-building day',
      notes: 'Extra volume and recovery support.',
    },
    rest: {
      label: 'Rest',
      description: 'Recovery day',
      notes: 'Recovery and maintenance baseline.',
    },
  },
  de: {
    strength: {
      label: 'Krafttraining',
      description: 'Krafttrainingstag',
      notes: 'Protein und Glykogen für das Krafttraining.',
    },
    mma: {
      label: 'MMA',
      description: 'Kampfsporttag',
      notes: 'Mehr Glykogen und Elektrolyte.',
    },
    cardio: {
      label: 'Ausdauer',
      description: 'Konditionseinheit',
      notes: 'Energie und Flüssigkeit für Ausdauertraining.',
    },
    hypertrophy: {
      label: 'Hypertrophie',
      description: 'Muskelaufbautag',
      notes: 'Mehr Volumen und Unterstützung der Erholung.',
    },
    rest: {
      label: 'Ruhetag',
      description: 'Erholungstag',
      notes: 'Basis für Erholung und Erhalt.',
    },
  },
}

/** Names the meal repair gives to entries. */
export const mealRepairNames = {
  en: { deletedFood: 'Deleted food', quickEntry: 'Quick entry', otherEntry: 'Other' },
  de: { deletedFood: 'Gelöschtes Lebensmittel', quickEntry: 'Schnelleintrag', otherEntry: 'Sonstiges' },
}
