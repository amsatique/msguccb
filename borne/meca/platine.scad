// Platine : porte la plaque à trous de 90 x 70 mm, le Pico dessus. Vissée au fond de la colonne, sous la plaque avant.
include <cotes.scad>
module platine() difference() {
  union() { linear_extrude(3) offset(4) offset(-4) square([104, 104]); for (x = [9, 95], y = [19, 85]) translate([x, y, 0]) hull() for (d = [-2, 2]) translate([d, 0, 0]) cylinder(h = 8, d = 7); }
  for (x = [9, 95], y = [19, 85]) translate([x, y, -1]) hull() for (d = [-2, 2]) translate([d, 0, 0]) cylinder(h = 20, d = 2.7);
  for (x = [20, 84], y = [7, 97]) translate([x, y, -1]) { cylinder(h = 10, d = 4.3); translate([0, 0, 2]) cylinder(h = 5, d1 = 4.3, d2 = 8.5); }
}
platine();
