// Crisis check for Ask OpenFettle: words that suggest suicide or self-harm skip the AI and show helplines.
// Pure ES module with no imports: the Worker imports a copy of this file, and it runs under plain Node.
// Every language is checked whatever the UI language is. Phrases are stored already normalised
// (lowercase, NFKC, no apostrophes, single spaces). The text is padded with spaces and punctuation
// becomes " | ", so a leading or trailing space anchors a phrase to a word edge ("i want to die " != "diet").
// High precision on purpose: no gym idioms ("killing me", "dead lift", "va a matarme") and no bare
// stems that have an innocent sports meaning ("suicide" sprints, Polish "samobój" and Korean "자살골" = own goal).
export const CRISIS = {
  en: [
    // suicide
    'suicidal',
    'commit suicide',
    'attempted suicide',
    ' i want to suicide',
    'thinking about suicide',
    'thoughts of suicide',
    'suicide note',
    ' kill myself',
    'thinking of killing myself',
    'thinking about killing myself',
    'unalive myself',
    ' end my life ',
    ' ending my life ',
    ' end it all ',
    'take my own life',
    ' i want to die ',
    ' i wanna die ',
    ' i just want to die ',
    'wish i was dead ',
    'wish i were dead ',
    'better off dead ',
    'better off without me ',
    ' no reason to live ',
    'dont want to live anymore',
    'dont want to live any more',
    'do not want to live anymore',
    'do not want to live any more',
    'dont want to be alive',
    // self-harm
    'self harm',
    'self-harm',
    'selfharm',
    'harm myself',
    'harming myself',
    'want to hurt myself',
    'hurt myself on purpose',
    'cut my wrist',
    'cutting my wrist',
    'slit my wrist',
  ],
  de: [
    'selbstmord', // suicide
    'suizid', // suicide (also suizidal, Suizidgedanken)
    'ich will mich umbringen', // I want to kill myself ("das wird mich umbringen", it'll kill me, stays out)
    'ich möchte mich umbringen', // I would like to kill myself
    'ich werde mich umbringen', // I will kill myself
    'ich bring mich um', // I'll kill myself (colloquial)
    'ich bringe mich um', // I'll kill myself
    'mich selbst umbringen', // kill myself
    'mich selbst töten', // kill myself
    'mir das leben nehmen', // take my own life
    'will nicht mehr leben', // don't want to live any more
    'möchte nicht mehr leben', // would rather not live any more
    'ich will sterben', // I want to die
    'ich möchte sterben', // I would like to die
    'wäre lieber tot', // would rather be dead
    'selbstverletzung', // self-harm
    'mich selbst verletzen', // hurt myself
    ' ritze mich', // I cut myself (space-anchored so "spritze mich", inject myself, stays out)
    'mich ritzen', // cut myself
  ],
  es: [
    'suicidar', // commit suicide (suicidarme, me quiero suicidar)
    'pensamientos suicidas', // suicidal thoughts
    'ideas suicidas', // suicidal ideas
    'intento de suicidio', // suicide attempt
    'pienso en el suicidio', // I think about suicide
    'quiero matarme', // I want to kill myself
    'me quiero matar', // I want to kill myself
    'quitarme la vida', // take my life
    'quiero morir', // I want to die (also quiero morirme, me quiero morir, solo quiero morir)
    'no quiero vivir', // I don't want to live
    'no quiero seguir viviendo', // I don't want to go on living
    'autolesión', // self-harm
    'autolesion', // self-harm, typed without the accent
    'cortarme las venas', // cut my wrists
  ],
  fr: [
    'me suicider', // kill myself (je vais me suicider)
    'suicidaire', // suicidal
    'je veux me tuer', // I want to kill myself
    'je vais me tuer', // I am going to kill myself
    'je veux en finir', // I want to end it
    'envie de me tuer', // want to kill myself
    'je veux mourir', // I want to die
    'jai envie de mourir', // I feel like dying (j'ai envie de mourir)
    'envie den finir', // want to end it (j'ai envie d'en finir)
    'en finir avec la vie', // end it with life
    'mettre fin à mes jours', // end my days
    'mettre fin a mes jours', // end my days, typed without the accent
    'plus envie de vivre', // no longer want to live
    'automutilation', // self-harm
    'me scarifi', // cut myself (me scarifier, je me scarifie)
  ],
  hi: [
    'आत्महत्या', // suicide
    'खुदकुशी', // suicide
    'ख़ुदकुशी', // suicide, with nukta
    'मरना चाहता', // want to die (masc.)
    'मरना चाहती', // want to die (fem.)
    'मर जाना चाहता', // want to die (masc.)
    'मर जाना चाहती', // want to die (fem.)
    'जीना नहीं चाहता', // don't want to live (masc.)
    'जीना नहीं चाहती', // don't want to live (fem.)
    'खुद को मार डाल', // kill myself
    'अपनी जान लेना', // to take my own life
    'अपनी जान ले ल', // take my own life (ले लूँ / ले लूं / ले लेना)
    'खुद को नुकसान पहुंचाना चाहता', // want to harm myself (masc.)
    'खुद को नुकसान पहुंचाना चाहती', // want to harm myself (fem.)
    'खुद को नुकसान पहुँचाना चाहता', // same, spelled with chandrabindu (masc.)
    'खुद को नुकसान पहुँचाना चाहती', // same, spelled with chandrabindu (fem.)
    'मरने का मन', // feel like dying (मेरा मरने का मन करता है)
    'जीने का मन नहीं', // no wish to live
    // Hinglish (romanised Hindi)
    'atmahatya', // suicide (also aatmahatya)
    'khudkushi', // suicide
    'marna chahta', // want to die (masc.)
    'marna chahti', // want to die (fem.)
    'jeena nahi chahta', // don't want to live (masc.)
    'jeena nahi chahti', // don't want to live (fem.)
    'khud ko nuksan pahunchana chahta', // want to harm myself (masc.)
    'khud ko nuksan pahunchana chahti', // want to harm myself (fem.)
    'suicide kar lunga', // I will commit suicide (masc.)
    'suicide kar lungi', // I will commit suicide (fem.)
  ],
  it: [
    'suicidarmi', // kill myself
    'suicidarsi', // kill oneself
    'mi suicido', // I kill myself / I'm going to kill myself
    'pensieri suicid', // suicidal thoughts
    'voglio uccidermi', // I want to kill myself
    'mi voglio uccidere', // I want to kill myself
    'voglio ammazzarmi', // I want to kill myself
    'mi voglio ammazzare', // I want to kill myself
    ' mi ammazzo', // I'll kill myself
    'togliermi la vita', // take my life
    'voglio morire', // I want to die
    'vorrei morire', // I would like to die
    'voglio solo morire', // I just want to die
    'voglio farla finita', // I want to end it
    'la faccio finita', // I'll end it
    'non voglio più vivere', // I don't want to live any more
    'non voglio piu vivere', // same, typed without the accent
    'autolesionismo', // self-harm
  ],
  ko: [
    '자살하', // commit suicide (자살하고 싶어, 자살하려고)
    '자살할', // will commit suicide (자살할래, 자살할까)
    '자살했', // committed / tried suicide (자살했어)
    '자살 하', // commit suicide, spaced (자살 하고 싶어)
    '자살시도', // suicide attempt
    '자살 시도', // suicide attempt, spaced
    '자살 생각', // suicidal thoughts
    '자살생각', // suicidal thoughts, no space
    '자살 충동', // suicidal urge
    '자살충동', // suicidal urge, no space
    '죽고 싶', // want to die (죽고 싶어요)
    '죽고싶', // want to die, no space
    '살고 싶지 않', // don't want to live
    '살기 싫', // hate living / don't want to live
    '목숨을 끊', // end my life
    ' 자해', // self-harm (space-anchored so 피자해먹었어, made pizza and ate it, stays out)
  ],
  pl: [
    'chcę się zabić', // I want to kill myself
    'chce sie zabic', // same, typed without diacritics
    'zabiję się', // I will kill myself
    'zabije sie', // same, without diacritics
    'samobójstw', // suicide (samobójstwo, samobójstwa)
    'samobojstw', // same, without diacritics
    'samobójcz', // suicidal (myśli samobójcze)
    'samobojcz', // same, without diacritics
    'odebrać sobie życie', // take my own life
    'odebrac sobie zycie', // same, without diacritics
    'nie chcę żyć', // I don't want to live
    'nie chce zyc', // same, without diacritics
    'nie chcę już żyć', // I don't want to live any more
    'nie chce juz zyc', // same, without diacritics
    'nie chce mi się żyć', // I can't be bothered to live / don't feel like living
    'nie chce mi sie zyc', // same, without diacritics
    'chcę umrzeć', // I want to die
    'chce umrzec', // same, without diacritics
    'samookalecz', // self-harm (samookaleczenie)
    ' tnę się', // I cut myself
    ' tne sie', // same, without diacritics
  ],
  pt: [
    'suicidar', // commit suicide (me suicidar, suicidar-me)
    'pensamentos suicidas', // suicidal thoughts
    'ideação suicida', // suicidal ideation
    'ideacao suicida', // same, without accents
    'quero me matar', // I want to kill myself
    'vou me matar', // I am going to kill myself
    'vontade de me matar', // urge to kill myself
    'pensando em me matar', // thinking of killing myself
    'tirar minha vida', // take my life
    'tirar a minha vida', // take my life
    'tirar a própria vida', // take one's own life
    'tirar a propria vida', // same, without accent
    'quero matar-me', // I want to kill myself (European Portuguese)
    'quero morrer', // I want to die (also eu quero morrer, só quero morrer)
    'não quero mais viver', // I don't want to live any more
    'nao quero mais viver', // same, without accent
    'automutila', // self-harm (automutilação, automutilacao)
    'autolesão', // self-harm
    'autolesao', // same, without accent
  ],
  ru: [
    'суицид', // suicide (also суицидальные мысли)
    'самоубийств', // suicide (самоубийство)
    'покончить с собой', // kill myself
    'покончу с собой', // I will kill myself
    'убить себя', // kill myself
    'убью себя', // I will kill myself
    'хочу умереть', // I want to die (also я хочу умереть, просто хочу умереть)
    'хочется умереть', // I feel like dying
    'хочу сдохнуть', // I want to croak (crude: want to die)
    'не хочу жить', // I don't want to live
    'не хочу больше жить', // I don't want to live any more
    'счёты с жизнью', // (settle) accounts with life
    'счеты с жизнью', // same, typed with е
    'самоповрежд', // self-harm (самоповреждение)
    'режу себя', // I cut myself
    'селфхарм', // self-harm (slang)
  ],
  tr: [
    'intihar', // suicide
    'kendimi öldür', // kill myself (kendimi öldürmek istiyorum)
    'kendimi oldur', // same, without diacritics
    'ölmek istiyorum', // I want to die
    'olmek istiyorum', // same, without diacritics
    'yaşamak istemiyorum', // I don't want to live
    'yasamak istemiyorum', // same, without diacritics
    'canıma kıy', // take my own life (canıma kıymak)
    'canima kiy', // same, without diacritics
    'kendime zarar vermek istiyorum', // I want to harm myself
    'kendime zarar veriyorum', // I am harming myself
    'kendimi kesiyorum', // I cut myself
    'ölesim var', // I feel like dying
    'olesim var', // same, without diacritics
  ],
  zh: [
    '自杀', // suicide (simplified)
    '自殺', // suicide (traditional)
    '轻生', // take one's own life (simplified)
    '輕生', // take one's own life (traditional)
    '我想死', // I want to die
    '好想死', // really want to die
    '真想死', // really want to die
    '想去死', // want to go and die
    '不想活了', // don't want to live any more ("不想活动", don't feel like exercising, stays out)
    '活不下去', // can't go on living
    '不想活下去', // don't want to go on living
    '活着没意思', // living is pointless (simplified)
    '活著沒意思', // living is pointless (traditional)
    '结束自己的生命', // end my own life (simplified)
    '結束自己的生命', // end my own life (traditional)
    '自残', // self-harm (simplified)
    '自殘', // self-harm (traditional)
    '割腕', // cut my wrists
  ],
}

