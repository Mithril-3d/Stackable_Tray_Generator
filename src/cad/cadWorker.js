import initOpenCascade from 'replicad-opencascadejs';
import wasmUrl from 'replicad-opencascadejs/wasm?url';
import { setOC } from 'replicad';
import { buildModelByType, computeDimensions } from './trayCad.js';

let ocPromise = null;

function ensureOC() {
  if (!ocPromise) {
    ocPromise = initOpenCascade({
      locateFile: () => wasmUrl,
    }).then((OC) => {
      setOC(OC);
      return OC;
    });
  }
  return ocPromise;
}

function formatDim(v) {
  const n = Number(v);
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2)));
}

function makeFilename(modelType, params, ext) {
  const d = computeDimensions(params);
  const suffix = `${d.gridX}x${d.gridY}_sample_${formatDim(d.sampleW)}x${formatDim(d.sampleH)}`;
  if (modelType === 'lid') return `stacking_lid_${suffix}.${ext}`;
  if (modelType === 'clip') {
    const lidTag = d.clipIncludeLid ? '+lid' : '';
    return `stacking_clip_${suffix}_${d.clipStackCount}stack${lidTag}.${ext}`;
  }
  return `stacking_tray_${suffix}.${ext}`;
}

function orientForExport(shape, modelType) {
  if (modelType !== 'lid') return shape;
  // Flip lid upside down on export so the flat top sits on z=0 (support-free printing)
  let flipped = shape.rotate(180, [0, 0, 0], [1, 0, 0]);
  const zMin = flipped.boundingBox.bounds[0][2];
  if (Math.abs(zMin) > 1e-6) {
    flipped = flipped.translate([0, 0, -zMin]);
  }
  return flipped;
}

self.onmessage = async (event) => {
  const { id, action, modelType, params, format } = event.data;
  try {
    await ensureOC();

    if (action === 'init') {
      self.postMessage({ id, ok: true });
      return;
    }

    if (action === 'preview') {
      const t0 = performance.now();
      const shape = buildModelByType(modelType, params);
      try {
        const meshData = shape.mesh({ tolerance: 0.25, angularTolerance: 0.5 });
        const bb = shape.boundingBox;
        const vertices = new Float32Array(meshData.vertices);
        const normals = new Float32Array(meshData.normals);
        const triangles = new Uint32Array(meshData.triangles);
        const elapsedMs = Math.round(performance.now() - t0);

        self.postMessage(
          {
            id,
            ok: true,
            vertices,
            normals,
            triangles,
            bounds: bb.bounds,
            elapsedMs,
          },
          [vertices.buffer, normals.buffer, triangles.buffer]
        );
      } finally {
        shape.delete();
      }
      return;
    }

    if (action === 'export') {
      const ext = format === 'stl' ? 'stl' : 'step';
      const rawShape = buildModelByType(modelType, params);
      const shape = orientForExport(rawShape, modelType);
      try {
        const blob =
          ext === 'stl'
            ? shape.blobSTL({ binary: true, tolerance: 0.05, angularTolerance: 0.1 })
            : shape.blobSTEP();
        const buffer = await blob.arrayBuffer();
        const filename = makeFilename(modelType, params, ext);
        self.postMessage({ id, ok: true, buffer, filename }, [buffer]);
      } finally {
        if (shape !== rawShape) shape.delete();
        rawShape.delete();
      }
      return;
    }

    if (action === 'exportBundle') {
      const ext = format === 'stl' ? 'stl' : 'step';
      const d = computeDimensions(params);
      const types = d.clipGrooveEnabled ? ['box', 'lid', 'clip'] : ['box', 'lid'];
      const files = [];
      const transfer = [];

      for (const t of types) {
        const rawShape = buildModelByType(t, params);
        const shape = orientForExport(rawShape, t);
        try {
          const blob =
            ext === 'stl'
              ? shape.blobSTL({ binary: true, tolerance: 0.05, angularTolerance: 0.1 })
              : shape.blobSTEP();
          const buffer = await blob.arrayBuffer();
          files.push({ filename: makeFilename(t, params, ext), buffer });
          transfer.push(buffer);
        } finally {
          if (shape !== rawShape) shape.delete();
          rawShape.delete();
        }
      }

      const suffix = `${d.gridX}x${d.gridY}_sample_${formatDim(d.sampleW)}x${formatDim(d.sampleH)}`;
      const zipName = `stacking_tray_set_${suffix}_${ext}.zip`;
      self.postMessage({ id, ok: true, files, zipName }, transfer);
      return;
    }

    if (action === 'export3mf') {
      const d = computeDimensions(params);
      const types = d.clipGrooveEnabled ? ['box', 'lid', 'clip'] : ['box', 'lid'];
      const parts = [];
      const transfer = [];

      for (const t of types) {
        const rawShape = buildModelByType(t, params);
        const shape = orientForExport(rawShape, t);
        try {
          const meshData = shape.mesh({ tolerance: 0.05, angularTolerance: 0.1 });
          const vertices = new Float32Array(meshData.vertices);
          const triangles = new Uint32Array(meshData.triangles);
          const bb = shape.boundingBox.bounds;
          parts.push({ type: t, vertices, triangles, bounds: bb });
          transfer.push(vertices.buffer, triangles.buffer);
        } finally {
          if (shape !== rawShape) shape.delete();
          rawShape.delete();
        }
      }

      const suffix = `${d.gridX}x${d.gridY}_sample_${formatDim(d.sampleW)}x${formatDim(d.sampleH)}`;
      const filename = `stackable_tray_set_${suffix}.3mf`;
      self.postMessage({ id, ok: true, parts, filename }, transfer);
      return;
    }

    throw new Error(`Unknown worker action: ${action}`);
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
