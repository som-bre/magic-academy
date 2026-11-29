FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production DATA_DIR=/data PORT=8080
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.js store.js game.js config.js index.html sample.html ./
COPY art ./art
RUN mkdir -p /data
EXPOSE 8080
CMD ["node", "server.js"]
