import React from 'react';
import { HelpCircle, Check, X, BookOpen, ShieldAlert, Sparkles } from 'lucide-react';
import { QuestionDef } from '../data/screeningData';
import { AnswerVal, HazardKey, HazardsState } from '../utils/screeningLogic';
import { RegText } from './RegText';
import { InlineDisclosure } from './InlineDisclosure';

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
  locationLabel?: string;
  highlighted?: boolean;
  onAnswer: (qid: string, val: AnswerVal) => void;
  onNoteChange: (qid: string, val: string) => void;
  onOpenReg: (id: string) => void;
  onOpenRef: (type: 'excl' | 'elig' | 'haz' | 'trans', target: string) => void;
  onHazardChange?: (patch: Partial<HazardsState>) => void;
}

const HAZARD_ITEMS: { key: HazardKey; label: string }[] = [
  { key: 'hFlood', label: 'Flooding' },
  { key: 'hDrought', label: 'Drought / water stress' },
  { key: 'hHeat', label: 'Extreme heat' },
  { key: 'hCyclone', label: 'Cyclone' },
  { key: 'hSLR', label: 'Sea-level rise / salinity' },
];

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
  locationLabel,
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

  // Show Evidence / Notes only when Yes is selected for Gate 2 (B) and Gate 3 (C1 & C2).
  // Hidden for No and unanswered; previously saved notes stay preserved in state.
  const showEvidenceNotes =
    question.section === 'B' || question.section === 'C1' || question.section === 'C2'
      ? answer === 'yes'
      : true;

  const autoSet = new Set<HazardKey>(hazards?.autoSelectedHazards || []);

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

          <div className="q-card-disclosure-row">
            <InlineDisclosure label="How to answer?" openLabel="Hide guidance" tone="neutral">
              <p className="q-card-hint">
                <RegText text={question.hint} onOpenReg={onOpenReg} />
              </p>
              {sectorNote && sectorName && (
                <div className="sector-prompt">
                  <strong>Sector note ({sectorName}):</strong>{' '}
                  <RegText text={sectorNote} onOpenReg={onOpenReg} />
                </div>
              )}
            </InlineDisclosure>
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
          </div>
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

      {question.id === 'C1' && answer === 'yes' && hazardVisible && hazards && onHazardChange && (
        <div className="hazard-panel">
          <div className="hazard-panel-head">
            <div className="hazard-panel-title">
              <ShieldAlert size={13} />
              <span>Select hazards (auto-suggested where data exists)</span>
            </div>
            {locationLabel && (
              <span className="hazard-loc-pill">{locationLabel}</span>
            )}
          </div>
          <div className="hazard-chips">
            {HAZARD_ITEMS.map(({ key, label }) => {
              const checked = hazards[key];
              const isAuto = autoSet.has(key);
              return (
                <label
                  key={key}
                  className={`hazard-chip ${checked ? 'checked' : ''} ${
                    isAuto ? 'is-auto' : ''
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => onHazardChange({ [key]: e.target.checked })}
                  />
                  <span>{label}</span>
                  {isAuto && checked && (
                    <span className="hazard-source-tag" title="Preselected from ThinkHazard! lookup">
                      <Sparkles size={10} /> Auto
                    </span>
                  )}
                  {!isAuto && checked && (
                    <span className="hazard-source-tag hazard-source-tag--user" title="Selected / confirmed by user">
                      Confirmed
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </div>
      )}

      {showEvidenceNotes && (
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
      )}
    </div>
  );
};
