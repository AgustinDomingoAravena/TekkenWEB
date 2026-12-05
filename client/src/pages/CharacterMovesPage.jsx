import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchCharacterMoves } from '../services/tekkenApi';
import {
  LOCAL_API_BASE,
  formatCharacterName,
  getBlockFrameBadgeClass,
  getCharacterAccentColor,
  getSourceLabel,
  getTotalDamage,
  parseFirstFrameNumber
} from '../utils/tekkenFormatters';

const HIT_LEVEL_FILTERS = [
  { value: 'all', label: 'Todos los niveles' },
  { value: 'h', label: 'High (h)' },
  { value: 'm', label: 'Mid (m)' },
  { value: 'l', label: 'Low (l)' },
  { value: 'sm', label: 'Special Mid (sm)' }
];

export default function CharacterMovesPage() {
  const { name } = useParams();
  const characterSlug = (name || '').toLowerCase();
  const displayName = formatCharacterName(characterSlug);
  const accentColor = getCharacterAccentColor(characterSlug);

  const [moves, setMoves] = useState([]);
  const [source, setSource] = useState('');
  const [upstreamUrl, setUpstreamUrl] = useState(
    `${LOCAL_API_BASE}/api/character/${characterSlug}/moves`
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [query, setQuery] = useState('');
  const [hitFilter, setHitFilter] = useState('all');
  const [sortBy, setSortBy] = useState('default');

  const loadMoves = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchCharacterMoves(characterSlug);
      setMoves(Array.isArray(result.moves) ? result.moves : []);
      setSource(result.source);
      setUpstreamUrl(result.upstreamUrl);
    } catch (err) {
      setError(err.message || 'No se pudieron obtener los movimientos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMoves();
  }, [characterSlug]);

  const filteredMoves = useMemo(() => {
    const term = query.trim().toLowerCase();

    const filtered = moves.filter((move) => {
      const command = String(move.command || '').toLowerCase();
      const notes = String(move.notes || '').toLowerCase();
      const hitLevel = String(move.hit_level || '').toLowerCase();

      const matchesQuery =
        !term || command.includes(term) || notes.includes(term) || hitLevel.includes(term);

      if (!matchesQuery) return false;

      if (hitFilter === 'all') return true;
      const tokens = hitLevel.split(/[\s,()]+/).filter(Boolean);
      return tokens.includes(hitFilter);
    });

    if (sortBy === 'damage') {
      return [...filtered].sort(
        (a, b) => getTotalDamage(b.damage) - getTotalDamage(a.damage)
      );
    }

    if (sortBy === 'startup') {
      return [...filtered].sort((a, b) => {
        const aFrame = parseFirstFrameNumber(a.start_up_frame);
        const bFrame = parseFirstFrameNumber(b.start_up_frame);
        if (aFrame === null && bFrame === null) return 0;
        if (aFrame === null) return 1;
        if (bFrame === null) return -1;
        return aFrame - bFrame;
      });
    }

    return filtered;
  }, [moves, query, hitFilter, sortBy]);

  return (
    <div className="container py-4">
      <div className="mb-3">
        <Link to="/" className="btn btn-outline-secondary btn-sm">
          &larr; Volver a personajes
        </Link>
      </div>

      <div
        className="p-4 mb-4 text-white rounded-3 shadow-sm"
        style={{
          background: `linear-gradient(135deg, #212529 0%, ${accentColor} 100%)`
        }}
      >
        <div className="row align-items-center g-3">
          <div className="col-lg-8">
            <h1 className="h2 fw-bold mb-1">Movimientos de {displayName}</h1>
            <p className="mb-2 opacity-75">
              Consulta realizada a la API local de <code>tekken-api</code>:
            </p>
            <code className="d-inline-block bg-dark bg-opacity-75 text-warning px-2 py-1 rounded small text-break">
              {upstreamUrl}
            </code>
          </div>
          <div className="col-lg-4 text-lg-end">
            <span className="badge bg-dark fs-6 px-3 py-2">
              {moves.length} movimientos totales
            </span>
            {source && (
              <div className="mt-2 small text-light opacity-75">
                Fuente: {getSourceLabel(source)}
              </div>
            )}
          </div>
        </div>
      </div>

      {!loading && !error && (
        <div className="card shadow-sm border-0 mb-4">
          <div className="card-body">
            <div className="row g-3 align-items-center">
              <div className="col-md-5">
                <input
                  type="search"
                  className="form-control"
                  placeholder="Filtrar por comando, hit level o nota..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Filtrar movimientos"
                />
              </div>
              <div className="col-md-3">
                <select
                  className="form-select"
                  value={hitFilter}
                  onChange={(e) => setHitFilter(e.target.value)}
                  aria-label="Filtrar por nivel de golpe"
                >
                  {HIT_LEVEL_FILTERS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-2">
                <select
                  className="form-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Ordenar movimientos"
                >
                  <option value="default">Orden original</option>
                  <option value="damage">Mayor daño</option>
                  <option value="startup">Más rápido (Startup)</option>
                </select>
              </div>
              <div className="col-md-2 text-md-end text-muted small">
                Mostrando <strong>{filteredMoves.length}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {loading && (
        <div className="text-center py-5">
          <div className="spinner-border text-danger" role="status">
            <span className="visually-hidden">Cargando movimientos...</span>
          </div>
          <p className="mt-3 text-muted">
            Consultando movimientos de <strong>{displayName}</strong>...
          </p>
        </div>
      )}

      {error && !loading && (
        <div className="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-outline-danger btn-sm" onClick={loadMoves}>
            Reintentar
          </button>
        </div>
      )}

      {!loading && !error && filteredMoves.length === 0 && (
        <div className="alert alert-warning" role="alert">
          No hay movimientos que coincidan con los filtros aplicados.
        </div>
      )}

      {!loading && !error && filteredMoves.length > 0 && (
        <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3">
          {filteredMoves.map((move, index) => {
            const command = move.command || 'N/A';
            const hitLevel = move.hit_level || '-';
            const damage = move.damage || '-';
            const startup = move.start_up_frame || '-';
            const blockFrame = move.block_frame || '-';
            const hitFrame = move.hit_frame || '-';
            const chFrame = move.counter_hit_frame || '-';
            const notes = (move.notes || '').trim();
            const blockBadgeClass = getBlockFrameBadgeClass(blockFrame);

            return (
              <div className="col" key={`${command}-${index}`}>
                <div className="card h-100 shadow-sm border-0 move-card">
                  <div className="card-header bg-dark text-white d-flex justify-content-between align-items-start gap-2">
                    <code className="text-warning fw-bold fs-6 text-break">{command}</code>
                    <span className="badge bg-secondary flex-shrink-0">{hitLevel}</span>
                  </div>
                  <div className="card-body">
                    <div className="row g-2 small">
                      <div className="col-6">
                        <div className="p-2 bg-light rounded border h-100">
                          <div className="text-muted">Damage</div>
                          <div className="fw-bold text-dark">{damage}</div>
                        </div>
                      </div>
                      <div className="col-6">
                        <div className="p-2 bg-light rounded border h-100">
                          <div className="text-muted">Start up</div>
                          <div className="fw-bold text-dark">{startup}</div>
                        </div>
                      </div>
                      <div className="col-4">
                        <div className="p-2 bg-light rounded border h-100">
                          <div className="text-muted">Block</div>
                          <span className={`badge ${blockBadgeClass}`}>{blockFrame}</span>
                        </div>
                      </div>
                      <div className="col-4">
                        <div className="p-2 bg-light rounded border h-100">
                          <div className="text-muted">Hit</div>
                          <div className="fw-semibold text-dark">{hitFrame}</div>
                        </div>
                      </div>
                      <div className="col-4">
                        <div className="p-2 bg-light rounded border h-100">
                          <div className="text-muted">Counter Hit</div>
                          <div className="fw-semibold text-dark">{chFrame}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                  {notes && (
                    <div className="card-footer bg-white border-top-0 pt-0">
                      <span className="badge bg-info text-dark text-wrap text-start">
                        {notes}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
