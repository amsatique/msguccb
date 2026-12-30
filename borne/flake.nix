{
  description = "Borne maison pour Ligne de Rupture : suivi des cartes, planches, pièces 3D";
  inputs.nixpkgs.url = "nixpkgs";
  outputs = { nixpkgs, ... }: let p = nixpkgs.legacyPackages.x86_64-linux; in {
    devShells.x86_64-linux.default = p.mkShell { packages = [ (p.python3.withPackages (q: [ q.opencv4 q.numpy q.websockets q.pyserial q.reportlab q.pillow ])) p.openscad-unstable ]; };
  };
}
