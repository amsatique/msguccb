// Porte-filtre : tient un filtre photo de 37 mm (monture de 39 mm) juste au-dessus de l'objectif. À imprimer retourné, en noir.
include <cotes.scad>
monture = 39.6; ouverture = 34;
module porte_filtre(z = camera_h + 2 - 4) difference() {                                  // z : dessous du filtre, compté depuis la semelle du socle
  union() { translate([0, 0, z - 2]) cylinder(h = 7, d = 60); for (a = [45:90:315]) rotate(a) translate([26, 0, 0]) cylinder(h = z, d = 8); }
  translate([0, 0, z]) cylinder(h = 10, d = monture); translate([0, 0, z - 5]) cylinder(h = 10, d = ouverture);
  for (a = [45:90:315]) rotate(a) translate([26, 0, -1]) { cylinder(h = 60, d = 3.3); translate([0, 0, 13]) cylinder(h = 60, d = 6.2); }
}
translate([0, 0, camera_h + 3]) rotate([180, 0, 0]) porte_filtre();
