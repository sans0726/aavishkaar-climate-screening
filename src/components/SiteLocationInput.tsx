
import React, { useEffect, useRef, useState } from 'react';
import { Compass, Loader2, MapPin, Search, X } from 'lucide-react';
import { LocationGeoMeta } from '../utils/screeningLogic';
import {
  GeocodedPlaceSuggestion,
  searchIndiaPlaces,
  suggestionToLocationMeta,
} from '../services/geocoder';

interface SiteLocationInputProps {
  id?: string;
  value: string;
  siteMeta?: LocationGeoMeta | null;
  primaryGeography?: string;
  onChange: (siteLocation: string, siteMeta?: LocationGeoMeta | null) => void;
}

export const SiteLocationInput: React.FC<SiteLocationInputProps> = ({
  id = 'siteLocation',
  value,
  siteMeta,
  primaryGeography = '',
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<GeocodedPlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const query = value.trim();

  const findCoordinates = async () => {
    if (query.length < 3) {
      setStatusMsg('Please enter at least 3 characters.');
      setOpen(true);
      return;
    }

    abortRef.current?.abort();

    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setSuggestions([]);
    setStatusMsg('');
    setOpen(true);

    try {
      const biasCity = primaryGeography.split(',')[0]?.trim();

      const res = await searchIndiaPlaces(query, {
        limit: 5,
        signal: controller.signal,
        biasQuery: biasCity && biasCity.length >= 3 ? biasCity : undefined,
      });

      if (controller.signal.aborted) return;

      setSuggestions(res.suggestions);
      setActiveIndex(0);

      if (res.error) {
        setStatusMsg(res.error);
      } else if (res.suggestions.length === 0) {
        setStatusMsg('No matching location found. You can still enter and save the site location manually.');
      }
    } catch {
      if (!controller.signal.aborted) {
        setStatusMsg('Location search failed. You can continue with manual entry.');
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const selectSuggestion = (s: GeocodedPlaceSuggestion) => {
    const meta = suggestionToLocationMeta(s, 'site');
    abortRef.current?.abort();
    setOpen(false);
    setSuggestions([]);
    setStatusMsg('');
    onChange(s.displayName, meta);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (suggestions[activeIndex]) selectSuggestion(suggestions[activeIndex]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="sector-combobox" ref={containerRef}>
      <div className={`sector-combobox-control ${open ? 'is-open' : ''}`}>
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls="site-location-listbox"
          aria-autocomplete="list"
          value={value}
          placeholder="e.g. Chakan MIDC, Pune"
          onChange={(e) => {
            abortRef.current?.abort();
            setSuggestions([]);
            setStatusMsg('');
            setOpen(false);
            onChange(e.target.value, null);
          }}
          onKeyDown={handleKeyDown}
        />

        {loading && (
          <span className="site-geo-spinner" aria-label="Searching locations">
            <Loader2 size={14} className="spin" />
          </span>
        )}

        {value && (
          <button
            type="button"
            className="sector-combobox-clear"
            aria-label="Clear site location"
            onClick={() => {
              abortRef.current?.abort();
              setLoading(false);
              setSuggestions([]);
              setStatusMsg('');
              setOpen(false);
              onChange('', null);
              inputRef.current?.focus();
            }}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {query && (
        <div className="geo-selected-meta">
          {siteMeta?.lat != null && siteMeta?.lng != null ? (
            <span className="geo-coords-inline">
              <Compass size={11} /> Coordinates: {siteMeta.lat.toFixed(5)}, {siteMeta.lng.toFixed(5)}
              {' · '}Place ID: {siteMeta.placeId}
              {siteMeta.district ? ` · District: ${siteMeta.district}` : ''}
              {siteMeta.state ? ` · State: ${siteMeta.state}` : ''}
              {' · '}{siteMeta.attribution}
            </span>
          ) : (
            <>
              Site / facility entered: <strong>{query}</strong>
              {' · '}
              <button
                type="button"
                className="inline-link-btn"
                disabled={loading}
                onClick={findCoordinates}
              >
                {loading ? 'Searching...' : 'Find Coordinates'}
              </button>
            </>
          )}
        </div>
      )}

      {open && (
        <div
          id="site-location-listbox"
          role="listbox"
          className="sector-combobox-menu geo-combobox-menu"
        >
          <div className="geo-combobox-header">
            <div className="geo-combobox-count">
              OpenStreetMap results · © OpenStreetMap contributors
            </div>
          </div>

          <div className="geo-combobox-scroll">
            {suggestions.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                role="option"
                aria-selected={activeIndex === idx}
                className={`sector-combobox-option ${activeIndex === idx ? 'is-active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectSuggestion(s);
                }}
              >
                <span className="geo-option-main">
                  <MapPin size={13} className="geo-option-pin" />
                  <span className="geo-option-text">
                    <strong>{s.name}</strong>
                    <small className="geo-option-sub">
                      {s.displayName} · {s.lat.toFixed(4)}, {s.lng.toFixed(4)}
                    </small>
                  </span>
                </span>
              </button>
            ))}

            {statusMsg && (
              <div className="sector-combobox-empty">{statusMsg}</div>
            )}

            {loading && (
              <div className="sector-combobox-empty">
                Searching OpenStreetMap...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
