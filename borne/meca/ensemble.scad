// Vue d'ensemble, pour contrôler les cotes. Ne s'imprime pas. vue = "fermee", "ouverte" (sans plateau ni plaques) ou "choc" (ce qui reste doit être vide).
include <cotes.scad>
use <sabot.scad>
use <plaques.scad>
use <cale.scad>
use <taquet.scad>
use <support_camera.scad>
use <porte_filtre.scad>
use <reglette_ir.scad>
use <platine.scad>
vue = "fermee"; C = caisson; B = bois; Z = C[2] + B;                                     // Z : dessus du bois
h = Z + vitre_b + dalle_e + vitre_h;
G = C[0] + B; X0 = C[0] / 2 + dalle[0] / 2 + .35;                                        // flanc gauche de la colonne ; bord gauche des plaques
module bois() {
  translate([-B, -B, 0]) cube([C[0] + 2 * B, C[1] + 2 * B, B]);                          // fond
  for (y = [-B, C[1]]) translate([0, y, B]) cube([C[0], B, C[2]]);                       // avant et arrière
  translate([-B, -B, B]) cube([B, C[1] + 2 * B, C[2]]);                                  // côté gauche
  difference() { translate([C[0], -B, B]) cube([B, C[1] + 2 * B, C[2]]); translate([C[0] - 1, C[1] / 2, Z - 60]) rotate([0, 90, 0]) cylinder(h = B + 2, d = 30); }
  translate([G, -B, Z - colonne[2]]) {
    cube([colonne[0], colonne[1], B]); translate([colonne[0] - B, 0, B]) cube([B, colonne[1], colonne[2] - B]);
    cube([colonne[0] - B, B, colonne[2]]);
    difference() { translate([0, colonne[1] - B, B]) cube([colonne[0] - B, B, colonne[2] - B]); translate([56, colonne[1] + 1, 35]) rotate([90, 0, 0]) cylinder(h = B + 2, d = 30); }
    for (x = [0, colonne[0] - B - tasseau]) translate([x, B, colonne[2] - tasseau]) cube([tasseau, C[1], tasseau]);
  }
  translate([-B, -B - repose[1], Z + 4 - B]) cube([repose[0], repose[1], B]);             // repose-poignets
}
module plaques() translate([X0, -B, Z]) { plaque_machine(); translate([0, plaque[1] + .4, 0]) plaque_action(); }
module touche(x, y) { translate([x - 9, y - 9, 7]) cube([18, 18, 8]); translate([x - 6.9, y - 6.9, -9]) cube([13.8, 13.8, 16]); }
module boutons() translate([X0, -B, Z]) { color("#e9efe9") for (q = partagees()) touche(q[0], q[1]);
  translate([0, plaque[1] + .4, 0]) { for (i = [0:2]) color(teintes[i]) translate([48, 146 - 54 * i, -38]) cylinder(h = 52, d = 28); color("#e9efe9") for (i = [0:3]) touche(88, 146 - 38 * i); } }
function partagees() = [for (r = [0:2], c = [0:1]) [46 + 38 * c, 136 - 46 * r]];
teintes = ["#e2572e", "#3f8fd0", "#e8b23a"];                                              // un bouton et un sabot de la même couleur par machine
module dedans() {
  color("#3a4a4f") translate([C[0] / 2, C[1] / 2, B]) { support_camera(); }
  color("#101010") translate([C[0] / 2, C[1] / 2, B + 4]) porte_filtre();
  color("#c0392b") for (x = [90, C[0] - 90 - 160], a = [0, 1]) translate([0, a * C[1], 0]) mirror([0, 1 - a, 0]) translate([x, 0, B + 130]) rotate([90, 0, 90]) mirror([1, 0, 0]) reglette_ir();
}
module elec() translate([G, 0, Z - colonne[2] + B]) { color("#2f7d4f") translate([4, 18, 0]) { platine(); translate([7, 17, 8]) cube([90, 70, 1.6]); translate([26, 41, 12]) cube([51, 21, 4]); } color("#22282b") translate([30, 200, 0]) cube([60, 110, 24]); }
module cales() { for (x = [60, 282, 504]) translate([x, -B + .2, Z]) cale(); }
module cartes() for (i = [0:2]) let (q = [[130, 150, -20], [310, 200, 0], [480, 130, 25]][i]) translate([q[0], q[1], h]) rotate(q[2]) { color(teintes[i]) sabot(); color("#f4efe2") translate([-31.5, -44, .4]) cube([63, 88, .6]); }
module vitre() translate([C[0] / 2 - dalle[0] / 2, C[1] / 2 - dalle[1] / 2, Z]) cube([dalle[0], dalle[1], h - Z]);
if (vue == "choc") { intersection() { bois(); union() { plaques(); dedans(); elec(); vitre(); cales(); } } intersection() { boutons(); union() { bois(); elec(); } } intersection() { vitre(); union() { plaques(); cales(); } } }
else {
  color("#c9a673") bois(); dedans(); elec(); cales();
  if (vue == "fermee") { color("#7fb8d8") vitre(); color("#2a3532") plaques(); boutons(); cartes(); }
}
echo(exterieur = [repose[0], C[1] + 2 * B + repose[1], h]);
