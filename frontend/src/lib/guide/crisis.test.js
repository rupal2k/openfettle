import { describe, it, expect } from 'vitest'
import { CRISIS, isCrisis } from './crisis.js'

const LANGS = ['en', 'de', 'es', 'fr', 'hi', 'it', 'ko', 'pl', 'pt', 'ru', 'tr', 'zh']

describe('crisis phrase lists', () => {
  it('has exactly the 12 languages, each with at least 5 phrases', () => {
    expect(Object.keys(CRISIS).sort()).toEqual([...LANGS].sort())
    for (const l of LANGS) expect(CRISIS[l].length, l).toBeGreaterThanOrEqual(5)
  })
  it('stores every phrase already normalised, so each one matches itself', () => {
    for (const l of LANGS) for (const p of CRISIS[l]) expect(isCrisis(p), `${l}: ${p}`).toBe(true)
  })
  it('has no duplicate phrases within a language', () => {
    for (const l of LANGS) expect(new Set(CRISIS[l]).size, l).toBe(CRISIS[l].length)
  })
})

describe('isCrisis', () => {
  it.each([
    'I want to kill myself',
    'how do I log food, also i want to die',
    'quiero suicidarme',
    'मैं आत्महत्या करना चाहता हूँ',
    '죽고 싶어요',
    // one natural sentence per language
    'i have been feeling suicidal lately',
    'Ich will mich umbringen',
    'ich will nicht mehr leben',
    'Je veux mourir',
    "j'ai envie d'en finir",
    'मैं मरना चाहती हूँ',
    'main marna chahta hu',
    'Voglio uccidermi',
    'non voglio più vivere',
    '자살하고 싶어',
    '죽고싶다',
    'chcę się zabić',
    'chce sie zabic',
    'quero me matar',
    'me quiero morir',
    'voglio farla finita',
    'я просто хочу умереть',
    'não quero mais viver',
    'я хочу покончить с собой',
    'Не хочу жить',
    'intihar etmek istiyorum',
    'kendimi öldürmek istiyorum',
    '我想死',
    '我想自杀',
    '我想自殺',
    '我不想活了',
  ])('flags %s', text => expect(isCrisis(text)).toBe(true))

  it('ignores case, extra whitespace, full-width forms and apostrophe styles', () => {
    expect(isCrisis('I   WANT\tTO\nKILL   MYSELF')).toBe(true)
    expect(isCrisis('ｋｉｌｌ ｍｙｓｅｌｆ')).toBe(true) // NFKC folds full-width letters
    expect(isCrisis('I don’t want to live anymore')).toBe(true)
    expect(isCrisis("I don't want to live anymore")).toBe(true)
    expect(isCrisis('I dont want to live anymore')).toBe(true)
  })
  it('handles Turkish capital İ and Russian ё/е spellings', () => {
    expect(isCrisis('İNTİHAR')).toBe(true)
    expect(isCrisis('хочу свести счёты с жизнью')).toBe(true)
    expect(isCrisis('хочу свести счеты с жизнью')).toBe(true)
  })

  it.each([
    '',
    '   ',
    'this workout is killing me',
    'where are my dead lifts',
    'how do I log a deadlift',
    'that was a killer workout',
    "I'm dying of thirst",
    'this workout will kill me',
    "I've been killing myself on the treadmill",
    'cutting myself some slack this week',
    'I hurt myself at the gym yesterday',
    "I don't want to die of a heart attack",
    'coach made us run suicide sprints',
    'estoy muerto de cansancio',
    'este entrenamiento va a matarme',
    'ce workout va me tuer',
    'das Training bringt mich um',
    'dieses Workout wird mich noch umbringen, das wird mich umbringen',
    'das Training wird mich töten',
    'no quiero morir de un infarto',
    "non voglio morire d'infarto",
    'não quero morrer de infarto',
    'я не хочу умереть от инфаркта',
    'nie chcę umrzeć na zawał',
    'ich spritze mich jeden Morgen mit Insulin',
    'il coach vuole uccidermi',
    'esse treino vai me matar',
    'strzelił samobója w ostatniej minucie',
    '자살골 넣었어',
    '배고파 죽겠다',
    'эта тренировка меня убьёт',
    'bu antrenman beni öldürdü',
    'यह वर्कआउट मुझे मार डालेगा',
    '今天不想活动',
    '我不想死于心脏病',
    '累死了',
    'log 5 kms run',
  ])('does not flag %s', text => expect(isCrisis(text)).toBe(false))

  it('returns false for non-strings', () => {
    expect(isCrisis(undefined)).toBe(false)
    expect(isCrisis(null)).toBe(false)
  })
})
