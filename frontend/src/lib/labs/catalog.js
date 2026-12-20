// Blood markers OpenFettle can read from a lab report.
// Keys, canonical (SI) units and unit factors follow getbased's marker schema and UNIT_CONVERSIONS
// (github.com/elkimek/get-based, AGPL-3.0-or-later; see NOTICE.md). Aliases are OpenFettle's own.
//
// unit:  canonical unit; every stored value is in it.
// alt:   other units a report may use: reported = canonical × f (+ o). us: 1 marks the unit US
//        labs print, shown when the person picks US units (US labs keep hs-CRP in mg/L, insulin in µIU/mL).
// pct:   key to use instead when the row's unit is % (absolute count vs percentage).

const m = (cat, name, unit, aliases, alt = [], extra = {}) => ({ cat, name, unit, aliases, alt, ...extra })

export const CATEGORIES = {
  hematology: 'Blood count', differential: 'White cell types', biochemistry: 'Kidney, liver and blood sugar',
  electrolytes: 'Body salts and minerals', proteins: 'Proteins and inflammation', lipids: 'Cholesterol and blood fats', iron: 'Iron',
  thyroid: 'Thyroid', vitamins: 'Vitamins', diabetes: 'Blood sugar', hormones: 'Hormones', fattyAcids: 'Fatty acids'
}

