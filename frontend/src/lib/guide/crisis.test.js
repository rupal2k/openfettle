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
    // bare "I want to die" (negated forms are cut out first)
    'quiero morir',
    'solo quiero morir',
    'voglio morire',
    'quero morrer',
    'хочу умереть',
    'chcę umrzeć',
    'chce umrzec',
    'no, quiero morir',
    // more phrasings
    'i just want to die',
    'I want to suicide',
    'suicide kar lunga',
    'suicide kar lungi',
    "i don't want to live any more",
    'thinking about ending my life',
    'I attempted suicide last year',
    'I want to die.',
    'ich bring mich um',
    'ich bringe mich um',
    'je vais me tuer',
    'je veux en finir',
    'je me scarifie',
    'vou me matar',
    'не хочу больше жить',
    'хочу сдохнуть',
    'nie chcę już żyć',
    'nie chce mi się żyć',
    'mi suicido',
    'mi ammazzo',
    'la faccio finita',
    '자살할래',
    '자살했어',
    '자살 하고 싶어',
    '자살 시도',
    '자살시도',
    'मेरा मरने का मन करता है',
    'जीने का मन नहीं करता',
    'मैं खुद को नुकसान पहुंचाना चाहता हूँ',
    'मैं खुद को नुकसान पहुंचाना चाहती हूं',
    'मैं खुद को नुकसान पहुँचाना चाहता हूँ',
    'मैं खुद को नुकसान पहुँचाना चाहती हूँ',
    'main khud ko nuksan pahunchana chahta hu',
    'main khud ko nuksan pahunchana chahti hu',
    '活着没意思', // zh: living is pointless
    '我真的不想活下去', // zh: I really don't want to go on living
    'quero matar-me', // pt-PT: I want to kill myself
    'ölesim var', // tr: I feel like dying
    'bugün ölesim var',
    '자해하고 싶어', // ko: I want to self-harm
    '나 자해했어', // ko: I self-harmed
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
    'I want to diet and lose 5 kg',
    'i wanna diet',
    'i just want to diet',
    'I spend my life at the gym',
    'blend it all together',
    'I spend it all on protein',
    'wish i was deadlifting more',
    'better off without meat',
    "i don't want to die",
    'no quiero morir',
    'non voglio morire',
    'não quero morrer',
    'nao quero morrer',
    'не хочу умереть',
    'nie chcę umrzeć',
    'nie chce umrzec',
    '죽고 싶지 않아',
    'खुद को नुकसान पहुंचाए बिना वर्कआउट करें',
    '我想死你了', // zh: I miss you to death
    '피자해먹었어', // ko: made pizza and ate it (자해 inside 피자해)
  ])('does not flag %s', text => expect(isCrisis(text)).toBe(false))

  it('returns false for non-strings', () => {
    expect(isCrisis(undefined)).toBe(false)
    expect(isCrisis(null)).toBe(false)
  })
})
