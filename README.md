# Stackable Tray Generator

A 100% client-side parametric CAD web app for generating dust-proof **stackable chip/sample trays**, **stackable lids**, and **slide-on C-clip retaining jigs** — exporting print-ready **STEP** and **STL** files directly in your browser using OpenCASCADE WASM (`replicad`).

**Live App:** https://mithril-3d.github.io/Stackable_Tray_Generator/

## Features
- **Dust-Proof Outer-Flange Stacking**: Upper skirt overlaps the lower tray rim for stable stacking and dust protection, with a single sharp corner as an orientation index mark.
- **Customizable Sample Grid**: Configure sample dimensions (X/Y), grid columns/rows, pocket clearance, pocket depth, tweezer finger notches, and V-scoop slopes.
- **Snap-Fit Lock**: Optional cantilever snap tabs with support-free 45° roof slits on the ±X walls.
- **C-Clip Retaining Jig & Through-Grooves**: Top and bottom through-grooves along the ±Y flange edges paired with a parametric slide-on C-clip generator (supports 2, 3, 4, 5+ stacked trays, optional top lid, and custom clip width).
- **Direct STEP & STL Export**: Export individual parts or a complete ZIP bundle (Tray + Lid + C-Clip) in STEP or STL format — 100% locally in your browser with zero file uploads.

## Development
```bash
npm install
npm run dev
npm run build
```
