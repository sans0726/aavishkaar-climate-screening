import React from 'react';
import { getRegTitle } from '../utils/screeningLogic';

interface RegTextProps {
  text: string;
  onOpenReg: (id: string) => void;
}

export const RegText: React.FC<RegTextProps> = ({ text, onOpenReg }) => {
  const parts = text.split(/(\{R\d+\})/g);
  return (
    <>
      {parts.map((part, idx) => {
        const match = part.match(/^\{(R\d+)\}$/);
        if (match) {
          const id = match[1];
          return (
            <button
              key={idx}
              type="button"
              className="reg-chip"
              title={getRegTitle(id)}
              onClick={() => onOpenReg(id)}
            >
              {id}
            </button>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
};
