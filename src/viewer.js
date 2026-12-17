import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export class TrayViewer {
  constructor(container) {
    this.container = container;
    this.currentMesh = null;
    this.gridHelper = null;
    this.dimensionGroup = null;
    this.showDimensions = true;
    this.hasInitialCameraFit = false;
    this.lastModelRadius = 80;
    this.lastDimsArgs = null;

    this._init();
  }

  _init() {
    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 600;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xeef1f5);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 2000);
    this.camera.up.set(0, 1, 0);
    this.camera.position.set(120, 90, 120);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;

    // Balanced studio lighting for Three.js r155+ physically-based light scale
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xd8e0ea, 1.85);
    hemiLight.position.set(0, 200, 0);
    this.scene.add(hemiLight);

    this.dirLight1 = new THREE.DirectionalLight(0xffffff, 1.55);
    this.dirLight1.position.set(100, 160, 80);
    this.dirLight1.castShadow = true;
    this.dirLight1.shadow.bias = -0.001;
    this.dirLight1.shadow.mapSize.width = 2048;
    this.dirLight1.shadow.mapSize.height = 2048;
    this.scene.add(this.dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xeef5ff, 0.85);
    dirLight2.position.set(-100, 70, -80);
    this.scene.add(dirLight2);

    const dirLightBottom = new THREE.DirectionalLight(0xffffff, 1.0);
    dirLightBottom.position.set(-60, -140, -60);
    this.scene.add(dirLightBottom);

    const animate = () => {
      requestAnimationFrame(animate);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    animate();

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(this.container);
    }
    requestAnimationFrame(() => this.resize());
  }

  resize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, true);
  }

  setModelColor(hex) {
    if (this.currentMesh && this.currentMesh.material) {
      this.currentMesh.material.color.set(hex);
    }
  }

  setShowDimensions(visible) {
    this.showDimensions = visible;
    if (this.dimensionGroup) {
      this.dimensionGroup.visible = visible;
    }
  }

  resetCameraFit() {
    this.hasInitialCameraFit = false;
  }

  setCameraView(preset) {
    const d = Math.max(this.lastModelRadius * 1.65, 60);
    if (preset === 'iso') {
      this.camera.position.set(d, d * 0.75, d);
    } else if (preset === 'top') {
      this.camera.position.set(0, d * 1.45, 0.01);
    } else if (preset === 'front') {
      this.camera.position.set(0, d * 0.25, d * 1.45);
    } else if (preset === 'bottom') {
      this.camera.position.set(0, -d * 1.3, d * 0.35);
    }
    this.controls.target.set(0, 0, 0);
    this.camera.lookAt(0, 0, 0);
    this.controls.update();
  }

  updateMesh({ vertices, normals, triangles, colorHex, modelType, dims, pocketPrefix }) {
    if (this.currentMesh) {
      this.scene.remove(this.currentMesh);
      this.currentMesh.geometry.dispose();
      this.currentMesh.material.dispose();
      this.currentMesh = null;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    if (normals && normals.length === vertices.length) {
      geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    } else {
      geometry.computeVertexNormals();
    }
    geometry.setIndex(new THREE.BufferAttribute(triangles, 1));

    // Convert CAD Z-up to Three.js Y-up
    geometry.rotateX(-Math.PI / 2);
    geometry.computeBoundingBox();

    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      roughness: 0.55,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geometry, material);
    const bbox = geometry.boundingBox;
    const center = new THREE.Vector3();
    bbox.getCenter(center);
    mesh.position.set(-center.x, -bbox.min.y, -center.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    this.scene.add(mesh);
    this.currentMesh = mesh;

    const sizeX = bbox.max.x - bbox.min.x;
    const sizeY = bbox.max.y - bbox.min.y;
    const sizeZ = bbox.max.z - bbox.min.z;
    const maxDim = Math.max(sizeX, sizeY, sizeZ);
    this.lastModelRadius = maxDim;

    const s = Math.max(maxDim * 0.75, 60);
    this.dirLight1.shadow.camera.left = -s;
    this.dirLight1.shadow.camera.right = s;
    this.dirLight1.shadow.camera.top = s;
    this.dirLight1.shadow.camera.bottom = -s;
    this.dirLight1.shadow.camera.near = 10;
    this.dirLight1.shadow.camera.far = 600;
    this.dirLight1.shadow.camera.updateProjectionMatrix();

    if (!this.hasInitialCameraFit) {
      this.setCameraView('iso');
      this.hasInitialCameraFit = true;
    }

    if (this.gridHelper) {
      this.scene.remove(this.gridHelper);
      this.gridHelper.geometry.dispose();
      this.gridHelper.material.dispose();
    }
    const gridLen = Math.max(Math.max(sizeX, sizeZ) * 2, 100);
    this.gridHelper = new THREE.GridHelper(gridLen, 20, 0x94a3b8, 0xd8dfe8);
    this.gridHelper.position.y = -0.2;
    this.scene.add(this.gridHelper);

    this.lastDimsArgs = { sizeX, sizeZ, sizeY, modelType, dims, pocketPrefix };
    this._rebuildDimensions();
  }

  refreshDimensionLabels(pocketPrefix) {
    if (!this.lastDimsArgs) return;
    this.lastDimsArgs.pocketPrefix = pocketPrefix;
    this._rebuildDimensions();
  }

  _disposeDimensionGroup(group) {
    if (!group) return;
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (obj.material.map) obj.material.map.dispose();
        obj.material.dispose();
      }
    });
  }

  _createFlatLabel(text, colorHex, worldW, worldH, withPill = false) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);

    if (withPill) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 4;
      const rx = 18, ry = 16, rw = c.width - 36, rh = c.height - 32, rad = 18;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(rx, ry, rw, rh, rad);
      else ctx.rect(rx, ry, rw, rh);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = colorHex;
    ctx.font = 'bold 52px "Inter", "Segoe UI", "Yu Gothic UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 72);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return new THREE.Mesh(
      new THREE.PlaneGeometry(worldW, worldH),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false })
    );
  }

  _rebuildDimensions() {
    if (this.dimensionGroup) {
      this.scene.remove(this.dimensionGroup);
      this._disposeDimensionGroup(this.dimensionGroup);
      this.dimensionGroup = null;
    }
    if (!this.lastDimsArgs) return;

    const { sizeX, sizeZ, sizeY, modelType, dims, pocketPrefix } = this.lastDimsArgs;
    const group = new THREE.Group();
    const fmt = (v) => v.toFixed(1);
    const maxHoriz = Math.max(sizeX, sizeZ, 40);
    const pad = Math.max(maxHoriz * 0.09, 8);
    const tick = Math.max(maxHoriz * 0.04, 3.5);
    const lblW = Math.max(maxHoriz * 0.34, 28);
    const lblH = lblW * 0.25;
    const groundY = 0.08;

    const halfX = sizeX / 2;
    const halfZ = sizeZ / 2;

    const addLine = (pts, hex, opacity = 0.85) => {
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity })
      );
      group.add(line);
    };

    const addTick = (centre, dir, hex, len = tick) => {
      addLine(
        [
          centre.clone().addScaledVector(dir, -len * 0.5),
          centre.clone().addScaledVector(dir, len * 0.5),
        ],
        hex
      );
    };

    // 1. X outer (front +Z)
    {
      const hex = 0xdc2626;
      const zPos = halfZ + pad;
      addLine([new THREE.Vector3(-halfX, groundY, zPos), new THREE.Vector3(halfX, groundY, zPos)], hex);
      addTick(new THREE.Vector3(-halfX, groundY, zPos), new THREE.Vector3(0, 0, 1), hex);
      addTick(new THREE.Vector3(halfX, groundY, zPos), new THREE.Vector3(0, 0, 1), hex);
      addLine([new THREE.Vector3(-halfX, groundY, halfZ + 1.2), new THREE.Vector3(-halfX, groundY, zPos)], hex, 0.35);
      addLine([new THREE.Vector3(halfX, groundY, halfZ + 1.2), new THREE.Vector3(halfX, groundY, zPos)], hex, 0.35);

      const lbl = this._createFlatLabel(`X: ${fmt(sizeX)} mm`, '#dc2626', lblW, lblH);
      lbl.rotation.x = -Math.PI / 2;
      lbl.position.set(0, groundY + 0.05, zPos + lblH * 0.65);
      group.add(lbl);
    }

    // 2. Y outer (right +X)
    {
      const hex = 0x15803d;
      const xPos = halfX + pad;
      addLine([new THREE.Vector3(xPos, groundY, -halfZ), new THREE.Vector3(xPos, groundY, halfZ)], hex);
      addTick(new THREE.Vector3(xPos, groundY, -halfZ), new THREE.Vector3(1, 0, 0), hex);
      addTick(new THREE.Vector3(xPos, groundY, halfZ), new THREE.Vector3(1, 0, 0), hex);
      addLine([new THREE.Vector3(halfX + 1.2, groundY, -halfZ), new THREE.Vector3(xPos, groundY, -halfZ)], hex, 0.35);
      addLine([new THREE.Vector3(halfX + 1.2, groundY, halfZ), new THREE.Vector3(xPos, groundY, halfZ)], hex, 0.35);

      const lbl = this._createFlatLabel(`Y: ${fmt(sizeZ)} mm`, '#15803d', lblW, lblH);
      lbl.rotation.x = -Math.PI / 2;
      lbl.rotation.z = Math.PI / 2;
      lbl.position.set(xPos + lblH * 0.65, groundY + 0.05, 0);
      group.add(lbl);
    }

    // 3. Z outer (left -X, completely outside model)
    {
      const hex = 0x2563eb;
      const xPos = -halfX - pad * 0.9;
      const zPos = halfZ;
      const zTick = Math.max(maxHoriz * 0.03, 2.5);
      addLine([new THREE.Vector3(xPos, 0, zPos), new THREE.Vector3(xPos, sizeY, zPos)], hex);
      addTick(new THREE.Vector3(xPos, 0, zPos), new THREE.Vector3(1, 0, 0), hex, zTick);
      addTick(new THREE.Vector3(xPos, sizeY, zPos), new THREE.Vector3(1, 0, 0), hex, zTick);
      addLine([new THREE.Vector3(-halfX - 1.0, 0, zPos), new THREE.Vector3(xPos, 0, zPos)], hex, 0.35);
      addLine([new THREE.Vector3(-halfX - 1.0, sizeY, zPos), new THREE.Vector3(xPos, sizeY, zPos)], hex, 0.35);

      const zLblW = Math.max(maxHoriz * 0.28, 24);
      const zLblH = zLblW * 0.25;
      const zLbl = this._createFlatLabel(`Z: ${fmt(sizeY)} mm`, '#2563eb', zLblW, zLblH);
      zLbl.rotation.x = -Math.PI / 2;
      zLbl.position.set(xPos - zLblW * 0.56, groundY + 0.05, zPos);
      group.add(zLbl);
    }

    // 4. Pocket inner size (tray mode only — pulled cleanly outside the back -Z edge)
    if (modelType === 'box' && dims) {
      const pitchX = dims.pocketW + dims.divWallTh;
      const pitchZ = dims.pocketH + dims.divWallTh;
      const px = ((dims.gridX - 1) * pitchX) / 2;
      const pz = -((dims.gridY - 1) * pitchZ) / 2;
      const topY = sizeY + 0.18;

      const hex = 0x7c3aed;
      const pTick = Math.min(dims.pocketW, dims.pocketH) * 0.14;

      addLine([new THREE.Vector3(px - dims.pocketW / 2, topY, pz), new THREE.Vector3(px + dims.pocketW / 2, topY, pz)], hex, 0.9);
      addTick(new THREE.Vector3(px - dims.pocketW / 2, topY, pz), new THREE.Vector3(0, 0, 1), hex, pTick);
      addTick(new THREE.Vector3(px + dims.pocketW / 2, topY, pz), new THREE.Vector3(0, 0, 1), hex, pTick);

      addLine([new THREE.Vector3(px, topY, pz - dims.pocketH / 2), new THREE.Vector3(px, topY, pz + dims.pocketH / 2)], hex, 0.9);
      addTick(new THREE.Vector3(px, topY, pz - dims.pocketH / 2), new THREE.Vector3(1, 0, 0), hex, pTick);
      addTick(new THREE.Vector3(px, topY, pz + dims.pocketH / 2), new THREE.Vector3(1, 0, 0), hex, pTick);

      const outZ = -halfZ - pad;
      addLine([new THREE.Vector3(px, topY, pz - dims.pocketH / 2), new THREE.Vector3(px, groundY, outZ)], hex, 0.6);

      const pLblW = Math.max(maxHoriz * 0.42, 36);
      const pLblH = pLblW * 0.24;
      const pLbl = this._createFlatLabel(
        `${pocketPrefix}: ${fmt(dims.pocketW)} × ${fmt(dims.pocketH)} mm`,
        '#6d28d9',
        pLblW,
        pLblH,
        true
      );
      pLbl.rotation.x = -Math.PI / 2;
      pLbl.position.set(px, groundY + 0.05, outZ - pLblH * 0.65);
      group.add(pLbl);
    }

    group.visible = this.showDimensions;
    this.dimensionGroup = group;
    this.scene.add(group);
  }
}
