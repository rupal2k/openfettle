import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { targets, dayTotals, entryTotals, fmtAmount, MEALS } from '../lib/nutrition.js'
import { todayISO, isoOf, fmtNum, fmtDate } from '../lib/format.js'
import { t } from '../lib/i18n.js'
import { nutritionProfileSheet, foodSearchSheet, foodAmountSheet, barcodeSheet, MEAL_LABEL } from '../nutrition-sheets.jsx'
import { photoSheet } from '../vision-sheets.jsx'
import Icon from '../components/Icon.jsx'
import { Button } from '../components/ui.jsx'
import { MoreNutrients, MealNotes, useMealNotes, CopyMealRow, DayComplete, AdaptiveCard, FastingCard } from '../meal-extras.jsx'

const shift = (iso, days) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + days); return isoOf(d) }

// One macro as a tile: icon, big number, then "/ target unit" (or just the unit) and a bar.
// Four sit side by side, so the number stands alone; kcal is rounded to keep it short.
// hl: a blood-result note points at this one (orange outline)
function Tile({ icon, tint, label, val, goal, unit, hl }) {
  const pct = goal ? Math.min(100, (val / goal) * 100) : 0
  const over = goal && val > goal
  return <div className="mtile" style={hl ? { outline: '2px solid var(--orange)', outlineOffset: -2 } : undefined}>
    <span className="mtile-i" style={{ color: tint, background: `color-mix(in srgb, ${tint} 16%, transparent)` }}><Icon name={icon} /></span>
    <div className="mtile-l">{label}</div>
    <div className="mtile-v">{fmtNum(unit === 'kcal' ? Math.round(val) : val)}</div>
    <div className="mtile-u">{goal ? `/ ${fmtNum(goal)} ${unit}` : unit}</div>
    {goal ? <div className="mtile-bar" role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: pct + '%', background: over ? 'var(--orange)' : tint }} />
    </div> : null}
  </div>
}

export default function Nutrition() {
  const S = useStore(s => s.S)
  const [iso, setIso] = useState(todayISO())
  const entries = S.nutrition.days[iso] || []
  const tot = dayTotals(entries)
  const goal = targets(S)
  const isToday = iso === todayISO()
  const allNotes = useMealNotes(), notes = goal ? allNotes : [], hl = notes.map(n => n.kind)

  const defaultMeal = () => {
    const h = new Date().getHours() + new Date().getMinutes() / 60
    if (h < 10.5) return 'breakfast'
    if (h < 15) return 'lunch'
    if (h < 21) return 'dinner'
    return 'snack'
  }

  return <div className="narrow">
    <div className="hdr">
      <div><h1>{t('My Meals')}</h1><div className="sub">{isToday ? t('Today') : fmtDate(iso, true)}</div></div>
      <div className="row" style={{ gap: 6 }}>
        <button className="iconbtn" onClick={() => photoSheet(iso, defaultMeal())} aria-label={t('Log from photo')}><Icon name="camera" /></button>
        <button className="iconbtn" onClick={() => barcodeSheet(iso, defaultMeal())} aria-label={t('Scan barcode')}><Icon name="barcode" /></button>
        <button className="iconbtn" onClick={nutritionProfileSheet} aria-label={t('Targets')}><Icon name="target" /></button>
      </div>
    </div>

    <div className="card">
      <div className="row between" style={{ marginBottom: 8 }}>
        <button className="iconbtn" style={{ width: 30, height: 30, fontSize: 15 }} onClick={() => setIso(shift(iso, -1))} aria-label={t('Previous day')}><Icon name="chevronLeft" /></button>
        <div className="small muted" style={{ fontWeight: 500 }}>{fmtDate(iso, true)}</div>
        <button className="iconbtn" style={{ width: 30, height: 30, fontSize: 15 }} onClick={() => setIso(shift(iso, 1))} disabled={isToday} aria-label={t('Next day')}><Icon name="chevronRight" /></button>
      </div>
      <div className="mtiles">
        <Tile icon="flame" tint="var(--acc)" label={t('Calories')} val={tot.kcal} goal={goal?.kcal} unit="kcal" />
        <Tile icon="arm" tint="var(--teal)" label={t('Protein')} val={tot.p} goal={goal?.protein} unit="g" hl={hl.includes('protein')} />
        <Tile icon="bolt" tint="var(--yellow)" label={t('Carbs')} val={tot.c} goal={goal?.carbs} unit="g" hl={hl.includes('carbs')} />
        <Tile icon="dot" tint="var(--orange)" label={t('Fat')} val={tot.f} goal={goal?.fat} unit="g" />
      </div>
      {!goal && <Button size="sm" variant="tinted" icon="target" style={{ marginTop: 12 }} onClick={nutritionProfileSheet}>{t('Set your targets')}</Button>}
      <MoreNutrients entries={entries} kcalGoal={goal?.kcal} hl={hl} />
      {isToday && goal && <AdaptiveCard today={iso} />}
    </div>
    <MealNotes notes={notes} />

    {MEALS.map(m => {
      const list = entries.filter(e => e.meal === m)
      const kcal = dayTotals(list).kcal
      return <section className="sect" key={m}>
        <h2 className="sect-t" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span>{t(MEAL_LABEL[m])}</span>{kcal > 0 && <span className="dim">{fmtNum(kcal)} kcal</span>}</h2>
        <div className="sect-b">
          {list.map(e => <button key={e.id} className="lrow tap" onClick={() => foodAmountSheet(iso, m, e.food, e)}>
            <span className="lrow-m"><span className="lrow-t">{e.food.name}</span><span className="lrow-s">{fmtAmount(e)}</span></span>
            <span className="lrow-v">{fmtNum(entryTotals(e).kcal)} kcal</span>
          </button>)}
          <button className="lrow tap" onClick={() => foodSearchSheet(iso, m)}>
            <span className="lrow-i"><Icon name="plus" /></span>
            <span className="lrow-m"><span className="lrow-t">{t('Add food')}</span></span>
          </button>
          <CopyMealRow iso={iso} meal={m} />
        </div>
      </section>
    })}
    <DayComplete iso={iso} hasEntries={entries.length > 0} />
    {isToday && <FastingCard />}
    <div className="small dim" style={{ textAlign: 'center', margin: '16px 0 90px' }}>{t('Food data © Open Food Facts contributors, ODbL')}</div>
  </div>
}
