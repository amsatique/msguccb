#!/usr/bin/env bash
# Exporte toutes les pièces à imprimer dans impression/ (dans « nix develop »).
cd "$(dirname "$0")"; mkdir -p ../impression
e() { openscad --backend=manifold -o "../impression/$1.stl" "${@:3}" "$2.scad" 2>&1 | grep -E "WARN|ERROR|Status" | sed "s/^/$1 /"; }
for f in "sabot x3" "support_camera x1" "porte_filtre x1" "reglette_ir x4" "platine x1" "passe_fil x2" "equerre x20" "cale x3"; do set -- $f; e "$1-$2" "$1"; done
e taquet_gauche-x3 taquet; e plaque_action-x1 plaques; e plaque_machine-x1 plaques -D 'piece="machine"'; e taquet_arriere-x3 taquet -D 'cote="arriere"'
