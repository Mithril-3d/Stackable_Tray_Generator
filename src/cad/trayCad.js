import {
  draw,
  drawCircle,
  drawRectangle,
  makeBox,
  makeCompound,
} from 'replicad';

/**
 * Pure math helper shared between UI summary, SVG diagram, and CAD builder.
 */
export function computeDimensions(raw = {}) {
  const gridX = Math.max(1, Math.min(20, Math.round(Number(raw.grid_x) || 3)));
  const gridY = Math.max(1, Math.min(20, Math.round(Number(raw.grid_y) || 3)));
  const sampleW = Math.max(2, Number(raw.sample_w) || 26.0);
  const sampleH = Math.max(2, Number(raw.sample_h) || 26.0);
  const clearance = Math.max(0, Number(raw.clearance ?? 0.8));
  const pocketDepth = Math.max(0.5, Number(raw.pocket_depth ?? 2.0));
  const notchW = Math.max(0, Number(raw.notch_w ?? 8.0));
  const slopeDepth = Math.max(0, Number(raw.slope_depth ?? 0.4));
  const stepH = Math.max(0, Number(raw.step_h ?? 2.0));
  const stackGap = Math.max(0, Number(raw.stack_gap ?? 0.6));
  const floorTh = Math.max(0.2, Number(raw.floor_th ?? 1.6));
  const rawMarginH = Math.max(0, Number(raw.margin_h ?? 0.0));
  const stepW = Math.max(0.5, Number(raw.step_w ?? 4.0));
  const divWallTh = 1.2;
  const stackClearance = 0.2;

  const minMargin = stepH + stackGap - pocketDepth - floorTh;
  const marginH = Math.max(rawMarginH, minMargin);
  const marginClamped = rawMarginH < minMargin;

  const totalH = stepH + floorTh + marginH + pocketDepth;
  const topStepH = stepH + stackGap;
  const bodyH = totalH - topStepH;

  const minWallTh = (stepW + stackClearance) + divWallTh;
  const wallTh = Math.max(1.6, minWallTh);

  const pocketW = sampleW + clearance;
  const pocketH = sampleH + clearance;

  const totalW = gridX * pocketW + (gridX - 1) * divWallTh + 2 * wallTh;
  const totalL = gridY * pocketH + (gridY - 1) * divWallTh + 2 * wallTh;

  // Lid heights
  const minCollar = 1.0;
  const lidBodyH = Math.max(stepH + minCollar, stepH + floorTh - topStepH);
  const lidTotalH = lidBodyH + topStepH;

  // Snap-fit params
  const snapEnabled = Boolean(raw.snap_enabled ?? true);
  const snapHookH = Math.max(0.05, Number(raw.snap_hook_h ?? 0.35));
  const snapGrooveH = Math.max(0.05, Number(raw.snap_groove_h ?? 0.5));
  const snapTabW = Math.max(1.5, Number(raw.snap_tab_w ?? 4.0));
  const snapBeamLen = Math.max(2.0, Number(raw.snap_beam_len ?? 6.0));
  const snapSlitW = Math.max(0.2, Number(raw.snap_slit_w ?? 0.8));
  const snapSpacing = Math.max(10.0, Number(raw.snap_spacing ?? 45.0));

  // Clip groove & C-clip params
  const clipGrooveEnabled = Boolean(raw.clip_groove_enabled ?? true);
  const clipGrooveW = Math.max(0.4, Number(raw.clip_groove_w ?? 1.4));
  const clipGrooveD = Math.max(0.2, Number(raw.clip_groove_d ?? 0.4));
  const clipStackCount = Math.max(1, Math.min(20, Math.round(Number(raw.clip_stack_count) || 2)));
  const clipIncludeLid = Boolean(raw.clip_include_lid ?? false);
  const clipLengthInput = Number(raw.clip_length ?? 20.0);
  const clipWallTh = Math.max(1.2, Number(raw.clip_wall_th ?? 2.0));
  const clipClearance = Math.max(0.05, Number(raw.clip_clearance ?? 0.2));

  const actualClipLen = Math.max(4.0, clipLengthInput > 0 ? clipLengthInput : 20.0);
  const stackPitch = bodyH + stackGap;
  const clipSpanH = clipIncludeLid
    ? clipStackCount * stackPitch + lidBodyH
    : (clipStackCount - 1) * stackPitch + bodyH;
  const clipInnerH = clipSpanH + clipClearance;
  const clipTotalH = clipInnerH + 2.0 * clipWallTh;

  return {
    gridX, gridY, sampleW, sampleH, clearance, pocketDepth, notchW, slopeDepth,
    stepH, stackGap, floorTh, marginH, marginClamped, stepW, divWallTh,
    stackClearance, wallTh, pocketW, pocketH, totalW, totalL,
    totalH, topStepH, bodyH, lidBodyH, lidTotalH,
    snapEnabled, snapHookH, snapGrooveH, snapTabW, snapBeamLen, snapSlitW, snapSpacing,
    clipGrooveEnabled, clipGrooveW, clipGrooveD,
    clipStackCount, clipIncludeLid, clipLengthInput, actualClipLen,
    clipWallTh, clipClearance, clipSpanH, clipInnerH, clipTotalH,
  };
}

