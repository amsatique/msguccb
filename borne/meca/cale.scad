// Cale entre la vitre et le repose-poignets, collée sur le chant du caisson. Trois pièces.
include <cotes.scad>
module cale() cube([40, (caisson[1] + 2 * bois - dalle[1]) / 2 - .4, vitre_b]);
cale();