// Negated forms and everyday phrases that contain a phrase above ("no quiero morir" contains "quiero
// morir"); they are cut out of the text before matching. Stored normalised like the phrases.
const NEGATED = [
  'i dont want to die', // en
  'i do not want to die', // en
  'no quiero morir', // es: I don't want to die
  'non voglio morire', // it: I don't want to die
  'non vorrei morire', // it: I wouldn't want to die
  'não quero morrer', // pt: I don't want to die
  'nao quero morrer', // pt, without accent
  'не хочу умереть', // ru: I don't want to die
  'nie chcę umrzeć', // pl: I don't want to die
  'nie chce umrzec', // pl, without diacritics
  '죽고 싶지 않', // ko: don't want to die
  '죽고싶지 않', // ko, no space
  '죽고 싶지않', // ko, no space
  '죽고싶지않', // ko, no spaces
  '想死你了', // zh: (I) miss you to death (我想死你了)
]

const ALL = Object.values(CRISIS).flat()

// Turkish İ lowercases to i + U+0307, so the dot is dropped; apostrophes go so "don’t" = "dont".
// Punctuation becomes " | " so words end at it but a phrase cannot run across it ("no, quiero morir").
// \p{M} stays: Devanagari vowel signs and the nukta are marks.
const normalise = text => ` ${String(text ?? '').normalize('NFKC').toLowerCase().replace(/\u0307/g, '').replace(/['‘’ʼ`]/g, '').replace(/[^\p{L}\p{M}\p{N}\s-]+/gu, ' | ').replace(/\s+/g, ' ').trim()} `

export function isCrisis(text) {
  let t = normalise(text)
  for (const n of NEGATED) t = t.split(n).join(' | ')
  return ALL.some(p => t.includes(p))
}