/**
 * Draw a centered rectangle with 3 filleted corners (top-left (-X, +Y) stays sharp
 * as an orientation index mark, matching the CadQuery version).
 */
function extrudeThreeCornerRoundedRect(w, l, rad, height) {
  const hw = w / 2;
  const hl = l / 2;
  const r = Math.min(Math.max(0.1, rad), hw - 0.1, hl - 0.1);

  const drawing = draw([-hw, hl])
    .lineTo([-hw, -hl + r])
    .tangentArcTo([-hw + r, -hl])
    .lineTo([hw - r, -hl])
    .tangentArcTo([hw, -hl + r])
    .lineTo([hw, hl - r])
    .tangentArcTo([hw - r, hl])
    .close();

  return drawing.sketchOnPlane('XY').extrude(height);
}

/**
 * Compute snap-tab Y positions along the left/right (±X) walls.
 */
function computeSnapTabYPositions(totalL, outerRad, tabWidth, spacingVal, beamLen) {
  const safetyMargin = outerRad + beamLen + tabWidth / 2 + 2.0;
  const usableY = totalL - 2 * safetyMargin;
  if (usableY <= 0) return [0.0];
  const nY = Math.max(1, Math.round(usableY / spacingVal) + 1);
  if (nY === 1) return [0.0];
  const spacing = usableY / (nY - 1);
  const res = [];
  for (let i = 0; i < nY; i++) {
    res.push(-usableY / 2 + spacing * i);
  }
  return res;
}

function makeCenteredBox(dx, dy, dz, cx = 0, cy = 0, cz = 0) {
  return makeBox(
    [cx - dx / 2, cy - dy / 2, cz - dz / 2],
    [cx + dx / 2, cy + dy / 2, cz + dz / 2]
  );
}

/**
 * Cut snap slits + add snap tabs on bottom skirt (±X walls).
 */
