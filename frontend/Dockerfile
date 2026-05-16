FROM node:24-slim

WORKDIR /app

COPY package.json pnpm-lock.yaml* ./
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate && pnpm install --frozen-lockfile=false

COPY . .

EXPOSE 5173

CMD ["pnpm", "dev"]
