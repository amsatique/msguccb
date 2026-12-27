#!/usr/bin/env bash
# Branche RUPTURE sur dev-server : doco-cd (déploiement), Caddy (rupture.server.home),
# Prometheus (alerte rupture_down), homepage (lien). Idempotent : chaque étape déjà faite est sautée.
#
# Prérequis : le commit contenant .doco-cd.yaml est poussé sur main.
# Usage, depuis ce dépôt sur dev :
#   scp deploy/setup-dev-server.sh dev-server: && ssh -t dev-server sudo bash setup-dev-server.sh
set -euo pipefail

[ "$(id -u)" = 0 ] || { echo "À lancer avec sudo." >&2; exit 1; }

REPO_URL=https://github.com/amsatique/msguccb.git
PORT=8134
HOST=rupture.server.home
CONTAINER=rupture

POLL=/home/doco-cd/poll.yaml
CADDYFILE=/home/caddy/Caddyfile
RULES=/home/grafana/prometheus/rules.yml
STAMP=$(date +%Y%m%d-%H%M%S)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

# Les trois fichiers sont montés un par un dans leur conteneur (bind mount de fichier) :
# on les réécrit toujours en place (cat > / cat >>), jamais par mv ou sed -i, qui changeraient
# l'inode et laisseraient le conteneur sur l'ancienne version.

# --- 1. doco-cd --------------------------------------------------------------------------------
echo "== doco-cd"
if grep -qF "$REPO_URL" "$POLL"; then
  echo "   déjà dans poll.yaml"
else
  cp -p "$POLL" "$POLL.bak-$STAMP"
  cat >> "$POLL" <<EOF
- url: $REPO_URL
  reference: refs/heads/main
  interval: 300
EOF
  docker compose -f /home/doco-cd/docker-compose.yml restart doco-cd
  echo "   ajouté, doco-cd redémarré (sauvegarde : $POLL.bak-$STAMP)"
fi

# --- 2. Caddy ----------------------------------------------------------------------------------
echo "== Caddy"
# Section RUPTURE actuelle (du commentaire « # --- RUPTURE » à la fin du bloc https://$HOST).
rupture_section() {
  awk -v host="$HOST" '
    /^# --- RUPTURE/ { s = 1 }
    s { print }
    s && $0 ~ "^https://" host " \\{" { h = 1 }
    s && h && /^}$/ { exit }
  ' "$CADDYFILE"
}
if rupture_section | grep -qF "import certificat-maison"; then
  echo "   $HOST déjà présent"
elif grep -qF "$HOST" "$CADDYFILE" && ! grep -q '^# --- RUPTURE' "$CADDYFILE"; then
  echo "   $HOST présent mais sans le repère « # --- RUPTURE », à corriger à la main" >&2
else
  # Retire l'éventuelle ancienne section (versions précédentes du script) et les lignes vides
  # juste avant, puis ajoute la section à jour. Le snippet (certificat-maison) est défini en tête
  # du Caddyfile du serveur ; s'il manque, la validation ci-dessous échoue et rien n'est modifié.
  awk -v host="$HOST" '
    /^$/ && !s { blank = blank "\n"; next }
    /^# --- RUPTURE/ { s = 1; blank = "" }
    s { if ($0 ~ "^https://" host " \\{") h = 1; if (h && /^}$/) { s = 0; h = 0 }; next }
    { printf "%s", blank; blank = ""; print }
    END { printf "%s", blank }
  ' "$CADDYFILE" > "$TMP/Caddyfile"
  cat >> "$TMP/Caddyfile" <<EOF

# --- RUPTURE (jeu de cartes en temps réel, déployé par doco-cd depuis amsatique/msguccb) ---
http://$HOST {
    import certificat-maison
    handle {
        reverse_proxy localhost:$PORT
    }
}

