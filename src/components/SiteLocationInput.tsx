import React, { useEffect, useRef, useState } from 'react';
import { Compass, Loader2, MapPin, X } from 'lucide-react';
import { LocationGeoMeta } from '../utils/screeningLogic';
import {
  GeocodedPlaceSuggestion,
  getActiveGeocoderProvider,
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

const DEBOUNCE_MS = 500;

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
  const [hasTypedSinceSelect, setHasTypedSinceSelect] = useState(false);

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

  const query = value.trim();
  const provider = getActiveGeocoderProvider();

  useEffect(() => {
    if (!hasTypedSinceSelect || provider === 'disabled' || query.length < 3) {
      if (query.length < 3) {
        setSuggestions([]);
        setStatusMsg('');
      }
      return;
    }

    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setStatusMsg('');
      try {
        const biasCity = primaryGeography.split(',')[0]?.trim();
        const res = await searchIndiaPlaces(query, {
          limit: 6,
          signal: controller.signal,
          biasQuery: biasCity && biasCity.length >= 3 ? biasCity : undefined,
        });
        if (controller.signal.aborted) return;

        setSuggestions(res.suggestions);
        setActiveIndex(0);
        if (res.error) {
          setStatusMsg(res.error);
        } else if (res.suggestions.length === 0) {
          setStatusMsg('No OSM place match — you can still save your entered site address.');
        }
        setOpen(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [query, hasTypedSinceSelect, provider, primaryGeography]);

  const selectSuggestion = (s: GeocodedPlaceSuggestion) => {
    const meta = suggestionToLocationMeta(s, 'site');
    setHasTypedSinceSelect(false);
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
      if (suggestions[activeIndex]) {
        selectSuggestion(suggestions[activeIndex]);
      }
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
          placeholder="e.g. Chakan MIDC, Pune (type 3+ chars for OSM suggestions)"
          onFocus={() => {
            if (suggestions.length > 0 || statusMsg) setOpen(true);
          }}
          onChange={(e) => {
            setHasTypedSinceSelect(true);
            onChange(e.target.value, null);
          }}
          onKeyDown={handleKeyDown}
        />
        {loading && (
          <span className="site-geo-spinner" aria-label="Searching OpenStreetMap locations">
            <Loader2 size={14} className="spin" />
          </span>
        )}
        {value && (
          <button
            type="button"
            className="sector-combobox-clear"
            aria-label="Clear plant or site location"
            title="Clear plant or site location"
            onClick={() => {
              abortRef.current?.abort();
              setLoading(false);
              setHasTypedSinceSelect(false);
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

      {open && (suggestions.length > 0 || statusMsg) && (
        <div
          id="site-location-listbox"
          role="listbox"
          className="sector-combobox-menu geo-combobox-menu"
        >
          <div className="geo-combobox-header">
            <div className="geo-combobox-count">
              OpenStreetMap site suggestions ({provider === 'custom-nominatim' ? 'Self-hosted Nominatim' : 'Photon OSM'}) · © OpenStreetMap contributors
            </div>
          </div>

          <div className="geo-combobox-scroll">
            {suggestions.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                role="option"
                aria-selected={activeIndex === idx}
                className={`sector-combobox-option ${
                  activeIndex === idx ? 'is-active' : ''
                }`}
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

            {statusMsg && suggestions.length === 0 && (
              <div className="sector-combobox-empty">{statusMsg}</div>
            )}
          </div>
        </div>
      )}

      {siteMeta && siteMeta.lat !== null && siteMeta.lng !== null ? (
        <div className="geo-selected-meta">
          <span className="geo-coords-inline">
            <Compass size={11} /> Coordinates: {siteMeta.lat.toFixed(5)}, {siteMeta.lng.toFixed(5)} ·{' '}
            Place ID: {siteMeta.placeId}
            {siteMeta.district ? ` · District: ${siteMeta.district}` : ''}
            {siteMeta.state ? ` · State: ${siteMeta.state}` : ''} · {siteMeta.attribution}
          </span>
        </div>
      ) : query ? (
        <div className="geo-selected-meta">
          Site / facility entered: <strong>{query}</strong>
          {provider !== 'disabled' && query.length >= 3 && !loading && (
            <>
              {' '}
              ·{' '}
              <button
                type="button"
                className="inline-link-btn"
                onClick={() => {
                  setHasTypedSinceSelect(true);
                }}
              >
                Search OSM coordinates
              </button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
};
