// Passe-fil pour trou de 30 mm dans 12 mm de bois : laisse passer une fiche USB. Deux pièces.
include <cotes.scad>
module passe_fil() difference() { union() { cylinder(h = 2.4, d = 38); cylinder(h = 13, d = 29.6); } translate([0, 0, -1]) cylinder(h = 30, d = 25); }
passe_fil();
