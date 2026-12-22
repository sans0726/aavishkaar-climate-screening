import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, X } from 'lucide-react';
import { SECTOR_CARD } from '../data/screeningData';

interface SectorComboboxProps {
  id?: string;
  value: string;
  sectorRef: string;
  onChange: (sector: string, sectorRef: string) => void;
}

export const SectorCombobox: React.FC<SectorComboboxProps> = ({
  id = 'sector',
  value,
  sectorRef,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [showAllOnOpen, setShowAllOnOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setShowAllOnOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const query = value.trim();

  const indexedOptions = useMemo(
    () => SECTOR_CARD.map((item, idx) => ({ item, idx })),
    []
  );

  const filteredOptions = useMemo(() => {
    if (showAllOnOpen || !query) return indexedOptions;
    const q = query.toLowerCase();
    return indexedOptions.filter(
      ({ item }) =>
        item.name.toLowerCase().includes(q) || item.t2.toLowerCase().includes(q)
    );
  }, [indexedOptions, query, showAllOnOpen]);

  const exactMatch = useMemo(
    () =>
      indexedOptions.find(
        ({ item }) => item.name.toLowerCase() === query.toLowerCase()
      ),
    [indexedOptions, query]
  );

  const hasCustomOption = Boolean(query) && !exactMatch;
  const totalItems = filteredOptions.length + (hasCustomOption ? 1 : 0);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  const selectPredefined = (name: string, idx: number) => {
    onChange(name, String(idx));
    setOpen(false);
    setShowAllOnOpen(false);
  };

  const selectCustom = (customText: string) => {
    onChange(customText.trim(), '');
    setOpen(false);
    setShowAllOnOpen(false);
  };

  const handleInputChange = (nextVal: string) => {
    setShowAllOnOpen(false);
    const matchedIdx = SECTOR_CARD.findIndex(
      (s) => s.name.toLowerCase() === nextVal.trim().toLowerCase()
    );
    onChange(nextVal, matchedIdx >= 0 ? String(matchedIdx) : '');
    if (!open) setOpen(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (totalItems > 0) {
        setActiveIndex((prev) => (prev + 1) % totalItems);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalItems > 0) {
        setActiveIndex((prev) => (prev - 1 + totalItems) % totalItems);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex < filteredOptions.length) {
        const chosen = filteredOptions[activeIndex];
        selectPredefined(chosen.item.name, chosen.idx);
      } else if (hasCustomOption) {
        selectCustom(query);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setShowAllOnOpen(false);
    }
  };

  const selectedSector =
    sectorRef !== '' ? SECTOR_CARD[Number(sectorRef)] || null : null;

  return (
    <div className="sector-combobox" ref={containerRef}>
      <div className={`sector-combobox-control ${open ? 'is-open' : ''}`}>
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls="sector-combobox-listbox"
          aria-autocomplete="list"
          value={value}
          placeholder="Search or type a sector (e.g. Textiles, EV components, or custom sector)..."
          onFocus={() => {
            setOpen(true);
            setShowAllOnOpen(Boolean(exactMatch));
          }}
          onClick={() => {
            setOpen(true);
            setShowAllOnOpen(Boolean(exactMatch));
          }}
          onChange={(e) => handleInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        {value && (
          <button
            type="button"
            className="sector-combobox-clear"
            aria-label="Clear sector"
            title="Clear sector"
            onClick={() => {
              onChange('', '');
              setOpen(true);
              setShowAllOnOpen(true);
              inputRef.current?.focus();
            }}
          >
            <X size={14} />
          </button>
        )}
        <button
          type="button"
          className="sector-combobox-toggle"
          aria-label="Toggle sector options"
          onClick={() => {
            const next = !open;
            setOpen(next);
            if (next) {
              setShowAllOnOpen(true);
              inputRef.current?.focus();
            }
          }}
        >
          <ChevronDown size={16} />
        </button>
      </div>

      {open && (
        <div
          id="sector-combobox-listbox"
          role="listbox"
          className="sector-combobox-menu"
        >
          {filteredOptions.map(({ item, idx }, listIdx) => {
            const isSelected =
              sectorRef === String(idx) ||
              item.name.toLowerCase() === query.toLowerCase();
            return (
              <button
                key={item.name}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`sector-combobox-option ${
                  isSelected ? 'is-selected' : ''
                } ${activeIndex === listIdx ? 'is-active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectPredefined(item.name, idx);
                }}
              >
                <span className="sector-option-main">{item.name}</span>
                {isSelected && <Check size={14} className="sector-option-check" />}
              </button>
            );
          })}

          {hasCustomOption && (
            <button
              type="button"
              role="option"
              aria-selected={false}
              className={`sector-combobox-option sector-combobox-option--custom ${
                activeIndex === filteredOptions.length ? 'is-active' : ''
              }`}
              onMouseDown={(e) => {
                e.preventDefault();
                selectCustom(query);
              }}
            >
              <span className="sector-option-main">
                <Plus size={14} /> Use custom sector: <strong>&quot;{query}&quot;</strong>
              </span>
            </button>
          )}

          {totalItems === 0 && (
            <div className="sector-combobox-empty">
              Type a sector name to search or add a custom sector.
            </div>
          )}
        </div>
      )}

      {selectedSector ? (
        <div className="t2-banner">
          <strong>At IRC, use Tool 2 sector tab:</strong> {selectedSector.t2}
          <span className="t2-banner-sub">
            {' '}· Gate 1, Gate 2, and Transition Risk guidance automatically aligned to this sector.
          </span>
        </div>
      ) : query ? (
        <div className="t2-banner t2-banner--custom">
          <strong>Custom sector entered:</strong> &quot;{query}&quot; — no predefined Tool 2 sector tab matches; Transition Risk Guide will note that no built-in sector reference applies.
        </div>
      ) : null}
    </div>
  );
};
