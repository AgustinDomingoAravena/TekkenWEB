const express = require('express');
const cors = require('cors');
const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_PORT = process.env.PORT || 3001;
const DEFAULT_LOCAL_API_URL =
  process.env.TEKKEN_API_URL || process.env.LOCAL_TEKKEN_API_URL || 'http://localhost:3000';
const DEFAULT_LOCAL_REPO_DIR = path.resolve(__dirname, '..', '..', 'tekken-api');
const DEFAULT_CLIENT_DIST_DIR = path.resolve(__dirname, '..', 'client', 'dist');
const VALID_CHARACTER_SLUG = /^[a-z0-9_]+$/;

/**
 * Lee los personajes disponibles desde los archivos JSON locales de tekken-api.
 */
function getLocalValidCharacters(localRepoDir = DEFAULT_LOCAL_REPO_DIR) {
  const jsonDir = path.join(localRepoDir, 'data', 'json');
  if (!fs.existsSync(jsonDir)) {
    return [];
  }

  return fs
    .readdirSync(jsonDir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => file.replace(/\.json$/i, ''))
    .filter((slug) => VALID_CHARACTER_SLUG.test(slug))
    .sort((a, b) => a.localeCompare(b));
}

/**
 * Resuelve de forma segura la ruta al archivo JSON de un personaje dentro de data/json.
 */
function resolveCharacterJsonPath(localRepoDir, characterName) {
  if (!VALID_CHARACTER_SLUG.test(characterName)) {
    return null;
  }

  const jsonDir = path.resolve(localRepoDir, 'data', 'json');
  const candidate = path.resolve(jsonDir, `${characterName}.json`);
  if (!candidate.startsWith(`${jsonDir}${path.sep}`)) {
    return null;
  }

  return candidate;
}

/**
 * Realiza una petición GET con timeout usando fetch nativo de Node.
 */
async function fetchJsonWithTimeout(url, timeoutMs = 2000) {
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
 * Consulta la API local de tekken-api y, si no está levantada, usa los JSON locales como respaldo.
 */
async function fetchCharacterMoves(
  characterName,
  { localApiUrl = DEFAULT_LOCAL_API_URL, localRepoDir = DEFAULT_LOCAL_REPO_DIR } = {}
) {
  const endpointPath = `/api/character/${encodeURIComponent(characterName)}/moves`;
  const localEndpoint = `${localApiUrl}${endpointPath}`;

  try {
    const data = await fetchJsonWithTimeout(localEndpoint, 2000);
    return {
      data,
      source: 'local-express-api',
      upstreamUrl: localEndpoint
    };
  } catch (localApiError) {
    console.warn(
      `[TekkenWEB] API local en ${localApiUrl} no disponible (${localApiError.message}). Usando datos locales de tekken-api.`
    );
  }

  const charJsonPath = resolveCharacterJsonPath(localRepoDir, characterName);
  if (!charJsonPath || !fs.existsSync(charJsonPath)) {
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
 * Crea y configura la aplicación Express.
 */
function createApp({
  localApiUrl = DEFAULT_LOCAL_API_URL,
  localRepoDir = DEFAULT_LOCAL_REPO_DIR,
  clientDistDir = DEFAULT_CLIENT_DIST_DIR
} = {}) {
  const app = express();
  const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
    : ['http://localhost:5173', 'http://localhost:3001'];

  app.disable('x-powered-by');
  app.use(
    cors({
      origin: allowedOrigins,
      exposedHeaders: ['X-Data-Source', 'X-Upstream-Url']
    })
  );

  app.get('/api/characters', async (_req, res) => {
    const localRoot = `${localApiUrl}/`;

    try {
      const data = await fetchJsonWithTimeout(localRoot, 2000);
      if (Array.isArray(data)) {
        res.set('X-Data-Source', 'local-express-api');
        res.set('X-Upstream-Url', localRoot);
        return res.json({
          characters: data,
          source: 'local-express-api',
          upstreamUrl: localRoot
        });
      }
    } catch (localApiError) {
      console.warn(
        `[TekkenWEB] No se pudo obtener / desde ${localRoot} (${localApiError.message}). Usando catálogo local.`
      );
    }

    const characters = getLocalValidCharacters(localRepoDir);
    if (characters.length === 0) {
      return res.status(502).json({
        error: `No se pudo conectar con tekken-api en ${localApiUrl}`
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

  app.get('/api/character/:name/moves', async (req, res) => {
    const characterName = String(req.params.name || '').trim().toLowerCase();
    if (!VALID_CHARACTER_SLUG.test(characterName)) {
      return res.status(400).json({
        error: 'Nombre de personaje inválido.'
      });
    }

    const validCharacters = getLocalValidCharacters(localRepoDir);
    if (validCharacters.length > 0 && !validCharacters.includes(characterName)) {
      return res.status(404).json({
        error: `Personaje '${characterName}' no encontrado en tekken-api.`
      });
    }

    try {
      const result = await fetchCharacterMoves(characterName, {
        localApiUrl,
        localRepoDir
      });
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

  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        return next();
      }
      return res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  return app;
}

if (require.main === module) {
  const app = createApp();
  app.listen(DEFAULT_PORT, () => {
    console.log(
      `TekkenWEB Node.js server escuchando en http://localhost:${DEFAULT_PORT} (API: ${DEFAULT_LOCAL_API_URL})`
    );
  });
}

module.exports = {
  createApp,
  getLocalValidCharacters,
  resolveCharacterJsonPath,
  fetchJsonWithTimeout,
  fetchCharacterMoves
};
