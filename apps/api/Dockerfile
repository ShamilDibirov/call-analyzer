FROM node:24-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY prisma ./prisma
COPY prisma.config.ts nest-cli.json tsconfig*.json ./
RUN npx prisma generate

COPY src ./src
RUN npm run build

EXPOSE 4000

CMD ["sh", "-c", "npm run prisma:deploy && npm run seed && npm run start:prod"]