# HTTPS (certificat interne) : indispensable pour le mode hors ligne et l'installation en application.
https://$HOST {
    tls internal
    reverse_proxy localhost:$PORT
}
EOF
  out=$(docker run --rm -v "$TMP/Caddyfile:/etc/caddy/Caddyfile:ro" caddy:alpine \
    caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile 2>&1) \
    || { echo "$out" | tail -5 >&2; echo "   Caddyfile invalide, rien modifié" >&2; exit 1; }
  cp -p "$CADDYFILE" "$CADDYFILE.bak-$STAMP"
  cat "$TMP/Caddyfile" > "$CADDYFILE"
  docker exec caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
  echo "   section RUPTURE écrite, Caddy rechargé (sauvegarde : $CADDYFILE.bak-$STAMP)"
fi

# --- 3. Prometheus -----------------------------------------------------------------------------
echo "== Prometheus"
if grep -q "alert: ${CONTAINER}_down" "$RULES"; then
  echo "   ${CONTAINER}_down déjà présente"
else
  # Insère la règle en tête du groupe containers-apps (juste après sa ligne « rules: »).
  awk -v c="$CONTAINER" -v d="$(date +%F)" '
    { print }
    /^- name: containers-apps$/ { grp = 1; next }
    grp && /^  rules:$/ {
      print "  # " c " (RUPTURE, deploye par doco-cd depuis amsatique/msguccb) -- ajoute le " d
      print "  - alert: " c "_down"
      print "    expr: absent(container_memory_usage_bytes{name=\"" c "\"})"
      print "    for: 30s"
      print "    labels:"
      print "      kind: container"
      print "      severity: critical"
      print "    annotations:"
      print "      summary: \"" c " down\""
      print "      description: \"" c " container is down for more than 30 seconds.\""
      print ""
      grp = 0; done = 1
    }
    END { if (!done) exit 3 }
  ' "$RULES" > "$TMP/rules.yml" || { echo "   groupe containers-apps introuvable, rien modifié" >&2; exit 1; }
  docker run --rm -v "$TMP/rules.yml:/tmp/rules.yml:ro" --entrypoint promtool prom/prometheus:latest \
    check rules /tmp/rules.yml
  cp -p "$RULES" "$RULES.bak-$STAMP"
  cat "$TMP/rules.yml" > "$RULES"
  docker compose -f /home/grafana/docker-compose.yml restart prometheus
  echo "   ajoutée, Prometheus redémarré (sauvegarde : $RULES.bak-$STAMP)"
fi

# --- 4. homepage -------------------------------------------------------------------------------
echo "== homepage"
SERVICES=/home/gethomepage/config/services.yaml
if grep -qF "$HOST" "$SERVICES"; then
  echo "   $HOST déjà présent"
elif [ "$(grep -E '^- ' "$SERVICES" | tail -1)" != "- Others:" ]; then
  echo "   le dernier groupe n'est plus « Others », à ajouter à la main" >&2
else
  # Le groupe « Others » est en fin de fichier : on ajoute l'entrée à la suite. homepage relit le
  # fichier tout seul, sans redémarrage.
  cp -p "$SERVICES" "$SERVICES.bak-$STAMP"
  cat >> "$SERVICES" <<EOF
    - Ligne de Rupture:
        href: https://$HOST/
        siteMonitor: http://$HOST/
EOF
  echo "   ajouté (sauvegarde : $SERVICES.bak-$STAMP)"
fi

# --- 5. Attente du premier déploiement ---------------------------------------------------------
echo "== Attente du conteneur $CONTAINER (doco-cd interroge le dépôt toutes les 5 min)"
for _ in $(seq 1 40); do
  state=$(docker inspect -f '{{.State.Health.Status}}' "$CONTAINER" 2>/dev/null || true)
  if [ "$state" = healthy ]; then
    echo "   $CONTAINER healthy : http://$HOST  https://$HOST"
    exit 0
  fi
  sleep 10
done
echo "   pas encore healthy au bout de ~7 min. Logs doco-cd :" >&2
docker logs --since 10m doco-cd 2>&1 | grep -i -E 'rupture|msguccb|error' | tail -20 >&2
exit 1
