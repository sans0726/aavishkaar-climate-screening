import React from 'react';
import { HelpCircle, Check, X, BookOpen, MapPin, ShieldAlert } from 'lucide-react';
import { QuestionDef } from '../data/screeningData';
import { AnswerVal, HazardsState } from '../utils/screeningLogic';
import { RegText } from './RegText';

interface QuestionCardProps {
  question: QuestionDef;
  answer: AnswerVal | undefined;
  note: string;
  sectorName?: string;
  sectorNote?: string;
  isGateA?: boolean;
  isProp?: boolean;
  hazards?: HazardsState;
  hazardVisible?: boolean;
  highlighted?: boolean;
  onAnswer: (qid: string, val: AnswerVal) => void;
  onNoteChange: (qid: string, val: string) => void;
  onOpenReg: (id: string) => void;
  onOpenRef: (type: 'excl' | 'elig' | 'haz' | 'trans', target: string) => void;
  onHazardChange?: (patch: Partial<HazardsState>) => void;
}

export const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  answer,
  note,
  sectorName,
  sectorNote,
  isGateA,
  isProp,
  hazards,
  hazardVisible,
  highlighted,
  onAnswer,
  onNoteChange,
  onOpenReg,
  onOpenRef,
  onHazardChange,
}) => {
  const statusClass =
    answer === 'yes'
      ? isGateA && !isProp
        ? 'q-card--danger'
        : isProp
        ? 'q-card--warn'
        : 'q-card--yes'
      : answer === 'unk'
      ? 'q-card--unk'
      : answer === 'no'
      ? 'q-card--no'
      : '';

  return (
    <div
      id={`q-card-${question.id}`}
      className={`q-card ${statusClass} ${isProp ? 'q-card--prop' : ''} ${
        highlighted ? 'q-card--flash' : ''
      }`}
    >
      <div className="q-card-top">
        <div className="q-card-main">
          <div className="q-card-header">
            <span className={`q-badge q-badge--${question.section.toLowerCase()} ${isProp ? 'q-badge--prop' : ''}`}>
              {question.label}
            </span>
            <h4 className="q-card-title">
              {question.text}
              {question.badge && (
                <span
                  className={`inline-tag ${
                    question.badgeType === 'prop' ? 'inline-tag--prop' : 'inline-tag--flag'
                  }`}
                >
                  {question.badge}
                </span>
              )}
            </h4>
          </div>

          <p className="q-card-hint">
            <RegText text={question.hint} onOpenReg={onOpenReg} />
            {question.refLinks && question.refLinks.length > 0 && (
              <span className="q-ref-links">
                {question.refLinks.map((lnk) => (
                  <button
                    key={lnk.label}
                    type="button"
                    className={`ref-pill ref-pill--${lnk.type}`}
                    onClick={() => onOpenRef(lnk.type, lnk.target)}
                  >
                    <BookOpen size={11} />
                    {lnk.label}
                  </button>
                ))}
              </span>
            )}
          </p>

          {sectorNote && sectorName && (
            <div className="sector-prompt">
              <strong>Sector note ({sectorName}):</strong>{' '}
              <RegText text={sectorNote} onOpenReg={onOpenReg} />
            </div>
          )}
        </div>

        <div className="q-card-controls" role="group" aria-label={`Answer for ${question.label}`}>
          <button
            type="button"
            className={`decision-btn decision-btn--yes ${isGateA && !isProp ? 'is-danger' : ''} ${
              isProp ? 'is-prop' : ''
            } ${answer === 'yes' ? 'active' : ''}`}
            onClick={() => onAnswer(question.id, 'yes')}
          >
            <Check size={14} />
            Yes
          </button>
          <button
            type="button"
            className={`decision-btn decision-btn--no ${answer === 'no' ? 'active' : ''}`}
            onClick={() => onAnswer(question.id, 'no')}
          >
            <X size={14} />
            No
          </button>
          <button
            type="button"
            className={`decision-btn decision-btn--unk ${answer === 'unk' ? 'active' : ''}`}
            title="Unknown — record as an information gap"
            onClick={() => onAnswer(question.id, 'unk')}
          >
            <HelpCircle size={14} />
            ?
          </button>
        </div>
      </div>

      {question.id === 'C1' && hazardVisible && hazards && onHazardChange && (
        <div className="hazard-panel">
          <div className="hazard-panel-title">
            <ShieldAlert size={14} />
            <span>If Yes — specify hazard(s):</span>
          </div>
          <div className="hazard-chips">
            <label className={`hazard-chip ${hazards.hFlood ? 'checked' : ''}`}>
              <input
                type="checkbox"
                checked={hazards.hFlood}
                onChange={(e) => onHazardChange({ hFlood: e.target.checked })}
              />
              Flooding
            </label>
            <label className={`hazard-chip ${hazards.hDrought ? 'checked' : ''}`}>
              <input
                type="checkbox"
                checked={hazards.hDrought}
                onChange={(e) => onHazardChange({ hDrought: e.target.checked })}
              />
              Drought / water stress
            </label>
            <label className={`hazard-chip ${hazards.hHeat ? 'checked' : ''}`}>
              <input
                type="checkbox"
                checked={hazards.hHeat}
                onChange={(e) => onHazardChange({ hHeat: e.target.checked })}
              />
              Extreme heat
            </label>
            <label className={`hazard-chip ${hazards.hCyclone ? 'checked' : ''}`}>
              <input
                type="checkbox"
                checked={hazards.hCyclone}
                onChange={(e) => onHazardChange({ hCyclone: e.target.checked })}
              />
              Cyclone
            </label>
            <label className={`hazard-chip ${hazards.hSLR ? 'checked' : ''}`}>
              <input
                type="checkbox"
                checked={hazards.hSLR}
                onChange={(e) => onHazardChange({ hSLR: e.target.checked })}
              />
              Sea-level rise / salinity
            </label>
          </div>
          <div className="hazard-loc-wrap">
            <MapPin size={14} />
            <span>Location(s):</span>
            <input
              type="text"
              className="hazard-loc-input"
              value={hazards.hazardLoc}
              placeholder="Specific district / city"
              onChange={(e) => onHazardChange({ hazardLoc: e.target.value })}
            />
          </div>
        </div>
      )}

      <div className="q-card-evidence">
        <label htmlFor={`note-${question.id}`} className="evidence-label">
          Evidence / notes
        </label>
        <textarea
          id={`note-${question.id}`}
          rows={2}
          value={note}
          placeholder={question.placeholder}
          onChange={(e) => onNoteChange(question.id, e.target.value)}
        />
      </div>
    </div>
  );
};
