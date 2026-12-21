FROM dhi.io/bun:1-dev AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
ENV PUBLIC_ENV=production
ENV APP_SECRET_KEY=building_secret
RUN bun run build && rm -rf node_modules && bun install --frozen-lockfile --production

FROM dhi.io/bun:1
WORKDIR /app
COPY --from=build --chown=65532:65532 /app/build build/
COPY --from=build --chown=65532:65532 /app/node_modules node_modules/
COPY --from=build --chown=65532:65532 /app/drizzle drizzle/
COPY --from=build --chown=65532:65532 /app/package.json /app/server.js ./
ENV NODE_ENV=production
ENV PUBLIC_ENV=production
ENV BODY_SIZE_LIMIT=80M
ENV PORT=3000
USER 65532
EXPOSE 3000
CMD ["bun", "server.js"]
