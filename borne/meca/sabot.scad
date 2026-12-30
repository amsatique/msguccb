// Sabot : cadre qui porte la carte, dos visible par-dessous. Pointe = avant de la machine. À imprimer à plat, fond vers le plateau.
include <cotes.scad>
module sabot(p = 7) {
  L = carte[0] + 2 * pochette; H = carte[1] + 2 * pochette;
  difference() {
    union() {
      linear_extrude(4.2) offset(4) offset(-4) square([L + 2 * p, H + 2 * p], center = true);
      linear_extrude(4.2) translate([0, H / 2 + p - .01]) polygon([[-14, 0], [14, 0], [0, 10]]);
    }
    translate([-L / 2, -H / 2, .4]) cube([L, H, 10]);                              // logement de la carte : 0,4 mm de fond, plus épais le motif devient flou
    translate([-L / 2 + 2.5, -H / 2 + 2.5, -1]) cube([L - 5, H - 5, 10]);           // fenêtre du motif
    translate([0, -H / 2 - p, 3]) cylinder(h = 5, r = 11);                           // encoche pour sortir la carte
    for (s = [-1, 1]) for (i = [-3:3]) translate([s * (L / 2 + p), i * 8, -1]) cylinder(h = 10, r = 1.6); // prise des doigts
  }
}
sabot();