function applyBottomSnapFeatures(shape, d, bodyH) {
  if (!d.snapEnabled || d.stepH < 0.5) return shape;

  const outerRad = 4.0;
  const tabW = d.snapTabW;
  const tabH = Math.min(0.8, Math.max(0.3, d.stepH - 0.2));
  const overlap = 0.15;
  const xInner = d.totalW / 2 - d.stepW;
  const yInner = d.totalL / 2 - d.stepW;
  const yPositions = computeSnapTabYPositions(d.totalL, outerRad, tabW, d.snapSpacing, d.snapBeamLen);

  // 1. Cantilever slits (45° roof to print without support)
  const slitH = Math.min(d.snapBeamLen, d.stepH);
  if (d.snapSlitW > 0.1 && slitH > 0.1) {
    const availAbove = Math.max(0.0, bodyH - d.stepH - 0.4);
    const roofH = Math.min(d.snapSlitW / 2.0, availAbove);
    const slitDepth = d.stepW + 0.2;
    const hw = d.snapSlitW / 2.0;
    const xPosRight = xInner + slitDepth / 2.0;
    const yOff = tabW / 2 + d.snapSlitW / 2;

    const slitSolids = [];
    for (const y of yPositions) {
      if (Math.abs(y + yOff) < yInner - 1.0 && Math.abs(y - yOff) < yInner - 1.0) {
        for (const sx of [1, -1]) {
          for (const sy of [1, -1]) {
            const cx = sx * xPosRight;
            const cy = y + sy * yOff;
            if (roofH > 0.05) {
              const s = draw([cy - hw, 0])
                .lineTo([cy + hw, 0])
                .lineTo([cy + hw, slitH])
                .lineTo([cy, slitH + roofH])
                .lineTo([cy - hw, slitH])
                .close()
                .sketchOnPlane('YZ', cx - slitDepth / 2.0)
                .extrude(slitDepth);
              slitSolids.push(s);
            } else {
              slitSolids.push(makeCenteredBox(slitDepth, d.snapSlitW, slitH, cx, cy, slitH / 2));
            }
          }
        }
      }
    }
    if (slitSolids.length > 0) {
      shape = shape.cut(makeCompound(slitSolids));
    }
  }

  // 2. Snap tabs on inner skirt wall
  const tabSolids = [];
  const xTabPos = xInner - d.snapHookH / 2 + overlap / 2;
  for (const y of yPositions) {
    tabSolids.push(makeCenteredBox(d.snapHookH + overlap, tabW, tabH, xTabPos, y, tabH / 2));
    tabSolids.push(makeCenteredBox(d.snapHookH + overlap, tabW, tabH, -xTabPos, y, tabH / 2));
  }
  for (const t of tabSolids) {
    shape = shape.fuse(t);
  }
  return shape;
}

/**
 * Cut snap receiver grooves on the top core (±X walls).
 */
function applyTopSnapGrooves(shape, d, totalH) {
  if (!d.snapEnabled || d.stepH < 0.5) return shape;

  const outerRad = 4.0;
  const tabW = d.snapTabW;
  const tabH = Math.min(0.8, Math.max(0.3, d.stepH - 0.2));
  const grooveDepth = d.snapGrooveH;
  const grooveHeight = tabH + 0.2;
  const grooveWidth = tabW + 0.4;
  const grooveZCenter = totalH - d.stepH + tabH / 2;

  const wCore = d.totalW - 2 * d.stepW - 2 * d.stackClearance;
  const xCore = wCore / 2;
  const yPositions = computeSnapTabYPositions(d.totalL, outerRad, tabW, d.snapSpacing, d.snapBeamLen);

  const zBot = grooveZCenter - grooveHeight / 2.0;
  const zTopIn = grooveZCenter + grooveHeight / 2.0;
  const zTopOut = Math.min(totalH - 0.15, zTopIn + grooveDepth * 1.15);
  const xIn = xCore - grooveDepth;
  const xOut = xCore + 0.1;

  const grooves = [];
  for (const y of yPositions) {
    // +X wall (support-free ~40-deg top taper)
    grooves.push(
      draw([xOut, zBot])
        .lineTo([xIn, zBot])
        .lineTo([xIn, zTopIn])
        .lineTo([xCore, zTopOut])
        .lineTo([xOut, zTopOut])
        .close()
        .sketchOnPlane('XZ', -y - grooveWidth / 2.0)
        .extrude(grooveWidth)
    );
    // -X wall (support-free ~40-deg top taper)
    grooves.push(
      draw([-xOut, zBot])
        .lineTo([-xIn, zBot])
        .lineTo([-xIn, zTopIn])
        .lineTo([-xCore, zTopOut])
        .lineTo([-xOut, zTopOut])
        .close()
        .sketchOnPlane('XZ', -y - grooveWidth / 2.0)
        .extrude(grooveWidth)
    );
  }
  if (grooves.length > 0) {
    shape = shape.cut(makeCompound(grooves));
  }
  return shape;
}

