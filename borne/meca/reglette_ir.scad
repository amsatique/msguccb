// Réglette de six LED infrarouges de 5 mm, à visser sur la paroi : elles visent le fond, le toit les cache à la caméra. Quatre pièces. S'imprime sur le toit.
include <cotes.scad>
l_ir = 160; ep = 2.4;
module profil(d = 0) offset(delta = -d) polygon([[-d * 2, 0], [6, 0], [32, 26], [32, 34], [-d * 2, 34]]);
module reglette_ir() difference() {
  union() {
    difference() { linear_extrude(l_ir) profil(); translate([0, 0, ep]) linear_extrude(l_ir - 2 * ep) intersection() { profil(ep); translate([-20, -20]) square(100); } }
    for (z = [-14, l_ir - .01]) translate([0, 10, z]) cube([3, 24, 14.01]);
  }
  for (i = [0:5]) translate([19, 13, 17.5 + i * 25]) rotate([0, 0, -45]) rotate([0, 90, 0]) translate([0, 0, -6]) cylinder(h = 14, d = 5.1); // la collerette bute à l'intérieur
  for (z = [-7, l_ir + 7]) translate([-1, 22, z]) rotate([0, 90, 0]) cylinder(h = 10, d = 4.3);
  translate([-1, 4, -1]) cube([8, 8, 8]);                                                 // sortie des deux fils
}
rotate([-90, 0, 0]) translate([0, -34, 0]) reglette_ir();
