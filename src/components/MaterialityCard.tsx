import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Scale } from 'lucide-react';
import { MAT_B_EXAMPLES, MAT_C_EXAMPLES } from '../data/screeningData';
import { MatVal } from '../utils/screeningLogic';

interface MaterialityCardProps {
  section: 'B' | 'C';
  value: MatVal;
  highlighted?: boolean;
  onChange: (val: Exclude<MatVal, null>) => void;
}

export const MaterialityCard: React.FC<MaterialityCardProps> = ({
  section,
  value,
  highlighted,
  onChange,
}) => {
  const [showExamples, setShowExamples] = useState(false);

  const isB = section === 'B';
  const examples = isB ? MAT_B_EXAMPLES : MAT_C_EXAMPLES;

  return (
    <div
      id={`mat${section}`}
      className={`mat-card ${highlighted ? 'q-card--flash' : ''}`}
    >
      <div className="mat-card-head">
        <Scale size={16} />
        <h4>
          {isB
            ? 'Materiality check — Climate-Positive'
            : 'Materiality check — Climate-Sensitive'}
        </h4>
      </div>

      {isB ? (
        <p className="mat-card-desc">
          Is the climate-positive activity{' '}
          <strong>material to the business model</strong>, not incidental or
          aspirational?{' '}
          <span className="mat-card-guide">
            Guide: about 20% or more of revenue or capex, or the core product /
            service line.
          </span>
        </p>
      ) : (
        <p className="mat-card-desc">
          Is at least one flagged exposure <strong>material</strong>: could it
          meaningfully affect assets, revenue, costs or workforce over the
          investment horizon?{' '}
          <span className="mat-card-guide">
            Guide: it affects about 20% or more of revenue, assets, sourcing or
            workforce, or a site, buyer or input the business cannot readily
            replace.
          </span>
        </p>
      )}

      <div className="mat-actions">
        <button
          type="button"
          className={`mat-pill mat-pill--y ${value === 'Y' ? 'active' : ''}`}
          onClick={() => onChange('Y')}
        >
          Yes — material
        </button>
        <button
          type="button"
          className={`mat-pill mat-pill--n ${value === 'N' ? 'active' : ''}`}
          onClick={() => onChange('N')}
        >
          {isB ? 'No — incidental' : 'No — not material'}
        </button>
        <button
          type="button"
          className={`mat-pill mat-pill--u ${value === 'U' ? 'active' : ''}`}
          onClick={() => onChange('U')}
        >
          ? Not yet known
        </button>
      </div>

      <div className="mat-examples-wrap">
        <button
          type="button"
          className="mat-examples-toggle"
          onClick={() => setShowExamples((s) => !s)}
        >
          {showExamples ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          {isB
            ? 'Examples — material vs incidental'
            : 'Examples — material vs not material'}
        </button>

        {showExamples && (
          <div className="mat-examples-body">
            <div className="table-scroll">
              <table className="ref-table">
                <thead>
                  <tr>
                    <th>Situation</th>
                    <th style={{ width: 96 }}>Judgement</th>
                    <th style={{ width: '38%' }}>Why</th>
                  </tr>
                </thead>
                <tbody>
                  {examples.map((ex, idx) => (
                    <tr key={idx}>
                      <td>{ex.sit}</td>
                      <td className={`judgement-cell ${ex.m ? 'is-mat' : 'is-inc'}`}>
                        {ex.j}
                      </td>
                      <td>{ex.why}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mat-examples-note">
              The 20% guide is a starting point, not a hard cut-off: a smaller
              share can be material if it cannot be replaced (a sole site, sole
              buyer or sole input), and a larger one may not be if the hazard
              barely affects the activity. Record the reason in the notes.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
