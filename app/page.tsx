const algorithms = [
  {
    number: "1",
    name: "HAPPINESS",
    caption: "Remember only what feels good."
  },
  {
    number: "2",
    name: "EVENT",
    caption: "Remember only what seems important."
  },
  {
    number: "3",
    name: "AESTHETIC",
    caption: "Remember only what looks beautiful."
  },
  {
    number: "4",
    name: "ENGAGEMENT",
    caption: "Remember what others would care about."
  }
];

const narrativeLines = [
  "You have thousands of photos.",
  "",
  "Most of them are never deleted.",
  "Most of them are never revisited.",
  "",
  "But some of them return.",
  "",
  "Not because you chose them,",
  "but because an algorithm did.",
  "",
  "So what happens if memory is not remembered,",
  "but computed?"
];

export default function HomePage() {
  return (
    <main className="landing-page">
      <section className="landing-hero" aria-label="Memory Triage Lab">
        <h1>
          Memory
          <br />
          Triage Lab
        </h1>
        <p className="landing-narrative">
          {narrativeLines.map((line, index) =>
            line ? (
              <span className="narrative-line" key={`${line}-${index}`} style={{ animationDelay: `${index * 360}ms` }}>
                {line}
              </span>
            ) : (
              <span aria-hidden="true" className="narrative-gap" key={`gap-${index}`} />
            )
          )}
        </p>
      </section>

      <section className="algorithm-columns" aria-label="Algorithmic memory versions">
        {algorithms.map((algorithm) => (
          <article className="algorithm-column" key={algorithm.name}>
            <p className="algorithm-number">{algorithm.number}</p>
            <div className="algorithm-rule" />
            <p className="algorithm-caption">{algorithm.caption}</p>
            <div className="algorithm-rule" />
            <h2>{algorithm.name}</h2>
          </article>
        ))}
      </section>

      <a aria-label="Enter the Lab" className="scroll-cue" href="/entry">
        Enter the Lab
      </a>
    </main>
  );
}
