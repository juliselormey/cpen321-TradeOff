# syntax=docker/dockerfile:1

FROM node:22-alpine
WORKDIR /app

COPY package.json package-lock.json ./
COPY prisma.config.ts ./prisma.config.ts
COPY src/prisma ./src/prisma
RUN DATABASE_URL=mysql://unused:unused@localhost:3306/unused npm ci

COPY . .
# Generate the client for this schema; generation does not connect to a database.
RUN DATABASE_URL=mysql://unused:unused@localhost:3306/unused npx prisma generate

RUN sed -i 's/\r$//' ./docker-entrypoint.sh && chmod +x ./docker-entrypoint.sh
ENTRYPOINT ["./docker-entrypoint.sh"]

# sets process.env.PORT
ENV PORT=3000 
ENV NODE_ENV=development
ENV LOCAL_HTTP=true

# documents that the container listens on port 3000
EXPOSE 3000

CMD ["npm", "run", "dev"]
