# Etapa 1: compilación del frontend React + Vite
FROM node:20-alpine AS client-builder

WORKDIR /app/client

COPY client/package*.json ./
RUN npm install

COPY client ./
RUN npm run build

# Etapa 2: servidor Node.js + Express sirviendo API proxy y React estático
FROM node:20-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001
ENV TEKKEN_API_URL=http://tekken-api:3000

COPY package*.json ./
RUN npm install --omit=dev

COPY server ./server
COPY --from=client-builder /app/client/dist ./client/dist

USER node

EXPOSE 3001

CMD ["node", "server/index.js"]
