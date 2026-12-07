import { createClient } from '@supabase/supabase-js'
import { COMPANY_NAME, STATUSES } from './config.js'

// ---------- 1. קוראים את משתני הסביבה ----------
// הערכים לא כתובים בקוד. Vercel מזריק אותם בזמן הבנייה.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

const $ = (id) => document.getElementById(id)

$('company').textContent = COMPANY_NAME
document.title = `${COMPANY_NAME} · לוח הזמנות`
$('version').textContent = __COMMIT__

function showAlert(text) {
  $('alert').textContent = text
  $('alert').hidden = false
}

function setConn(ok, text) {
  $('conn').textContent = text
  $('conn').className = ok ? 'chip ok' : 'chip bad'
}

// ---------- 2. מתחברים ל-Supabase ----------
let supabase = null

if (!SUPABASE_URL || !SUPABASE_KEY) {
  const missing = [
    !SUPABASE_URL && 'VITE_SUPABASE_URL',
    !SUPABASE_KEY && 'VITE_SUPABASE_PUBLISHABLE_KEY',
  ].filter(Boolean)
  setConn(false, 'לא מחובר')
  showAlert(
    `חסר משתנה סביבה: ${missing.join(', ')}. ` +
      'מוסיפים אותו ב-Vercel תחת Settings › Environment Variables, ואז עושים Redeploy.'
  )
} else {
  supabase = createClient(SUPABASE_URL, SUPABASE_KEY)
  loadShipments()
}

// ---------- 3. קריאה: מביאים את ההזמנות ----------
async function loadShipments() {
  const { data, error } = await supabase
    .from('shipments')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    setConn(false, 'שגיאת חיבור')
    showAlert(
      `Supabase ענה בשגיאה: ${error.message}. ` +
        'בודקים שהכתובת והמפתח נכונים, ושהרצתם את schema.sql.'
    )
    return
  }

  setConn(true, 'מחובר ל-Supabase')
  $('alert').hidden = true
  $('count').textContent = `(${data.length})`
  renderRows(data)
}

function renderRows(list) {
  const tbody = $('rows')
  tbody.innerHTML = ''

  if (list.length === 0) {
    const tr = document.createElement('tr')
    const td = document.createElement('td')
    td.colSpan = 6
    td.className = 'muted'
    td.textContent = 'אין עדיין הזמנות.'
    tr.append(td)
    tbody.append(tr)
    return
  }

  for (const s of list) {
    const tr = document.createElement('tr')
    const cells = [
      s.customer,
      s.pickup_address,
      s.delivery_address,
      s.delivery_date ? new Date(s.delivery_date).toLocaleDateString('he-IL') : '',
      s.reference || '',
    ]
    for (const text of cells) {
      const td = document.createElement('td')
      td.textContent = text
      tr.append(td)
    }

    const td = document.createElement('td')
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = `status s${STATUSES.indexOf(s.status)}`
    btn.textContent = s.status
    btn.addEventListener('click', () => advanceStatus(s))
    td.append(btn)
    tr.append(td)

    tbody.append(tr)
  }
}

// ---------- 4. כתיבה: הזמנה חדשה ----------
$('new-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  if (!supabase) return

  const form = event.target
  const values = Object.fromEntries(new FormData(form))
  // שדות ריקים נשמרים כ"אין ערך", לא כטקסט ריק
  for (const key of Object.keys(values)) {
    if (values[key] === '') values[key] = null
  }

  const { error } = await supabase.from('shipments').insert(values)
  if (error) {
    showAlert(`ההזמנה לא נשמרה: ${error.message}`)
    return
  }
  form.reset()
  loadShipments()
})

// ---------- 5. עדכון: מקדמים סטטוס ----------
async function advanceStatus(shipment) {
  const next = STATUSES[(STATUSES.indexOf(shipment.status) + 1) % STATUSES.length]
  const { error } = await supabase
    .from('shipments')
    .update({ status: next })
    .eq('id', shipment.id)

  if (error) {
    showAlert(`הסטטוס לא עודכן: ${error.message}`)
    return
  }
  loadShipments()
}

// ---------- 6. למתקדמים: AI מחלץ פרטים ממייל ----------
// הדפדפן לא מדבר עם ספק ה-AI. הוא פונה לפונקציה שלנו ב-Vercel (/api/extract),
// ורק היא מחזיקה את המפתח הסודי. ה-AI ממלא את הטופס, ואדם לוחץ "שמור".
$('extract-btn').addEventListener('click', async () => {
  const text = $('email-text').value.trim()
  const msg = $('ai-msg')
  if (!text) {
    msg.textContent = 'מדביקים קודם את המייל.'
    return
  }

  msg.textContent = 'מחלץ…'
  try {
    const response = await fetch('/api/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    })
    const result = await response.json().catch(() => ({}))

    if (!response.ok) {
      msg.textContent = result.error || 'הפונקציה /api/extract לא זמינה (היא רצה רק ב-Vercel).'
      return
    }

    const form = $('new-form')
    for (const [key, value] of Object.entries(result.fields || {})) {
      if (form.elements[key] && value) form.elements[key].value = value
    }
    msg.textContent = 'הפרטים מולאו בטופס. בודקים אותם, ורק אז שומרים.'
  } catch {
    msg.textContent = 'הפונקציה /api/extract לא זמינה (היא רצה רק ב-Vercel).'
  }
})
