// Taquet de bord : se visse sur la face extérieure du caisson (le chant est trop étroit) et coiffe la vitre et le plateau sans les serrer.
// Trois à gauche (bord par défaut), trois à l'arrière : openscad -D 'cote="arriere"'. À droite, les plaques arrêtent la vitre ; devant, des cales et le repose-poignets.
include <cotes.scad>
cote = "cote";
bord = cote == "arriere" ? (caisson[1] + 2 * bois - dalle[1]) / 2 : (caisson[0] + 2 * bois - dalle[0]) / 2; // bois laissé libre par la dalle
module taquet(l = 40) {
  e = vitre_h + dalle_e + vitre_b + .6;
  rotate([0, -90, 0]) difference() {                                                  // couché sur le flanc pour l'impression : l'effort suit les couches
    union() { translate([0, -4, -30]) cube([l, 4, 30 + e + 2.4]); translate([0, -.01, .3]) cube([l, bord - .4, e + 2.1]); translate([0, -.01, e]) cube([l, bord + 5, 2.4]); }
    for (x = [10, l - 10]) translate([x, 1, -18]) rotate([90, 0, 0]) { cylinder(h = 30, d = 4.3); translate([0, 0, 2.6]) cylinder(h = 3, d1 = 4.3, d2 = 9); }
  }
}
taquet();
