FROM nginx:1.27-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html styles.css manifest.webmanifest icon.svg icon-*.png *.js /usr/share/nginx/html/
COPY vendor /usr/share/nginx/html/vendor
COPY modeles /usr/share/nginx/html/modeles
COPY pilotes /usr/share/nginx/html/pilotes
COPY objets /usr/share/nginx/html/objets
COPY missions /usr/share/nginx/html/missions
COPY cartes /usr/share/nginx/html/cartes
COPY machines /usr/share/nginx/html/machines
COPY completes /usr/share/nginx/html/completes
COPY decors /usr/share/nginx/html/decors
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1
