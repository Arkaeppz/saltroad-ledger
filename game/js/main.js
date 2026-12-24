// DROWNLEDGER — 1 road opened = 1 road drowned. The Warden's tide ledger:
// six of twelve causeways above water, always; you choose who drowns.
// Third-person open world: nine villages, twelve causeways, exactly six
// roads above water. Pure rules live in logic.js; this file is the world,
// the Warden, and every choice the sea makes you pay for.
(function () {
  'use strict';
  var L = window.DrownledgerLogic;
  var $ = function (id) { return document.getElementById(id); };

  // ---------- state ----------
  var state = null;
  function freshState() {
    return {
      mode: 'menu',           // menu | play | dilemma | map | ledger | end
      roads: L.freshRoads(),
      quest: 0, carrying: false, deliveries: 0,
      day: 1, hour: 6.2,      // tide clock, hours
      pearls: 0, pearlsTaken: {},
      ledger: [],             // {raised, drowned, gainText, loseText}
      stamina: 1, mounted: false,
      reputation: {},         // villageId -> -2..+2
      errand: 0, errandActive: false, errandsDone: 0,
      petition: 0, petitionActive: false, petitionsDone: 0, petitionsMissed: 0,
      cargo: [], trades: 0, gifts: {}, seals: {}, contracts: {}, contractsDone: 0,
      won: false, over: false,
      pendingRaise: null
    };
  }
  state = freshState();

  // ---------- renderer / scene ----------
  var canvas = $('gl');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (THREE.ACESFilmicToneMapping) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
  }
  if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  }
  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x2a6474, 160, 440);
  var camera = new THREE.PerspectiveCamera(52, 1.6, 0.1, 600);

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // Sky dome with a dusk gradient, painted on a canvas texture.
  (function buildSky() {
    var c = document.createElement('canvas'); c.width = 4096; c.height = 2048;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, 0, 2048);
    // v6: golden-teal — bright teal upper sky melting into a gold
    // horizon, so the world reads sunlit, not murky violet dusk
    grad.addColorStop(0, '#14425e');
    grad.addColorStop(0.34, '#1f6a7e');
    grad.addColorStop(0.58, '#4a9a96');
    grad.addColorStop(0.78, '#e89a5e');
    grad.addColorStop(0.92, '#ffb45e');
    grad.addColorStop(1, '#ffe9a8');
    g.fillStyle = grad; g.fillRect(0, 0, 4096, 2048);
    // round early stars, fading toward the horizon glow
    for (var s = 0; s < 1500; s++) {
      var sx = (s * 137.5) % 4096, sy = Math.pow(((s * 89) % 1000) / 1000, 1.5) * 980;
      var fade = 1 - sy / 1150;
      g.fillStyle = 'rgba(255,243,218,' + (0.25 + fade * 0.65).toFixed(2) + ')';
      g.beginPath();
      g.arc(sx, sy, s % 9 === 0 ? 3.4 : 2.1, 0, Math.PI * 2);
      g.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    var sky = new THREE.Mesh(
      new THREE.SphereGeometry(420, 24, 16),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
    );
    sky.position.y = 30;
    scene.add(sky);
    // low sun disc + glow
    var sun = new THREE.Mesh(new THREE.CircleGeometry(13, 32),
      new THREE.MeshBasicMaterial({ color: 0xffe9ae, fog: false }));
    sun.position.set(-210, 42, -290); sun.lookAt(0, 20, 0);
    scene.add(sun);
    // soft radial glow sprite around the sun, no hard ring
    var gc = document.createElement('canvas'); gc.width = gc.height = 256;
    var gg = gc.getContext('2d');
    var rg = gg.createRadialGradient(128, 128, 8, 128, 128, 128);
    rg.addColorStop(0, 'rgba(255,223,158,0.95)');
    rg.addColorStop(0.35, 'rgba(247,200,115,0.42)');
    rg.addColorStop(1, 'rgba(247,200,115,0)');
    gg.fillStyle = rg; gg.fillRect(0, 0, 256, 256);
    var glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(gc), transparent: true, fog: false,
      depthWrite: false }));
    glow.scale.set(105, 105, 1);
    glow.position.copy(sun.position);
    scene.add(glow);
  })();

  var hemi = new THREE.HemisphereLight(0xe8f2e8, 0x3a6a5a, 1.05);
  scene.add(hemi);
  var sunLight = new THREE.DirectionalLight(0xffe0ae, 1.7);
  sunLight.position.set(-90, 80, -70);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -130; sunLight.shadow.camera.right = 130;
  sunLight.shadow.camera.top = 130; sunLight.shadow.camera.bottom = -130;
  scene.add(sunLight);
  scene.add(new THREE.AmbientLight(0x3a6a7a, 0.38));

  // ---------- material helpers ----------
  function mat(color, opts) {
    var m = new THREE.MeshStandardMaterial(Object.assign(
      { color: color, roughness: 0.9, metalness: 0.0, flatShading: true }, opts || {}));
    return m;
  }
  function box(w, h, d, color, x, y, z, parent) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    (parent || scene).add(m);
    return m;
  }
  function cyl(rt, rb, h, color, x, y, z, parent, seg) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 14), mat(color));
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    (parent || scene).add(m);
    return m;
  }
  function cone(r, h, color, x, y, z, parent, seg) {
    var m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg || 12), mat(color));
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true;
    (parent || scene).add(m);
    return m;
  }
  function ball(r, color, x, y, z, parent) {
    var m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat(color));
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true;
    (parent || scene).add(m);
    return m;
  }
  // deterministic pseudo-random so the world is the same every visit
  var seed = 20261224;
  function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
  function rr(a, b) { return a + rnd() * (b - a); }
  var _glowTex = null;
  function glowTexture() {
    if (_glowTex) return _glowTex;
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d');
    var rg = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    rg.addColorStop(0, 'rgba(255,214,140,0.9)');
    rg.addColorStop(0.4, 'rgba(255,170,80,0.35)');
    rg.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    _glowTex = new THREE.CanvasTexture(c);
    return _glowTex;
  }

  // procedural canvas textures: plaster, shingles, stone, grass, stripes
  function canvasTex(draw, repX, repY) {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    draw(c.getContext('2d'));
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX || 1, repY || 1);
    return t;
  }
  var plasterTex = canvasTex(function (g) {
    g.fillStyle = '#f4e7cb'; g.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 2600; i++) {
      g.fillStyle = 'rgba(160,128,84,' + (0.05 + (i % 7) * 0.02) + ')';
      g.fillRect((i * 73) % 256, (i * 131) % 256, 3, 2);
    }
    g.strokeStyle = 'rgba(120,90,55,0.35)'; g.lineWidth = 3;
    g.strokeRect(4, 4, 248, 248);
  }, 1, 1);
  var shingleTex = canvasTex(function (g) {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
    for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) {
      var v = 205 + ((x * 31 + y * 17) % 45);
      g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      g.beginPath();
      g.arc(x * 32 + 16 + (y % 2) * 16 - 16, y * 32 + 30, 17, Math.PI, 0);
      g.fill();
      g.strokeStyle = 'rgba(40,25,15,0.45)'; g.lineWidth = 2; g.stroke();
    }
  }, 3, 2);
  var stoneTex = canvasTex(function (g) {
    g.fillStyle = '#9a8a72'; g.fillRect(0, 0, 256, 256);
    for (var y = 0; y < 6; y++) for (var x = 0; x < 4; x++) {
      var v = 138 + ((x * 41 + y * 23) % 40);
      g.fillStyle = 'rgb(' + v + ',' + (v - 14) + ',' + (v - 38) + ')';
      g.fillRect(x * 64 + (y % 2) * 32 - 32 + 3, y * 43 + 3, 58, 37);
    }
    g.strokeStyle = 'rgba(60,48,32,0.6)'; g.lineWidth = 3;
    for (var yy = 0; yy <= 6; yy++) { g.beginPath(); g.moveTo(0, yy * 43); g.lineTo(256, yy * 43); g.stroke(); }
  }, 6, 1);
  var grassTex = canvasTex(function (g) {
    g.fillStyle = '#3f8a4a'; g.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 5200; i++) {
      g.strokeStyle = ['#2e7d46', '#57a75e', '#6fbf72', '#2e6b52'][i % 4];
      var x = (i * 67) % 256, y = (i * 113) % 256;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (i % 5) - 2, y - 6 - (i % 4)); g.stroke();
    }
  }, 5, 5);
  var stripeTex = canvasTex(function (g) {
    for (var x = 0; x < 8; x++) {
      g.fillStyle = x % 2 ? '#f6ead2' : '#c9c9c9';
      g.fillRect(x * 32, 0, 32, 256);
    }
  }, 1, 1);

  // ---------- sea ----------
  var seaGeo = new THREE.PlaneGeometry(560, 560, 48, 48);
  var seaUniforms = { uTime: { value: 0 } };
  var sea = new THREE.Mesh(seaGeo, new THREE.ShaderMaterial({
    uniforms: seaUniforms, transparent: true,
    vertexShader: 'varying vec3 vW; varying float vZ;' +
      'void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz;' +
      ' vZ = position.z; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform float uTime; varying vec3 vW; varying float vZ;' +
      'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }' +
      'void main(){' +
      ' vec3 deep = vec3(0.02,0.23,0.33); vec3 lift = vec3(0.08,0.52,0.55);' +
      ' vec3 col = mix(deep, lift, clamp(vZ * 0.9 + 0.45, 0.0, 1.0));' +
      ' float sparkle = step(0.994, hash(floor(vW.xz * 2.6) + floor(uTime * 2.0)));' +
      ' float lane = exp(-abs(vW.x + vW.z * 0.72) * 0.028);' +
      ' col += vec3(1.0,0.72,0.36) * sparkle * (0.08 + lane * 1.3);' +
      ' float foam = smoothstep(0.62, 0.95, sin(vW.x * 0.55 + uTime) * sin(vW.z * 0.5 - uTime * 0.8));' +
      ' col += vec3(0.65,0.85,0.85) * foam * 0.08;' +
      ' float fogF = smoothstep(150.0, 420.0, length(vW.xz));' +
      ' col = mix(col, vec3(0.16,0.39,0.45), fogF * 0.85);' +
      ' gl_FragColor = vec4(col, 0.94); }'
  }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0;
  sea.receiveShadow = true;
  scene.add(sea);
  var seaBase = seaGeo.attributes.position.array.slice();

  // distant mountain ring + clouds
  // v5: mountains are displaced ridges, not cones — vertices pushed
  // in/out by angle and height so every peak has shoulders and a
  // broken snowline; clouds are loose puff clusters, not slabs.
  var clouds = [];
  function ridge(r, h, color, x, y, z, seedOff) {
    var geo = new THREE.ConeGeometry(r, h, 9, 5);
    var posA = geo.attributes.position;
    for (var vi = 0; vi < posA.count; vi++) {
      var vx = posA.getX(vi), vy = posA.getY(vi), vz = posA.getZ(vi);
      var ang = Math.atan2(vz, vx);
      var t = (vy + h / 2) / h; // 0 base, 1 peak
      var bulge = 1 + 0.34 * Math.sin(ang * 3 + seedOff) * (1 - t)
        + 0.18 * Math.sin(ang * 5 - seedOff * 2) * (1 - t * 0.6);
      posA.setX(vi, vx * bulge + Math.sin(seedOff) * t * r * 0.16);
      posA.setZ(vi, vz * bulge);
      if (t > 0.02 && t < 0.98) {
        posA.setY(vi, vy + Math.sin(ang * 4 + seedOff) * h * 0.045);
      }
    }
    geo.computeVertexNormals();
    var m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    m.castShadow = false;
    scene.add(m);
    return m;
  }
  (function backdrop() {
    for (var i = 0; i < 22; i++) {
      var a = (i / 22) * Math.PI * 2 + rr(-0.06, 0.06);
      var d = rr(235, 285), h = rr(22, 42), rad = rr(34, 58);
      var mx = Math.cos(a) * d, mz = Math.sin(a) * d;
      var m = ridge(rad, h, i % 3 ? 0x26566e : 0x1f4a62, mx, h / 2 - 4, mz, i * 1.7);
      m.rotation.y = rr(0, 3);
      ridge(rr(20, 34), h * 0.55, 0x35707e,
        mx + rr(-26, 26), h * 0.24, mz + rr(-26, 26), i * 2.3 + 5);
      // broken snow cap: smaller ridge, offset toward the sun side
      ridge(rad * 0.3, h * 0.28, 0xfff0d8,
        mx - rad * 0.05, h - 4 - h * 0.16, mz, i * 1.7 + 0.6);
    }
    var cloudMats = [0xf2d8b8, 0xeec39a, 0xe8b490].map(function (c) {
      return new THREE.MeshStandardMaterial({
        color: c, roughness: 1, transparent: true, opacity: 0.22,
        emissive: 0xf0a878, emissiveIntensity: 0.55, flatShading: false });
    });
    for (var j = 0; j < 20; j++) {
      var cloud = new THREE.Group();
      for (var k = 0; k < 9; k++) {
        var s = new THREE.Mesh(
          new THREE.SphereGeometry(rr(3.2, 7.5), 10, 7), cloudMats[k % 3]);
        // puffs along a loose arc, tallest in the middle
        var px = (k - 4) * rr(3.4, 4.6);
        s.position.set(px, rr(0, 2.6) * (1 - Math.abs(k - 4) / 5.5), rr(-2.2, 2.2));
        s.scale.set(1.25, 0.62, 0.95);
        cloud.add(s);
      }
      if (j < 9) {
        cloud.position.set(-185 + j * 40 + rr(-8, 8), rr(68, 90), rr(-225, -175));
        cloud.scale.setScalar(1.05);
      } else {
        cloud.position.set(rr(-240, 240), rr(78, 106), rr(-240, 200));
      }
      cloud.userData.speed = rr(0.4, 1.1);
      scene.add(cloud);
      clouds.push(cloud);
    }
  })();

  // ---------- villages ----------
  var villageGroups = {}, elders = {}, villagers = [], windmills = [], boats = [], birds = [];
  var lanternLights = [], smokeSprites = [], flagMeshes = [];

  function lantern(x, y, z, parent, withLight) {
    cyl(0.09, 0.11, 2.6, 0x4a3421, x, y + 1.3, z, parent, 8);
    var lamp = ball(0.34, 0xffc873, x, y + 2.75, z, parent);
    lamp.material = new THREE.MeshStandardMaterial({
      color: 0xffc873, emissive: 0xff9a3c, emissiveIntensity: 1.6, roughness: 0.4 });
    cone(0.55, 0.5, 0x333f4e, x, y + 3.25, z, parent, 8);
    var lg = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), transparent: true, opacity: 0.55, depthWrite: false }));
    lg.scale.set(3.4, 3.4, 1);
    lg.position.set(x, y + 2.75, z);
    parent.add(lg);
    if (withLight) {
      var p = new THREE.PointLight(0xffb060, 0.9, 18);
      p.position.set(x, y + 2.8, z);
      parent.add(p);
      lanternLights.push(p);
    }
    return lamp;
  }

  function house(x, z, roofColor, parent, big) {
    var g = new THREE.Group();
    g.position.set(x, 1.55, z);
    g.rotation.y = rr(0, Math.PI * 2);
    var w = big ? 5.2 : rr(3.2, 4.4), d = big ? 4.4 : rr(3, 3.8), h = big ? 3.6 : rr(2.4, 3.1);
    box(w + 0.35, 0.55, d + 0.35, 0x8a7a62, 0, 0.27, 0, g); // stone footing
    var walls = box(w, h, d, 0xffffff, 0, h / 2 + 0.3, 0, g);
    walls.material = new THREE.MeshStandardMaterial({
      map: plasterTex, color: [0xf2e3c8, 0xe8d5b0, 0xf6ead2, 0xe2cda4][Math.floor(rnd() * 4)],
      roughness: 0.92, flatShading: true });
    // timber frame: corner posts + top beam read as craft, not a box
    [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]].forEach(function (p) {
      box(0.24, h, 0.24, 0x5a4030, p[0], h / 2 + 0.3, p[1], g);
    });
    box(w + 0.18, 0.26, 0.2, 0x5a4030, 0, h + 0.28, d / 2 + 0.02, g);
    box(w + 0.18, 0.26, 0.2, 0x5a4030, 0, h + 0.28, -d / 2 - 0.02, g);
    var roof = cone(Math.max(w, d) * 0.82, h * 0.92, roofColor, 0, h + h * 0.46 + 0.3, 0, g, 4);
    roof.material = new THREE.MeshStandardMaterial({
      map: shingleTex, color: roofColor, roughness: 0.85, flatShading: true });
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    box(0.95, 1.7, 0.12, 0x5a3a22, 0, 1.1, d / 2 + 0.04, g);
    ball(0.09, 0xe8b860, 0.32, 1.1, d / 2 + 0.14, g);
    var winMat = new THREE.MeshStandardMaterial({
      color: 0xffd98a, emissive: 0xffaa44, emissiveIntensity: 1.1 });
    [-w / 4, w / 4].forEach(function (wx) {
      var win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.1), winMat);
      win.position.set(wx, h * 0.58 + 0.3, d / 2 + 0.04);
      g.add(win);
      box(0.08, 0.8, 0.05, 0x5a4030, wx, h * 0.58 + 0.3, d / 2 + 0.11, g);
      box(0.7, 0.08, 0.05, 0x5a4030, wx, h * 0.58 + 0.3, d / 2 + 0.11, g);
    });
    cyl(0.28, 0.34, 1.5, 0x9a8a7a, w * 0.3, h + 0.85, -d * 0.2, g, 8);
    box(0.9, 0.28, 0.34, 0x6b4a2a, -w / 4, h * 0.58 - 0.28, d / 2 + 0.2, g);
    ball(0.17, 0xe86a8a, -w / 4 - 0.25, h * 0.58 - 0.08, d / 2 + 0.24, g);
    ball(0.17, 0xffd98a, -w / 4 + 0.25, h * 0.58 - 0.08, d / 2 + 0.24, g);
    if (big) {
      var smoke = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture(), transparent: true, opacity: 0.3, depthWrite: false,
        color: 0xdfe8f2 }));
      smoke.scale.set(2.6, 3.6, 1);
      smoke.position.set(w * 0.3, h + 2.6, -d * 0.2);
      smoke.userData.smoke = true;
      g.add(smoke);
      smokeSprites.push(smoke);
    }
    parent.add(g);
    return g;
  }

  function tree(x, z, parent, pine) {
    var g = new THREE.Group();
    g.position.set(x, 1.5, z);
    cyl(0.18, 0.38, 2.2, 0x4a3421, 0, 1.1, 0, g, 7);
    if (pine) {
      cone(1.9, 3.2, 0x24543c, 0, 3.3, 0, g, 9);
      cone(1.45, 2.9, 0x2e6b46, 0, 4.9, 0, g, 9);
      cone(0.95, 2.4, 0x358052, 0, 6.4, 0, g, 9);
    } else {
      // layered canopy in three greens, never one lollipop ball
      var greens = [0x1f6b3e, 0x2e7d46, 0x3f8a4e, 0x1f6b52, 0xc97a3a, 0xd9a0b8];
      var accent = rnd() < 0.16;
      ball(1.65, accent ? greens[4 + Math.floor(rnd() * 2)] : greens[Math.floor(rnd() * 4)], 0, 3.6, 0, g).scale.y = 0.88;
      ball(1.2, greens[Math.floor(rnd() * 4)], rr(-1.1, 1.1), 4.5, rr(-0.8, 0.8), g);
      ball(1.0, greens[Math.floor(rnd() * 4)], rr(-1.3, 1.3), 2.95, rr(-1, 1), g);
      ball(0.8, 0x4c9a52, rr(-0.9, 0.9), 5.15, rr(-0.7, 0.7), g);
      ball(0.62, greens[Math.floor(rnd() * 4)], rr(-1.5, 1.5), 4.1, rr(-1.1, 1.1), g);
    }
    g.scale.setScalar(rr(0.85, 1.35));
    parent.add(g);
    return g;
  }

  function person(cloak, skin, hat) {
    var g = new THREE.Group();
    var body = cyl(0.32, 0.66, 1.45, cloak, 0, 0.98, 0, g, 12);
    body.name = 'body';
    var shoulders = ball(0.46, cloak, 0, 1.62, 0, g);
    shoulders.scale.set(1.15, 0.72, 0.9);
    var belt = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.09, 8, 16), mat(0xe8b860));
    belt.position.set(0, 1.08, 0); belt.rotation.x = Math.PI / 2;
    g.add(belt);
    ball(0.34, skin, 0, 1.98, 0, g);
    ball(0.055, 0x241a12, -0.12, 2.02, 0.31, g);
    ball(0.055, 0x241a12, 0.12, 2.02, 0.31, g);
    ball(0.07, skin, 0, 1.94, 0.34, g); // nose
    ball(0.09, 0xd98a6e, -0.2, 1.9, 0.27, g).scale.set(1, 0.7, 0.5); // cheeks
    ball(0.09, 0xd98a6e, 0.2, 1.9, 0.27, g).scale.set(1, 0.7, 0.5);
    var beard = ball(0.27, 0x4a3421, 0, 1.76, 0.14, g);
    beard.scale.set(0.95, 0.8, 0.75);
    if (hat) {
      cyl(0.62, 0.66, 0.1, hat, 0, 2.22, 0, g, 14);
      cyl(0.34, 0.38, 0.42, hat, 0, 2.45, 0, g, 12);
    } else {
      ball(0.36, 0x3a2a1e, 0, 2.08, -0.04, g).scale.y = 0.75;
    }
    var armL = cyl(0.11, 0.13, 0.95, cloak, -0.52, 1.15, 0, g, 8);
    var armR = cyl(0.11, 0.13, 0.95, cloak, 0.52, 1.15, 0, g, 8);
    armL.rotation.z = 0.35; armR.rotation.z = -0.35;
    var legL = cyl(0.13, 0.15, 0.75, 0x333f4e, -0.2, 0.38, 0, g, 8);
    var legR = cyl(0.13, 0.15, 0.75, 0x333f4e, 0.2, 0.38, 0, g, 8);
    g.userData.parts = { armL: armL, armR: armR, legL: legL, legR: legR, body: body };
    return g;
  }

  L.VILLAGES.forEach(function (v, vi) {
    var g = new THREE.Group();
    g.position.set(v.x, 0, v.z);
    // isle: sand rim, grass crown, rocky skirt
    cyl(v.r, v.r * 1.22, 2.2, 0x8a7a62, 0, 0.1, 0, g, 26);
    cyl(v.r * 0.94, v.r * 1.04, 1.5, 0xe8d09a, 0, 0.85, 0, g, 26);
    var grass = cyl(v.r * 0.86, v.r * 0.94, 1.1, 0xffffff, 0, 1.35, 0, g, 26);
    // each isle its own biome tint: herb-teal Velmara, grain-gold
    // Pellwick/Saffra, pine-dark Brineholm, pearl-pale Orinholt…
    var biomeTint = { marrowgate: 0xa8dc9e, velmara: 0x7fd0b0,
      orinholt: 0xb8d8c0, pellwick: 0xd8d88a, saffra: 0xe0c878,
      brineholm: 0x6fae8a, tarnis: 0x8fc47e, lumenfell: 0xa8c8a0,
      ostreva: 0x9cc8b4 };
    grass.material = new THREE.MeshStandardMaterial({
      map: grassTex, color: biomeTint[v.id] || 0x9fd8a8,
      roughness: 0.95, flatShading: true });
    grass.receiveShadow = true;
    // grass patches + flower flecks so no isle reads as one flat disc
    for (var gp = 0; gp < 7; gp++) {
      var ga = rr(0, Math.PI * 2), gd = v.r * rr(0.3, 0.78);
      var patch = cyl(rr(1.6, 3.2), rr(1.8, 3.4), 0.16,
        [0x3f8a5e, 0x65b86a, 0x4c9a52][gp % 3],
        Math.cos(ga) * gd, 1.94, Math.sin(ga) * gd, g, 12);
      patch.castShadow = false;
    }
    for (var fl = 0; fl < 16; fl++) {
      var fa = rr(0, Math.PI * 2), fd = v.r * rr(0.35, 0.85);
      ball(0.17, [0xffd98a, 0xff9ab0, 0xf6ead2][fl % 3],
        Math.cos(fa) * fd, 2.08, Math.sin(fa) * fd, g).castShadow = false;
    }
    // plaza + elder hall
    cyl(4.6, 4.6, 0.22, 0xd9c49a, 0, 1.95, 0, g, 22);
    var plazaRing = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.16, 8, 36), mat(0xe8b860));
    plazaRing.position.set(0, 2.06, 0); plazaRing.rotation.x = Math.PI / 2;
    g.add(plazaRing);
    house(0, -v.r * 0.42, v.roof, g, true);
    var nHouses = 5 + Math.floor(v.pop / 14);
    for (var i = 0; i < nHouses; i++) {
      var a = (i / nHouses) * Math.PI * 2 + rr(-0.25, 0.25);
      var d = v.r * rr(0.48, 0.72);
      house(Math.cos(a) * d, Math.sin(a) * d, v.roof, g, false);
    }
    var pineIsle = (v.id === 'brineholm' || v.id === 'tarnis' ||
      v.id === 'ostreva');
    for (var t = 0; t < 11; t++) {
      var ta = rr(0, Math.PI * 2), td = v.r * rr(0.55, 0.88);
      tree(Math.cos(ta) * td, Math.sin(ta) * td, g, pineIsle);
    }
    // golden grain rows on the farming isles, pearl beds at Orinholt
    if (v.id === 'pellwick' || v.id === 'saffra') {
      for (var gw = 0; gw < 26; gw++) {
        var gwa = rr(0, Math.PI * 2), gwd = v.r * rr(0.52, 0.8);
        cone(0.32, 1.15, gw % 2 ? 0xe8c860 : 0xd9a83a,
          Math.cos(gwa) * gwd, 2.45, Math.sin(gwa) * gwd, g, 6)
          .castShadow = false;
      }
    }
    if (v.id === 'orinholt') {
      for (var pb = 0; pb < 10; pb++) {
        var pba = rr(0, Math.PI * 2);
        ball(0.42, 0xf6ead2, Math.cos(pba) * v.r * 1.08, 0.55,
          Math.sin(pba) * v.r * 1.08, g).castShadow = false;
      }
    }
    for (var r2 = 0; r2 < 5; r2++) {
      var ra = rr(0, Math.PI * 2);
      var rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rr(0.7, 1.5)),
        mat(0x7a8694));
      rock.position.set(Math.cos(ra) * v.r * 0.95, 1.1, Math.sin(ra) * v.r * 0.95);
      rock.castShadow = true;
      g.add(rock);
    }
    lantern(-3.4, 1.9, 3.2, g, vi === 0);
    lantern(3.4, 1.9, 3.2, g, false);
    // market stalls with striped awnings
    for (var s = 0; s < 3; s++) {
      var sa = rr(0, Math.PI * 2), sd = v.r * 0.34;
      var stall = new THREE.Group();
      stall.position.set(Math.cos(sa) * sd, 1.9, Math.sin(sa) * sd);
      stall.rotation.y = rr(0, Math.PI * 2);
      box(2.2, 0.9, 1.3, 0x8a6238, 0, 0.45, 0, stall);
      var awn = box(2.7, 0.12, 1.9, 0xffffff, 0, 1.85, 0, stall);
      awn.material = new THREE.MeshStandardMaterial({
        map: stripeTex, color: s % 2 ? 0xf2e3c8 : v.roof, roughness: 0.9, flatShading: true });
      box(0.7, 0.7, 0.7, 0x8a6238, 1.35, 0.35, 0.5, stall);
      cyl(0.34, 0.38, 0.85, 0x6b4a2a, -1.35, 0.43, 0.45, stall, 10);
      awn.rotation.x = 0.18;
      ball(0.32, 0xe08a4e, -0.6, 1.05, 0, stall);
      ball(0.3, 0xc94f4f, 0.1, 1.05, 0.2, stall);
      ball(0.28, 0x7ab86a, 0.7, 1.05, -0.1, stall);
      g.add(stall);
    }
    // signature structure per village
    if (v.id === 'marrowgate' || v.id === 'ostreva') {
      var lh = new THREE.Group();
      // Marrowgate's light stands on the west shore, clear of the
      // Orinholt causeway sightline; Ostreva's on its east shore
      lh.position.set(v.id === 'marrowgate' ? -v.r * 0.62 : v.r * 0.62,
        1.6, -v.r * 0.5);
      cyl(1.5, 2.0, 11, 0xf2e3c8, 0, 5.5, 0, lh, 14);
      cyl(1.62, 1.78, 2.2, 0xb84a32, 0, 7.6, 0, lh, 14);
      cyl(1.15, 1.35, 1.8, 0x333f4e, 0, 11.8, 0, lh, 10);
      var beam = ball(0.8, 0xffdf9e, 0, 11.8, 0, lh);
      beam.material = new THREE.MeshStandardMaterial({
        color: 0xffdf9e, emissive: 0xffc860, emissiveIntensity: 2.2 });
      cone(1.5, 1.6, 0xb84a32, 0, 13.4, 0, lh, 10);
      g.add(lh);
    }
    if (v.id === 'pellwick' || v.id === 'saffra') {
      var wm = new THREE.Group(); wm.position.set(-v.r * 0.55, 1.6, -v.r * 0.45);
      cyl(1.6, 2.4, 9, 0xe8d5b0, 0, 4.5, 0, wm, 12);
      cone(2.1, 2.4, v.roof, 0, 10.1, 0, wm, 12);
      var blades = new THREE.Group(); blades.position.set(0, 8.6, 1.9);
      for (var b = 0; b < 4; b++) {
        var blade = box(0.7, 5.4, 0.1, 0xf6ead2, 0, 2.7, 0, blades);
        var holder = new THREE.Group(); holder.rotation.z = b * Math.PI / 2;
        blades.remove(blade); holder.add(blade); blades.add(holder);
      }
      wm.add(blades);
      windmills.push(blades);
      g.add(wm);
    }
    // elder at the plaza
    var elder = person(v.roof, 0xe8b88a, 0xe8b860);
    elder.position.set(0, 2.05, -v.r * 0.18);
    elder.scale.setScalar(1.12);
    g.add(elder);
    elders[v.id] = { mesh: elder, village: v };
    // wandering villagers
    for (var p = 0; p < 4; p++) {
      var vil = person([0x7a5a8c, 0x38618c, 0x8c5a3a, 0x4a7a5c][p % 4], 0xe8b88a, null);
      vil.position.set(rr(-6, 6), 2.0, rr(-6, 6));
      g.add(vil);
      villagers.push({ mesh: vil, village: v, phase: rr(0, 9), speed: rr(0.5, 0.9),
        cx: vil.position.x, cz: vil.position.z, rad: rr(2.5, 6) });
    }
    // name banner pole at the plaza edge
    cyl(0.12, 0.14, 6.4, 0x4a3421, 4.8, 5.1, -2.5, g, 8);
    box(3.4, 1.05, 0.14, v.roof, 4.8, 7.6, -2.5, g);
    scene.add(g);
    villageGroups[v.id] = g;
  });

  // ---------- causeways + sluices ----------
  var roadMeshes = {}, sluices = [];
  function buildCauseway(road) {
    var A = L.villageById(road.a), B = L.villageById(road.b);
    var dx = B.x - A.x, dz = B.z - A.z;
    var len = Math.hypot(dx, dz);
    var g = new THREE.Group();
    g.position.set((A.x + B.x) / 2, 0, (A.z + B.z) / 2);
    g.rotation.y = -Math.atan2(dz, dx);
    var deck = new THREE.Group();
    // stone deck with plank top and amber edge stones
    var stoneDeck = box(len - 8, 1.1, 5.2, 0xffffff, 0, 0, 0, deck);
    stoneDeck.material = new THREE.MeshStandardMaterial({
      map: stoneTex, roughness: 0.92, flatShading: true });
    box(len - 8, 0.34, 4.4, 0xc2a26e, 0, 0.68, 0, deck);
    // plank seams + stone curbs + rope rails on posts
    for (var px2 = -len / 2 + 5; px2 < len / 2 - 4; px2 += 2.3) {
      box(0.16, 0.06, 4.4, 0x8a6a44, px2, 0.87, 0, deck).castShadow = false;
    }
    box(len - 8, 0.42, 0.42, 0x9a8a72, 0, 0.82, -2.45, deck);
    box(len - 8, 0.42, 0.42, 0x9a8a72, 0, 0.82, 2.45, deck);
    for (var i = -len / 2 + 7; i < len / 2 - 6; i += 4.6) {
      box(0.5, 0.5, 5.5, 0xe8b860, i, 0.55, 0, deck);
      cyl(0.32, 0.4, 3.4, 0x6b5a44, i, -1.9, -2.2, deck, 8);
      cyl(0.32, 0.4, 3.4, 0x6b5a44, i, -1.9, 2.2, deck, 8);
      cyl(0.09, 0.11, 1.15, 0x4a3421, i, 1.45, -2.45, deck, 7);
      cyl(0.09, 0.11, 1.15, 0x4a3421, i, 1.45, 2.45, deck, 7);
      ball(0.15, 0xe8b860, i, 2.06, -2.45, deck);
      ball(0.15, 0xe8b860, i, 2.06, 2.45, deck);
      if (Math.round(i) % 2 === 0) {
        var flag = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.62),
          new THREE.MeshStandardMaterial({ color: [0xb84a32, 0xe8b860, 0x2e7d6b][Math.abs(Math.round(i)) % 3],
            side: THREE.DoubleSide, roughness: 0.9 }));
        flag.position.set(i + 0.55, 1.78, -2.45);
        deck.add(flag);
        flagMeshes.push(flag);
      }
      var foam = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.13, 6, 16),
        new THREE.MeshBasicMaterial({ color: 0xdff2f2, transparent: true, opacity: 0.5 }));
      foam.position.set(i, -1.55, -2.2);
      foam.rotation.x = Math.PI / 2;
      deck.add(foam);
    }
    [-2.45, 2.45].forEach(function (rz) {
      var rope = cyl(0.05, 0.05, len - 10, 0xd9c49a, 0, 1.92, rz, deck, 6);
      rope.rotation.z = Math.PI / 2;
      rope.castShadow = false;
    });
    for (var j = -len / 2 + 10; j < len / 2 - 8; j += 11) {
      lantern(j, 0.85, -2.35, deck, false);
      lantern(j + 5.5, 0.85, 2.35, deck, false);
    }
    // arch ribs under the deck
    for (var k = -len / 2 + 9; k < len / 2 - 7; k += 9.2) {
      var rib = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.42, 8, 14, Math.PI),
        mat(0x7a6a54));
      rib.position.set(k, -0.6, 0);
      rib.rotation.y = Math.PI / 2;
      rib.rotation.z = Math.PI;
      deck.add(rib);
    }
    // contract shrine at the midpoint: post, bell, gold ring —
    // the named road job lives here, worked with C while open
    var shrine = new THREE.Group();
    shrine.position.set(0, 0.85, -2.1);
    cyl(0.14, 0.18, 2.6, 0x6b4a2a, 0, 1.3, 0, shrine, 8);
    box(1.15, 0.16, 0.16, 0x6b4a2a, 0, 2.62, 0, shrine);
    var cbell = cone(0.42, 0.72, 0xe8b860, 0.42, 2.12, 0, shrine, 10);
    cbell.rotation.x = Math.PI;
    var cring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.09, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xffd98a }));
    cring.position.set(0, 1.55, 0.35);
    shrine.add(cring);
    deck.add(shrine);
    g.add(deck);
    scene.add(g);
    roadMeshes[road.id] = { group: g, deck: deck, targetY: road.open ? 1.55 : -1.5, len: len };
    deck.position.y = roadMeshes[road.id].targetY;
    // sluice wheels at both ends, on the shore
    [A, B].forEach(function (V, endIdx) {
      var other = endIdx === 0 ? B : A;
      var ang = Math.atan2(other.z - V.z, other.x - V.x);
      var sx = V.x + Math.cos(ang) * (V.r * 0.82);
      var sz = V.z + Math.sin(ang) * (V.r * 0.82);
      var sg = new THREE.Group();
      sg.position.set(sx, 1.9, sz);
      cyl(0.55, 0.75, 1.5, 0x7a6a54, 0, 0.75, 0, sg, 10);
      var wheel = new THREE.Group(); wheel.position.set(0, 2.1, 0);
      var rim = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.16, 8, 20), mat(0xb84a32));
      wheel.add(rim);
      for (var s2 = 0; s2 < 4; s2++) {
        var spoke = box(2.4, 0.16, 0.16, 0xe8b860, 0, 0, 0, wheel);
        spoke.rotation.z = s2 * Math.PI / 4;
      }
      wheel.rotation.y = -ang + Math.PI / 2;
      sg.add(wheel);
      lantern(1.8, 0, 1.2, sg, false);
      scene.add(sg);
      sluices.push({ road: road, village: V, x: sx, z: sz, wheel: wheel, spin: 0 });
    });
  }
  state.roads.forEach(buildCauseway);

  // ---------- landmarks, pearls, boats, birds ----------
  var pearlMeshes = [];
  (function scatter() {
    L.LANDMARKS.forEach(function (name, i) {
      var v = L.VILLAGES[i % L.VILLAGES.length];
      var a = i * 2.4, d = v.r + rr(7, 13);
      var x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d;
      var g = new THREE.Group(); g.position.set(x, 0, z);
      cyl(2.6, 3.4, 1.6, 0x8a7a62, 0, 0.4, 0, g, 10);
      if (i % 3 === 0) { // standing arch
        box(0.8, 5.2, 0.8, 0xd9c49a, -1.7, 3.2, 0, g);
        box(0.8, 5.2, 0.8, 0xd9c49a, 1.7, 3.2, 0, g);
        box(4.6, 0.9, 1.0, 0xe8d5b0, 0, 6.1, 0, g);
      } else if (i % 3 === 1) { // bell / shrine
        box(0.7, 4.4, 0.7, 0x6b5a44, -1.4, 2.8, 0, g);
        box(0.7, 4.4, 0.7, 0x6b5a44, 1.4, 2.8, 0, g);
        cone(2.6, 1.8, 0xb84a32, 0, 5.9, 0, g, 4);
        var bell = cone(0.95, 1.5, 0xe8b860, 0, 3.9, 0, g, 12);
        bell.rotation.x = Math.PI;
      } else { // obelisk
        cyl(0.5, 1.0, 6.4, 0xcfd8de, 0, 3.8, 0, g, 6);
        ball(0.62, 0xffc873, 0, 7.4, 0, g).material =
          new THREE.MeshStandardMaterial({ color: 0xffc873, emissive: 0xff9a3c, emissiveIntensity: 1.4 });
      }
      g.rotation.y = rr(0, Math.PI * 2);
      scene.add(g);
    });
    for (var i = 0; i < 18; i++) {
      var road = state.roads[i % state.roads.length];
      var A = L.villageById(road.a), B = L.villageById(road.b);
      var t = 0.25 + (i % 3) * 0.25;
      var px = A.x + (B.x - A.x) * t + rr(-3, 3);
      var pz = A.z + (B.z - A.z) * t + rr(-3, 3);
      var pearl = ball(0.55, 0xf6ead2, px, 2.6, pz, scene);
      pearl.material = new THREE.MeshStandardMaterial({
        color: 0xfff3da, emissive: 0xe8b860, emissiveIntensity: 1.5, roughness: 0.25 });
      var halo = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 8, 22),
        new THREE.MeshBasicMaterial({ color: 0xffd98a }));
      halo.position.copy(pearl.position);
      halo.rotation.x = Math.PI / 2.4;
      scene.add(halo);
      pearlMeshes.push({ mesh: pearl, halo: halo, x: px, z: pz, taken: false, phase: rr(0, 9) });
    }
    for (var b = 0; b < 7; b++) {
      var boat = new THREE.Group();
      box(4.6, 1.0, 1.9, [0xb84a32, 0x38618c, 0x2e7d6b][b % 3], 0, 0.5, 0, boat);
      cone(1.0, 2.2, [0xb84a32, 0x38618c, 0x2e7d6b][b % 3], 2.9, 0.6, 0, boat, 4)
        .rotation.z = -Math.PI / 2;
      cyl(0.09, 0.11, 4.6, 0x5a4030, -0.2, 3.0, 0, boat, 8);
      var sail = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4),
        new THREE.MeshStandardMaterial({ color: 0xf6ead2, side: THREE.DoubleSide }));
      sail.position.set(-1.3, 3.1, 0);
      boat.add(sail);
      lantern(2.0, 0.9, 0, boat, false);
      scene.add(boat);
      boats.push({ mesh: boat, cx: rr(-70, 70), cz: rr(-80, 60),
        rad: rr(18, 42), speed: rr(0.02, 0.045), phase: rr(0, 9) });
    }
    for (var f = 0; f < 16; f++) {
      var bird = new THREE.Group();
      var wingMat = new THREE.MeshBasicMaterial({ color: 0x22344c, side: THREE.DoubleSide });
      var wl = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.55), wingMat);
      wl.position.x = -0.95;
      var wr = wl.clone(); wr.position.x = 0.95;
      bird.add(wl); bird.add(wr);
      scene.add(bird);
      birds.push({ mesh: bird, wl: wl, wr: wr, cx: rr(-60, 60), cz: rr(-70, 50),
        rad: rr(24, 60), h: rr(26, 44), speed: rr(0.05, 0.11), phase: rr(0, 9) });
    }
  })();

  // ---------- the Warden and the horse ----------
  var player = person(0x8c2f39, 0xc98a5e, 0x333f4e); // warm skin, not pale
  player.scale.setScalar(1.18);
  // amber scarf + satchel + hand lantern: the Warden reads at a glance
  var scarf = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.16, 8, 16), mat(0xe8b860));
  scarf.position.set(0, 1.72, 0); scarf.rotation.x = Math.PI / 2.2;
  player.add(scarf);
  box(0.62, 0.72, 0.3, 0x6b4a2a, 0.62, 0.95, -0.18, player);
  var handLamp = ball(0.3, 0xffc873, 0.78, 0.72, 0.3, player);
  handLamp.material = new THREE.MeshStandardMaterial({
    color: 0xffc873, emissive: 0xff9a3c, emissiveIntensity: 2.0 });
  var scarfTail = box(0.34, 1.05, 0.1, 0xe8b860, -0.18, 1.25, -0.48, player);
  scarfTail.rotation.x = 0.35;
  player.userData.scarfTail = scarfTail;
  var plume = cone(0.13, 0.85, 0xe86a8a, 0.3, 2.78, -0.12, player, 7);
  plume.rotation.z = -0.5;
  var playerLight = new THREE.PointLight(0xffb060, 1.1, 20);
  playerLight.position.set(0.8, 1.4, 0.4);
  player.add(playerLight);
  scene.add(player);

  var horse = new THREE.Group();
  (function buildHorse() {
    var coat = 0x8a5636, dark = 0x3d2716, cream = 0xe8d5b0;
    // v6 proportions: longer, leaner barrel — a horse, not a barrel
    // on legs; chest and rump smaller than the ribcage line
    var barrel = ball(1.02, coat, 0, 1.86, 0, horse);
    barrel.scale.set(1.88, 0.92, 0.8);
    ball(0.74, coat, 1.34, 1.88, 0, horse).scale.set(1, 1.02, 0.82);
    ball(0.78, coat, -1.36, 1.92, 0, horse).scale.set(1, 1.04, 0.84);
    // arched neck, longer and tapered, into a long head
    var neck = cyl(0.34, 0.6, 1.9, coat, 1.86, 2.58, 0, horse, 10);
    neck.rotation.z = -0.58;
    var head = box(1.55, 0.46, 0.44, coat, 2.78, 3.16, 0, horse);
    head.rotation.z = -0.4;
    ball(0.34, coat, 2.42, 3.02, 0, horse).scale.set(1.15, 0.95, 0.8); // jaw
    var muzzle = box(0.66, 0.34, 0.36, 0x6e4226, 3.46, 2.9, 0, horse);
    muzzle.rotation.z = -0.4;
    ball(0.07, dark, 3.72, 2.86, -0.12, horse);
    ball(0.07, dark, 3.72, 2.86, 0.12, horse);
    cone(0.14, 0.55, coat, 2.34, 3.72, -0.18, horse, 6).rotation.z = -0.18;
    cone(0.14, 0.55, coat, 2.34, 3.72, 0.18, horse, 6).rotation.z = -0.18;
    ball(0.1, 0x1c1410, 2.78, 3.3, -0.24, horse);
    ball(0.1, 0x1c1410, 2.78, 3.3, 0.24, horse);
    // segmented mane down the neck crest
    for (var mn = 0; mn < 6; mn++) {
      var tuft = box(0.34, 0.72, 0.16, dark, 2.42 - mn * 0.26, 3.54 - mn * 0.29, 0, horse);
      tuft.rotation.z = -0.58;
    }
    var blaze = box(0.9, 0.15, 0.18, cream, 3.14, 3.26, 0, horse);
    blaze.rotation.z = -0.4;
    for (var gb = 0; gb < 6; gb++) {
      ball(0.09, 0xe8b860, 2.42 - gb * 0.26, 3.54 - gb * 0.29, 0.12, horse);
    }
    var collar = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.11, 8, 20), mat(0x8c2f39));
    collar.position.set(1.28, 1.92, 0); collar.rotation.y = Math.PI / 2;
    horse.add(collar);
    ball(0.2, 0xe8b860, 1.95, 1.45, 0, horse);
    // bridle straps + amber browband
    var strap = box(0.14, 0.54, 0.5, dark, 3.08, 3.08, 0, horse);
    strap.rotation.z = -0.4;
    var brow = box(0.16, 0.16, 0.52, 0xe8b860, 2.58, 3.44, 0, horse);
    brow.rotation.z = -0.4;
    // saddle blanket with trim, saddle, girth, saddlebags
    box(1.3, 0.22, 1.5, 0x8c2f39, -0.08, 2.68, 0, horse);
    box(1.34, 0.08, 0.22, 0xe8b860, -0.08, 2.62, -0.68, horse);
    box(1.34, 0.08, 0.22, 0xe8b860, -0.08, 2.62, 0.68, horse);
    box(0.3, 0.1, 1.54, 0x2e7d6b, -0.08, 2.8, 0, horse);
    box(1.34, 0.1, 1.54, 0xe8b860, -0.08, 2.56, 0, horse);
    box(0.92, 0.3, 0.88, 0x5a3a22, -0.08, 2.92, 0, horse);
    box(0.2, 1.5, 1.78, dark, 0.28, 1.95, 0, horse);
    box(0.62, 0.66, 0.3, 0x6b4a2a, -0.72, 2.28, -0.82, horse);
    box(0.62, 0.66, 0.3, 0x6b4a2a, -0.72, 2.28, 0.82, horse);
    // hinged legs: shoulder/hip pivot, upper, cannon, fetlock, hoof
    horse.userData.legs = [];
    [[1.28, -0.4], [1.28, 0.4], [-1.34, -0.42], [-1.34, 0.42]].forEach(function (p) {
      var pivot = new THREE.Group();
      pivot.position.set(p[0], 1.7, p[1]);
      cyl(0.22, 0.15, 0.98, coat, 0, -0.47, 0, pivot, 8);
      cyl(0.13, 0.1, 0.84, coat, 0.02, -1.3, 0, pivot, 8);
      ball(0.14, cream, 0.03, -1.62, 0, pivot);
      box(0.36, 0.2, 0.28, dark, 0.08, -1.78, 0, pivot);
      horse.add(pivot);
      horse.userData.legs.push(pivot);
    });
    // flowing tail in three segments
    var tail1 = cyl(0.13, 0.2, 0.85, dark, -2.02, 2.18, 0, horse, 8);
    tail1.rotation.z = 0.42;
    var tail2 = cyl(0.18, 0.1, 0.95, dark, -2.32, 1.5, 0, horse, 8);
    tail2.rotation.z = 0.16;
    horse.scale.setScalar(1.3);
  })();
  scene.add(horse);
  var reinMat = new THREE.LineBasicMaterial({ color: 0x3d2716 });
  var reinGeoL = new THREE.BufferGeometry().setFromPoints(
    [new THREE.Vector3(), new THREE.Vector3()]);
  var reinGeoR = new THREE.BufferGeometry().setFromPoints(
    [new THREE.Vector3(), new THREE.Vector3()]);
  var reinL = new THREE.Line(reinGeoL, reinMat);
  var reinR = new THREE.Line(reinGeoR, reinMat);
  scene.add(reinL); scene.add(reinR);

  // golden motes drifting over the archipelago
  var moteGeo = new THREE.BufferGeometry();
  var motePos = new Float32Array(420 * 3);
  for (var mi = 0; mi < 420; mi++) {
    motePos[mi * 3] = rr(-105, 105);
    motePos[mi * 3 + 1] = rr(2.5, 17);
    motePos[mi * 3 + 2] = rr(-95, 75);
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  var motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
    color: 0xffd98a, size: 0.17, transparent: true, opacity: 0.42,
    depthWrite: false }));
  scene.add(motes);

  // ---------- the Festival of Six Roads (win scene dressing) ----------
  // Bunting, lanterns, feast tables and a crowd on Marrowgate plaza.
  // Hidden until the sixth delivery lands — the win shot is this
  // scene with the grade beside it, not a panel over a dark world.
  var festivalGroup = new THREE.Group();
  festivalGroup.position.set(0, 0, 26);
  festivalGroup.visible = false;
  (function buildFestival() {
    var flagColors = [0xb84a32, 0xe8b860, 0x2e7d6b, 0x38618c, 0xa63d5c];
    var poleTops = [];
    for (var i = 0; i < 8; i++) {
      var a = (i / 8) * Math.PI * 2 + 0.39;
      var px = Math.cos(a) * 10, pz = Math.sin(a) * 10;
      cyl(0.13, 0.17, 7.4, 0x5a4030, px, 2.05 + 3.7, pz, festivalGroup, 8);
      var lampBall = ball(0.42, 0xffc873, px, 9.75, pz, festivalGroup);
      lampBall.material = new THREE.MeshStandardMaterial({
        color: 0xffc873, emissive: 0xff9a3c, emissiveIntensity: 2.0 });
      var lg = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture(), transparent: true, opacity: 0.6,
        depthWrite: false }));
      lg.scale.set(4.2, 4.2, 1);
      lg.position.set(px, 9.75, pz);
      festivalGroup.add(lg);
      poleTops.push(new THREE.Vector3(px, 9.45, pz));
    }
    // bunting strings between neighbouring poles, sagging mid-span
    for (var s = 0; s < 8; s++) {
      var A = poleTops[s], B = poleTops[(s + 1) % 8];
      for (var f = 1; f < 8; f++) {
        var t = f / 8;
        var fx = A.x + (B.x - A.x) * t, fz = A.z + (B.z - A.z) * t;
        var fy = A.y + (B.y - A.y) * t - Math.sin(t * Math.PI) * 1.15;
        var flag = box(0.62, 0.85, 0.07, flagColors[(s + f) % 5],
          fx, fy - 0.45, fz, festivalGroup);
        flag.rotation.y = -Math.atan2(B.z - A.z, B.x - A.x);
        flag.castShadow = false;
      }
    }
    // two lantern strings across the plaza
    [[-10, 0, 10, 0], [0, -10, 0, 10]].forEach(function (ln, li) {
      for (var f2 = 1; f2 < 9; f2++) {
        var t2 = f2 / 9;
        var lx = ln[0] + (ln[2] - ln[0]) * t2;
        var lz = ln[1] + (ln[3] - ln[1]) * t2;
        var ly = 9.45 - Math.sin(t2 * Math.PI) * 1.5;
        var lb = ball(0.34, li ? 0xffd98a : 0xffb0a0, lx, ly, lz, festivalGroup);
        lb.material = new THREE.MeshStandardMaterial({
          color: 0xffd98a, emissive: 0xffaa44, emissiveIntensity: 1.8 });
        lb.castShadow = false;
      }
    });
    // feast tables with food, around the plaza edge
    for (var tb = 0; tb < 3; tb++) {
      var ta = tb * 2.1 + 0.8;
      var tx = Math.cos(ta) * 8.2, tz = Math.sin(ta) * 8.2;
      var table = box(3.6, 0.28, 1.5, 0xf6ead2, tx, 3.0, tz, festivalGroup);
      table.rotation.y = -ta + Math.PI / 2;
      box(3.2, 0.85, 1.2, 0x8a6238, tx, 2.45, tz, festivalGroup)
        .rotation.y = -ta + Math.PI / 2;
      for (var fd = 0; fd < 5; fd++) {
        ball(0.3, flagColors[fd % 5],
          tx + Math.cos(ta + Math.PI / 2) * (fd - 2) * 0.68, 3.42,
          tz + Math.sin(ta + Math.PI / 2) * (fd - 2) * 0.68,
          festivalGroup).castShadow = false;
      }
    }
    // the crowd: villagers from every isle, arms up, facing the green
    var cloaks = [0xb84a32, 0x2e7d6b, 0x7a4a9e, 0xc98a2d, 0xd4a017,
      0x38618c, 0x5d7a35, 0xa63d5c, 0x4a7a8c];
    for (var c = 0; c < 18; c++) {
      var ca = (c / 18) * Math.PI * 2 + rr(-0.1, 0.1);
      var cd = rr(5.2, 8.4);
      var guest = person(cloaks[c % 9], 0xe8b88a, c % 3 ? null : 0xe8b860);
      guest.position.set(Math.cos(ca) * cd, 2.05, Math.sin(ca) * cd);
      guest.rotation.y = Math.atan2(-Math.cos(ca), -Math.sin(ca));
      guest.scale.setScalar(rr(1.0, 1.18));
      var gp = guest.userData.parts;
      if (c % 2) { gp.armL.rotation.z = 2.7; gp.armR.rotation.z = -2.7; }
      else { gp.armL.rotation.z = 2.7; }
      festivalGroup.add(guest);
    }
    // golden confetti hanging over the green
    var confGeo = new THREE.BufferGeometry();
    var confPos = new Float32Array(240 * 3);
    for (var ci = 0; ci < 240; ci++) {
      var cia = rr(0, Math.PI * 2), cid = rr(1, 10.5);
      confPos[ci * 3] = Math.cos(cia) * cid;
      confPos[ci * 3 + 1] = rr(5.5, 11.5);
      confPos[ci * 3 + 2] = Math.sin(cia) * cid;
    }
    confGeo.setAttribute('position',
      new THREE.BufferAttribute(confPos, 3));
    festivalGroup.add(new THREE.Points(confGeo, new THREE.PointsMaterial({
      color: 0xffd98a, size: 0.22, transparent: true, opacity: 0.85,
      depthWrite: false })));
  })();
  scene.add(festivalGroup);

  // menu hero: mounted on the Marrowgate–Orinholt causeway, the whole
  // archipelago spread out ahead of him (v6 cover vista)
  var pos = new THREE.Vector3(26, 2.45, 16.2);
  var heading = Math.atan2(0 - 26, 26 - 16.2);
  var horsePos = pos.clone();
  var horseHeading = heading;
  state.mounted = true;
  state.hour = 17.4;
  var camYaw = Math.PI, camPitch = 0.42, camDist = 30;
  var walkPhase = 0, speedNow = 0;

  function groundHeight(x, z) {
    // islands first, then open causeway decks, then shallow sea
    var best = -0.7;
    L.VILLAGES.forEach(function (v) {
      var d = Math.hypot(x - v.x, z - v.z);
      if (d < v.r * 0.9) best = Math.max(best, 2.05);
      else if (d < v.r * 1.05) best = Math.max(best, 1.2);
    });
    state.roads.forEach(function (road) {
      if (!road.open) return;
      var A = L.villageById(road.a), B = L.villageById(road.b);
      var dx = B.x - A.x, dz = B.z - A.z;
      var t = ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz);
      if (t < 0.04 || t > 0.96) return;
      var px = A.x + dx * t, pz = A.z + dz * t;
      if (Math.hypot(x - px, z - pz) < 2.7) best = Math.max(best, 2.45);
    });
    return best;
  }

  // ---------- input ----------
  var keys = {};
  var dragging = false, lastMX = 0, lastMY = 0;
  window.addEventListener('keydown', function (e) {
    keys[e.key.toLowerCase()] = true;
    handleKey(e.key.toLowerCase());
  });
  window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });
  canvas.addEventListener('mousedown', function (e) {
    dragging = true; lastMX = e.clientX; lastMY = e.clientY;
  });
  window.addEventListener('mouseup', function () { dragging = false; });
  window.addEventListener('mousemove', function (e) {
    if (!dragging) return;
    camYaw -= (e.clientX - lastMX) * 0.005;
    camPitch = Math.max(0.12, Math.min(1.15, camPitch + (e.clientY - lastMY) * 0.004));
    lastMX = e.clientX; lastMY = e.clientY;
  });
  window.addEventListener('wheel', function (e) {
    camDist = Math.max(13, Math.min(58, camDist + Math.sign(e.deltaY) * 3));
  });

  function nearestSluice(maxD) {
    var best = null, bd = maxD || 7;
    sluices.forEach(function (s) {
      var d = Math.hypot(pos.x - s.x, pos.z - s.z);
      if (d < bd) { bd = d; best = s; }
    });
    return best;
  }
  function nearestElder(maxD) {
    var best = null, bd = maxD || 8;
    L.VILLAGES.forEach(function (v) {
      var d = Math.hypot(pos.x - v.x, pos.z - (v.z - v.r * 0.18));
      if (d < bd) { bd = d; best = v; }
    });
    return best;
  }

  function nearestContract(maxD) {
    var best = null, bd = maxD || 10;
    L.CONTRACTS.forEach(function (ct) {
      if (state.contracts[ct.road]) return;
      var road = state.roads.filter(function (r) { return r.id === ct.road; })[0];
      if (!road || !road.open) return; // drowned road: job unreachable
      var A = L.villageById(road.a), B = L.villageById(road.b);
      var mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;
      var d = Math.hypot(pos.x - mx, pos.z - mz);
      if (d < bd) { bd = d; best = ct; }
    });
    return best;
  }
  function workContract() {
    var ct = nearestContract(11);
    if (!ct) return;
    state.contracts[ct.road] = true;
    state.contractsDone += 1;
    state.pearls += ct.reward;
    if (state.contractsDone >= 6) awardSeal('Horse of the Causeways');
    toast('ROAD CONTRACT · ' + ct.name + ' done (' + state.contractsDone +
      '/12) · +' + ct.reward + ' pearls', 5200);
    updateHUD();
  }

  function handleKey(k) {
    if (state.mode === 'menu') {
      if (k === 'enter' || k === ' ') startGame();
      return;
    }
    if (state.mode === 'end') {
      if (k === 'r' || k === 'enter') restart();
      return;
    }
    if (state.mode === 'dilemma') {
      if (k === 'escape') closeDilemma();
      var n = parseInt(k, 10);
      if (n >= 1 && n <= 6) chooseDrown(n - 1);
      return;
    }
    if (k === 'm') { toggleMap(); return; }
    if (k === 'l') { toggleLedger(); return; }
    if (k === 'escape') {
      if (state.mode === 'map') toggleMap();
      if (state.mode === 'ledger') toggleLedger();
      return;
    }
    if (state.mode !== 'play') return;
    if (k === 'e') interact();
    if (k === 'c') workContract();
    if (k === 'f') toggleHorse();
    if (k === 'b') buyGoods();
    if (k === 'n') sellGoods();
    if (k === 'r') restart();
  }

  function toggleHorse() {
    if (state.mounted) {
      state.mounted = false;
      horsePos.copy(pos).add(new THREE.Vector3(2.2, 0, 1.5));
      toast('You leave the horse grazing. F to mount again.');
    } else if (Math.hypot(pos.x - horsePos.x, pos.z - horsePos.z) < 9) {
      state.mounted = true;
      toast('Mounted. Shift to gallop — the roads are long and the days are seven.');
    } else {
      toast('Your horse is not nearby. It waits where you left it.');
    }
  }

  var toastTimer = null;
  function toast(text, ms) {
    $('toast').textContent = text;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $('toast').textContent = ''; }, ms || 4200);
  }

  // ---------- quests, dilemma, ledger ----------
  function currentQuest() { return L.QUESTS[state.quest] || null; }
  function cargoCap() { return state.gifts.marrowgate ? 10 : 6; }
  function sealCount() { return Object.keys(state.seals).length; }
  function awardSeal(name) {
    if (!state.seals[name]) {
      state.seals[name] = true;
      toast('LEDGER SEAL · ' + name + ' (' + sealCount() + '/12)', 4600);
    }
  }
  function checkGifts(villageId) {
    if ((state.reputation[villageId] || 0) >= 1 && !state.gifts[villageId]) {
      state.gifts[villageId] = true;
      var gift = L.GIFTS.filter(function (g) { return g.village === villageId; })[0];
      toast('ELDER GIFT · ' + gift.name + ' — ' + gift.effect +
        ' (' + Object.keys(state.gifts).length + '/9)', 5600);
      if (villageId === 'lumenfell') playerLight.distance = 34;
    }
  }
  function currentPetition() {
    var pet = L.PETITIONS[state.petition];
    return pet && pet.day === state.day ? pet : null;
  }

  function updateHUD() {
    var q = currentQuest();
    if (q) {
      $('obj-kicker').textContent = 'CHAPTER ' + (state.quest + 1) + ' · ' + q.chapter;
      $('obj-text').textContent = state.carrying
        ? 'Deliver the ' + q.item + ' to ' + L.villageById(q.to).name + '.'
        : q.brief;
      var route = L.routeExists(state.roads, q.from, q.to);
      $('obj-sub').textContent = state.carrying
        ? (route ? 'An open road runs there. Ride, Warden.'
                 : 'No open road reaches it. Turn a sluice — and choose who pays.')
        : 'Collect it from ' + L.villageById(q.from).elder + ' in ' +
          L.villageById(q.from).name + '. ' + q.why.split('.')[0] + '.';
    } else {
      $('obj-kicker').textContent = 'THE FESTIVAL OF SIX ROADS';
      $('obj-text').textContent = 'Every delivery made.';
      $('obj-sub').textContent = 'The ledger is closed. The sea keeps its six roads.';
    }
    var split = L.populationSplit(state.roads);
    var hh = Math.floor(state.hour), mm = Math.floor((state.hour - hh) * 60);
    $('clock-day').textContent = 'DAY ' + state.day + ' OF 7';
    $('clock-tide').textContent = 'TIDE ' + String(hh).padStart(2, '0') + ':' +
      String(mm).padStart(2, '0') + ' · ROADS OPEN ' + L.openCount(state.roads) + '/12';
    $('clock-pop').textContent = 'CONNECTED ' + split.connected +
      ' · CUT OFF ' + split.cutOff;
    $('stamina-fill').style.width = Math.round(state.stamina * 100) + '%';
    $('warden-sub').textContent = 'PEARLS ' + state.pearls + ' · CARGO ' +
      state.cargo.length + '/' + cargoCap() + ' · ERRANDS ' + state.errandsDone +
      '/12 · PETITIONS ' + state.petitionsDone + '/7' +
      ' · CONTRACTS ' + state.contractsDone + '/12 · SEALS ' + sealCount() +
      '/12' + (state.mounted ? ' · MOUNTED' : '');
  }

  function interact() {
    var sluice = nearestSluice(8);
    var elder = nearestElder(9);
    var q = currentQuest();
    if (elder && q) {
      if (!state.carrying && elder.id === q.from) {
        state.carrying = true;
        toast(L.villageById(q.from).elder + ' hands you the ' + q.item +
          '. “Mind who you drown for us, Warden.”');
        updateHUD();
        return;
      }
      if (state.carrying && elder.id === q.to) { deliver(); return; }
    }
    if (sluice) {
      if (sluice.road.open) {
        toast('This causeway stands open: ' + L.roadLabel(sluice.road) +
          '. To drown it, raise another road in its place.');
      } else {
        openDilemma(sluice.road);
      }
      return;
    }
    var pet = currentPetition();
    if (elder && pet && state.petitionActive && elder.id === pet.to) {
      state.petitionActive = false;
      state.petitionsDone += 1;
      state.petition += 1;
      state.pearls += pet.reward;
      state.reputation[elder.id] = Math.min(2, (state.reputation[elder.id] || 0) + 1);
      toast('Petition answered before dusk (' + state.petitionsDone + '/7). ' +
        elder.elder + ' pays ' + pet.reward + ' pearls.', 5400);
      checkGifts(elder.id);
      if (state.petitionsDone >= 3) awardSeal('Petition Keeper');
      updateHUD();
      return;
    }
    if (elder && pet && !state.petitionActive && elder.id === pet.from) {
      state.petitionActive = true;
      toast('Petition taken: ' + pet.item + ' to ' +
        L.villageById(pet.to).name + ' before dusk, ' + pet.reward +
        ' pearls. The roads decide.', 5600);
      updateHUD();
      return;
    }
    var er = L.ERRANDS[state.errand];
    if (elder && er && state.errandActive && elder.id === er.to) {
      state.errandActive = false;
      state.errandsDone += 1;
      state.errand += 1;
      state.pearls = Math.min(18, state.pearls + 1);
      state.reputation[elder.id] = Math.min(2, (state.reputation[elder.id] || 0) + 1);
      toast('Errand done (' + state.errandsDone + '/12). ' + elder.elder +
        ' pays a salt pearl and remembers the Warden kindly.', 5200);
      checkGifts(elder.id);
      if (state.errandsDone >= 6) awardSeal('Errand Friend');
      updateHUD();
      return;
    }
    if (elder && er && !state.errandActive && elder.id === er.from) {
      state.errandActive = true;
      toast(elder.elder + ' asks an errand: carry ' + er.item + ' to ' +
        L.villageById(er.to).name + '. The roads decide if you can.', 5600);
      updateHUD();
      return;
    }
    if (elder) {
      var seen = L.connectedSet(state.roads);
      var rep = state.reputation[elder.id] || 0;
      var price = !seen[elder.id] ? 'famine prices ×3 — we are cut off'
        : rep > 0 ? 'friend prices ×0.8 — the Warden is remembered'
        : rep < 0 ? 'cold prices ×1.5 — we remember the drowning'
        : 'fair prices ×1';
      toast(elder.elder + ' of ' + elder.name + ': ' + elder.pop + ' villagers, ' +
        elder.goods + ', ' + price + '. B buys for 2 pearls, N sells cargo here.', 5400);
    }
  }

  function buyGoods() {
    var elder = nearestElder(9);
    if (!elder) { toast('No elder nearby to trade with.'); return; }
    if (state.cargo.length >= cargoCap()) {
      toast('Saddlebags full (' + cargoCap() + '). Sell somewhere hungrier.');
      return;
    }
    if (state.pearls < 2) { toast('Goods cost 2 pearls. You carry ' + state.pearls + '.'); return; }
    state.pearls -= 2;
    state.cargo.push(elder.id);
    toast('Bought ' + elder.goods + ' from ' + elder.name + ' for 2 pearls. ' +
      'Cargo ' + state.cargo.length + '/' + cargoCap() +
      ' — cut-off villages pay ×3.', 5000);
    updateHUD();
  }
  function sellGoods() {
    var elder = nearestElder(9);
    if (!elder) { toast('No elder nearby to trade with.'); return; }
    if (!state.cargo.length) { toast('No cargo to sell. B buys village goods for 2 pearls.'); return; }
    var seen = L.connectedSet(state.roads);
    var total = 0, famine = false;
    state.cargo.forEach(function (fromId) {
      total += L.tradePrice(state.roads, fromId, elder.id,
        state.reputation[elder.id] || 0) + (state.gifts.orinholt ? 1 : 0);
      if (!seen[elder.id] && fromId !== elder.id) famine = true;
    });
    state.cargo = [];
    state.pearls += total;
    state.trades += 1;
    toast('Sold the cargo in ' + elder.name + ' for ' + total + ' pearls' +
      (famine ? ' — famine prices, because your roads cut them off.' : '.'), 5400);
    if (state.trades >= 3) awardSeal('Salt Merchant');
    if (famine) awardSeal('Famine Runner');
    updateHUD();
  }

  function deliver() {
    var q = currentQuest();
    state.carrying = false;
    state.deliveries += 1;
    state.reputation[q.to] = Math.min(2, (state.reputation[q.to] || 0) + 1);
    state.quest += 1;
    if (state.quest >= L.QUESTS.length) { endGame(true); return; }
    var next = currentQuest();
    checkGifts(q.to);
    toast('Delivered. ' + L.villageById(q.to).name + ' eats tonight. Next: ' +
      next.brief, 5600);
    updateHUD();
  }

  var dilemmaOptions = [];
  function openDilemma(road) {
    state.mode = 'dilemma';
    state.pendingRaise = road;
    hideHUD();
    var seenBefore = L.connectedSet(state.roads);
    road.open = true; // simulate the raised road to name everyone it saves
    var seenAfter = L.connectedSet(state.roads);
    road.open = false;
    var reconnected = L.VILLAGES.filter(function (v) {
      return !seenBefore[v.id] && seenAfter[v.id];
    });
    var gainPop = reconnected.reduce(function (s, v) { return s + v.pop; }, 0);
    $('dilemma-title').textContent = 'Open ' + L.roadLabel(road) + '?';
    $('dilemma-gain').textContent = 'GAIN · ' + (gainPop > 0
      ? reconnected.map(function (v) { return v.name; }).join(' + ') +
        ' · ' + gainPop + ' villagers'
      : 'a shorter road between connected villages');
    dilemmaOptions = state.roads.filter(function (r) { return r.open; });
    var boxEl = $('dilemma-options');
    boxEl.innerHTML = '';
    dilemmaOptions.forEach(function (r, i) {
      var cost = L.drownCost(state.roads, r.id);
      var btn = document.createElement('button');
      btn.className = 'dopt';
      var loseText = cost.newlyCut.length
        ? cost.newlyCut.map(function (v) { return v.name; }).join(' + ') +
          ' cut off (' + cost.villagersCut + ') · ' +
          cost.goodsLost.join(', ') + ' lost'
        : 'no village cut off — only a longer road home';
      btn.innerHTML = '<b>' + (i + 1) + '. DROWN ' + L.roadLabel(r) + '</b><br>' + loseText;
      btn.addEventListener('click', function () { chooseDrown(i); });
      boxEl.appendChild(btn);
    });
    $('dilemma').classList.remove('hidden');
    $('prompt').textContent = '';
    drawMap($('dilemma-map'), true, true);
  }
  function closeDilemma() {
    state.mode = 'play';
    state.pendingRaise = null;
    showHUD();
    $('dilemma').classList.add('hidden');
  }
  function chooseDrown(index) {
    var raise = state.pendingRaise;
    var drown = dilemmaOptions[index];
    if (!raise || !drown) return;
    var cost = L.drownCost(state.roads, drown.id);
    var seenBefore = L.connectedSet(state.roads);
    var result = L.applyChoice(state.roads, raise.id, drown.id);
    if (!result.ok) { toast('The sluice refuses: ' + result.error + '.'); return; }
    sluices.forEach(function (s) {
      if (s.road.id === raise.id || s.road.id === drown.id) s.spin = 6;
    });
    roadMeshes[raise.id].targetY = 1.55;
    roadMeshes[drown.id].targetY = -1.5;
    var seenAfter = L.connectedSet(state.roads);
    var gained = L.VILLAGES.filter(function (v) {
      return !seenBefore[v.id] && seenAfter[v.id];
    });
    var lost = cost.newlyCut;
    state.ledger.push({
      day: state.day,
      raised: L.roadLabel(raise),
      drowned: L.roadLabel(drown),
      gainText: gained.length
        ? gained.map(function (v) { return v.name; }).join(' + ') + ' reconnected'
        : 'a shorter road',
      loseText: lost.length
        ? lost.map(function (v) { return v.name; }).join(' + ') + ' cut off (' +
          cost.villagersCut + ' villagers)'
        : 'no village cut off'
    });
    lost.forEach(function (v) {
      state.reputation[v.id] = Math.max(-2, (state.reputation[v.id] || 0) - 1);
    });
    awardSeal('First Choosing');
    if (state.ledger.length >= 3) awardSeal('Six Roads Kept');
    if (!lost.length) awardSeal('No Village Forgotten');
    advanceTime(2); // turning the great sluices takes two hours
    closeDilemma();
    toast('The sea takes ' + L.roadLabel(drown) + '. ' +
      (lost.length ? lost.map(function (v) { return v.name; }).join(' + ') +
        ' watches the water rise.' : 'Six roads stand. Six roads sleep.'),
      5600);
    updateHUD();
  }

  function advanceTime(hours) {
    state.hour += hours;
    while (state.hour >= 24) {
      state.hour -= 24;
      state.day += 1;
      if (state.day > L.DAYS && !state.over) { endGame(false); return; }
      var missed = L.PETITIONS[state.petition];
      if (missed && missed.day < state.day) {
        state.petitionsMissed += 1;
        state.petitionActive = false;
        state.petition += 1;
        state.reputation[missed.to] =
          Math.max(-2, (state.reputation[missed.to] || 0) - 1);
        toast('The petition from ' + L.villageById(missed.from).name +
          ' expired at dusk. ' + L.villageById(missed.to).name +
          ' remembers.', 5600);
      } else {
        toast('Day ' + state.day + ' of 7. The tide ledger waits for no one.');
      }
    }
    updateHUD();
  }

  function toggleMap() {
    if (state.mode === 'map') {
      state.mode = 'play';
      showHUD();
      $('fullmap').classList.add('hidden');
    } else if (state.mode === 'play') {
      state.mode = 'map';
      hideHUD();
      $('fullmap').classList.remove('hidden');
      drawMap($('fullmap-canvas'), true);
    }
  }
  function toggleLedger() {
    if (state.mode === 'ledger') {
      state.mode = 'play';
      $('ledger').classList.add('hidden');
    } else if (state.mode === 'play') {
      state.mode = 'ledger';
      var rows = $('ledger-rows');
      rows.innerHTML = state.ledger.length ? '' :
        '<div class="ledger-row">No choices yet. Every road is as the sea left it.</div>';
      state.ledger.forEach(function (entry, i) {
        var div = document.createElement('div');
        div.className = 'ledger-row';
        div.innerHTML = (i + 1) + '. Day ' + entry.day + ' — opened <span class="gain">' +
          entry.raised + '</span> (' + entry.gainText + '), drowned <span class="lose">' +
          entry.drowned + '</span> (' + entry.loseText + ')';
        rows.appendChild(div);
      });
      $('ledger').classList.remove('hidden');
    }
  }

  function drawMap(cv, full, compact) {
    var g = cv.getContext('2d');
    var W = cv.width, H = cv.height;
    var seaGrad = g.createLinearGradient(0, 0, 0, H);
    seaGrad.addColorStop(0, '#17506e');
    seaGrad.addColorStop(1, '#0d3049');
    g.fillStyle = seaGrad; g.fillRect(0, 0, W, H);
    // sea sparkle, round not square
    g.fillStyle = 'rgba(159,216,201,0.2)';
    for (var i = 0; i < 110; i++) {
      g.beginPath();
      g.arc((i * 137) % W, (i * 89) % H, 1.8, 0, Math.PI * 2);
      g.fill();
    }
    function px(x) { return (x + 86) / 172 * W; }
    function pz(z) {
      return full ? 54 + (z + 84) / 144 * (H - 96) : (z + 92) / 168 * H;
    }
    state.roads.forEach(function (road) {
      var A = L.villageById(road.a), B = L.villageById(road.b);
      g.strokeStyle = road.open ? '#e8b860' : 'rgba(90,120,150,0.55)';
      g.lineWidth = road.open ? (full ? 7 : 4) : (full ? 4 : 2);
      g.setLineDash(road.open ? [] : [7, 7]);
      g.beginPath(); g.moveTo(px(A.x), pz(A.z)); g.lineTo(px(B.x), pz(B.z)); g.stroke();
      g.setLineDash([]);
    });
    var seen = L.connectedSet(state.roads);
    L.VILLAGES.forEach(function (v) {
      // isle disc with sand rim, sized by the real island
      var ir = full ? v.r * (compact ? 1.32 : 1.55) : v.r * 0.85;
      g.beginPath();
      g.fillStyle = '#e8d09a';
      g.arc(px(v.x), pz(v.z), ir, 0, Math.PI * 2); g.fill();
      g.beginPath();
      g.fillStyle = seen[v.id] ? '#4c9a52' : '#5f7268';
      g.arc(px(v.x), pz(v.z), ir * 0.82, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(246,234,210,0.85)'; g.lineWidth = 2; g.stroke();
      // roof-colour house mark at the village heart
      g.fillStyle = '#' + v.roof.toString(16).padStart(6, '0');
      var hs = full ? 11 : 7;
      g.beginPath();
      g.moveTo(px(v.x) - hs, pz(v.z) + hs * 0.5);
      g.lineTo(px(v.x), pz(v.z) - hs);
      g.lineTo(px(v.x) + hs, pz(v.z) + hs * 0.5);
      g.closePath(); g.fill();
      if (full) {
        var rep = state.reputation[v.id] || 0;
        var price = !seen[v.id] ? '×3 famine' : rep > 0 ? '×0.8 friend'
          : rep < 0 ? '×1.5 cold' : '×1 fair';
        g.fillStyle = '#fff3da';
        g.font = 'bold ' + (compact ? 21 : 22) + 'px Georgia, serif';
        g.textAlign = 'center';
        g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 5;
        var nameText = v.name + ' · ' + v.pop;
        var nameW = g.measureText(nameText).width;
        var nameX = Math.max(nameW / 2 + 6,
          Math.min(W - nameW / 2 - 6, px(v.x)));
        g.fillText(nameText, nameX, pz(v.z) - ir - 8);
        g.font = (compact ? 16 : 18) + 'px Georgia, serif';
        g.fillStyle = seen[v.id] ? '#9fe8b0' : '#ffb59a';
        var goodsText = (compact || seen[v.id]
          ? v.goods : 'CUT OFF · ' + v.goods) + ' · ' + price;
        var goodsW = g.measureText(goodsText).width;
        var goodsX = Math.max(goodsW / 2 + 6,
          Math.min(W - goodsW / 2 - 6, px(v.x)));
        g.fillText(goodsText, goodsX, pz(v.z) + ir + 24);
        g.shadowBlur = 0;
      }
    });
    var petM = currentPetition();
    if (full && !compact && petM) {
      var pv = L.villageById(state.petitionActive ? petM.to : petM.from);
      g.fillStyle = '#ffd98a'; g.font = 'bold 30px Georgia, serif';
      g.textAlign = 'center';
      g.fillText('!', px(pv.x) + 30, pz(pv.z) - 18);
      g.font = 'bold 19px Georgia, serif'; g.fillStyle = '#ffe9b8';
      g.fillText('PETITION · ' + petM.item + ' → ' + L.villageById(petM.to).name +
        ' · ' + petM.reward + ' pearls · expires dusk', W / 2, H - 22);
    }
    // warden marker
    g.fillStyle = '#ffdf9e';
    g.beginPath(); g.arc(px(pos.x), pz(pos.z), full ? 8 : 5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#8c2f39'; g.lineWidth = 3; g.stroke();
    if (full) {
      g.fillStyle = '#fff3da'; g.textAlign = 'left';
      g.font = 'bold ' + (compact ? 24 : 27) + 'px Georgia, serif';
      g.fillText(compact ? '6 OF 12 ROADS OPEN, ALWAYS'
        : 'DROWNLEDGER CHART — 6 OF 12 ROADS OPEN, ALWAYS', 24, 40);
    }
  }

  function endGame(won) {
    state.over = true;
    state.won = won;
    state.mode = 'end';
    hideHUD();
    festivalGroup.visible = won;
    var split = L.populationSplit(state.roads);
    if (won) { awardSeal('Festival Bringer'); }
    if (split.cutOff === 0) awardSeal('Kinder Ledger');
    var grade = L.ledgerGrade(state.deliveries, split.connected, state.pearls,
      state.errandsDone * 6 + state.petitionsDone * 10 + state.contractsDone * 5 + sealCount() * 8 +
      Object.keys(state.gifts).length * 6);
    $('end-kicker').textContent = won
      ? 'QUEST COMPLETE · FESTIVAL OF SIX ROADS'
      : 'DAY 8 DAWNS · THE FESTIVAL THAT NEVER WAS';
    $('end-title').innerHTML = won
      ? 'EVERY VILLAGE FED,<br>ONE ROAD UNDER'
      : 'THE SEA KEPT<br>ITS SIX ROADS';
    var rows = $('end-rows');
    rows.innerHTML = '';
    var lines = [
      'Deliveries ' + state.deliveries + '/6 · connected ' +
        split.connected + ' · cut off ' + split.cutOff,
      'Pearls ' + state.pearls + ' · errands ' + state.errandsDone +
        '/12 · petitions ' + state.petitionsDone + '/7',
      'Contracts ' + state.contractsDone + '/12 · seals ' + sealCount() +
        '/12 · gifts ' + Object.keys(state.gifts).length + '/9 · trades ' +
        state.trades,
      'Ledger choices: ' + state.ledger.length + ' — who paid:'
    ];
    state.ledger.slice(-3).forEach(function (entry) {
      lines.push('Opened ' + entry.raised + ' · drowned ' +
        entry.drowned + ' (' + entry.loseText + ')');
    });
    lines.forEach(function (line) {
      var div = document.createElement('div');
      div.className = 'ledger-row';
      div.textContent = line;
      rows.appendChild(div);
    });
    $('end-grade').textContent = 'LEDGER GRADE · ' + grade +
      (won ? ' · REMEMBERED' : ' · TRY ANOTHER LEDGER');
    $('endscreen').classList.remove('hidden');
    $('dilemma').classList.add('hidden');
  }

  function showHUD() {
    document.querySelectorAll('.hud').forEach(function (el) {
      el.classList.remove('hidden');
    });
  }
  function hideHUD() {
    document.querySelectorAll('.hud').forEach(function (el) {
      el.classList.add('hidden');
    });
  }
  function startGame() {
    festivalGroup.visible = false;
    state.mode = 'play';
    state.mounted = false;
    state.hour = 6.2;
    pos.set(0, 2.05, 34);
    horsePos.set(4.5, 2.05, 36);
    heading = Math.PI; horseHeading = Math.PI * 0.8;
    camYaw = Math.PI; camPitch = 0.42; camDist = 30;
    camera.position.set(0, 18, 64);
    showHUD();
    $('menu').classList.add('hidden');
    $('howto').classList.add('hidden');
    updateHUD();
    toast('Chapter 1: the fever medicine waits in MARROWGATE. E to take it from Elder Wren.', 5600);
  }
  function restart() {
    festivalGroup.visible = false;
    var mode = 'play';
    state = freshState();
    state.mode = mode;
    state.roads.forEach(function (road) {
      roadMeshes[road.id].targetY = road.open ? 1.55 : -1.5;
      roadMeshes[road.id].deck.position.y = roadMeshes[road.id].targetY;
    });
    pearlMeshes.forEach(function (p) {
      p.taken = false; p.mesh.visible = true; p.halo.visible = true;
    });
    pos.set(0, 2.05, 34);
    horsePos.set(4.5, 2.05, 36);
    heading = Math.PI; camYaw = Math.PI;
    showHUD();
    $('menu').classList.add('hidden');
    $('endscreen').classList.add('hidden');
    $('dilemma').classList.add('hidden');
    $('fullmap').classList.add('hidden');
    $('ledger').classList.add('hidden');
    updateHUD();
    toast('A new ledger, Warden. Six roads stand. Choose better, or choose kinder.');
  }
  $('btn-start').addEventListener('click', startGame);
  $('btn-how').addEventListener('click', function () {
    $('howto').classList.remove('hidden');
  });
  $('btn-how-close').addEventListener('click', function () {
    $('howto').classList.add('hidden');
  });
  $('btn-restart').addEventListener('click', restart);

  // ---------- simulation ----------
  var clock = new THREE.Clock();
  var elapsed = 0;
  var minimapTimer = 0;

  function animatePerson(mesh, phase, amount) {
    var p = mesh.userData.parts;
    if (!p) return;
    var swing = Math.sin(phase) * 0.55 * amount;
    p.legL.rotation.set(swing, 0, 0);
    p.legR.rotation.set(-swing, 0, 0);
    p.legL.position.set(-0.2, 0.38, 0);
    p.legR.position.set(0.2, 0.38, 0);
    p.armL.rotation.set(-swing * 0.8, 0, 0.35);
    p.armR.rotation.set(swing * 0.8, 0, -0.35);
    p.armL.position.set(-0.52, 1.15, 0);
    p.armR.position.set(0.52, 1.15, 0);
  }
  // SEATED astride the saddle: thighs forward, shins down the horse's
  // flanks, arms forward holding the reins. Never standing on the horse.
  function poseRider(mesh, phase, moving) {
    var p = mesh.userData.parts;
    if (!p) return;
    var bob = moving ? Math.sin(phase) * 0.06 : 0;
    p.legL.rotation.set(-1.18 + bob, 0, 0.52);
    p.legR.rotation.set(-1.18 - bob, 0, -0.52);
    p.legL.position.set(-0.44, 0.62, 0.3);
    p.legR.position.set(0.44, 0.62, 0.3);
    p.armL.rotation.set(-0.92, 0, 0.28);
    p.armR.rotation.set(-0.92, 0, -0.28);
    p.armL.position.set(-0.5, 1.32, 0.18);
    p.armR.position.set(0.5, 1.32, 0.18);
    if (mesh.userData.scarfTail) {
      mesh.userData.scarfTail.rotation.x =
        0.35 + (moving ? Math.sin(phase * 0.7) * 0.22 + 0.3 : 0);
    }
  }

  function update(dt) {
    elapsed += dt;
    // sea swell
    var posAttr = seaGeo.attributes.position;
    for (var i = 0; i < posAttr.count; i++) {
      var bx = seaBase[i * 3], by = seaBase[i * 3 + 1];
      posAttr.array[i * 3 + 2] =
        Math.sin(bx * 0.055 + elapsed * 1.15) * 0.32 +
        Math.cos(by * 0.07 + elapsed * 0.8) * 0.26;
    }
    posAttr.needsUpdate = true;
    seaUniforms.uTime.value = elapsed;
    // roads rising / drowning
    state.roads.forEach(function (road) {
      var rm = roadMeshes[road.id];
      rm.deck.position.y += (rm.targetY - rm.deck.position.y) * Math.min(1, dt * 0.9);
    });
    sluices.forEach(function (s) {
      if (s.spin > 0) { s.wheel.rotation.z += dt * 3.2; s.spin -= dt; }
    });
    windmills.forEach(function (w, i) { w.rotation.z += dt * (0.55 + i * 0.13); });
    clouds.forEach(function (c) {
      c.position.x += dt * c.userData.speed;
      if (c.position.x > 270) c.position.x = -270;
    });
    villagers.forEach(function (v) {
      var t = elapsed * v.speed + v.phase;
      v.mesh.position.x = v.cx + Math.cos(t) * v.rad;
      v.mesh.position.z = v.cz + Math.sin(t) * v.rad;
      v.mesh.rotation.y = -t - Math.PI / 2 + Math.PI;
      animatePerson(v.mesh, elapsed * 6 + v.phase, 0.7);
    });
    boats.forEach(function (b) {
      var t = elapsed * b.speed + b.phase;
      b.mesh.position.set(b.cx + Math.cos(t) * b.rad,
        0.25 + Math.sin(elapsed * 1.3 + b.phase) * 0.22,
        b.cz + Math.sin(t) * b.rad);
      b.mesh.rotation.y = -t;
      b.mesh.rotation.z = Math.sin(elapsed + b.phase) * 0.05;
    });
    birds.forEach(function (b) {
      var t = elapsed * b.speed + b.phase;
      b.mesh.position.set(b.cx + Math.cos(t) * b.rad,
        b.h + Math.sin(elapsed * 0.9 + b.phase) * 1.6,
        b.cz + Math.sin(t) * b.rad);
      b.mesh.rotation.y = -t;
      var flap = Math.sin(elapsed * 9 + b.phase) * 0.65;
      b.wl.rotation.z = flap; b.wr.rotation.z = -flap;
    });
    pearlMeshes.forEach(function (p) {
      if (p.taken) return;
      p.mesh.position.y = 2.6 + Math.sin(elapsed * 2 + p.phase) * 0.35;
      p.halo.position.y = p.mesh.position.y;
      p.halo.rotation.z += dt * 1.4;
    });

    if (state.mode === 'play') {
      // movement, camera-relative
      var fwd = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
      var side = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
      var gallop = (keys.shift && state.stamina > 0.02) ? 1 : 0;
      var baseSpeed = state.mounted ? (gallop ? (state.gifts.pellwick ? 27 : 24) : 13.5) : (gallop ? 11.5 : 7.2);
      var inSea = groundHeight(pos.x, pos.z) < 0.5;
      if (inSea && !state.mounted) baseSpeed *= 0.45;
      if (fwd || side) {
        var moveAng = Math.atan2(side, fwd) + camYaw + Math.PI;
        // turn smoothly toward the move direction, never snap
        var turn = moveAng - heading;
        while (turn > Math.PI) turn -= Math.PI * 2;
        while (turn < -Math.PI) turn += Math.PI * 2;
        heading += turn * Math.min(1, dt * 7);
        pos.x += Math.sin(moveAng) * baseSpeed * dt;
        pos.z += Math.cos(moveAng) * baseSpeed * dt;
        speedNow = baseSpeed;
        walkPhase += dt * (state.mounted ? 9 : 8.5) * (gallop ? 1.35 : 1);
        if (gallop) state.stamina = Math.max(0, state.stamina - dt * (state.gifts.velmara ? 0.08 : 0.16));
      } else {
        speedNow *= Math.max(0, 1 - dt * 8);
      }
      if (!gallop) state.stamina = Math.min(1, state.stamina + dt * (state.gifts.brineholm ? 0.15 : 0.09));
      var bound = 118;
      pos.x = Math.max(-bound, Math.min(bound, pos.x));
      pos.z = Math.max(-bound, Math.min(bound, pos.z));
      // tide clock: a full day in about six minutes of riding
      advanceTime(dt * 0.066);
      // pearls
      pearlMeshes.forEach(function (p) {
        if (!p.taken && Math.hypot(pos.x - p.x, pos.z - p.z) < 3.2) {
          p.taken = true; p.mesh.visible = false; p.halo.visible = false;
          state.pearls += 1;
          if (state.pearls >= 9) awardSeal('Pearl Diver');
          toast('Salt pearl ' + state.pearls + '. The drowned roads keep their jewellery.');
          updateHUD();
        }
      });
      // context prompt
      var sluice = nearestSluice(8);
      var elder = nearestElder(9);
      var q = currentQuest();
      var prompt = '';
      if (elder && q && !state.carrying && elder.id === q.from) {
        prompt = 'E · Take the ' + q.item + ' from ' + elder.elder;
      } else if (elder && q && state.carrying && elder.id === q.to) {
        prompt = 'E · Deliver the ' + q.item + ' to ' + elder.elder;
      } else if (sluice && !sluice.road.open) {
        prompt = 'E · Turn the sluice: open ' + L.roadLabel(sluice.road) +
          ' — another road drowns';
      } else if (sluice) {
        prompt = L.roadLabel(sluice.road) + ' stands open · 6 of 12, always';
      } else if (elder && L.ERRANDS[state.errand] && state.errandActive &&
                 elder.id === L.ERRANDS[state.errand].to) {
        prompt = 'E · Finish the errand for ' + elder.elder;
      } else if (elder && L.ERRANDS[state.errand] && !state.errandActive &&
                 elder.id === L.ERRANDS[state.errand].from) {
        prompt = 'E · Take an errand from ' + elder.elder + ' (' +
          state.errandsDone + '/12 done)';
      } else if (elder && currentPetition() && !state.petitionActive &&
                 elder.id === currentPetition().from) {
        prompt = 'E · Take today\'s petition from ' + elder.elder + ' (expires dusk)';
      } else if (elder && currentPetition() && state.petitionActive &&
                 elder.id === currentPetition().to) {
        prompt = 'E · Answer the petition for ' + elder.elder;
      } else if (elder) {
        prompt = 'E · Talk · B buy ' + elder.goods + ' (2 pearls)' +
          (state.cargo.length ? ' · N sell cargo' : '');
      } else if (nearestContract(11)) {
        var ctNow = nearestContract(11);
        prompt = 'C · Road contract: ' + ctNow.name + ' (+' + ctNow.reward +
          ' pearls · ' + state.contractsDone + '/12)';
      } else if (!state.mounted &&
                 Math.hypot(pos.x - horsePos.x, pos.z - horsePos.z) < 7) {
        prompt = 'F · Mount your horse';
      }
      $('prompt').textContent = prompt;
      minimapTimer -= dt;
      if (minimapTimer <= 0) {
        minimapTimer = 0.25;
        drawMap($('minimap'), false);
        updateHUD();
      }
    }

    // place warden + horse
    var gy = groundHeight(pos.x, pos.z);
    if (state.mounted) {
      horsePos.copy(pos);
      horseHeading = heading;
      // saddle top sits ~4.0 above the deck; the Warden's seat rests
      // on it, legs astride — origin lowered so he SITS, not stands
      player.position.set(pos.x, gy + 3.3 +
        (speedNow > 0.4 ? Math.abs(Math.sin(walkPhase)) * 0.1 : 0), pos.z);
      player.rotation.y = heading;
      poseRider(player, walkPhase, speedNow > 0.4);
    } else {
      player.position.set(pos.x, gy + Math.abs(Math.sin(walkPhase)) * 0.12, pos.z);
      player.rotation.y = heading;
      animatePerson(player, walkPhase, speedNow > 0.4 ? 1 : 0);
    }
    horse.position.set(horsePos.x, groundHeight(horsePos.x, horsePos.z), horsePos.z);
    horse.rotation.y = horseHeading - Math.PI / 2;
    // reins from the seated Warden's hands to the bridle
    var showReins = state.mounted;
    reinL.visible = reinR.visible = showReins;
    if (showReins) {
      var fwdX = Math.sin(heading), fwdZ = Math.cos(heading);
      var sideX = Math.cos(heading), sideZ = -Math.sin(heading);
      var handY = gy + 4.82, bitY = gy + 3.95;
      [[reinGeoL, -0.62], [reinGeoR, 0.62]].forEach(function (pair) {
        var arr = pair[0].attributes.position.array;
        arr[0] = pos.x + fwdX * 0.95 + sideX * pair[1];
        arr[1] = handY;
        arr[2] = pos.z + fwdZ * 0.95 + sideZ * pair[1];
        arr[3] = pos.x + fwdX * 3.95 + sideX * pair[1] * 0.35;
        arr[4] = bitY;
        arr[5] = pos.z + fwdZ * 3.95 + sideZ * pair[1] * 0.35;
        pair[0].attributes.position.needsUpdate = true;
      });
    }
    motes.rotation.y = elapsed * 0.006;
    smokeSprites.forEach(function (sm, i) {
      sm.material.opacity = 0.2 + Math.sin(elapsed * 0.7 + i * 1.7) * 0.09;
      sm.position.y += Math.sin(elapsed * 0.5 + i) * 0.0016;
    });
    flagMeshes.forEach(function (fl, i) {
      fl.rotation.y = Math.sin(elapsed * 3.1 + i * 0.9) * 0.38;
    });
    if (state.mounted && speedNow > 0.4) {
      horse.userData.legs.forEach(function (leg, i) {
        leg.rotation.z = Math.sin(walkPhase + (i % 2) * Math.PI) * 0.5;
      });
      horse.position.y += Math.abs(Math.sin(walkPhase)) * 0.22;
    }

    // day / dusk / night light from the tide clock
    var dayFrac = state.hour / 24;
    var sunAmt = Math.max(0.12, Math.sin(dayFrac * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.62);
    sunLight.intensity = 0.35 + sunAmt * 1.3;
    hemi.intensity = 0.42 + sunAmt * 0.48;
    lanternLights.forEach(function (p) { p.intensity = 1.5 - sunAmt; });
    playerLight.intensity = 1.7 - sunAmt * 0.8;

    // camera: orbit behind the warden, menu drifts over the archipelago
    if (state.mode === 'menu') {
      // v6 cover: Warden+horse large in the foreground on the
      // Orinholt causeway, causeways/islands/landmarks spread across
      // the full frame behind him — the world is the picture, the
      // title is one slim strip. Slow drift only.
      var mt = Math.sin(elapsed * 0.05) * 2.2;
      camera.position.set(16 + mt, 10, 37 - mt * 0.5);
      camera.lookAt(19, 3, -12);
    } else {
      var cx = pos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
      var cz = pos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist;
      var cy = gy + 3 + Math.sin(camPitch) * camDist;
      var damp = 1 - Math.exp(-dt * 4.2);
      camera.position.lerp(new THREE.Vector3(cx, cy, cz), damp);
      camera.lookAt(pos.x, gy + 3.4, pos.z);
      // gentle FOV kick at gallop, eased back at rest
      var targetFov = (state.mounted && speedNow > 16) ? 58 : 52;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 3);
        camera.updateProjectionMatrix();
      }
    }
    renderer.render(scene, camera);
  }

  function loop() {
    requestAnimationFrame(loop);
    update(Math.min(clock.getDelta(), 0.05));
  }

  // ---------- screenshot states (real game states, staged) ----------
  function applyShot(name) {
    if (name === 'cover') {
      state.mode = 'menu';
      elapsed = 26; // fixed menu camera over the roads
      // Warden seated astride, large in the foreground on the open
      // Marrowgate–Orinholt causeway; islands, causeways and the
      // lighthouse spread across the full frame behind him
      pos.set(26, 2.45, 16.2);
      heading = Math.atan2(0 - 26, 26 - 16.2);
      state.mounted = true;
      horsePos.copy(pos); horseHeading = heading;
      state.hour = 17.4;
      return;
    }
    startGame();
    if (name === 'play') {
      // galloping the open Marrowgate–Tarnis causeway on a bright
      // morning, Tarnis and the far lighthouse ahead — a different
      // road, biome and hour from the golden cover
      state.quest = 4; state.deliveries = 4; state.carrying = false;
      state.day = 5; state.petition = 4;
      pos.set(2.4, 2.45, 2);
      heading = Math.atan2(6 - 2.4, -34 - 2);
      state.pearls = 6;
      state.mounted = true;
      horsePos.copy(pos); horseHeading = heading;
      speedNow = 24; walkPhase = 1.1; // mid-gallop legs, scarf flying
      camYaw = heading + Math.PI + 0.8; camPitch = 0.2; camDist = 16.5;
      state.hour = 9.6;
      state.errandActive = true; state.errandsDone = 5;
      state.contractsDone = 3; // contract count live in the warden card
      state.petitionActive = true; state.petitionsDone = 2;
      state.cargo = ['marrowgate', 'saffra'];
      state.seals = { 'First Choosing': true, 'Six Roads Kept': true };
      camera.position.set(
        pos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
        2.45 + 3 + Math.sin(camPitch) * camDist,
        pos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist);
    } else if (name === 'map') {
      pos.set(-30, 2.45, 18);
      heading = -1.2;
      camYaw = heading + Math.PI; camPitch = 0.5; camDist = 44;
      state.hour = 10.5;
      camera.position.set(pos.x - 30, 30, pos.z + 34);
      toggleMap();
    } else if (name === 'sluice') {
      // midday at the Pellwick sluice: route chart + priced drowning
      // choices below, Velmara and the open sea still in frame above
      state.carrying = true;
      var sluice = sluices.filter(function (s) {
        return s.road.id === 'pell-velmara' && s.village.id === 'pellwick';
      })[0];
      pos.set(sluice.x + 4.5, 2.05, sluice.z + 5.5);
      heading = Math.atan2(-52 - pos.x, -6 - pos.z);
      horsePos.set(pos.x + 5, 2.05, pos.z + 3);
      horseHeading = heading;
      camYaw = heading + Math.PI + 0.9; camPitch = 0.42; camDist = 24;
      state.hour = 12.4;
      camera.position.set(
        pos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
        2.05 + 3 + Math.sin(camPitch) * camDist,
        pos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist);
      openDilemma(state.roads.filter(function (r) { return r.id === 'pell-velmara'; })[0]);
    } else if (name === 'win') {
      // the Festival of Six Roads at blue hour: crowd, bunting and
      // lanterns on Marrowgate green, grade+ledger beside the scene
      state.quest = 6; state.deliveries = 6; state.pearls = 14; state.errandsDone = 9;
      state.petitionsDone = 5; state.trades = 4; state.contractsDone = 8;
      state.gifts = { marrowgate: true, pellwick: true, lumenfell: true, velmara: true };
      state.seals = { 'First Choosing': true, 'Six Roads Kept': true,
        'Errand Friend': true, 'Petition Keeper': true, 'Salt Merchant': true,
        'Pearl Diver': true, 'No Village Forgotten': true, 'Festival Bringer': true };
      state.ledger = [
        { day: 1, raised: 'PELLWICK — VELMARA', drowned: 'MARROWGATE — ORINHOLT',
          gainText: 'VELMARA + BRINEHOLM reconnected', loseText: 'ORINHOLT + LUMENFELL cut off, 66 villagers' },
        { day: 3, raised: 'TARNIS — LUMENFELL', drowned: 'MARROWGATE — SAFFRA',
          gainText: 'LUMENFELL reconnected', loseText: 'SAFFRA cut off, 51 villagers' },
        { day: 5, raised: 'OSTREVA — TARNIS', drowned: 'MARROWGATE — TARNIS',
          gainText: 'OSTREVA reconnected', loseText: 'no village cut off' }
      ];
      pos.set(-4, 2.05, 32);
      heading = Math.atan2(0 - (-4), 26 - 32);
      state.mounted = true;
      horsePos.copy(pos); horseHeading = heading;
      camYaw = Math.atan2(-11, 13); camPitch = 0.38; camDist = 17.5;
      state.hour = 19.15;
      camera.position.set(
        pos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
        2.05 + 3 + Math.sin(camPitch) * camDist,
        pos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist);
      endGame(true);
    }
    updateHUD();
    drawMap($('minimap'), false);
  }

  var shot = (window.location.hash.match(/shot=(\w+)/) || [])[1];
  updateHUD();
  drawMap($('minimap'), false);
  if (shot) applyShot(shot);
  // settle staged cameras before the first frame is captured
  for (var warm = 0; warm < 4; warm++) update(0.016);
  loop();
})();
