import { LOCAL_API_BASE } from '../utils/tekkenFormatters';

export async function fetchCharacters() {
  const response = await fetch('/api/characters');
  if (!response.ok) {
    throw new Error(`Error al cargar personajes (HTTP ${response.status})`);
  }
  return response.json();
}

export async function fetchCharacterMoves(characterName) {
  const endpoint = `/api/character/${encodeURIComponent(characterName)}/moves`;
  const response = await fetch(endpoint);

  if (!response.ok) {
    let message = `No se pudieron cargar los movimientos de ${characterName} (HTTP ${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody?.error) message = errBody.error;
    } catch {
      // Ignorar si no es JSON
    }
    throw new Error(message);
  }

  const moves = await response.json();
  const source = response.headers.get('X-Data-Source') || 'unknown';
  const upstreamUrl =
    response.headers.get('X-Upstream-Url') ||
    `${LOCAL_API_BASE}/api/character/${characterName}/moves`;

  return { moves, source, upstreamUrl };
}
