/** The opening hours of the Hamini clinic, with the same rules and words as its live website. */
const indian = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

export interface IndiaTime {
  /** Mon, Tue, Wed ... */
  day: string
  /** Minutes after midnight. */
  minutes: number
}

export function indiaNow(at = new Date()): IndiaTime {
  const part = Object.fromEntries(indian.formatToParts(at).map((p) => [p.type, p.value]))
  return { day: part.weekday, minutes: +part.hour * 60 + +part.minute }
}

export function clinicState({ day, minutes }: IndiaTime): ['open' | 'closed', string] {
  if (day === 'Sun') return ['closed', 'Sunday: Clinic Closed • Opens Monday 10.00 am IST']
  if (minutes < 600) return ['closed', 'Closed Now • Opens Today at 10.00 am IST']
  if (minutes < 840) return ['open', 'Open Now (Morning Session: 10.00 am – 2 pm IST)']
  if (minutes < 1020) return ['closed', 'Afternoon Break • Reopens Today at 5.00 pm IST']
  if (minutes < 1200) return ['open', 'Open Now (Evening Session: 5.00 pm – 8.00 pm IST)']
  return ['closed', `Closed for Today • Opens ${day === 'Sat' ? 'Monday' : 'Tomorrow'} at 10.00 am IST`]
}
