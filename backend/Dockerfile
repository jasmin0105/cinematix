FROM node:20-alpine

RUN apk add --no-cache python3 make g++

WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json

RUN npm ci --workspace=backend --include-workspace-root

COPY backend ./backend

RUN npm run build -w backend

EXPOSE 3000

CMD ["sh", "-c", "npm run db:migrate -w backend && npm run db:seed -w backend && npm run start -w backend"]
