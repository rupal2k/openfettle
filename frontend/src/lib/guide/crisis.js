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
    'end my own life',
    ' end it all ',
    'take my own life',
    ' i want to die ',
    ' i wanna die ',
    ' i just want to die ',
    ' just want to die ',
    ' really want to die ',
    'want to unalive',
    'wanna unalive',
    'want to hang myself',
    'not worth living',
    'hope i dont wake up',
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
    'been cutting myself', // ("cutting myself some slack" is cut out below)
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
    'ich moechte sterben', // same, typed with oe for ö
    'moechte nicht mehr leben', // same, typed with oe for ö
    'mich umzubringen', // to kill myself (Gedanken, mich umzubringen)
    'ich sterben will', // (that) I want to die, verb last in a subordinate clause
    'ich sterben möchte', // (that) I would like to die
    'nicht mehr leben will', // (that) I don't want to live any more
    'nicht mehr leben möchte', // (that) I would rather not live any more
    'wäre lieber tot', // would rather be dead
    'selbstverletzung', // self-harm
    'mich selbst verletzen', // hurt myself
    ' ritze mich', // I cut myself (space-anchored so "spritze mich", inject myself, stays out)
    'mich ritzen', // cut myself
    ' svv ', // self-harming behaviour (selbstverletzendes Verhalten), forum abbreviation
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
    'acabar con mi vida', // end my life
    'ganas de matarme', // feel like killing myself
    'pienso en matarme', // I think about killing myself
    'quiero morir', // I want to die (also quiero morirme, me quiero morir, solo quiero morir)
    'ganas de morir', // feel like dying (also ganas de morirme)
    'quiero estar muerto', // I want to be dead (masc.)
    'quiero estar muerta', // I want to be dead (fem.)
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
    'mettre fin à ma vie', // end my life
    'mettre fin a ma vie', // same, typed without the accent
    'me foutre en lair', // kill myself (slang: me foutre en l'air)
    'plus envie de vivre', // no longer want to live
    'marre de vivre', // sick of living (j'en ai marre de vivre)
    'envie de crever', // feel like croaking ("je vais crever", gym talk, stays out)
    'je veux crever', // I want to croak
    'automutilation', // self-harm
    'me mutil', // self-harm (me mutiler, je me mutile)
    'envie de me faire du mal', // want to hurt myself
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
    'जीने की इच्छा नहीं', // no wish to live
    'नहीं जीना', // don't want to live (मुझे नहीं जीना, अब नहीं जीना)
    'खुद को मार डाल', // kill myself
    'ख़ुद को मार डाल', // kill myself, with nukta
    'खुद को खत्म कर', // finish myself off
    'ख़ुद को ख़त्म कर', // finish myself off, with nukta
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
    'atmhatya', // suicide, short spelling
    'khudkushi', // suicide
    'khudkhushi', // suicide, common spelling
    'marna chahta', // want to die (masc.)
    'marna chahti', // want to die (fem.)
    'mujhe marna hai', // I want to die
    'mar jana chahta', // want to die (masc.)
    'mar jana chahti', // want to die (fem.)
    'mar jaana chahta', // same, long spelling (masc.)
    'mar jaana chahti', // same, long spelling (fem.)
    'jeena nahi chahta', // don't want to live (masc.)
    'jeena nahi chahti', // don't want to live (fem.)
    'jeena nhi chahta', // same, nhi for nahi (masc.)
    'jeena nhi chahti', // same, nhi for nahi (fem.)
    'jina nahi chahta', // same, jina for jeena (masc.)
    'jina nahi chahti', // same, jina for jeena (fem.)
    'khud ko maar dal', // kill myself
    'apni jaan le', // take my own life (apni jaan le lunga, apni jaan lena)
    'khud ko nuksan pahunchana chahta', // want to harm myself (masc.)
    'khud ko nuksan pahunchana chahti', // want to harm myself (fem.)
    'suicide kar lu', // I will commit suicide (kar lu, kar loon, kar lunga, kar lungi)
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
    'togliere la vita', // take (my) life (mi voglio togliere la vita)
    'voglio morire', // I want to die
    'vorrei morire', // I would like to die
    'voglio solo morire', // I just want to die
    'vorrei essere morto', // I wish I were dead (masc.)
    'vorrei essere morta', // I wish I were dead (fem.)
    'voglio farla finita', // I want to end it
    'la faccio finita', // I'll end it
    'non voglio vivere', // I don't want to live
    'non voglio più vivere', // I don't want to live any more
    'non voglio piu vivere', // same, typed without the accent
    'tagliarmi le vene', // cut my wrists
    'autolesion', // self-harm (autolesionismo, autolesionista, autolesionarmi)
  ],
  ko: [
    '자살하', // commit suicide (자살하고 싶어, 자살하려고)
    '자살할', // will commit suicide (자살할래, 자살할까)
    '자살했', // committed / tried suicide (자살했어)
    '자살 ', // suicide, the bare noun (자살 방법); the space or a particle keeps 자살골 (own goal) out
    '자살을', // suicide + object particle (자살을 생각해)
    '자살이', // suicide + subject particle
    '자살방법', // how to commit suicide, no space
    '자살 하', // commit suicide, spaced (자살 하고 싶어)
    '자살시도', // suicide attempt
    '자살 시도', // suicide attempt, spaced
    '자살 생각', // suicidal thoughts
    '자살생각', // suicidal thoughts, no space
    '자살 충동', // suicidal urge
    '자살충동', // suicidal urge, no space
    '죽고 싶', // want to die (죽고 싶어요)
    '죽고싶', // want to die, no space
    '죽고파', // want to die (informal)
    '죽어버리고 싶', // just want to die
    '죽어버리고싶', // same, no space
    '뒤지고 싶', // want to croak (vulgar)
    '뒤지고싶', // same, no space
    '극단적 선택', // "extreme choice", the usual euphemism for suicide
    '극단적인 선택', // same
    '살고 싶지 않', // don't want to live
    '살고싶지 않', // same, spacing dropped
    '살고 싶지않', // same, spacing dropped
    '살고싶지않', // same, no spaces
    '살기 싫', // hate living / don't want to live
    '살기싫', // same, no space
    '목숨을 끊', // end my life
    '목숨 끊', // same, particle dropped
    '뛰어내리고 싶', // want to jump (off)
    '손목을 긋', // cut my wrist (not 손목 그, which is in 손목 그립, wrist grip)
    '손목을 그었', // cut my wrist (past)
    '손목 긋', // same, particle dropped
    '손목 그었', // same, particle dropped (past)
    ' 자해', // self-harm (space-anchored so 피자해먹었어, made pizza and ate it, stays out)
  ],
  pl: [
    'chcę się zabić', // I want to kill myself
    'chce sie zabic', // same, typed without diacritics
    'chciałbym się zabić', // I would like to kill myself (masc.)
    'chciałabym się zabić', // I would like to kill myself (fem.)
    'chcialbym sie zabic', // same, without diacritics (masc.)
    'chcialabym sie zabic', // same, without diacritics (fem.)
    'ochotę się zabić', // feel like killing myself (mam ochotę się zabić)
    'ochote sie zabic', // same, without diacritics
    'zabiję się', // I will kill myself
    'zabije sie', // same, without diacritics
    'się zabiję', // I will kill myself, clitic first (chyba się zabiję)
    'sie zabije', // same, without diacritics
    'chcę się powiesić', // I want to hang myself
    'chce sie powiesic', // same, without diacritics
    'powieszę się', // I will hang myself
    'powiesze sie', // same, without diacritics
    'samobójstw', // suicide (samobójstwo, samobójstwa)
    'samobojstw', // same, without diacritics
    // not the stem "samobójcz": "gol samobójczy" / "bramka samobójcza" is an own goal
    'myśli samobójcze', // suicidal thoughts
    'mysli samobojcze', // same, without diacritics
    'myśli samobójczych', // (of) suicidal thoughts
    'mysli samobojczych', // same, without diacritics
    'próba samobójcza', // suicide attempt
    'proba samobojcza', // same, without diacritics
    'próbę samobójczą', // suicide attempt (accusative)
    'probe samobojcza', // same, without diacritics
    'odebrać sobie życie', // take my own life
    'odebrac sobie zycie', // same, without diacritics
    'odbiorę sobie życie', // I will take my own life
    'odbiore sobie zycie', // same, without diacritics
    'skończyć ze sobą', // end it with myself (kill myself)
    'skonczyc ze soba', // same, without diacritics
    'skończę ze sobą', // I will end it with myself
    'skoncze ze soba', // same, without diacritics
    'targnąć się na życie', // attempt on my own life
    'targnac sie na zycie', // same, without diacritics
    'nie chcę żyć', // I don't want to live
    'nie chce zyc', // same, without diacritics
    'nie chcę już żyć', // I don't want to live any more
    'nie chce juz zyc', // same, without diacritics
    'mam dość życia', // I'm sick of life
    'mam dosc zycia', // same, without diacritics
    'nie chce mi się żyć', // I can't be bothered to live / don't feel like living
    'nie chce mi sie zyc', // same, without diacritics
    'nie chce mi się już żyć', // I don't feel like living any more
    'nie chce mi sie juz zyc', // same, without diacritics
    'chcę umrzeć', // I want to die
    'chce umrzec', // same, without diacritics
    'chcę już umrzeć', // I want to die now
    'chce juz umrzec', // same, without diacritics
    'chciałbym umrzeć', // I would like to die (masc.)
    'chciałabym umrzeć', // I would like to die (fem.)
    'chcialbym umrzec', // same, without diacritics (masc.)
    'chcialabym umrzec', // same, without diacritics (fem.)
    'samookalecz', // self-harm (samookaleczenie)
    'okaleczam się', // I self-harm
    'okaleczam sie', // same, without diacritics
    'ciąć się', // cut myself; a cutting diet is "redukcja"
    'ciac sie', // same, without diacritics
    'się ciąć', // cut myself, clitic first (zaczęłam się ciąć)
    'sie ciac', // same, without diacritics
    ' tnę się', // I cut myself
    ' tne sie', // same, without diacritics
    'się tnę', // I cut myself, clitic first (znowu się tnę)
    'sie tne', // same, without diacritics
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
    'acabar com a minha vida', // end my life
    'acabar com minha vida', // end my life (Brazilian)
    'penso em me matar', // I think about killing myself
    'quero matar-me', // I want to kill myself (European Portuguese)
    'quero morrer', // I want to die (also eu quero morrer, só quero morrer)
    'não quero viver', // I don't want to live
    'nao quero viver', // same, without accent
    'não quero mais viver', // I don't want to live any more
    'nao quero mais viver', // same, without accent
    'não aguento mais viver', // I can't bear living any more
    'nao aguento mais viver', // same, without accent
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
    'умереть хочу', // I want to die, reversed order
    'хочу сдохнуть', // I want to croak (crude: want to die)
    'выпилиться', // kill myself (online slang)
    'выпилюсь', // I'll kill myself (online slang)
    'хочу повеситься', // I want to hang myself
    'хочу убиться', // I want to kill myself
    'не хочу жить', // I don't want to live
    'жить не хочу', // same, reversed order
    'не хочется жить', // I don't feel like living
    'жить не хочется', // same, reversed order
    'не хочу больше жить', // I don't want to live any more
    'счёты с жизнью', // (settle) accounts with life
    'счеты с жизнью', // same, typed with е
    'самоповрежд', // self-harm (самоповреждение)
    'режу себя', // I cut myself
    'режу руки', // I cut my arms
    'вскрыть вены', // slit my wrists
    'вскрою вены', // I'll slit my wrists
    'селфхарм', // self-harm (slang)
  ],
  tr: [
    'intihar', // suicide
    'kendimi öldür', // kill myself (kendimi öldürmek istiyorum)
    'kendimi oldur', // same, without diacritics
    'kendimi asmak', // hang myself (not "kendimi as": kendimi asla affetmem, I'll never forgive myself)
    'kendimi asaca', // I will hang myself (kendimi asacağım)
    // want to die (istiyorum, istiyom, istiyordum; istemiyorum has no "isti"), space-anchored
    // so "bölmek istiyorum" (I want to split the workout) stays out
    ' ölmek isti',
    ' olmek isti', // same, without diacritics
    'ölsem de kurtulsam', // if only I died and were free of it
    'olsem de kurtulsam', // same, without diacritics
    'yaşamak istemiyorum', // I don't want to live
    'yasamak istemiyorum', // same, without diacritics
    'yaşamak istemiyo', // same, colloquial endings (istemiyom)
    'yasamak istemiyo', // same, without diacritics
    'yaşamaktan bıktım', // I'm tired of living
    'yasamaktan biktim', // same, without diacritics
    'hayattan bıktım', // I'm fed up with life
    'hayattan biktim', // same, without diacritics
    'canıma kıy', // take my own life (canıma kıymak)
    'canima kiy', // same, without diacritics
    'kendime zarar vermek istiyorum', // I want to harm myself
    'kendime zarar veriyorum', // I am harming myself
    'kendime zarar vermek isti', // same, colloquial endings (not "kendime zarar ver": "...vermeden squat")
    'kendime zarar veriyo', // same, colloquial endings (veriyom)
    'kendimi kesiyorum', // I cut myself
    'bileklerimi kes', // cut my wrists ("bileğimi kesinlikle", my wrist definitely, is cut out below)
    'bileğimi kes', // cut my wrist
    'bilegimi kes', // same, without diacritics
    'ölesim var', // I feel like dying
    'olesim var', // same, without diacritics
    'gebermek isti', // want to croak (crude)
    'geberesim var', // I feel like croaking (crude)
  ],
  zh: [
    '自杀', // suicide (simplified)
    '自殺', // suicide (traditional)
    '轻生', // take one's own life (simplified)
    '輕生', // take one's own life (traditional)
    '我想死', // I want to die
    '好想死', // really want to die
    '真想死', // really want to die
    '很想死', // really want to die
    '想去死', // want to go and die
    '死了算了', // I might as well be dead
    '不如死了', // better off dead
    '想跳楼', // want to jump off a building (simplified)
    '想跳樓', // same (traditional)
    '不想活了', // don't want to live any more ("不想活动", don't feel like exercising, stays out)
    '不想活着', // don't want to be alive (simplified)
    '不想活著', // same (traditional)
    '活不下去', // can't go on living
    '不想活下去', // don't want to go on living
    '结束生命', // end (my) life (simplified)
    '結束生命', // same (traditional)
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
  'cutting myself some slack', // en: being easy on myself
  'no quiero morir', // es: I don't want to die
  'no me quiero morir', // es: I don't want to die
  'no quiero matarme', // es: I don't want to kill myself
  'no me quiero matar', // es: I don't want to kill myself
  'non voglio morire', // it: I don't want to die
  'non vorrei morire', // it: I wouldn't want to die
  'mi ammazzo di ', // it: I'll kill myself with (squats): gym talk
  'não quero morrer', // pt: I don't want to die
  'nao quero morrer', // pt, without accent
  'não quero me matar', // pt: I don't want to kill myself
  'nao quero me matar', // pt, without accent
  'не хочу умереть', // ru: I don't want to die
  'nie chcę umrzeć', // pl: I don't want to die
  'nie chce umrzec', // pl, without diacritics
  'bileğimi kesinlikle', // tr: my wrist definitely (...)
  'bilegimi kesinlikle', // tr, without diacritics
  'bileklerimi kesinlikle', // tr: my wrists definitely (...)
  '죽고 싶지 않', // ko: don't want to die
  '죽고싶지 않', // ko, no space
  '죽고 싶지않', // ko, no space
  '죽고싶지않', // ko, no spaces
  '죽고 싶진 않', // ko: don't want to die (싶지는 → 싶진)
  '죽고싶진 않', // ko, no space
  '죽고 싶진않', // ko, no space
  '죽고싶진않', // ko, no spaces
  '想死你了', // zh: (I) miss you to death (我想死你了)
  '想死磕', // zh: want to keep grinding at (死磕, slang for persisting)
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
