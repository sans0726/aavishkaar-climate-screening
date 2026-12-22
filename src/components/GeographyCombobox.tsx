import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Compass, MapPin, Plus, X } from 'lucide-react';
import {
  INDIA_GEOGRAPHY_LIST,
  INDIA_GEOGRAPHY_META,
  IndiaGeoKind,
  IndiaGeographyItem,
} from '../data/indiaGeography';
import { LocationGeoMeta } from '../utils/screeningLogic';
import {
  getActiveGeocoderProvider,
  searchIndiaPlaces,
  suggestionToLocationMeta,
} from '../services/geocoder';

type GeoFilterTab = 'all' | 'states' | 'districts' | 'cities';

interface GeographyComboboxProps {
  id?: string;
  value: string;
  geoMeta?: LocationGeoMeta | null;
  onChange: (geography: string, geoMeta?: LocationGeoMeta | null) => void;
}

const BATCH_SIZE = 100;

function matchesCategory(item: IndiaGeographyItem, tab: GeoFilterTab): boolean {
  if (tab === 'all') return true;
  if (tab === 'states') return item.kind === 'State' || item.kind === 'Union Territory';
  if (tab === 'districts') return item.kind === 'District';
  return item.kind === 'City / Town';
}

function rankMatch(item: IndiaGeographyItem, tokens: string[], fullQuery: string): number {
  const nameLower = item.name.toLowerCase();
  const displayLower = item.displayValue.toLowerCase();
  if (displayLower === fullQuery || nameLower === fullQuery) return 0;
  if (nameLower.startsWith(fullQuery)) return 1;
  if (tokens.length > 0 && nameLower.startsWith(tokens[0])) return 2;
  if (item.district.toLowerCase().startsWith(fullQuery)) return 3;
  if (item.state.toLowerCase().startsWith(fullQuery)) return 4;
  return 5;
}

function kindBadgeLabel(kind: IndiaGeoKind): string {
  switch (kind) {
    case 'Union Territory':
      return 'UT';
    case 'State':
      return 'State';
    case 'District':
      return 'District';
    default:
      return 'City / Town';
  }
}

function lgdResolutionOf(kind: IndiaGeoKind): LocationGeoMeta['resolution'] {
  if (kind === 'State' || kind === 'Union Territory') return 'state';
  if (kind === 'District') return 'district';
  return 'city';
}

