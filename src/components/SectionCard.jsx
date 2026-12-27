/** One white card per section of the form. */
export default function SectionCard({ step, title, subtitle, children, style }) {
  return (
    <section className="card" style={style}>
      <div className="sec-head">
        {step && <div className="num">{step}</div>}
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="sub">{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}