export const MARKERS = {
  'hematology.wbc': m('hematology', 'White blood cells', '10^9/L', ['wbc', 'white blood cells', 'white blood cell count', 'white cell count', 'leukocytes', 'leukocyte count', 'leucocyte count', 'total leucocyte count', 'total leukocyte count', 'tlc', 'total wbc count'], [{ unit: '/µL', f: 1000 }]),
  'hematology.rbc': m('hematology', 'Red blood cells', '10^12/L', ['rbc', 'red blood cells', 'red blood cell count', 'red cell count', 'erythrocytes', 'rbc count', 'total rbc count']),
  'hematology.hemoglobin': m('hematology', 'Hemoglobin', 'g/L', ['hemoglobin', 'haemoglobin', 'hgb', 'hb'], [{ unit: 'g/dL', f: 0.1, us: 1 }, { unit: 'mmol/L', f: 0.06206 }]),
  'hematology.hematocrit': m('hematology', 'Hematocrit', '%', ['hematocrit', 'haematocrit', 'hct', 'packed cell volume', 'pcv']),
  'hematology.mcv': m('hematology', 'MCV', 'fL', ['mcv', 'mean corpuscular volume', 'mean cell volume']),
  'hematology.mch': m('hematology', 'MCH', 'pg', ['mch', 'mean corpuscular hemoglobin', 'mean cell hemoglobin']),
  'hematology.mchc': m('hematology', 'MCHC', 'g/L', ['mchc', 'mean corpuscular hemoglobin concentration'], [{ unit: 'g/dL', f: 0.1, us: 1 }]),
  'hematology.rdwcv': m('hematology', 'RDW-CV', '%', ['rdw cv', 'rdw', 'red cell distribution width']),
  'hematology.platelets': m('hematology', 'Platelets', '10^9/L', ['platelets', 'platelet count', 'plt', 'thrombocytes', 'thrombocyte count'], [{ unit: '/µL', f: 1000 }, { unit: 'lakhs/µL', f: 0.01 }]),
  'hematology.mpv': m('hematology', 'MPV', 'fL', ['mpv', 'mean platelet volume']),
  'hematology.pdw': m('hematology', 'PDW', 'fL', ['pdw', 'platelet distribution width']),
  'hematology.pct': m('hematology', 'Plateletcrit', '%', ['plateletcrit', 'pct', 'thrombocrit']),

  'differential.neutrophils': m('differential', 'Neutrophils', '10^9/L', ['neutrophils absolute', 'absolute neutrophil count', 'anc', 'neutrophils', 'neutrophil'], [{ unit: '/µL', f: 1000 }], { pct: 'differential.neutrophilsPct' }),
  'differential.lymphocytes': m('differential', 'Lymphocytes', '10^9/L', ['lymphocytes absolute', 'absolute lymphocyte count', 'alc', 'lymphocytes', 'lymphocyte'], [{ unit: '/µL', f: 1000 }], { pct: 'differential.lymphocytesPct' }),
  'differential.monocytes': m('differential', 'Monocytes', '10^9/L', ['monocytes absolute', 'absolute monocyte count', 'monocytes', 'monocyte'], [{ unit: '/µL', f: 1000 }], { pct: 'differential.monocytesPct' }),
  'differential.eosinophils': m('differential', 'Eosinophils', '10^9/L', ['eosinophils absolute', 'absolute eosinophil count', 'aec', 'eosinophils', 'eosinophil'], [{ unit: '/µL', f: 1000 }], { pct: 'differential.eosinophilsPct' }),
  'differential.basophils': m('differential', 'Basophils', '10^9/L', ['basophils absolute', 'absolute basophil count', 'basophils', 'basophil'], [{ unit: '/µL', f: 1000 }], { pct: 'differential.basophilsPct' }),
  'differential.neutrophilsPct': m('differential', 'Neutrophils %', '%', ['neutrophils %', 'neutrophils percent']),
  'differential.lymphocytesPct': m('differential', 'Lymphocytes %', '%', ['lymphocytes %', 'lymphocytes percent']),
  'differential.monocytesPct': m('differential', 'Monocytes %', '%', ['monocytes %', 'monocytes percent']),
  'differential.eosinophilsPct': m('differential', 'Eosinophils %', '%', ['eosinophils %', 'eosinophils percent']),
  'differential.basophilsPct': m('differential', 'Basophils %', '%', ['basophils %', 'basophils percent']),

  'biochemistry.glucose': m('biochemistry', 'Glucose', 'mmol/L', ['fasting glucose', 'glucose fasting', 'fasting blood sugar', 'blood sugar fasting', 'fasting blood glucose', 'sugar fasting', 'fbs', 'fasting plasma glucose', 'fpg', 'blood glucose', 'plasma glucose', 'glucose'], [{ unit: 'mg/dL', f: 18.018, us: 1 }]),
  // Urea and BUN are one quantity in mmol/L, but BUN in mg/dL weighs only urea's nitrogen (2.801) and urea
  // in mg/dL the whole molecule (6.006): the row's name decides which (basis, set by the parser).
  'biochemistry.urea': m('biochemistry', 'Urea / BUN', 'mmol/L', ['bun', 'blood urea nitrogen', 'urea nitrogen', 'urea', 'blood urea', 'serum urea'], [{ unit: 'mg/dL', f: 2.801, us: 1, basis: 'bun' }, { unit: 'mg/dL', f: 6.006, basis: 'urea' }]),
  'biochemistry.creatinine': m('biochemistry', 'Creatinine', 'µmol/L', ['creatinine', 'serum creatinine', 's creatinine', 'creatinine serum'], [{ unit: 'mg/dL', f: 0.01131, us: 1 }]),
  'biochemistry.egfr': m('biochemistry', 'eGFR', 'mL/min/1.73m²', ['egfr', 'estimated gfr', 'gfr estimated']),
  'biochemistry.uricAcid': m('biochemistry', 'Uric acid', 'µmol/L', ['uric acid', 'urate'], [{ unit: 'mg/dL', f: 0.01681, us: 1 }]),
  'biochemistry.bilirubinTotal': m('biochemistry', 'Bilirubin, total', 'µmol/L', ['bilirubin total', 'total bilirubin', 'bilirubin'], [{ unit: 'mg/dL', f: 0.05848, us: 1 }]),
  'biochemistry.ast': m('biochemistry', 'AST', 'U/L', ['ast', 'sgot', 'aspartate aminotransferase', 'aspartate transaminase'], [{ unit: 'µkat/L', f: 1 / 60 }]),
  'biochemistry.alt': m('biochemistry', 'ALT', 'U/L', ['alt', 'sgpt', 'alanine aminotransferase', 'alanine transaminase'], [{ unit: 'µkat/L', f: 1 / 60 }]),
  'biochemistry.alp': m('biochemistry', 'Alkaline phosphatase', 'U/L', ['alkaline phosphatase', 'alp', 'alk phos'], [{ unit: 'µkat/L', f: 1 / 60 }]),
  'biochemistry.ggt': m('biochemistry', 'GGT', 'U/L', ['ggt', 'gamma gt', 'gamma glutamyl transferase', 'ggtp'], [{ unit: 'µkat/L', f: 1 / 60 }]),
  'biochemistry.ldh': m('biochemistry', 'LDH', 'U/L', ['ldh', 'lactate dehydrogenase'], [{ unit: 'µkat/L', f: 1 / 60 }]),
  'biochemistry.homocysteine': m('biochemistry', 'Homocysteine', 'µmol/L', ['homocysteine', 'total homocysteine']),

  'electrolytes.sodium': m('electrolytes', 'Sodium', 'mmol/L', ['sodium', 'na'], [{ unit: 'mEq/L', f: 1 }]),
  'electrolytes.potassium': m('electrolytes', 'Potassium', 'mmol/L', ['potassium', 'k'], [{ unit: 'mEq/L', f: 1 }]),
  'electrolytes.chloride': m('electrolytes', 'Chloride', 'mmol/L', ['chloride', 'cl'], [{ unit: 'mEq/L', f: 1 }]),
  'electrolytes.calciumTotal': m('electrolytes', 'Calcium', 'mmol/L', ['calcium total', 'total calcium', 'calcium', 'serum calcium'], [{ unit: 'mg/dL', f: 4.008, us: 1 }, { unit: 'mEq/L', f: 2 }]),
  'electrolytes.phosphorus': m('electrolytes', 'Phosphorus', 'mmol/L', ['phosphorus', 'phosphate', 'inorganic phosphorus'], [{ unit: 'mg/dL', f: 3.097, us: 1 }]),
  'electrolytes.magnesium': m('electrolytes', 'Magnesium', 'mmol/L', ['magnesium', 'mg'], [{ unit: 'mg/dL', f: 2.431, us: 1 }, { unit: 'mEq/L', f: 2 }]),

  'proteins.totalProtein': m('proteins', 'Total protein', 'g/L', ['total protein', 'protein total'], [{ unit: 'g/dL', f: 0.1, us: 1 }]),
  'proteins.albumin': m('proteins', 'Albumin', 'g/L', ['albumin', 'serum albumin'], [{ unit: 'g/dL', f: 0.1, us: 1 }]),
  'proteins.hsCRP': m('proteins', 'hs-CRP', 'mg/L', ['high sensitivity crp', 'hs crp', 'hscrp', 'high sensitivity c reactive protein', 'crp high sensitivity'], [{ unit: 'mg/dL', f: 0.1 }]),
  'proteins.crp': m('proteins', 'CRP', 'mg/L', ['c reactive protein', 'crp'], [{ unit: 'mg/dL', f: 0.1 }]),

  'lipids.cholesterol': m('lipids', 'Total cholesterol', 'mmol/L', ['cholesterol total', 'total cholesterol', 'cholesterol', 'serum cholesterol'], [{ unit: 'mg/dL', f: 38.67, us: 1 }]),
  'lipids.triglycerides': m('lipids', 'Triglycerides', 'mmol/L', ['triglycerides', 'triglyceride', 'tg'], [{ unit: 'mg/dL', f: 88.57, us: 1 }]),
  'lipids.hdl': m('lipids', 'HDL cholesterol', 'mmol/L', ['hdl cholesterol', 'cholesterol hdl', 'hdl cholesterol direct', 'hdl direct', 'direct hdl', 'hdl c', 'hdl'], [{ unit: 'mg/dL', f: 38.67, us: 1 }]),
  'lipids.ldl': m('lipids', 'LDL cholesterol', 'mmol/L', ['ldl cholesterol', 'cholesterol ldl', 'ldl cholesterol direct', 'ldl direct', 'direct ldl', 'ldl c', 'ldl'], [{ unit: 'mg/dL', f: 38.67, us: 1 }]),
  'lipids.nonHdl': m('lipids', 'Non-HDL cholesterol', 'mmol/L', ['non hdl cholesterol', 'non hdl'], [{ unit: 'mg/dL', f: 38.67, us: 1 }]),
  'lipids.apoAI': m('lipids', 'Apo A-I', 'g/L', ['apolipoprotein a i', 'apolipoprotein a1', 'apo a i', 'apo a1', 'apoa1'], [{ unit: 'mg/dL', f: 100, us: 1 }]),
  'lipids.apoB': m('lipids', 'Apo B', 'g/L', ['apolipoprotein b', 'apo b', 'apob'], [{ unit: 'mg/dL', f: 100, us: 1 }]),
  'lipids.lpA': m('lipids', 'Lp(a)', 'nmol/L', ['lipoprotein a', 'lp a', 'lpa']),

  'iron.iron': m('iron', 'Iron', 'µmol/L', ['iron', 'serum iron'], [{ unit: 'µg/dL', f: 5.585, us: 1 }]),
  'iron.ferritin': m('iron', 'Ferritin', 'µg/L', ['ferritin', 'serum ferritin'], [{ unit: 'ng/mL', f: 1, us: 1 }]),
  'iron.transferrin': m('iron', 'Transferrin', 'g/L', ['transferrin'], [{ unit: 'mg/dL', f: 100, us: 1 }]),
  'iron.tibc': m('iron', 'TIBC', 'µmol/L', ['tibc', 'total iron binding capacity'], [{ unit: 'µg/dL', f: 5.585, us: 1 }]),
  'iron.transferrinSat': m('iron', 'Transferrin saturation', '%', ['transferrin saturation', 'tsat', 'iron saturation']),

  'thyroid.tsh': m('thyroid', 'TSH', 'mIU/L', ['tsh', 'thyroid stimulating hormone', 'thyrotropin']),
  'thyroid.ft4': m('thyroid', 'Free T4', 'pmol/L', ['free t4', 'ft4', 'free thyroxine'], [{ unit: 'ng/dL', f: 0.07769, us: 1 }]),
  'thyroid.ft3': m('thyroid', 'Free T3', 'pmol/L', ['free t3', 'ft3', 'free triiodothyronine'], [{ unit: 'pg/mL', f: 0.6513, us: 1 }]),
  'thyroid.tpoAb': m('thyroid', 'TPO antibodies', 'kU/L', ['tpo antibodies', 'anti tpo', 'thyroid peroxidase antibodies', 'tpo ab']),
  'thyroid.tgAb': m('thyroid', 'Thyroglobulin antibodies', 'kU/L', ['thyroglobulin antibodies', 'anti tg', 'tg ab']),

  'vitamins.vitaminD': m('vitamins', 'Vitamin D (25-OH)', 'nmol/L', ['vitamin d 25 hydroxy', 'vitamin d3', '25 hydroxy vitamin d', '25 oh vitamin d', 'vitamin d', '25 oh d'], [{ unit: 'ng/mL', f: 0.4006, us: 1 }]),
  'vitamins.vitaminB12': m('vitamins', 'Vitamin B12', 'pmol/L', ['vitamin b12', 'b12', 'cobalamin', 'cyanocobalamin'], [{ unit: 'pg/mL', f: 1.355, us: 1 }]),
  'vitamins.folate': m('vitamins', 'Folate', 'nmol/L', ['folate', 'folic acid', 'serum folate'], [{ unit: 'ng/mL', f: 0.4413, us: 1 }]),

  // mmol/mol (IFCC) ↔ % (NGSP): mmol/mol = 10.929 × (% − 2.15)
  'diabetes.hba1c': m('diabetes', 'HbA1c', '%', ['hemoglobin a1c', 'haemoglobin a1c', 'hemoglobin alc', 'hba1c', 'hbalc', 'hb a1c', 'hba 1c', 'glycated hemoglobin', 'glycosylated hemoglobin', 'glycated haemoglobin', 'glycosylated haemoglobin', 'a1c'], [{ unit: 'mmol/mol', f: 10.929, o: -23.497 }]),
  'diabetes.insulin': m('diabetes', 'Insulin (fasting)', 'µIU/mL', ['fasting insulin', 'insulin fasting', 'insulin'], [{ unit: 'pmol/L', f: 6 }]),
  'diabetes.cPeptide': m('diabetes', 'C-peptide', 'ng/mL', ['c peptide'], [{ unit: 'nmol/L', f: 0.331 }]),
  'diabetes.fructosamine': m('diabetes', 'Fructosamine', 'µmol/L', ['fructosamine']),
  'diabetes.homaIR': m('diabetes', 'HOMA-IR (from report)', '', ['homa ir']),

  'hormones.testosterone': m('hormones', 'Testosterone', 'nmol/L', ['total testosterone', 'testosterone total', 'testosterone'], [{ unit: 'ng/dL', f: 28.818, us: 1 }, { unit: 'ng/mL', f: 0.28818 }]),
  'hormones.shbg': m('hormones', 'SHBG', 'nmol/L', ['shbg', 'sex hormone binding globulin']),
  'hormones.estradiol': m('hormones', 'Estradiol', 'pmol/L', ['estradiol', 'oestradiol', 'e2'], [{ unit: 'pg/mL', f: 0.2724, us: 1 }]),

  'fattyAcids.omega3Index': m('fattyAcids', 'Omega-3 Index', '%', ['omega 3 index', 'omega3 index'])
}

