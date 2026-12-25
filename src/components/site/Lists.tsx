import { getEducationHistory, getSkillsByLevel } from "@/lib/portfolio";
import type { ProcessStep, Resume } from "@/types";

export function SkillLevels({ resume }: { resume: Resume }) {
  return (
    <dl className="levels">
      {getSkillsByLevel(resume).map(({ level, names }) => (
        <div key={level}>
          <dt>{level}</dt>
          <dd>{names.join(", ")}</dd>
        </div>
      ))}
    </dl>
  );
}

export function StepList({ steps }: { steps: ProcessStep[] }) {
  return (
    <ol className="rows">
      {steps.map((step) => (
        <li key={step.title}>
          <h3>{step.title}</h3>
          <p>{step.description}</p>
        </li>
      ))}
    </ol>
  );
}

/** Newest first. */
export function EducationList({ resume }: { resume: Resume }) {
  return (
    <ul className="rows">
      {getEducationHistory(resume)
        .reverse()
        .map((item) => (
          <li key={item.key}>
            <h3>
              <span>{item.title}</span> <span className="years">{item.period}</span>
            </h3>
            <p>{item.detail}</p>
          </li>
        ))}
    </ul>
  );
}

export function TagList({ items }: { items: string[] }) {
  return (
    <ul className="tags">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
