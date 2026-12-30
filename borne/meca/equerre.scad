// Équerre d'assemblage pour contreplaqué, vis 4 mm. Seize pièces.
include <cotes.scad>
module equerre(c = 40, e = 5) difference() {
  union() { cube([c, c, e]); cube([c, e, c]); for (x = [0, c - 4]) translate([x, 0, 0]) rotate([90, 0, 90]) linear_extrude(4) polygon([[e - 1, e - 1], [c, e - 1], [e - 1, c]]); }
  for (x = [13, c - 13]) { translate([x, c - 12, -1]) cylinder(h = 20, d = 4.3); translate([x, -1, c - 12]) rotate([-90, 0, 0]) cylinder(h = 20, d = 4.3); }
}
equerre();
