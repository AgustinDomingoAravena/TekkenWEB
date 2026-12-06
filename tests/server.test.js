const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const request = require('supertest');

const {
  createApp,
  getLocalValidCharacters,
  resolveCharacterJsonPath,
  fetchJsonWithTimeout
} = require('../server/index');

describe('TekkenWEB server unit tests', () => {
  let tempRoot;
  let repoDir;
  let distDir;
  let originalFetch;

  beforeEach(() => {
    originalFetch = global.fetch;
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'tekken-web-test-'));
    repoDir = path.join(tempRoot, 'tekken-api');
    distDir = path.join(tempRoot, 'dist');

    fs.mkdirSync(path.join(repoDir, 'data', 'json'), { recursive: true });
    fs.writeFileSync(
      path.join(repoDir, 'data', 'json', 'kazuya.json'),
      JSON.stringify([{ command: 'f, n, d, d/f+2', hit_level: 'h', damage: '20' }])
    );
    fs.writeFileSync(
      path.join(repoDir, 'data', 'json', 'akuma.json'),
      JSON.stringify([{ command: '1', hit_level: 'h', damage: '7' }])
    );
    fs.writeFileSync(path.join(repoDir, 'data', 'json', 'README.txt'), 'ignored');
    fs.writeFileSync(path.join(repoDir, 'data', 'json', 'Bad-Name.json'), '[]');

    fs.mkdirSync(distDir, { recursive: true });
    fs.writeFileSync(path.join(distDir, 'index.html'), '<!doctype html><html><body>OK</body></html>');
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  describe('Helpers', () => {
    test('getLocalValidCharacters devuelve solo slugs válidos ordenados', () => {
      expect(getLocalValidCharacters(repoDir)).toEqual(['akuma', 'kazuya']);
    });

    test('getLocalValidCharacters devuelve [] si no existe data/json', () => {
      expect(getLocalValidCharacters(path.join(tempRoot, 'missing'))).toEqual([]);
    });

    test('resolveCharacterJsonPath valida formato del slug y evita traversal', () => {
      expect(resolveCharacterJsonPath(repoDir, '../secret')).toBeNull();
      expect(resolveCharacterJsonPath(repoDir, 'Akuma!')).toBeNull();
      expect(resolveCharacterJsonPath(repoDir, 'akuma')).toBe(
        path.resolve(repoDir, 'data', 'json', 'akuma.json')
      );
    });

    test('fetchJsonWithTimeout retorna JSON en 200 y lanza error en HTTP no-OK', async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ok: true })
      });
      await expect(fetchJsonWithTimeout('http://localhost:3000/')).resolves.toEqual({ ok: true });

      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: false,
        status: 404
      });
      await expect(fetchJsonWithTimeout('http://localhost:3000/missing')).rejects.toThrow(
        'HTTP 404'
      );
    });
  });

  describe('GET /api/characters', () => {
    test('devuelve personajes desde API local cuando responde correctamente', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ['akuma', 'devil_jin']
      });

      const app = createApp({ localApiUrl: 'http://localhost:3000', localRepoDir: repoDir });
      const res = await request(app).get('/api/characters');

      expect(res.status).toBe(200);
      expect(res.headers['x-powered-by']).toBeUndefined();
      expect(res.headers['x-data-source']).toBe('local-express-api');
      expect(res.headers['x-upstream-url']).toBe('http://localhost:3000/');
      expect(res.body).toEqual({
        characters: ['akuma', 'devil_jin'],
        source: 'local-express-api',
        upstreamUrl: 'http://localhost:3000/'
      });
    });

    test('usa respaldo local cuando la API local no está disponible', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      global.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));

      const app = createApp({ localApiUrl: 'http://localhost:3000', localRepoDir: repoDir });
      const res = await request(app).get('/api/characters');

      expect(res.status).toBe(200);
      expect(res.headers['x-data-source']).toBe('local-json-fallback');
      expect(res.body.characters).toEqual(['akuma', 'kazuya']);
    });

    test('devuelve 502 si falla API local y no hay catálogo local', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      global.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));

      const app = createApp({
        localApiUrl: 'http://localhost:3000',
        localRepoDir: path.join(tempRoot, 'no-repo')
      });
      const res = await request(app).get('/api/characters');

      expect(res.status).toBe(502);
      expect(res.body.error).toContain('No se pudo conectar');
    });
  });

  describe('GET /api/character/:name/moves', () => {
    test('devuelve 400 para nombres con caracteres inválidos', async () => {
      const app = createApp({ localApiUrl: 'http://localhost:3000', localRepoDir: repoDir });
      const res = await request(app).get('/api/character/akuma!invalid/moves');

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('inválido');
    });

    test('devuelve 404 si el personaje no existe en el catálogo local', async () => {
      const app = createApp({ localApiUrl: 'http://localhost:3000', localRepoDir: repoDir });
      const res = await request(app).get('/api/character/no_existe/moves');

      expect(res.status).toBe(404);
      expect(res.body.error).toContain('no encontrado');
    });

    test('devuelve movimientos desde API local cuando está disponible', async () => {
      const fakeMoves = [{ command: '1', hit_level: 'h', damage: '7' }];
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => fakeMoves
      });

      const app = createApp({ localApiUrl: 'http://localhost:3000', localRepoDir: repoDir });
      const res = await request(app).get('/api/character/akuma/moves');

      expect(res.status).toBe(200);
      expect(res.headers['x-data-source']).toBe('local-express-api');
      expect(res.headers['x-upstream-url']).toBe('http://localhost:3000/api/character/akuma/moves');
      expect(res.body).toEqual(fakeMoves);
    });

    test('usa JSON local como respaldo cuando la API local falla', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      global.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));

      const app = createApp({ localApiUrl: 'http://localhost:3000', localRepoDir: repoDir });
      const res = await request(app).get('/api/character/kazuya/moves');

      expect(res.status).toBe(200);
      expect(res.headers['x-data-source']).toBe('local-json-fallback');
      expect(res.body).toEqual([{ command: 'f, n, d, d/f+2', hit_level: 'h', damage: '20' }]);
    });

    test('devuelve 404 si no existe respaldo local ni respuesta de API', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      global.fetch = jest.fn().mockRejectedValue(new Error('HTTP 404'));

      const app = createApp({
        localApiUrl: 'http://localhost:3000',
        localRepoDir: path.join(tempRoot, 'no-repo')
      });
      const res = await request(app).get('/api/character/devil_jin/moves');

      expect(res.status).toBe(404);
      expect(res.body.error).toContain('No se encontraron movimientos');
    });

    test('devuelve 502 si el JSON de respaldo está corrupto', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      jest.spyOn(console, 'error').mockImplementation(() => {});
      global.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));
      fs.writeFileSync(path.join(repoDir, 'data', 'json', 'corrupto.json'), '{bad json');

      const app = createApp({ localApiUrl: 'http://localhost:3000', localRepoDir: repoDir });
      const res = await request(app).get('/api/character/corrupto/moves');

      expect(res.status).toBe(502);
      expect(res.body.error).toContain('No se pudo obtener');
    });
  });

  describe('Static SPA serving', () => {
    test('sirve index.html para rutas de frontend y 404 para rutas /api desconocidas', async () => {
      const app = createApp({
        localApiUrl: 'http://localhost:3000',
        localRepoDir: repoDir,
        clientDistDir: distDir
      });

      const spaRes = await request(app).get('/character/akuma/moves');
      expect(spaRes.status).toBe(200);
      expect(spaRes.text).toContain('<!doctype html>');

      const apiMissingRes = await request(app).get('/api/unknown');
      expect(apiMissingRes.status).toBe(404);
    });
  });
});
