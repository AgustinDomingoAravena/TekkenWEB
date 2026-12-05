import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchCharacters } from '../services/tekkenApi';
import {
  LOCAL_API_BASE,
  formatCharacterName,
  getCharacterAccentColor,
  getCharacterInitials,
  getSourceLabel
} from '../utils/tekkenFormatters';

export default function CharactersPage() {
  const [characters, setCharacters] = useState([]);
  const [source, setSource] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCharacters = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchCharacters();
      setCharacters(Array.isArray(data.characters) ? data.characters : []);
      setSource(data.source || '');
    } catch (err) {
      setError(err.message || 'Error al cargar los personajes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCharacters();
  }, []);

  const filteredCharacters = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return characters;
    return characters.filter((char) => {
      const displayName = formatCharacterName(char).toLowerCase();
      return char.toLowerCase().includes(term) || displayName.includes(term);
    });
  }, [characters, search]);

  return (
    <div className="container py-4">
      <div className="p-4 mb-4 bg-dark text-white rounded-3 shadow-sm">
        <div className="row align-items-center g-3">
          <div className="col-lg-8">
            <h1 className="h2 fw-bold mb-2">Personajes de Tekken 7</h1>
            <p className="mb-2 text-light opacity-75">
              Selecciona un luchador para consultar su lista completa de movimientos y frame data.
            </p>
            <div className="small text-secondary">
              Endpoint local:{' '}
              <code className="text-warning">
                {LOCAL_API_BASE}/api/character/&lt;nombre_personaje&gt;/moves
              </code>
            </div>
          </div>
          <div className="col-lg-4 text-lg-end">
            <span className="badge bg-danger fs-6 px-3 py-2">
              {characters.length} personajes disponibles
            </span>
            {source && (
              <div className="mt-2 small text-info">{getSourceLabel(source)}</div>
            )}
          </div>
        </div>
      </div>

      <div className="row mb-4 align-items-center g-3">
        <div className="col-md-6">
          <input
            type="search"
            className="form-control form-control-lg"
            placeholder="Buscar personaje (ej. devil_jin, kazuya, king)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Buscar personaje"
          />
        </div>
        <div className="col-md-6 text-md-end text-muted">
          Mostrando <strong>{filteredCharacters.length}</strong> de{' '}
          <strong>{characters.length}</strong> personajes
        </div>
      </div>

      {loading && (
        <div className="text-center py-5">
          <div className="spinner-border text-danger" role="status">
            <span className="visually-hidden">Cargando personajes...</span>
          </div>
          <p className="mt-3 text-muted">Cargando catálogo de personajes...</p>
        </div>
      )}

      {error && !loading && (
        <div className="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-outline-danger btn-sm" onClick={loadCharacters}>
            Reintentar
          </button>
        </div>
      )}

      {!loading && !error && filteredCharacters.length === 0 && (
        <div className="alert alert-warning" role="alert">
          No se encontraron personajes que coincidan con &ldquo;{search}&rdquo;.
        </div>
      )}

      {!loading && !error && filteredCharacters.length > 0 && (
        <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-4 g-4">
          {filteredCharacters.map((character) => {
            const displayName = formatCharacterName(character);
            const initials = getCharacterInitials(character);
            const accentColor = getCharacterAccentColor(character);

            return (
              <div className="col" key={character}>
                <div className="card h-100 shadow-sm border-0 character-card">
                  <div
                    className="card-header text-white d-flex align-items-center justify-content-between py-3"
                    style={{ backgroundColor: accentColor }}
                  >
                    <span className="fw-bold fs-5">{displayName}</span>
                    <span className="badge bg-dark bg-opacity-50 rounded-pill px-2 py-1">
                      {initials}
                    </span>
                  </div>
                  <div className="card-body d-flex flex-column justify-content-between">
                    <div className="mb-3">
                      <p className="card-text text-muted small mb-1">Identificador API:</p>
                      <code className="d-block bg-light px-2 py-1 rounded text-dark border">
                        {character}
                      </code>
                    </div>
                    <Link
                      to={`/character/${encodeURIComponent(character)}/moves`}
                      className="btn btn-danger w-100 fw-semibold"
                    >
                      Movimientos
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