export const GeographyCombobox: React.FC<GeographyComboboxProps> = ({
  id = 'geography',
  value,
  geoMeta,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [showAllOnOpen, setShowAllOnOpen] = useState(false);
  const [categoryTab, setCategoryTab] = useState<GeoFilterTab>('all');
  const [visibleLimit, setVisibleLimit] = useState(BATCH_SIZE);
  const [activeIndex, setActiveIndex] = useState(0);
  const [resolvingCoords, setResolvingCoords] = useState(false);
  const [coordNotice, setCoordNotice] = useState('');

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollListRef = useRef<HTMLDivElement>(null);
  const lookupAbortRef = useRef<AbortController | null>(null);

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
  const queryLower = query.toLowerCase();

  const exactMatch = useMemo(
    () =>
      INDIA_GEOGRAPHY_LIST.find(
        (item) =>
          item.displayValue.toLowerCase() === queryLower ||
          item.name.toLowerCase() === queryLower
      ) || null,
    [queryLower]
  );

  const filteredOptions = useMemo(() => {
    const base = INDIA_GEOGRAPHY_LIST.filter((item) => matchesCategory(item, categoryTab));
    if (showAllOnOpen || !queryLower) {
      return base;
    }
    const tokens = queryLower
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length === 0) return base;

    const matched = base.filter((item) =>
      tokens.every((tok) => item.searchText.includes(tok))
    );

    matched.sort((a, b) => {
      const ra = rankMatch(a, tokens, queryLower);
      const rb = rankMatch(b, tokens, queryLower);
      if (ra !== rb) return ra - rb;
      return a.name.localeCompare(b.name) || a.state.localeCompare(b.state);
    });

    return matched;
  }, [categoryTab, queryLower, showAllOnOpen]);

  const visibleOptions = useMemo(
    () => filteredOptions.slice(0, visibleLimit),
    [filteredOptions, visibleLimit]
  );

  const hasCustomOption = Boolean(query) && !exactMatch && !showAllOnOpen;
  const totalNavigable = visibleOptions.length + (hasCustomOption ? 1 : 0);

  useEffect(() => {
    setActiveIndex(0);
    setVisibleLimit(BATCH_SIZE);
    if (scrollListRef.current) {
      scrollListRef.current.scrollTop = 0;
    }
  }, [queryLower, categoryTab, open]);

  useEffect(() => {
    if (!open || !scrollListRef.current) return;
    const activeEl = scrollListRef.current.querySelector<HTMLElement>(
      `[data-geo-idx="${activeIndex}"]`
    );
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, open]);

  const resolveCoordinatesForSelection = async (
    displayVal: string,
    searchStr: string,
    resolution: LocationGeoMeta['resolution'],
    fallbackLgdMeta: LocationGeoMeta
  ) => {
    const provider = getActiveGeocoderProvider();
    if (provider === 'disabled' || searchStr.trim().length < 3) {
      setCoordNotice('');
      return;
    }

    lookupAbortRef.current?.abort();
    const controller = new AbortController();
    lookupAbortRef.current = controller;

    setResolvingCoords(true);
    setCoordNotice('');
    try {
      const res = await searchIndiaPlaces(searchStr, {
        limit: 1,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      if (res.suggestions.length > 0) {
        const s = res.suggestions[0];
        const osmMeta = suggestionToLocationMeta(s, resolution);
        const mergedMeta: LocationGeoMeta = {
          ...osmMeta,
          displayName: displayVal,
          district: fallbackLgdMeta.district || osmMeta.district,
          state: fallbackLgdMeta.state || osmMeta.state,
          country: 'India',
        };
        onChange(displayVal, mergedMeta);
      } else if (res.error) {
        setCoordNotice(res.error);
      } else {
        setCoordNotice('Coordinates not found via OSM for this entry — LGD location retained.');
      }
    } finally {
      if (!controller.signal.aborted) setResolvingCoords(false);
    }
  };

  const selectLgdItem = (item: IndiaGeographyItem) => {
    const lgdMeta: LocationGeoMeta = {
      displayName: item.displayValue,
      placeId: item.lgdCode ? `LGD:${item.lgdCode}` : `LOCAL:${item.id}`,
      lat: null,
      lng: null,
      city: item.kind === 'City / Town' ? item.name : undefined,
      district: item.district || undefined,
      state: item.state || undefined,
      country: 'India',
      provider: 'lgd-local',
      resolution: lgdResolutionOf(item.kind),
      attribution: item.source === 'LGD' ? 'Local Government Directory (LGD)' : 'Supplemental City Dataset',
    };
    onChange(item.displayValue, lgdMeta);
    setOpen(false);
    setShowAllOnOpen(false);
    const searchQuery = [item.name, item.district, item.state, 'India'].filter(Boolean).join(', ');
    void resolveCoordinatesForSelection(
      item.displayValue,
      searchQuery,
      lgdResolutionOf(item.kind),
      lgdMeta
    );
  };

  const selectCustomValue = (customVal: string) => {
    const clean = customVal.trim();
    const manualMeta: LocationGeoMeta = {
      displayName: clean,
      placeId: '',
      lat: null,
      lng: null,
      country: 'India',
      provider: 'manual',
      resolution: 'unknown',
      attribution: 'User entry',
    };
    onChange(clean, manualMeta);
    setOpen(false);
    setShowAllOnOpen(false);
    if (clean.length >= 3) {
      void resolveCoordinatesForSelection(clean, clean, 'unknown', manualMeta);
    }
  };

  const handleListScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (
      visibleLimit < filteredOptions.length &&
      el.scrollTop + el.clientHeight >= el.scrollHeight - 120
    ) {
      setVisibleLimit((prev) => Math.min(prev + BATCH_SIZE, filteredOptions.length));
    }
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
      if (totalNavigable > 0) {
        const nextIdx = (activeIndex + 1) % totalNavigable;
        if (nextIdx >= visibleOptions.length - 5 && visibleLimit < filteredOptions.length) {
          setVisibleLimit((prev) => Math.min(prev + BATCH_SIZE, filteredOptions.length));
        }
        setActiveIndex(nextIdx);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalNavigable > 0) {
        setActiveIndex((prev) => (prev - 1 + totalNavigable) % totalNavigable);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex < visibleOptions.length) {
        selectLgdItem(visibleOptions[activeIndex]);
      } else if (hasCustomOption) {
        selectCustomValue(query);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setShowAllOnOpen(false);
    }
  };

  const statesAndUTsCount = INDIA_GEOGRAPHY_META.stateCount + INDIA_GEOGRAPHY_META.utCount;

  return (
    <div className="sector-combobox" ref={containerRef}>
      <div className={`sector-combobox-control ${open ? 'is-open' : ''}`}>
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls="geography-combobox-listbox"
          aria-autocomplete="list"
          value={value}
          placeholder="Search Indian State, UT, District, or City / Town (e.g. Pune, Wardha, Ladakh)..."
          onFocus={() => {
            setOpen(true);
            setShowAllOnOpen(Boolean(exactMatch));
          }}
          onClick={() => {
            setOpen(true);
            setShowAllOnOpen(Boolean(exactMatch));
          }}
          onChange={(e) => {
            setShowAllOnOpen(false);
            setCoordNotice('');
            onChange(e.target.value, null);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />
        {value && (
          <button
            type="button"
            className="sector-combobox-clear"
            aria-label="Clear primary geography"
            title="Clear primary geography"
            onClick={() => {
              lookupAbortRef.current?.abort();
              setResolvingCoords(false);
              setCoordNotice('');
              onChange('', null);
              setCategoryTab('all');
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
          aria-label="Toggle primary geography options"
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
          id="geography-combobox-listbox"
          role="listbox"
          className="sector-combobox-menu geo-combobox-menu"
        >
          <div className="geo-combobox-header">
            <div className="geo-filter-tabs" role="tablist" aria-label="Filter geography type">
              <button
                type="button"
                className={`geo-filter-tab ${categoryTab === 'all' ? 'active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  setCategoryTab('all');
                }}
              >
                All ({INDIA_GEOGRAPHY_LIST.length.toLocaleString()})
              </button>
              <button
                type="button"
                className={`geo-filter-tab ${categoryTab === 'states' ? 'active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  setCategoryTab('states');
                }}
              >
                States &amp; UTs ({statesAndUTsCount})
              </button>
              <button
                type="button"
                className={`geo-filter-tab ${categoryTab === 'districts' ? 'active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  setCategoryTab('districts');
                }}
              >
                Districts ({INDIA_GEOGRAPHY_META.districtCount})
              </button>
              <button
                type="button"
                className={`geo-filter-tab ${categoryTab === 'cities' ? 'active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  setCategoryTab('cities');
                }}
              >
                Cities &amp; Towns ({INDIA_GEOGRAPHY_META.cityCount.toLocaleString()})
              </button>
            </div>
            <div className="geo-combobox-count">
              {filteredOptions.length.toLocaleString()} match{filteredOptions.length === 1 ? '' : 'es'}
              {filteredOptions.length > visibleOptions.length
                ? ` · showing ${visibleOptions.length.toLocaleString()} (scroll for more)`
                : ''}
            </div>
          </div>

          <div
            ref={scrollListRef}
            className="geo-combobox-scroll"
            onScroll={handleListScroll}
          >
            {visibleOptions.map((opt, idx) => {
              const isSelected = opt.displayValue.toLowerCase() === queryLower;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  data-geo-idx={idx}
                  aria-selected={isSelected}
                  className={`sector-combobox-option geo-combobox-option ${
                    isSelected ? 'is-selected' : ''
                  } ${activeIndex === idx ? 'is-active' : ''}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectLgdItem(opt);
                  }}
                >
                  <span className="geo-option-main">
                    <MapPin size={13} className="geo-option-pin" />
                    <span className="geo-option-text">
                      <span className="geo-option-title-row">
                        <strong>{opt.name}</strong>
                        <span
                          className={`geo-kind-badge geo-kind-badge--${
                            opt.kind === 'Union Territory'
                              ? 'ut'
                              : opt.kind === 'State'
                              ? 'state'
                              : opt.kind === 'District'
                              ? 'dist'
                              : 'city'
                          }`}
                        >
                          {kindBadgeLabel(opt.kind)}
                        </span>
                      </span>
                      <small className="geo-option-sub">{opt.subtitle}</small>
                    </span>
                  </span>
                  {isSelected && <Check size={14} className="sector-option-check" />}
                </button>
              );
            })}

            {filteredOptions.length === 0 && (
              <div className="sector-combobox-empty">
                No matching Indian State, Union Territory, District, or City/Town found
                {query ? ` for "${query}"` : ''}. Try searching by district or state name.
              </div>
            )}

            {hasCustomOption && (
              <button
                type="button"
                role="option"
                data-geo-idx={visibleOptions.length}
                aria-selected={false}
                className={`sector-combobox-option sector-combobox-option--custom ${
                  activeIndex === visibleOptions.length ? 'is-active' : ''
                }`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectCustomValue(query);
                }}
              >
                <span className="sector-option-main">
                  <Plus size={14} /> Use unlisted / custom location: <strong>&quot;{query}&quot;</strong>
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {exactMatch ? (
        <div className="geo-selected-meta">
          <strong>{exactMatch.kind}:</strong> {exactMatch.displayValue}
          {exactMatch.lgdCode ? ` (LGD ${exactMatch.lgdCode})` : ''}
          {resolvingCoords && ' · Resolving coordinates...'}
          {geoMeta && geoMeta.lat !== null && geoMeta.lng !== null && (
            <span className="geo-coords-inline">
              {' '}
              · <Compass size={11} /> {geoMeta.lat.toFixed(4)}, {geoMeta.lng.toFixed(4)} ({geoMeta.placeId}) ·{' '}
              <span>{geoMeta.attribution}</span>
            </span>
          )}
          {!geoMeta?.lat && !resolvingCoords && getActiveGeocoderProvider() !== 'disabled' && (
            <>
              {' '}
              ·{' '}
              <button
                type="button"
                className="inline-link-btn"
                onClick={() => selectLgdItem(exactMatch)}
              >
                Resolve coordinates
              </button>
            </>
          )}
          {coordNotice && <div className="geo-coord-warn">{coordNotice}</div>}
        </div>
      ) : query ? (
        <div className="geo-selected-meta">
          Location: <strong>{query}</strong>
          {resolvingCoords && ' · Resolving coordinates...'}
          {geoMeta && geoMeta.lat !== null && geoMeta.lng !== null && (
            <span className="geo-coords-inline">
              {' '}
              · <Compass size={11} /> {geoMeta.lat.toFixed(4)}, {geoMeta.lng.toFixed(4)} ({geoMeta.placeId}) ·{' '}
              <span>{geoMeta.attribution}</span>
            </span>
          )}
          {coordNotice && <div className="geo-coord-warn">{coordNotice}</div>}
        </div>
      ) : null}
    </div>
  );
};