/**
 * Cut support-free trapezoidal V-grooves on top (z=bodyH) and bottom (z=0)
 * along the ±Y flange edges (the two edges without snap tabs) for the C-clip retaining jig.
 */
function applyClipGrooves(shape, d, bodyH) {
  if (!d.clipGrooveEnabled) return shape;
  if (d.clipGrooveW <= 0.05 || d.clipGrooveD <= 0.05 || d.stepW <= 0.4 || bodyH <= 0.6) return shape;

  const gw = Math.min(d.clipGrooveW, Math.max(0.4, d.stepW * 0.55));
  const gd = Math.min(d.clipGrooveD, Math.max(0.2, bodyH * 0.35));
  const gwTip = Math.max(0.35, Math.min(gw - 0.2, gw - 2.0 * gd * 0.9));
  const yCenter = d.totalL / 2.0 - d.stepW / 2.0;
  const cutLen = d.totalW + 4.0;
  const hwOpen = gw / 2.0;
  const hwTip = gwTip / 2.0;

  const cuts = [];
  for (const yc of [yCenter, -yCenter]) {
    // Top trapezoidal V-groove (z = bodyH downward)
    const topCut = draw([yc - hwOpen, bodyH + 0.2])
      .lineTo([yc + hwOpen, bodyH + 0.2])
      .lineTo([yc + hwOpen, bodyH])
      .lineTo([yc + hwTip, bodyH - gd])
      .lineTo([yc - hwTip, bodyH - gd])
      .lineTo([yc - hwOpen, bodyH])
      .close()
      .sketchOnPlane('YZ', -cutLen / 2.0)
      .extrude(cutLen);
    cuts.push(topCut);

    // Bottom trapezoidal V-groove (z = 0 upward, support-free overhang)
    const botCut = draw([yc - hwOpen, -0.2])
      .lineTo([yc + hwOpen, -0.2])
      .lineTo([yc + hwOpen, 0.0])
      .lineTo([yc + hwTip, gd])
      .lineTo([yc - hwTip, gd])
      .lineTo([yc - hwOpen, 0.0])
      .close()
      .sketchOnPlane('YZ', -cutLen / 2.0)
      .extrude(cutLen);
    cuts.push(botCut);
  }
  return shape.cut(makeCompound(cuts));
}

/**
 * Build the Stacking Tray body.
 */
