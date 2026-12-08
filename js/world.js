import * as THREE from 'three';
import { CONFIG } from '../config.js';

export class World {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.tileMeshes = [];
    this.waterMeshes = [];
    this.selectedMesh = null;
    this.sunLight = null;
  }

  build(grid) {
    this.grid = grid;
    this.scene.fog = new THREE.FogExp2(0xa0c8e0, 0.015); // ضباب خفيف بالخلفية
    this._lighting();
    this._ground(grid);
    this._water(grid);
    this._house(grid);
    this._decorations();
    this._tileOverlays(grid);
  }

  _lighting() {
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.5));
    
    // ضوء السماء
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
    hemiLight.position.set(0, 20, 0);
    this.scene.add(hemiLight);

    // ضوء الشمس مع ظلال
    this.sunLight = new THREE.DirectionalLight(0xfff4e0, 1.2);
    this.sunLight.position.set(15, 25, 15);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    const d = 15;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);
  }

  _ground(grid) {
    // أرضية خضراء واسعة
    const groundGeo = new THREE.PlaneGeometry(100, 100);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x4a7c2e, roughness: 0.8 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -0.1;
    ground.receiveShadow = true;
    this.group.add(ground);

    // مربعات الأرضية (التراب)
    for (let x = 0; x < grid.size; x++) {
      for (let z = 0; z < grid.size; z++) {
        const w = grid.tileToWorld(x, z);
        const g = new THREE.PlaneGeometry(0.95, 0.95);
        g.rotateX(-Math.PI / 2);
        const m = new THREE.MeshStandardMaterial({ color: 0x6b8e23, roughness: 0.9 });
        const mesh = new THREE.Mesh(g, m);
        mesh.position.set(w.x, 0.01, w.z);
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
    }
  }

  _water(grid) {
    const inner = (grid.size * CONFIG.TILE_SIZE) / 2;
    const border = CONFIG.WATER_BORDER;
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x1e90ff, roughness: 0.1, metalness: 0.5, transparent: true, opacity: 0.8 });

    const add = (cx, cz, w, d) => {
      const g = new THREE.BoxGeometry(w, 0.2, d);
      const mesh = new THREE.Mesh(g, waterMat);
      mesh.position.set(cx, -0.05, cz);
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.waterMeshes.push(mesh);
    };

    const totalW = inner * 2 + border * 2;
    const off = inner + border / 2;
    add(0, -off, totalW, border);
    add(0, off, totalW, border);
    add(off, 0, border, inner * 2);
    add(-off, 0, border, inner * 2);
  }

  _house(grid) {
    const hp = CONFIG.HOUSE_POS, hs = CONFIG.HOUSE_SIZE;
    const cx = (hp.x + hs / 2 - grid.size / 2) * CONFIG.TILE_SIZE;
    const cz = (hp.z + hs / 2 - grid.size / 2) * CONFIG.TILE_SIZE;
    
    const houseGroup = new THREE.Group();
    houseGroup.position.set(cx, 0, cz);

    // أساس البيت
    const base = new THREE.Mesh(new THREE.BoxGeometry(hs * 0.9, 0.2, hs * 0.9), new THREE.MeshStandardMaterial({ color: 0x555555 }));
    base.position.y = 0.1; base.castShadow = true; base.receiveShadow = true; houseGroup.add(base);

    // الجدران
    const walls = new THREE.Mesh(new THREE.BoxGeometry(hs * 0.8, 1.5, hs * 0.8), new THREE.MeshStandardMaterial({ color: 0xf5f5dc }));
    walls.position.y = 0.85; walls.castShadow = true; walls.receiveShadow = true; houseGroup.add(walls);

    // السقف المائل
    const roofGeo = new THREE.ConeGeometry(hs * 0.7, 1.2, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ color: 0x8b0000 }));
    roof.position.y = 2.2; roof.castShadow = true; houseGroup.add(roof);

    // الباب والنوافذ
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.8, 0.1), new THREE.MeshStandardMaterial({ color: 0x4a2e15 }));
    door.position.set(0, 0.5, hs * 0.4 + 0.05); houseGroup.add(door);

    this.group.add(houseGroup);
  }

  _decorations() {
    // أشجار عشوائية حول المزرعة
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x2e8b57 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033 });

    for (let i = 0; i < 25; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 8 + Math.random() * 10;
      const treeGroup = new THREE.Group();
      treeGroup.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 1), trunkMat);
      trunk.position.y = 0.5; trunk.castShadow = true; treeGroup.add(trunk);

      const leaves = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.5, 8), treeMat);
      leaves.position.y = 1.5; leaves.castShadow = true; treeGroup.add(leaves);

      this.group.add(treeGroup);
    }
  }

  _tileOverlays(grid) {
    for (let x = 0; x < grid.size; x++) {
      this.tileMeshes[x] = [];
      for (let z = 0; z < grid.size; z++) {
        const w = grid.tileToWorld(x, z);
        const g = new THREE.PlaneGeometry(1, 1);
        g.rotateX(-Math.PI / 2);
        const m = new THREE.MeshBasicMaterial({ color: 0xffff00, transparent: true, opacity: 0, depthWrite: false });
        const mesh = new THREE.Mesh(g, m);
        mesh.position.set(w.x, 0.05, w.z);
        this.group.add(mesh);
        this.tileMeshes[x][z] = mesh;
      }
    }
  }

  setSelected(x, z) {
    if (this.selectedMesh) this.selectedMesh.material.opacity = 0;
    if (x >= 0 && z >= 0 && x < this.grid.size && z < this.grid.size) {
      this.selectedMesh = this.tileMeshes[x][z];
      this.selectedMesh.material.opacity = 0.4;
    }
  }

  update() {
    // تحريك الماء بشكل واقعي
    const time = Date.now() * 0.001;
    this.waterMeshes.forEach((mesh, index) => {
      mesh.position.y = -0.05 + Math.sin(time + index) * 0.02;
    });
  }
}
