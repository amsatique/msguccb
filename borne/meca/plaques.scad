// Les deux plaques de la colonne. piece = "action" (arrière : trois boutons d'arcade de 30 mm et quatre touches communes) ou "machine" (avant : six touches partagées).
// Interrupteurs MX : trou 14 x 14, plaque de 1,5 mm. Un voyant de 5 mm au-dessus de chaque touche.
include <cotes.scad>
piece = "action";
module vis() for (x = [18, 110.5], y = [10, plaque[1] - 10]) translate([x, y, -1]) { cylinder(h = 20, d = 3.4); translate([0, 0, 2.6]) cylinder(h = 20, d1 = 3.4, d2 = 8); }
module mx(x, y) translate([x, y, -1]) { translate([-7, -7]) cube([14, 14, 20]); translate([-8.5, -8.5]) cube([17, 17, 3.5]); }
module voyant(x, y) translate([x, y, -1]) { cylinder(h = 20, d = 5.2); cylinder(h = 2.6, d = 6.2); }
module mot(x, y, t, c = 4) translate([x, y, 3.4]) linear_extrude(2) text(t, size = c, halign = "center", valign = "center", font = "DejaVu Sans:style=Bold");
module fond() linear_extrude(4) offset(3) offset(-3) square(plaque);
actions = [for (i = [0:2]) [48, 146 - 54 * i]];                                            // 1 en haut, 3 en bas
communes = [for (i = [0:3]) [88, 146 - 38 * i]];
partagees = [for (r = [0:2], c = [0:1]) [46 + 38 * c, 136 - 46 * r]];
module plaque_action() difference() { fond(); vis();
  for (i = [0:2]) { translate([actions[i][0], actions[i][1], -1]) cylinder(h = 20, d = 30.2); voyant(48, actions[i][1] + 23); mot(20, actions[i][1], str(i + 1), 11); }
  for (i = [0:3]) { mx(88, communes[i][1]); voyant(88, communes[i][1] + 13.5); mot(88, communes[i][1] - 13, ["Appui 1", "Appui 2", "Pause", "Valider"][i]); } }
module plaque_machine() difference() { fond(); vis();
  for (i = [0:5]) { q = partagees[i]; mx(q[0], q[1]); voyant(q[0], q[1] + 13.5); mot(q[0], q[1] - 13.5, ["Assaut", "Éclair", "Fracas", "Garde", "Capacité", "Renfort"][i]); } }
if (piece == "action") plaque_action(); else plaque_machine();