export function buildTray(rawParams) {
  const d = computeDimensions(rawParams);
  const outerRad = 4.0;

  // 1. Core + outer flange shell
  const wCore = d.totalW - 2 * d.stepW - 2 * d.stackClearance;
  const lCore = d.totalL - 2 * d.stepW - 2 * d.stackClearance;
  const coreRad = Math.max(0.5, outerRad - d.stepW - d.stackClearance);

  const bCore = extrudeThreeCornerRoundedRect(wCore, lCore, coreRad, d.totalH);
  const bOuter = extrudeThreeCornerRoundedRect(d.totalW, d.totalL, outerRad, d.bodyH);
  let r = bCore.fuse(bOuter);

  // 2. Bottom skirt pocket
  if (d.stepH > 0.05) {
    const hInnerW = d.totalW - 2 * d.stepW;
    const hInnerL = d.totalL - 2 * d.stepW;
    const hInnerRad = Math.max(0.5, outerRad - d.stepW);
    const bottomPocket = extrudeThreeCornerRoundedRect(hInnerW, hInnerL, hInnerRad, d.stepH + 0.1)
      .translate([0, 0, -0.1]);
    r = r.cut(bottomPocket);
  }

  // 2b. Bottom snap tabs & slits
  r = applyBottomSnapFeatures(r, d, d.bodyH);

  // 3. Pockets
  const pitchX = d.pocketW + d.divWallTh;
  const pitchY = d.pocketH + d.divWallTh;
  const halfW = ((d.gridX - 1) * pitchX) / 2;
  const halfL = ((d.gridY - 1) * pitchY) / 2;
  const floorH = d.totalH - d.pocketDepth;

  const ptsX = [];
  for (let ix = 0; ix < d.gridX; ix++) ptsX.push(ix * pitchX - halfW);
  const ptsY = [];
  for (let iy = 0; iy < d.gridY; iy++) ptsY.push(iy * pitchY - halfL);

  const pockets = [];
  for (const px of ptsX) {
    for (const py of ptsY) {
      pockets.push(
        makeCenteredBox(d.pocketW, d.pocketH, d.pocketDepth + 1.0, px, py, floorH + (d.pocketDepth + 1.0) / 2)
      );
    }
  }
  r = r.cut(makeCompound(pockets));

  // 4. Tweezer notches & V-scoop slopes
  if (d.notchW > 0.05) {
    const notchR = d.notchW / 2;
    const notchPtsX = [];
    const notchPtsY = [];

    if (d.gridX > 1) {
      for (let i = 0; i < ptsX.length - 1; i++) {
        const xm = (ptsX[i] + ptsX[i + 1]) / 2;
        for (const y of ptsY) notchPtsX.push([xm, y]);
      }
    }
    if (d.gridY > 1) {
      for (let j = 0; j < ptsY.length - 1; j++) {
        const ym = (ptsY[j] + ptsY[j + 1]) / 2;
        for (const x of ptsX) notchPtsY.push([x, ym]);
      }
    }

    const allNotches = [];
    for (const [nx, ny] of [...notchPtsX, ...notchPtsY]) {
      allNotches.push(
        drawCircle(notchR)
          .translate([nx, ny])
          .sketchOnPlane('XY', floorH)
          .extrude(d.pocketDepth + 1.0)
      );
    }
    if (allNotches.length > 0) {
      r = r.cut(makeCompound(allNotches));
    }

    if (d.slopeDepth > 0.02) {
      const sw = d.notchW / 2;
      const slopes = [];
      for (const [nx, ny] of notchPtsX) {
        const s = draw([nx - sw, floorH])
          .lineTo([nx, floorH - d.slopeDepth])
          .lineTo([nx + sw, floorH])
          .close()
          .sketchOnPlane('XZ', -ny - d.notchW / 2)
          .extrude(d.notchW);
        slopes.push(s);
      }
      for (const [nx, ny] of notchPtsY) {
        const s = draw([ny - sw, floorH])
          .lineTo([ny, floorH - d.slopeDepth])
          .lineTo([ny + sw, floorH])
          .close()
          .sketchOnPlane('YZ', nx - d.notchW / 2)
          .extrude(d.notchW);
        slopes.push(s);
      }
      if (slopes.length > 0) {
        r = r.cut(makeCompound(slopes));
      }
    }
  }

  // 5. Top snap receiver grooves
  r = applyTopSnapGrooves(r, d, d.totalH);

  // 6. Through-grooves for C-clip jig
  r = applyClipGrooves(r, d, d.bodyH);

  return r;
}

/**
 * Build the Stackable Lid.
 */
