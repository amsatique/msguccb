// Socle de la caméra Waveshare OV9281 USB (A) : carte 25 x 25 mm, vis M2 à 21 mm d'entraxe (mesuré sur photo : trous oblongs de 20 à 22).
// Vis M2 x 16 à la place de celles d'origine. Base carrée : on peut tourner la caméra d'un quart de tour. Hauteur fine par rondelles.
include <cotes.scad>
module oblong(d, h) for (a = [45:90:315]) hull() for (r = [20, 22]) rotate(a) translate([r * sqrt(2) / 2, 0, 0]) cylinder(h = h, d = d);
module support_camera(z = camera_h - 12) difference() {
  union() { linear_extrude(4) offset(6) square(64, center = true); linear_extrude(z) offset(2) square(27, center = true); translate([0, 0, z - .01]) linear_extrude(2.5) difference() { offset(2) square(27, center = true); square(25.6, center = true); translate([0, 14]) square([15, 10], center = true); translate([14, 0]) square([10, 15], center = true); translate([-14, 0]) square([10, 15], center = true); translate([0, -14]) square([15, 10], center = true); } }
  translate([0, 0, 4]) oblong(1.7, 30);
  for (x = [-32, 32], y = [-32, 32]) translate([x, y, -1]) cylinder(h = 20, d = 4.3);
  for (a = [45:90:315]) rotate(a) translate([26, 0, -1]) cylinder(h = 20, d = 2.7);      // vis M3 x 16 du porte-filtre, prises dans la matière
}
support_camera();
