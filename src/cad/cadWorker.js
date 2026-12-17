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
      const shape = buildModelByType(modelType, params);
      try {
        const blob =
          ext === 'stl'
            ? shape.blobSTL({ binary: true, tolerance: 0.05, angularTolerance: 0.1 })
            : shape.blobSTEP();
        const buffer = await blob.arrayBuffer();
        const filename = makeFilename(modelType, params, ext);
        self.postMessage({ id, ok: true, buffer, filename }, [buffer]);
      } finally {
        shape.delete();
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
        const shape = buildModelByType(t, params);
        try {
          const blob =
            ext === 'stl'
              ? shape.blobSTL({ binary: true, tolerance: 0.05, angularTolerance: 0.1 })
              : shape.blobSTEP();
          const buffer = await blob.arrayBuffer();
          files.push({ filename: makeFilename(t, params, ext), buffer });
          transfer.push(buffer);
        } finally {
          shape.delete();
        }
      }

      const suffix = `${d.gridX}x${d.gridY}_sample_${formatDim(d.sampleW)}x${formatDim(d.sampleH)}`;
      const zipName = `stacking_tray_set_${suffix}_${ext}.zip`;
      self.postMessage({ id, ok: true, files, zipName }, transfer);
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
