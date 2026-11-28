FROM node:20-alpine

WORKDIR /app

COPY package.json ./
COPY scripts ./scripts
RUN npm install --omit=dev

COPY server.js ./
COPY public ./public
COPY db ./db
COPY migrations ./migrations
COPY actions ./actions
COPY routes ./routes
COPY views ./views

EXPOSE 8080

CMD ["npm", "start"]
