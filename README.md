# TekkenWEB

Aplicación web construida con **React**, **Node.js (Express)** y **Bootstrap 5** para consultar los personajes de Tekken 7 y sus movimientos utilizando la API de [`tekken-api`](../tekken-api).

## Funcionalidades

- **Vista de Personajes (`/`)**: Muestra los 50 personajes disponibles de `tekken-api` en tarjetas (cards) de Bootstrap, con buscador por nombre y botón **Movimientos**.
- **Vista de Movimientos (`/character/:name/moves`)**: Muestra los movimientos del personaje seleccionado en formato cards de Bootstrap (comando, nivel de golpe, daño, startup, block/hit/counter-hit frames y notas), con filtros por comando/nota, nivel de golpe y ordenamiento.
- **Integración con la API local**: El servidor Node.js consulta directamente la API local `http://localhost:3000/api/character/<nombre_personaje>/moves` (o la URL definida en `TEKKEN_API_URL`). Si el servidor local de `tekken-api` no está iniciado, utiliza automáticamente los archivos JSON en `../tekken-api/data/json`.


## Ejecución en desarrollo

```bash
npm run dev
```

- Frontend React (Vite): `http://localhost:5173`
- Backend Node.js (Express): `http://localhost:3001`

## Build y ejecución en producción

```bash
npm run build
npm start
```

Luego abre `http://localhost:3001`.

## Despliegue con Docker

Crear una red compartida para comunicar ambos contenedores:

```bash
docker network create tekken-net
```

1. Construir y levantar `tekken-api`:

```bash
docker build -t tekken-api ../tekken-api
docker run -d --name tekken-api --network tekken-net -p 3000:3000 tekken-api
```

2. Construir y levantar `TekkenWEB`:

```bash
docker build -t tekken-web .
docker run -d --name tekken-web --network tekken-net -p 3001:3001 -e TEKKEN_API_URL=http://tekken-api:3000 tekken-web
```

Luego abre `http://localhost:3001`.