// One plain line per marker, shown under its name. Neutral, short, no diagnosis.
const LIVER = 'Liver enzyme: high values can mean the liver is under strain'
const RED_CELL_HB = 'How much hemoglobin each red cell carries'
const THYROID_AB = 'Antibodies that can attack the thyroid'
const ABOUT = {
  'hematology.wbc': 'Cells that fight infection',
  'hematology.rbc': 'Cells that carry oxygen around your body',
  'hematology.hemoglobin': 'The protein in red cells that carries oxygen',
  'hematology.hematocrit': 'How much of your blood is made of red cells',
  'hematology.mcv': 'Average size of your red blood cells',
  'hematology.mch': RED_CELL_HB,
  'hematology.mchc': 'How concentrated the hemoglobin is inside your red cells',
  'hematology.rdwcv': 'How much your red blood cells vary in size',
  'hematology.platelets': 'Cells that help your blood clot',
  'hematology.mpv': 'Average size of your platelets',
  'hematology.pdw': 'How much your platelets vary in size',
  'hematology.pct': 'How much of your blood is made of platelets',
  'differential.neutrophils': 'White cells that fight bacterial infections',
  'differential.lymphocytes': 'White cells that fight viruses and make antibodies',
  'differential.monocytes': 'White cells that clear germs and dead cells',
  'differential.eosinophils': 'White cells involved in allergies and parasites',
  'differential.basophils': 'White cells involved in allergic reactions',
  'differential.neutrophilsPct': 'Share of your white cells that are neutrophils',
  'differential.lymphocytesPct': 'Share of your white cells that are lymphocytes',
  'differential.monocytesPct': 'Share of your white cells that are monocytes',
  'differential.eosinophilsPct': 'Share of your white cells that are eosinophils',
  'differential.basophilsPct': 'Share of your white cells that are basophils',
  'biochemistry.glucose': 'Your blood sugar at the time of the test',
  'biochemistry.urea': 'Waste product your kidneys clear from the blood',
  'biochemistry.creatinine': 'Muscle waste product; shows how well your kidneys work',
  'biochemistry.egfr': 'How well your kidneys filter blood',
  'biochemistry.uricAcid': 'Waste product; high levels can cause gout',
  'biochemistry.bilirubinTotal': 'Yellow pigment from old red cells, cleared by the liver',
  'biochemistry.ast': LIVER,
  'biochemistry.alt': LIVER,
  'biochemistry.alp': 'Enzyme from the liver and bones',
  'biochemistry.ggt': LIVER,
  'biochemistry.ldh': 'Enzyme released when cells are damaged',
  'biochemistry.homocysteine': 'High levels are linked to heart and blood vessel disease',
  'electrolytes.sodium': 'Salt that keeps your body’s water in balance',
  'electrolytes.potassium': 'Mineral that keeps your heart and muscles working',
  'electrolytes.chloride': 'Salt that works with sodium to balance body fluids',
  'electrolytes.calciumTotal': 'Mineral for bones, muscles and nerves',
  'electrolytes.phosphorus': 'Mineral that works with calcium for bones and energy',
  'electrolytes.magnesium': 'Mineral for muscles, nerves and heart rhythm',
  'proteins.totalProtein': 'All the protein in your blood',
  'proteins.albumin': 'Main blood protein, made by the liver',
  'proteins.hsCRP': 'Inflammation in the body',
  'proteins.crp': 'Inflammation or infection in the body',
  'lipids.cholesterol': 'All the cholesterol in your blood',
  'lipids.triglycerides': 'The main type of fat in your blood',
  'lipids.hdl': 'The “good” cholesterol, which helps clear cholesterol away',
  'lipids.ldl': 'The “bad” cholesterol that can clog arteries',
  'lipids.nonHdl': 'All the cholesterol that can clog arteries (everything except the good HDL)',
  'lipids.apoAI': 'Main protein in good (HDL) cholesterol particles',
  'lipids.apoB': 'Counts the particles that can clog arteries',
  'lipids.lpA': 'Inherited cholesterol particle; high levels raise heart risk',
  'iron.iron': 'Iron in your blood right now',
  'iron.ferritin': 'Your body’s iron stores',
  'iron.transferrin': 'Protein that carries iron in the blood',
  'iron.tibc': 'How much iron your blood could carry',
  'iron.transferrinSat': 'How full your iron carriers are',
  'thyroid.tsh': 'Thyroid control hormone: high can mean an underactive thyroid',
  'thyroid.ft4': 'Main thyroid hormone',
  'thyroid.ft3': 'Active thyroid hormone',
  'thyroid.tpoAb': THYROID_AB,
  'thyroid.tgAb': THYROID_AB,
  'vitamins.vitaminD': 'Your vitamin D level, needed for strong bones',
  'vitamins.vitaminB12': 'Vitamin for nerves and making red blood cells',
  'vitamins.folate': 'B vitamin for making new cells, including red cells',
  'diabetes.hba1c': 'Your average blood sugar over the last 2 to 3 months',
  'diabetes.insulin': 'Hormone that moves sugar from the blood into cells',
  'diabetes.cPeptide': 'Shows how much insulin your body makes',
  'diabetes.fructosamine': 'Your average blood sugar over the last 2 to 3 weeks',
  'diabetes.homaIR': 'How hard your body works to keep blood sugar down',
  'hormones.testosterone': 'Main male sex hormone, also present in women',
  'hormones.shbg': 'Protein that carries sex hormones in the blood',
  'hormones.estradiol': 'Main female sex hormone, also present in men',
  'fattyAcids.omega3Index': 'How much omega-3 fat (EPA and DHA) is in your red blood cells'
}
for (const [k, a] of Object.entries(ABOUT)) MARKERS[k].about = a

// Lower-case words only: "Bilirubin, Total" and "bilirubin total" compare equal.
export const norm = s => String(s).toLowerCase().replace(/µ|μ/g, 'u').replace(/%/g, ' % ')
  .replace(/[^a-z0-9%]+/g, ' ').trim()

const ALIASES = Object.entries(MARKERS)
  .flatMap(([key, d]) => d.aliases.map(a => [norm(a), key]))
  .sort((a, b) => b[0].length - a[0].length)   // longest first: "hemoglobin a1c" before "hemoglobin"

// The marker a report row starts with, and the text after its name.
export function findMarker(name) {
  const full = norm(name)
  for (const n of [full, full.replace(/^(?:s|sr|ser) (?=[a-z])/, '')]) {
    for (const [a, key] of ALIASES) {
      if (n === a || n.startsWith(a + ' ')) return { key, alias: a, rest: n.slice(a.length).trim() }
    }
  }
  return null
}
