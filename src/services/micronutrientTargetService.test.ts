import { describe, expect, it } from 'vitest'
import { ProfileSchema } from '@/schemas/profile.schema'
import { changedMicronutrientTargets, resolveMicronutrientTargets } from '@/services/micronutrientTargetService'

describe('micronutrient targets', () => {
  it('accepts explicit micronutrient target overrides in the profile schema', () => {
    const profile = ProfileSchema.parse({
      id: 'profile-1',
      targetCalories: 2200,
      targetMacros: { protein: 160, carbs: 220, fat: 65 },
      micronutrientTargets: {
        protein: 160,
        sodiumMg: 1500,
        potassiumMg: 2500,
        magnesiumMg: 250,
        calciumMg: 800,
        zincMg: 9,
        ironMg: 12,
        seleniumMcg: 50,
        vitaminDMcg: 15,
        vitaminB6Mg: 1.0,
        vitaminB12Mcg: 2.0,
        vitaminCMg: 80,
      },
    })

    expect(profile.micronutrientTargets?.sodiumMg).toBe(1500)
  })

  it('prefers profile-level micronutrient targets over the default fallback values', () => {
    const profile = {
      sex: 'male' as const,
      birthYear: 1995,
      micronutrientTargets: { sodiumMg: 1200, potassiumMg: 2400, magnesiumMg: 250 },
    }

    const targets = resolveMicronutrientTargets(profile)

    expect(targets.sodiumMg).toBe(1200)
    expect(targets.potassiumMg).toBe(2400)
    expect(targets.magnesiumMg).toBe(250)
  })
})

describe('stored micronutrient targets', () => {
  it('does not lower targets with age', () => {
    expect(resolveMicronutrientTargets({ sex: 'male', birthYear: 1940 })).toMatchObject({ calciumMg: 1000, vitaminDMcg: 20 })
  })

  it('keeps only changed values', () => {
    expect(changedMicronutrientTargets({ ironMg: 10, zincMg: 14 }, 'male')).toEqual({ zincMg: 14 })
    expect(changedMicronutrientTargets({ ironMg: 10 }, 'female')).toEqual({ ironMg: 10 })
  })
})