export function buildLid(rawParams) {
  const d = computeDimensions(rawParams);
  const outerRad = 4.0;

  const wCore = d.totalW - 2 * d.stepW - 2 * d.stackClearance;
  const lCore = d.totalL - 2 * d.stepW - 2 * d.stackClearance;
  const coreRad = Math.max(0.5, outerRad - d.stepW - d.stackClearance);

  const bCore = extrudeThreeCornerRoundedRect(wCore, lCore, coreRad, d.lidTotalH);
  const bOuter = extrudeThreeCornerRoundedRect(d.totalW, d.totalL, outerRad, d.lidBodyH);
  let r = bCore.fuse(bOuter);

  if (d.stepH > 0.05) {
    const hInnerW = d.totalW - 2 * d.stepW;
    const hInnerL = d.totalL - 2 * d.stepW;
    const hInnerRad = Math.max(0.5, outerRad - d.stepW);
    const bottomPocket = extrudeThreeCornerRoundedRect(hInnerW, hInnerL, hInnerRad, d.stepH + 0.1)
      .translate([0, 0, -0.1]);
    r = r.cut(bottomPocket);
  }

  r = applyBottomSnapFeatures(r, d, d.lidBodyH);
  r = applyTopSnapGrooves(r, d, d.lidTotalH);
  r = applyClipGrooves(r, d, d.lidBodyH);

  return r;
}

/**
 * Build the C-Clip Retaining Jig.
 */
export function buildClip(rawParams) {
  const d = computeDimensions(rawParams);
  const wall = d.clipWallTh;
  const clr = d.clipClearance;

  const gw = Math.min(d.clipGrooveW, Math.max(0.4, d.stepW * 0.55));
  const refBodyH = d.clipIncludeLid ? Math.min(d.bodyH, d.lidBodyH) : d.bodyH;
  const gd = Math.min(d.clipGrooveD, Math.max(0.2, refBodyH * 0.35));

  const ribW = Math.max(0.55, gw - 0.25);
  const ribH = Math.max(0.2, gd - 0.1);
  const ribTipW = Math.max(0.35, Math.min(ribW - 0.2, ribW - 2.0 * ribH * 0.9));

  const ribCenterY = wall + clr + d.stepW / 2.0;
  const ribY0 = ribCenterY - ribW / 2.0;
  const ribY1 = ribCenterY + ribW / 2.0;
  const ribTipY0 = ribCenterY - ribTipW / 2.0;
  const ribTipY1 = ribCenterY + ribTipW / 2.0;

  const maxReach = wall + clr + d.stepW - 0.15;
  let armTipY = Math.min(maxReach, ribY1 + 0.5);
  if (armTipY < ribY1 + 0.15) armTipY = ribY1 + 0.15;

  const innerZ0 = wall;
  const innerZ1 = wall + d.clipInnerH;
  const topZ = d.clipTotalH;

  // Draw C-profile on XY plane and extrude vertically along Z (support-free, max-strength print orientation)
  const rawPts = [
    [0.0, 0.0],
    [0.0, armTipY],
    [innerZ0, armTipY],
    [innerZ0, ribY1],
    [innerZ0 + ribH, ribTipY1],
    [innerZ0 + ribH, ribTipY0],
    [innerZ0, ribY0],
    [innerZ0, wall],
    [innerZ1, wall],
    [innerZ1, ribY0],
    [innerZ1 - ribH, ribTipY0],
    [innerZ1 - ribH, ribTipY1],
    [innerZ1, ribY1],
    [innerZ1, armTipY],
    [topZ, armTipY],
    [topZ, 0.0],
  ];

  // Center X and mirror Y so the C-opening faces -Y (Three.js +Z, toward the viewer)
  const pts = rawPts.map(([x, y]) => [x - topZ / 2.0, armTipY / 2.0 - y]);

  let pen = draw(pts[0]);
  for (let i = 1; i < pts.length; i++) {
    pen = pen.lineTo(pts[i]);
  }
  let r = pen
    .close()
    .sketchOnPlane('XY')
    .extrude(d.actualClipLen);

  // Subtle back-spine fillet along vertical Z edges
  try {
    const fRad = Math.min(0.8, wall * 0.4);
    r = r.fillet(fRad, (e) => e.inDirection('Z').inPlane('XZ', armTipY / 2.0));
  } catch {
    // keep crisp edges if fillet skipped
  }

  return r;
}

export function buildModelByType(modelType, params) {
  if (modelType === 'lid') return buildLid(params);
  if (modelType === 'clip') return buildClip(params);
  return buildTray(params);
}
