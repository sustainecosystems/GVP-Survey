import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import logoUrl from '../public/images/logo.png'

const ORG = 'SustainEco Systems and Services'
const GREEN = [15, 76, 58]
const MUTED = [93, 111, 104]

/** The logo as a data URL, read once and kept for later downloads. */
let logoCache = null
async function logoData() {
  if (logoCache) return logoCache
  try {
    const blob = await (await fetch(logoUrl)).blob()
    logoCache = await new Promise((resolve, reject) => {
      const r = new FileReader()
      r.onload = () => resolve(r.result)
      r.onerror = reject
      r.readAsDataURL(blob)
    })
  } catch {
    logoCache = ''            // a missing logo must not stop the download
  }
  return logoCache
}

const COLUMNS = [
  ['#', 9],
  ['Location', 34],
  ['Ward / Zone', 32],
  ['Week', 14],
  ['Surveyor', 24],
  ['Visited', 24],
  ['Waste', 13],
  ['Burning', 14],
  ['CCTV', 12],
  ['CCTV working', 16],
  ['Change', 13],
  ['Action', 13],
  ['Coordinates', 30],
  ['Observations', 26]
]

function rowFor(entry, n) {
  const listed = entry['Location type'] === 'Listed'
  const place = entry['Locality or landmark'] || ''
  const shifted = entry['Point shifted'] === 'Yes'
    ? `\nshifted to ${entry['New latitude']}, ${entry['New longitude']}`
    : ''
  return [
    String(n),
    (listed ? `GVP ${entry['GVP number']}` : 'Additional') + (place ? `\n${place}` : ''),
    listed ? `${entry.Ward || ''}${entry.Zone ? `\n${entry.Zone}` : ''}` : '—',
    entry['Survey week'] || '',
    entry['Surveyor name'] || '',
    `${entry['Date of visit'] || ''}\n${entry['Time of visit'] || ''}`,
    entry['Waste accumulation'] || '—',
    entry['Waste burning'] || '—',
    entry['CCTV installed'] || '—',
    entry['CCTV working'] || '—',
    entry['Visible change'] || '—',
    entry['Corrective action taken'] || '—',
    (entry.Latitude ? `${entry.Latitude}, ${entry.Longitude}` : '—') + shifted,
    entry.Observations || ''
  ]
}

/**
 * Writes the entries to a PDF and downloads it. `filters` is a short line
 * describing what was filtered, so a part list never looks like the whole.
 */
export async function downloadEntriesPdf(entries, { filters = '', total = 0 } = {}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const logo = await logoData()

  const head = [COLUMNS.map(([label]) => label)]
  const body = entries.map((e, i) => rowFor(e, entries.length - i))

  autoTable(doc, {
    head,
    body,
    startY: 32,
    margin: { top: 32, left: 8, right: 8, bottom: 14 },
    styles: { fontSize: 7, cellPadding: 1.6, overflow: 'linebreak', valign: 'top', textColor: [16, 32, 26] },
    headStyles: { fillColor: GREEN, textColor: 255, fontSize: 7, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [241, 248, 244] },
    columnStyles: Object.fromEntries(COLUMNS.map(([, w], i) => [i, { cellWidth: w }])),
    didDrawPage: () => {
      // Header: the logo in the top left corner, the title beside it.
      if (logo) {
        try { doc.addImage(logo, 'PNG', 8, 7, 26, 22) } catch { /* ignore a bad image */ }
      }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(...GREEN)
      doc.text('GVP & waste burning survey — entries', logo ? 38 : 8, 15)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...MUTED)
      doc.text(ORG, logo ? 38 : 8, 21)

      const made = new Date().toLocaleString('en-IN', {
        day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true
      })
      const line = [
        `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}${total && total !== entries.length ? ` of ${total}` : ''}`,
        filters,
        `Downloaded ${made}`
      ].filter(Boolean).join('  ·  ')
      doc.text(line, logo ? 38 : 8, 26)

      doc.setDrawColor(219, 229, 224)
      doc.line(8, 29, pageW - 8, 29)

      const page = doc.internal.getNumberOfPages()
      doc.setFontSize(8)
      doc.text(`Page ${page}`, pageW - 8, doc.internal.pageSize.getHeight() - 7, { align: 'right' })
    }
  })

  doc.save(`GVP survey entries ${new Date().toISOString().slice(0, 10)}.pdf`)
}
