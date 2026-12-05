const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

// URL local de tekken-api (por defecto http://localhost:3000)
const LOCAL_API_URL = process.env.TEKKEN_API_URL || process.env.LOCAL_TEKKEN_API_URL || 'http://localhost:3000';
// Ruta al repositorio local tekken-api como respaldo si el servidor local no está iniciado
const LOCAL_REPO_DIR = path.resolve(__dirname, '..', '..', 'tekken-api');

app.use(cors({
  exposedHeaders: ['X-Data-Source', 'X-Upstream-Url']
}));
app.use(express.json());

/**
 * Carga la lista oficial de personajes desde el archivo consts.js de tekken-api.
 */
function getLocalValidCharacters() {
  const constsPath = path.join(LOCAL_REPO_DIR, 'src', 'consts.js');
  if (fs.existsSync(constsPath)) {
    const { VALID_CHARACTERS } = require(constsPath);
    if (Array.isArray(VALID_CHARACTERS)) {
      return VALID_CHARACTERS;
    }
  }

  const jsonDir = path.join(LOCAL_REPO_DIR, 'data', 'json');
  if (fs.existsSync(jsonDir)) {
    return fs
      .readdirSync(jsonDir)
      .filter((file) => file.endsWith('.json'))
      .map((file) => file.replace(/\.json$/i, ''))
      .sort();
  }

  return [];
}

/**
 * Realiza una petición GET con timeout usando fetch nativo de Node.
 */
async function fetchJsonWithTimeout(url, timeoutMs = 3000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} al consultar ${url}`);
    }

    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Consulta siempre la API local de tekken-api (http://localhost:3000)
 * y, si no está levantada, usa los JSON locales de tekken-api como respaldo.
 */
async function fetchCharacterMoves(characterName) {
  const endpointPath = `/api/character/${encodeURIComponent(characterName)}/moves`;
  const localEndpoint = `${LOCAL_API_URL}${endpointPath}`;

  try {
    const data = await fetchJsonWithTimeout(localEndpoint, 2000);
    return {
      data,
      source: 'local-express-api',
      upstreamUrl: localEndpoint
    };
  } catch (localApiError) {
    console.warn(`[TekkenWEB] API local en ${LOCAL_API_URL} no disponible (${localApiError.message}). Usando datos locales de tekken-api.`);
  }

  const charJsonPath = path.join(LOCAL_REPO_DIR, 'data', 'json', `${characterName}.json`);
  if (!fs.existsSync(charJsonPath)) {
    return null;
  }

  const raw = fs.readFileSync(charJsonPath, 'utf-8');
  return {
    data: JSON.parse(raw),
    source: 'local-json-fallback',
    upstreamUrl: localEndpoint
  };
}

/**
 * Lista los personajes disponibles desde la API local (/) o el catálogo local de tekken-api.
 */
app.get('/api/characters', async (_req, res) => {
  const localRoot = `${LOCAL_API_URL}/`;

  try {
    const data = await fetchJsonWithTimeout(localRoot, 2000);
    if (Array.isArray(data)) {
      res.set('X-Data-Source', 'local-express-api');
      res.set('X-Upstream-Url', localRoot);
      return res.json({ characters: data, source: 'local-express-api', upstreamUrl: localRoot });
    }
  } catch (_err) {
    // Fallback directo a consts.js
  }

  const characters = getLocalValidCharacters();
  if (characters.length === 0) {
    return res.status(502).json({
      error: `No se pudo conectar con tekken-api en ${LOCAL_API_URL}`
    });
  }

  res.set('X-Data-Source', 'local-json-fallback');
  res.set('X-Upstream-Url', localRoot);
  return res.json({
    characters,
    source: 'local-json-fallback',
    upstreamUrl: localRoot
  });
});

/**
 * Endpoint espejo del README de tekken-api:
 * /api/character/:name/moves
 */
app.get('/api/character/:name/moves', async (req, res) => {
  const characterName = (req.params.name || '').trim().toLowerCase();
  const validCharacters = getLocalValidCharacters();

  if (validCharacters.length > 0 && !validCharacters.includes(characterName)) {
    return res.status(404).json({
      error: `Personaje '${characterName}' no encontrado en tekken-api.`
    });
  }

  try {
    const result = await fetchCharacterMoves(characterName);
    if (!result) {
      return res.status(404).json({
        error: `No se encontraron movimientos para '${characterName}'.`
      });
    }

    res.set('X-Data-Source', result.source);
    res.set('X-Upstream-Url', result.upstreamUrl);
    return res.json(result.data);
  } catch (error) {
    console.error('[TekkenWEB] Error al consultar movimientos:', error);
    return res.status(502).json({
      error: 'No se pudo obtener la lista de movimientos del personaje.'
    });
  }
});

// Servir build de producción de React si existe
const clientDistDir = path.resolve(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      return next();
    }
    return res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`TekkenWEB Node.js server escuchando en http://localhost:${PORT} (API: ${LOCAL_API_URL})`);
});
