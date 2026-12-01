# Panel web: se compila con Node y se sirve con nginx, que además redirige /api al backend.
# La etapa «dev» (docker-compose.override.yml) ejecuta Vite con recarga en caliente.
FROM node:24-alpine AS dev
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

FROM dev AS build
RUN npm run build

FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 80
