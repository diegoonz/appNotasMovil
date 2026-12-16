FROM node:24-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY server.js sync.js ./
RUN mkdir -p /datos && chown node:node /datos
USER node
ENV DATOS=/datos
CMD ["node", "server.js"]
