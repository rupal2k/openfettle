// Function references for the places that open a sheet instead of a screen. Kept apart from
// places.js, which must stay pure data (the Worker copy imports it under plain Node).
import { selfChecksSheet, talkToSomeoneSheet } from '../../selfcheck-sheets.jsx'
import { openCheckin } from '../../checkin-sheets.jsx'
import { windDownSheet } from '../../sheets.jsx'

export const LAUNCHERS = {
  selfChecks: selfChecksSheet,
  talkToSomeone: talkToSomeoneSheet,
  checkin: openCheckin,
  windDown: windDownSheet,
}
