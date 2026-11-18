/* =====================================================================
   three_visualizer.js  — Full-page 3D + Live Parse Animations
   Parser Analyzer · Three.js r128
   ===================================================================== */
'use strict';

/* ─────────────────────────────────────────────────────────────────────
   SECTION 1 · BACKGROUND SCENE
   ───────────────────────────────────────────────────────────────────── */
class BackgroundScene {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0x000000, 0);
    this.scene  = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 2000);
    this.camera.position.set(0, 0, 80);
    this.clock  = new THREE.Clock();
    this._particles = null;
    this._origPos   = null;
    this._floatNodes = [];
    this._camAngle   = 0;
    this._build();
    window.addEventListener('resize', () => this._onResize());
    this._animate();
  }

  _build() {
    // Particles
    const count = 500;
    const geo   = new THREE.BufferGeometry();
    const pos   = new Float32Array(count * 3);
    const col   = new Float32Array(count * 3);
    const palette = [new THREE.Color(0x00ffe7), new THREE.Color(0xbf00ff), new THREE.Color(0xffaa00), new THREE.Color(0xff0066), new THREE.Color(0x00ff88)];
    for (let i = 0; i < count; i++) {
      pos[i*3]   = (Math.random()-0.5)*300;
      pos[i*3+1] = (Math.random()-0.5)*200;
      pos[i*3+2] = (Math.random()-0.5)*200;
      const c = palette[i % palette.length];
      col[i*3] = c.r; col[i*3+1] = c.g; col[i*3+2] = c.b;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color',    new THREE.BufferAttribute(col, 3));
    this._particles = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.55, vertexColors: true, transparent: true, opacity: 0.7 }));
    this.scene.add(this._particles);
    this._origPos = pos.slice();

    // Connection lines
    const lineVerts = [];
    for (let i = 0; i < 50; i++) {
      const ax = (Math.random()-0.5)*250, ay = (Math.random()-0.5)*150, az = (Math.random()-0.5)*150;
      lineVerts.push(ax, ay, az, ax+(Math.random()-0.5)*60, ay+(Math.random()-0.5)*60, az+(Math.random()-0.5)*60);
    }
    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lineVerts), 3));
    this._lines = new THREE.LineSegments(lGeo, new THREE.LineBasicMaterial({ color: 0x00ffe7, transparent: true, opacity: 0.06 }));
    this.scene.add(this._lines);

    // Floating nodes
    const floatData = [
      { pos: [-80,20,-30], col: 0x00ffe7 }, { pos: [60,-30,-20], col: 0xffaa00 },
      { pos: [-40,-50,10], col: 0xbf00ff }, { pos: [90,40,-40],  col: 0x00ff88 }
    ];
    floatData.forEach(fd => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1.5,16,16), new THREE.MeshBasicMaterial({ color: fd.col, transparent: true, opacity: 0.6 }));
      m.position.set(...fd.pos);
      m.userData.origY = fd.pos[1];
      m.userData.phase = Math.random()*Math.PI*2;
      this.scene.add(m);
      this._floatNodes.push(m);
    });

    // Grid
    const grid = new THREE.GridHelper(400, 30, 0x00ffe7, 0x00ffe7);
    grid.material.transparent = true; grid.material.opacity = 0.025;
    grid.position.y = -100;
    this.scene.add(grid);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const t = this.clock.getElapsedTime();
    this._camAngle += 0.0004;
    this.camera.position.x = Math.sin(this._camAngle) * 10;
    this.camera.position.y = Math.cos(this._camAngle * 0.6) * 5;
    this.camera.lookAt(0, 0, 0);

    const pa = this._particles.geometry.getAttribute('position');
    for (let i = 0; i < pa.count; i++) pa.setY(i, this._origPos[i*3+1] + Math.sin(t*0.3+i*0.1)*1.5);
    pa.needsUpdate = true;
    this._particles.rotation.y = t * 0.012;

    this._floatNodes.forEach(n => {
      n.position.y = n.userData.origY + Math.sin(t*0.5 + n.userData.phase)*1.5;
    });
    this._lines.material.opacity = 0.04 + Math.sin(t*0.4)*0.03;
    this.renderer.render(this.scene, this.camera);
  }

  _onResize() {
    this.camera.aspect = window.innerWidth/window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}

/* ─────────────────────────────────────────────────────────────────────
   SECTION 2 · HERO CONSTELLATION
   ───────────────────────────────────────────────────────────────────── */
class HeroConstellation {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    if (!this.container) return;
    const W = this.container.clientWidth || 500;
    const H = this.container.clientHeight || 420;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(W, H);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.container.appendChild(this.renderer.domElement);
    this.scene  = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, W/H, 0.1, 500);
    this.camera.position.set(0, 10, 55);
    this.clock  = new THREE.Clock();
    this._spherical = { theta: 0, phi: Math.PI/2.5 };
    this._targetSph = { theta: 0, phi: Math.PI/2.5 };
    this._zoom = 55; this._targetZoom = 55;
    this._nodes = []; this._hovered = null; this._isDragging = false;
    this._lastMouse = { x:0, y:0 };
    this._raycaster = new THREE.Raycaster();
    this._mouse = new THREE.Vector2();
    this._buildGraph();
    this._bindEvents();
    this._animate();
    window.addEventListener('resize', () => this._onResize());
  }

  _nodeData() {
    return [
      { id:'rd',  label:'Recursive\nDescent', pos:[-18, 8,0], color:0x00ffe7, group:'td', desc:'Each non-terminal gets its own parsing function. Requires no left recursion. May backtrack.' },
      { id:'ll1', label:'LL(1)',              pos:[-7,  8,0], color:0x00ccbb, group:'td', desc:'Table-driven top-down parser. Uses FIRST+FOLLOW sets. One lookahead, no backtracking.' },
      { id:'op',  label:'Operator\nPrec.',    pos:[ 5, -4,0], color:0xffaa00, group:'bu', desc:'Uses LEADING/TRAILING sets and 3 precedence relations (⋖ ≐ ⋗). No explicit state machine.' },
      { id:'lr0', label:'LR(0)',              pos:[15, -4,0], color:0xff8800, group:'bu', desc:'Canonical item sets + DFA with no lookahead. Most restricted LR variant.' },
      { id:'slr', label:'SLR(1)',             pos:[24, -4,0], color:0xffcc44, group:'bu', desc:'LR(0) + FOLLOW sets for reduce decisions. Resolves many LR(0) conflicts.' },
    ];
  }

  _buildGraph() {
    this._nodeData().forEach(nd => {
      const geo  = new THREE.SphereGeometry(2.6, 32, 32);
      const mat  = new THREE.MeshBasicMaterial({ color: nd.color });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...nd.pos);
      mesh.userData = { ...nd, origPos: [...nd.pos] };

      const hGeo = new THREE.SphereGeometry(3.6, 32, 32);
      const hMat = new THREE.MeshBasicMaterial({ color: nd.color, transparent: true, opacity: 0.15, side: THREE.BackSide });
      const halo = new THREE.Mesh(hGeo, hMat);
      mesh.add(halo); mesh.userData.halo = halo;

      const rGeo = new THREE.TorusGeometry(4.5, 0.09, 8, 48);
      const rMat = new THREE.MeshBasicMaterial({ color: nd.color, transparent: true, opacity: 0.5 });
      const ring = new THREE.Mesh(rGeo, rMat);
      ring.rotation.x = Math.PI/2.5;
      mesh.add(ring); mesh.userData.ring = ring;

      mesh.add(this._sprite(nd.label, nd.color));
      this.scene.add(mesh);
      this._nodes.push(mesh);
    });

    // Edges
    const nMap = {}; this._nodes.forEach(n => { nMap[n.userData.id] = n; });
    [['rd','ll1'],['ll1','op'],['op','lr0'],['lr0','slr'],['rd','op']].forEach(([a,b]) => {
      const na = nMap[a], nb = nMap[b];
      if (!na || !nb) return;
      const geo = new THREE.BufferGeometry().setFromPoints([na.position.clone(), nb.position.clone()]);
      const isBridge = (a==='ll1'&&b==='op')||(a==='rd'&&b==='op');
      const mat = new THREE.LineBasicMaterial({ color: isBridge ? 0x555555 : (na.userData.group==='td' ? 0x00ffe7 : 0xffaa00), transparent:true, opacity: isBridge ? 0.25 : 0.6 });
      this.scene.add(new THREE.Line(geo, mat));
    });

    // Group labels
    const tdL = this._sprite('▲ TOP-DOWN', 0x00ffe7);
    tdL.position.set(-13, 15, 0); tdL.scale.set(14, 3, 1); this.scene.add(tdL);
    const buL = this._sprite('▼ BOTTOM-UP', 0xffaa00);
    buL.position.set(16, -13, 0); buL.scale.set(16, 3, 1); this.scene.add(buL);
  }

  _sprite(text, color) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 96;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#' + color.toString(16).padStart(6,'0');
    ctx.font = 'bold 22px Fira Code, monospace';
    ctx.textAlign = 'center';
    text.split('\n').forEach((ln, i) => ctx.fillText(ln, 128, 32 + i*28));
    const mat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true });
    const s = new THREE.Sprite(mat);
    s.scale.set(10, 4, 1);
    return s;
  }

  _bindEvents() {
    const el = this.renderer.domElement;
    el.addEventListener('mousedown', e => { this._isDragging=false; this._lastMouse={x:e.clientX,y:e.clientY}; });
    el.addEventListener('mousemove', e => {
      const dx = e.clientX-this._lastMouse.x, dy = e.clientY-this._lastMouse.y;
      if (e.buttons===1) {
        this._isDragging = true;
        this._targetSph.theta -= dx*0.01;
        this._targetSph.phi = Math.max(0.3, Math.min(2.5, this._targetSph.phi+dy*0.01));
        this._lastMouse={x:e.clientX,y:e.clientY};
      }
      const rect = el.getBoundingClientRect();
      this._mouse.x = ((e.clientX-rect.left)/rect.width)*2-1;
      this._mouse.y = -((e.clientY-rect.top)/rect.height)*2+1;
      this._checkHover();
    });
    el.addEventListener('click', e => {
      if (this._isDragging) return;
      this._raycaster.setFromCamera(this._mouse, this.camera);
      const hits = this._raycaster.intersectObjects(this._nodes);
      if (hits.length) this._selectNode(hits[0].object);
    });
    el.addEventListener('wheel', e => {
      this._targetZoom = Math.max(20, Math.min(120, this._targetZoom+e.deltaY*0.05));
      e.preventDefault();
    }, { passive: false });
  }

  _checkHover() {
    this._raycaster.setFromCamera(this._mouse, this.camera);
    const hits = this._raycaster.intersectObjects(this._nodes);
    if (hits.length) {
      const node = hits[0].object;
      if (this._hovered !== node) {
        if (this._hovered) this._hovered.userData.halo.material.opacity = 0.15;
        this._hovered = node; node.userData.halo.material.opacity = 0.4;
        this.renderer.domElement.style.cursor = 'pointer';
      }
    } else {
      if (this._hovered) { this._hovered.userData.halo.material.opacity = 0.15; this._hovered = null; }
      this.renderer.domElement.style.cursor = '';
    }
  }

  _selectNode(node) {
    const nd = node.userData;
    this._targetZoom = 25;
    this._targetSph.theta = Math.atan2(nd.pos[0], 50);
    const card = document.getElementById('inspectorCard');
    document.getElementById('inspectorTitle').textContent = nd.label.replace('\n',' ');
    document.getElementById('inspectorBody').innerHTML = `<p>${nd.desc}</p><div class="inspector-badge ${nd.group==='td'?'td-badge':'bu-badge'}">${nd.group==='td'?'▲ Top-Down':'▼ Bottom-Up'}</div>`;
    document.getElementById('inspectorUse').onclick = () => {
      const methodMap = { rd:'recursive_descent', ll1:'ll1', op:'operator_precedence', lr0:'lr0', slr:'slr1' };
      const radio = document.querySelector(`input[name="method"][value="${methodMap[nd.id]}"]`);
      if (radio) { radio.checked = true; }
      card.style.display = 'none';
      document.getElementById('workspaceSection').scrollIntoView({ behavior:'smooth' });
    };
    card.style.display = 'block';
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const t = this.clock.getElapsedTime();
    this._spherical.theta += (this._targetSph.theta - this._spherical.theta) * 0.08;
    this._spherical.phi   += (this._targetSph.phi   - this._spherical.phi)   * 0.08;
    this._zoom += (this._targetZoom - this._zoom) * 0.08;
    const r = this._zoom;
    this.camera.position.x = r*Math.sin(this._spherical.phi)*Math.sin(this._spherical.theta);
    this.camera.position.y = r*Math.cos(this._spherical.phi);
    this.camera.position.z = r*Math.sin(this._spherical.phi)*Math.cos(this._spherical.theta);
    this.camera.lookAt(0, 0, 0);
    this._nodes.forEach((mesh, i) => {
      const nd = mesh.userData;
      mesh.position.y = nd.origPos[1] + Math.sin(t*0.7+i*1.2)*0.6;
      nd.ring.rotation.z = t*(0.3+i*0.07);
      nd.halo.material.opacity = 0.1 + Math.sin(t*1.5+i)*0.05;
    });
    if (!this._isDragging) this._targetSph.theta += 0.003;
    this.renderer.render(this.scene, this.camera);
  }

  _onResize() {
    const W = this.container.clientWidth, H = this.container.clientHeight;
    this.camera.aspect = W/H; this.camera.updateProjectionMatrix();
    this.renderer.setSize(W, H);
  }
}

/* ─────────────────────────────────────────────────────────────────────
   SECTION 3 · STACK VISUALIZER (actual grammar data, DOM-based)
   Shows the real parse stack with animated push/pop cubes
   ───────────────────────────────────────────────────────────────────── */
class StackVisualizer {
  /**
   * @param {string} stageId   - id of .stack-viz-stage
   * @param {string} inputId   - id of .input-token-row
   * @param {string} actionId  - id of .sa-text
   */
  constructor(stageId, inputId, actionId) {
    this.stage    = document.getElementById(stageId);
    this.inputRow = document.getElementById(inputId);
    this.actionEl = document.getElementById(actionId);
    this._prevStack = [];
  }

  /* Call this whenever the trace step changes */
  update(step) {
    if (!step || !this.stage) return;

    const stackStr = step.stack || '';
    // Parse stack string: "$ [I0] E [I1]" or "$ E T" etc.
    const tokens = stackStr.trim().split(/\s+/).filter(Boolean);

    // Render stack cubes bottom-up
    this._renderStack(tokens);

    // Render input tokens
    const inputStr = step.input || '';
    const inputToks = inputStr.trim().split(/\s+/).filter(Boolean);
    this._renderInput(inputToks);

    // Render action
    const action = step.action || '—';
    if (this.actionEl) {
      this.actionEl.textContent = action;
      const isShift  = action.toLowerCase().includes('shift');
      const isReduce = action.toLowerCase().includes('reduce');
      const isAccept = action.toLowerCase().includes('accept');
      this.actionEl.className = 'sa-text ' +
        (isShift ? 'act-shift' : isReduce ? 'act-reduce' : isAccept ? 'act-accept' : '');
    }

    this._prevStack = tokens;
  }

  _renderStack(tokens) {
    if (!this.stage) return;
    this.stage.innerHTML = '';

    // Show bottom → top (we render in reverse so top is at top)
    const displayTokens = tokens.slice(-10); // show up to 10

    displayTokens.forEach((tok, i) => {
      const isTop      = i === displayTokens.length - 1;
      const isState    = tok.startsWith('[') && tok.endsWith(']');
      const isTerminal = !isState && tok.match(/^[^A-Z$]/) || tok === '$';
      const isNT       = !isState && !isTerminal && tok.match(/^[A-Z]/);

      const cube = document.createElement('div');
      cube.className = 'stack-cube';
      if (isTop)      cube.classList.add('stack-cube-top');
      if (isState)    cube.classList.add('stack-cube-state');
      if (isNT)       cube.classList.add('stack-cube-nt');
      if (isTerminal) cube.classList.add('stack-cube-term');
      if (tok === '$') cube.classList.add('stack-cube-dollar');

      cube.textContent = tok;
      this.stage.appendChild(cube);
    });

    if (tokens.length > 10) {
      const ellipsis = document.createElement('div');
      ellipsis.className = 'stack-ellipsis';
      ellipsis.textContent = `+${tokens.length - 10} more`;
      this.stage.insertBefore(ellipsis, this.stage.firstChild);
    }
  }

  _renderInput(tokens) {
    if (!this.inputRow) return;
    this.inputRow.innerHTML = '';
    tokens.forEach((tok, i) => {
      const chip = document.createElement('div');
      chip.className = 'input-chip' + (i === 0 ? ' lookahead' : '');
      chip.textContent = tok;
      this.inputRow.appendChild(chip);
    });
  }

  reset() {
    if (this.stage) this.stage.innerHTML = '';
    if (this.inputRow) this.inputRow.innerHTML = '';
    if (this.actionEl) { this.actionEl.textContent = '—'; this.actionEl.className = 'sa-text'; }
    this._prevStack = [];
  }
}

/* ─────────────────────────────────────────────────────────────────────
   SECTION 4 · PARSE TREE VISUALIZER (animated node-by-node building)
   ───────────────────────────────────────────────────────────────────── */
class ParseTreeVisualizer {
  constructor(containerId) {
    this.containerId = containerId;
    this._renderer = null;
    this._animId   = null;
    this._buildStep = 0;
    this._buildTimer = null;
  }

  render(treeData, is2d = false) {
    if (is2d) { this._render2D(treeData); return; }
    const container = document.getElementById(this.containerId);
    if (!container) return;
    container.innerHTML = '';

    if (!treeData || !treeData.label) {
      container.innerHTML = '<div class="viz-empty">No parse tree available</div>';
      return;
    }

    const W = container.clientWidth || 600;
    const H = container.clientHeight || 380;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(W, H);
    this.renderer.setClearColor(0x000000, 0);
    container.appendChild(this.renderer.domElement);

    const scene  = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, W/H, 0.1, 1000);
    camera.position.set(0, -8, 35);

    // Flatten tree → nodes with positions
    const allNodes = [];
    const edges    = [];
    const assign   = (node, depth, x, width, parentIdx) => {
      const idx = allNodes.length;
      allNodes.push({ label: node.label, depth, x, isLeaf: !node.children || !node.children.length, opacity: 0 });
      if (parentIdx !== null) edges.push([parentIdx, idx]);
      if (node.children && node.children.length) {
        const step = width / node.children.length;
        node.children.forEach((child, i) => {
          assign(child, depth+1, x - width/2 + step*i + step/2, step*0.85, idx);
        });
      }
    };
    assign(treeData, 0, 0, Math.max(allNodes.length * 2.5, 20), null);

    // Build Three.js meshes — start invisible, fade in one by one
    const meshes = allNodes.map(nd => {
      const geo  = new THREE.SphereGeometry(0.75, 16, 16);
      const mat  = new THREE.MeshBasicMaterial({ color: nd.isLeaf ? 0xffaa00 : 0x00ffe7, transparent: true, opacity: 0 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(nd.x * 2.4, -nd.depth * 4, 0);
      scene.add(mesh);

      const sprite = this._sprite(nd.label, nd.isLeaf ? 0xffaa00 : 0x00ffe7);
      sprite.position.set(nd.x * 2.4, -nd.depth * 4 - 1.5, 0);
      sprite.material.opacity = 0;
      scene.add(sprite);

      return { mesh, sprite, nd };
    });

    // Build edge lines — also start invisible
    const edgeLines = edges.map(([a, b]) => {
      const pts = [meshes[a].mesh.position.clone(), meshes[b].mesh.position.clone()];
      const geo  = new THREE.BufferGeometry().setFromPoints(pts);
      const mat  = new THREE.LineBasicMaterial({ color: 0x3a5572, transparent: true, opacity: 0 });
      const line = new THREE.Line(geo, mat);
      scene.add(line);
      return { line, mat };
    });

    // Animate — reveal nodes one at a time (BFS order = natural for trees)
    let revealIdx = 0;
    const revealNext = () => {
      if (revealIdx < meshes.length) {
        const item = meshes[revealIdx];
        item.mesh.material.opacity   = 0;
        item.sprite.material.opacity = 0;
        // Fade in this node
        let alpha = 0;
        const fadeIn = setInterval(() => {
          alpha = Math.min(1, alpha + 0.08);
          item.mesh.material.opacity   = alpha * 0.9;
          item.sprite.material.opacity = alpha;
          // Reveal edge to parent when this node appears
          const edgeIdx = revealIdx - 1;
          if (edgeIdx >= 0 && edgeIdx < edgeLines.length) {
            edgeLines[edgeIdx].mat.opacity = alpha * 0.7;
          }
          if (alpha >= 1) { clearInterval(fadeIn); revealIdx++; }
        }, 30);
      }
    };

    this._buildTimer = setInterval(() => {
      if (revealIdx < meshes.length) revealNext();
      else { clearInterval(this._buildTimer); this._buildTimer = null; }
    }, 180);

    // Rotation control
    let theta = 0, phi = 0, isDrag = false, lastMouse = { x:0, y:0 };
    const el = this.renderer.domElement;
    el.addEventListener('mousedown', e => { isDrag=true; lastMouse={x:e.clientX,y:e.clientY}; });
    el.addEventListener('mouseup',   () => { isDrag=false; });
    el.addEventListener('mousemove', e => {
      if (!isDrag) return;
      theta -= (e.clientX-lastMouse.x)*0.01;
      phi = Math.max(-1, Math.min(1, phi+(e.clientY-lastMouse.y)*0.01));
      lastMouse={x:e.clientX,y:e.clientY};
    });

    const clock = new THREE.Clock();
    const animate = () => {
      this._animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      if (!isDrag) theta += 0.004;
      camera.position.x = 35*Math.sin(theta);
      camera.position.z = 35*Math.cos(theta);
      camera.position.y = -8 + phi*10;
      const centerY = -allNodes.length*0.3;
      camera.lookAt(0, centerY, 0);
      this.renderer.render(scene, camera);
    };
    animate();
  }

  _sprite(label, color) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 48;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#' + color.toString(16).padStart(6,'0');
    ctx.font = 'bold 20px Fira Code, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, 64, 32);
    const mat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true });
    const s = new THREE.Sprite(mat);
    s.scale.set(3, 1.2, 1);
    return s;
  }

  _render2D(treeData) {
    const el = document.getElementById('treeViz2d');
    if (!el || !treeData) return;
    el.innerHTML = '';
    const drawNode = (node, depth) => {
      const div = document.createElement('div');
      div.className = 'tree2d-node';
      div.style.marginLeft = depth*18 + 'px';
      div.style.color = (!node.children || !node.children.length) ? 'var(--neon-amber)' : 'var(--neon-cyan)';
      div.textContent = (depth ? '└─ ' : '') + node.label;
      el.appendChild(div);
      if (node.children) node.children.forEach(c => drawNode(c, depth+1));
    };
    drawNode(treeData, 0);
  }

  destroy() {
    if (this._animId)    cancelAnimationFrame(this._animId);
    if (this._buildTimer) clearInterval(this._buildTimer);
    if (this._renderer)  this._renderer.dispose();
    this._renderer = null;
  }
}

/* ─────────────────────────────────────────────────────────────────────
   SECTION 5 · LR DFA VISUALIZER (animated state-by-state construction)
   ───────────────────────────────────────────────────────────────────── */
class LRDfaVisualizer {
  constructor(containerId) {
    this.containerId = containerId;
    this._renderer   = null;
    this._animId     = null;
    this._buildTimer = null;
  }

  render(dfaData, is2d = false) {
    if (is2d) { this._render2D(dfaData); return; }
    const container = document.getElementById(this.containerId);
    if (!container) return;
    container.innerHTML = '';

    if (!dfaData || !dfaData.states || !dfaData.states.length) {
      container.innerHTML = '<div class="viz-empty">LR DFA not available for this parser</div>';
      return;
    }

    const W = container.clientWidth || 600, H = container.clientHeight || 380;
    this._renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this._renderer.setSize(W, H);
    this._renderer.setClearColor(0x000000, 0);
    container.appendChild(this._renderer.domElement);

    const scene  = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, W/H, 0.1, 1000);
    camera.position.set(0, 0, 60);

    const states  = dfaData.states || [];
    const edges   = dfaData.transitions || [];
    const count   = Math.min(states.length, 20);
    const radius  = Math.max(16, count * 2.2);

    // Build state meshes — hidden initially
    const meshMap = {};
    const stateMeshes = states.slice(0, count).map((st, i) => {
      const angle = (i / count) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      const isStart = i === 0;

      const geo  = new THREE.SphereGeometry(2.2, 24, 24);
      const mat  = new THREE.MeshBasicMaterial({ color: isStart ? 0x00ff88 : 0xffaa00, transparent: true, opacity: 0 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, 0);
      scene.add(mesh);

      // Glow halo
      const hGeo = new THREE.SphereGeometry(3.2, 24, 24);
      const hMat = new THREE.MeshBasicMaterial({ color: isStart ? 0x00ff88 : 0xffaa00, transparent: true, opacity: 0, side: THREE.BackSide });
      const halo = new THREE.Mesh(hGeo, hMat);
      mesh.add(halo);

      const sprite = this._sprite('I'+(st.id !== undefined ? st.id : i), isStart ? 0x00ff88 : 0xffaa00);
      sprite.position.set(x, y - 3.5, 0);
      sprite.material.opacity = 0;
      scene.add(sprite);

      const stId = st.id !== undefined ? st.id : i;
      meshMap[stId] = { mesh, halo, sprite, x, y };
      return { mesh, halo, sprite, stId };
    });

    // Build edge lines — hidden initially
    const edgeLines = edges.map(tr => {
      const a = meshMap[tr.from], b = meshMap[tr.to];
      if (!a || !b) return null;
      const pts = [new THREE.Vector3(a.x, a.y, 0), new THREE.Vector3(b.x, b.y, 0)];
      const geo  = new THREE.BufferGeometry().setFromPoints(pts);
      const mat  = new THREE.LineBasicMaterial({ color: tr.is_non_terminal ? 0xffaa00 : 0x00ffe7, transparent: true, opacity: 0 });
      const line = new THREE.Line(geo, mat);
      scene.add(line);
      return { line, mat, symbol: tr.symbol };
    }).filter(Boolean);

    // Animate — reveal states one by one, then edges
    let revIdx = 0;
    const revealNext = () => {
      if (revIdx < stateMeshes.length) {
        const item = stateMeshes[revIdx];
        let alpha = 0;
        const fadeIn = setInterval(() => {
          alpha = Math.min(1, alpha + 0.07);
          item.mesh.material.opacity   = alpha * 0.85;
          item.halo.material.opacity   = alpha * 0.12;
          item.sprite.material.opacity = alpha;
          if (alpha >= 1) { clearInterval(fadeIn); revIdx++; }
        }, 25);
      } else {
        // Reveal edges
        edgeLines.forEach((el, i) => {
          setTimeout(() => {
            let alpha = 0;
            const fi = setInterval(() => {
              alpha = Math.min(1, alpha+0.06);
              el.mat.opacity = alpha * 0.55;
              if (alpha>=1) clearInterval(fi);
            }, 25);
          }, i * 60);
        });
        clearInterval(this._buildTimer);
        this._buildTimer = null;
      }
    };

    this._buildTimer = setInterval(revealNext, 200);

    // Interaction
    let theta = 0, isDrag = false, lastX = 0;
    const el = this._renderer.domElement;
    el.addEventListener('mousedown', e => { isDrag=true; lastX=e.clientX; });
    el.addEventListener('mouseup',   () => { isDrag=false; });
    el.addEventListener('mousemove', e => { if(isDrag){theta-=(e.clientX-lastX)*0.01; lastX=e.clientX;} });

    const clock = new THREE.Clock();
    const animate = () => {
      this._animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      if (!isDrag) theta += 0.004;
      camera.position.x = 60*Math.sin(theta);
      camera.position.z = 60*Math.cos(theta);
      camera.lookAt(0, 0, 0);
      // Pulse active state
      stateMeshes.forEach((item, i) => {
        const s = 1 + 0.06*Math.sin(t*1.5+i);
        item.mesh.scale.set(s, s, s);
      });
      this._renderer.render(scene, camera);
    };
    animate();
  }

  _sprite(label, color) {
    const c = document.createElement('canvas');
    c.width = 96; c.height = 48;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#' + color.toString(16).padStart(6,'0');
    ctx.font = 'bold 22px Fira Code, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, 48, 32);
    const mat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true });
    const s = new THREE.Sprite(mat);
    s.scale.set(4, 2, 1);
    return s;
  }

  _render2D(dfaData) {
    const el = document.getElementById('dfaViz2d');
    if (!el || !dfaData || !dfaData.states) return;
    el.innerHTML = '<div style="padding:1rem;width:100%">';
    dfaData.states.slice(0, 20).forEach(st => {
      const id    = st.id !== undefined ? st.id : '?';
      const items = (st.items || []).slice(0, 4).join('<br/>');
      el.innerHTML += `<div class="dfa2d-state"><strong>I${id}</strong><br/><span class="mono" style="font-size:0.75rem;color:var(--text-dim)">${items}</span></div>`;
    });
    el.innerHTML += '</div>';
  }

  destroy() {
    if (this._animId)    cancelAnimationFrame(this._animId);
    if (this._buildTimer) clearInterval(this._buildTimer);
    if (this._renderer)  { this._renderer.dispose(); this._renderer = null; }
  }
}

/* ─────────────────────────────────────────────────────────────────────
   SECTION 6 · MINI CANVAS ANIMATORS (grammar, sets, tables tabs)
   ───────────────────────────────────────────────────────────────────── */
class LiveParseAnimator {
  constructor() { this._timers = {}; }

  start(tabId, data) {
    this.stop(tabId);
    const canvas = document.getElementById('anim' + this._cap(tabId));
    if (!canvas) return;
    this._resize(canvas);
    const ctx = canvas.getContext('2d');
    switch(tabId) {
      case 'Grammar': this._animGrammar(canvas, ctx, data); break;
      case 'Sets':    this._animSets(canvas, ctx, data);    break;
      case 'Tables':  this._animTables(canvas, ctx, data);  break;
    }
  }

  stop(tabId) {
    if (this._timers[tabId]) { cancelAnimationFrame(this._timers[tabId]); delete this._timers[tabId]; }
  }
  stopAll() { Object.keys(this._timers).forEach(k => this.stop(k)); }
  _cap(s)   { return s.charAt(0).toUpperCase() + s.slice(1); }

  _resize(canvas) {
    const W = canvas.parentElement.clientWidth || 760;
    canvas.width = W; canvas.height = 160;
    canvas.style.width = '100%'; canvas.style.height = '160px';
  }

  _animGrammar(canvas, ctx, data) {
    const rules = (data && data.original_rules) ? data.original_rules : ['E → E + T | T', 'T → T * F | F', 'F → ( E ) | id'];
    const particles = Array.from({length:28}, () => ({
      x: Math.random()*canvas.width, y: Math.random()*canvas.height,
      vx: (Math.random()-0.5)*0.7, vy: (Math.random()-0.5)*0.7,
      col: ['#00ffe7','#bf00ff','#ffaa00','#ff0066','#00ff88'][Math.floor(Math.random()*5)],
      r: 1.5 + Math.random()*2.5
    }));
    let t = 0;
    const draw = () => {
      this._timers['Grammar'] = requestAnimationFrame(draw);
      t += 0.016;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(0,10,20,0.4)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      // Rules text
      ctx.font = '13px Fira Code, monospace';
      ctx.textAlign = 'left';
      rules.slice(0, 5).forEach((rule, i) => {
        const alpha = 0.25 + 0.3*Math.sin(t*0.6+i*1.1);
        const x = 20 + (i%3)*(canvas.width/3.2);
        const y = 35 + Math.floor(i/3)*55 + Math.sin(t*0.4+i)*3;
        ctx.fillStyle = `rgba(0,255,231,${alpha})`;
        ctx.fillText(rule.length > 20 ? rule.slice(0,20)+'…' : rule, x, y);
      });
      // Particles + connections
      particles.forEach(p => {
        p.x+=p.vx; p.y+=p.vy;
        if(p.x<0)p.x=canvas.width; if(p.x>canvas.width)p.x=0;
        if(p.y<0)p.y=canvas.height; if(p.y>canvas.height)p.y=0;
        ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
        ctx.fillStyle = p.col+'99'; ctx.fill();
      });
      ctx.strokeStyle='rgba(0,255,231,0.06)'; ctx.lineWidth=1;
      for(let i=0;i<particles.length;i++) for(let j=i+1;j<particles.length;j++){
        const dx=particles[i].x-particles[j].x, dy=particles[i].y-particles[j].y;
        if(Math.sqrt(dx*dx+dy*dy)<55){ctx.beginPath();ctx.moveTo(particles[i].x,particles[i].y);ctx.lineTo(particles[j].x,particles[j].y);ctx.stroke();}
      }
    };
    draw();
  }

  _animSets(canvas, ctx, data) {
    const first  = data && data.first  ? data.first  : {};
    const nts    = Object.keys(first);
    const spread = Math.max(80, (canvas.width - 40) / (nts.length + 1));
    const positions = nts.map((_, i) => ({ x: 40 + (i+1)*spread, y: canvas.height/2 }));
    const orbs = [];
    nts.forEach((nt, i) => {
      const tokens = Array.isArray(first[nt]) ? first[nt] : Object.keys(first[nt] || {});
      tokens.slice(0, 5).forEach((tok, j) => {
        orbs.push({ nt, label: tok, px: positions[i].x, py: positions[i].y, phase: j*(Math.PI*2/5), col: i%2===0?'#00ffe7':'#ffaa00' });
      });
    });
    let t = 0;
    const draw = () => {
      this._timers['Sets'] = requestAnimationFrame(draw);
      t += 0.016;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(0,10,20,0.4)'; ctx.fillRect(0,0,canvas.width,canvas.height);
      // NT hubs
      nts.forEach((nt, i) => {
        const {x,y} = positions[i];
        const r = 18 + Math.sin(t*1.1+i)*2;
        const grd = ctx.createRadialGradient(x,y,0,x,y,r);
        grd.addColorStop(0,'#00ffe7cc'); grd.addColorStop(1,'#00ffe700');
        ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fillStyle=grd; ctx.fill();
        ctx.fillStyle='#fff'; ctx.font='bold 14px Fira Code,monospace'; ctx.textAlign='center';
        ctx.fillText(nt,x,y+5);
      });
      // Orbiting tokens
      orbs.forEach(orb => {
        const angle = t*0.7 + orb.phase;
        const rx = orb.px + Math.cos(angle)*45, ry = orb.py + Math.sin(angle)*22;
        ctx.beginPath(); ctx.arc(rx,ry,10,0,Math.PI*2);
        ctx.fillStyle = orb.col+'aa'; ctx.fill();
        ctx.fillStyle='#fff'; ctx.font='10px Fira Code,monospace'; ctx.textAlign='center';
        ctx.fillText(orb.label,rx,ry+4);
      });
      ctx.textAlign='left';
    };
    draw();
  }

  _animTables(canvas, ctx, data) {
    const W = canvas.width, H = canvas.height;
    const syms = ['id','+','*','(',')','\$'];
    const nts  = ['E','E\'','T','T\'','F'];
    const cellW = (W-60)/syms.length, cellH = (H-28)/(nts.length+1);
    let t = 0;
    const draw = () => {
      this._timers['Tables'] = requestAnimationFrame(draw);
      t += 0.016;
      ctx.clearRect(0,0,W,H);
      ctx.fillStyle='rgba(0,10,20,0.4)'; ctx.fillRect(0,0,W,H);
      const litCell = Math.floor(t*2.5) % (syms.length*nts.length);
      ctx.font='10px Fira Code,monospace';
      // Header
      ctx.fillStyle='rgba(0,255,231,0.08)'; ctx.fillRect(60,0,W-60,cellH);
      syms.forEach((s,j) => {
        ctx.fillStyle='rgba(0,255,231,0.6)'; ctx.textAlign='center';
        ctx.fillText(s, 60+j*cellW+cellW/2, cellH*0.7);
      });
      nts.forEach((nt,i) => {
        const y = cellH+i*cellH;
        ctx.fillStyle='rgba(0,255,231,0.6)'; ctx.textAlign='right';
        ctx.fillText(nt, 54, y+cellH*0.65);
        syms.forEach((s,j) => {
          const x=60+j*cellW, idx=i*syms.length+j;
          const isLit=idx===litCell;
          ctx.fillStyle = isLit ? 'rgba(0,255,231,0.3)' : `rgba(0,255,231,${0.02+0.03*Math.sin(t*3+idx)})`;
          ctx.fillRect(x+1,y+1,cellW-2,cellH-2);
          ctx.strokeStyle='rgba(0,255,231,0.07)'; ctx.lineWidth=1;
          ctx.strokeRect(x,y,cellW,cellH);
        });
      });
      ctx.textAlign='left';
    };
    draw();
  }
}

/* ─────────────────────────────────────────────────────────────────────
   SECTION 7 · WELCOME SCENE
   ───────────────────────────────────────────────────────────────────── */
class WelcomeScene {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    if (!this.container) return;
    const W = this.container.clientWidth || 300, H = this.container.clientHeight || 200;
    this._renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this._renderer.setSize(W, H);
    this._renderer.setClearColor(0x000000, 0);
    this.container.appendChild(this._renderer.domElement);
    const scene  = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, W/H, 0.1, 500);
    camera.position.set(0, 0, 25);
    const symbols = ['E','+','T','*','F','id','(',')','\$'];
    const helixMeshes = symbols.map((sym, i) => {
      const angle = (i/symbols.length)*Math.PI*4;
      const r = 7;
      const geo = new THREE.SphereGeometry(1.1,16,16);
      const mat = new THREE.MeshBasicMaterial({ color: i%2===0?0x00ffe7:0xffaa00, transparent:true, opacity:0.8 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(Math.cos(angle)*r, i*2-symbols.length, Math.sin(angle)*r);
      mesh.userData = { angle, r, baseY: i*2-symbols.length };
      scene.add(mesh);
      return mesh;
    });
    for(let i=0;i<helixMeshes.length-1;i++){
      const pts=[helixMeshes[i].position.clone(),helixMeshes[i+1].position.clone()];
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color:0x00ffe7,transparent:true,opacity:0.25})));
    }
    const clock = new THREE.Clock();
    const animate = () => {
      requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      helixMeshes.forEach(m => {
        const nd = m.userData;
        const angle = nd.angle + t*0.5;
        m.position.x = Math.cos(angle)*nd.r;
        m.position.z = Math.sin(angle)*nd.r;
      });
      camera.position.x = Math.sin(t*0.3)*5;
      camera.lookAt(0,0,0);
      this._renderer.render(scene, camera);
    };
    animate();
  }
}

/* ─── Exports ─── */
window.BackgroundScene     = BackgroundScene;
window.HeroConstellation   = HeroConstellation;
window.StackVisualizer     = StackVisualizer;
window.LiveParseAnimator   = LiveParseAnimator;
window.ParseTreeVisualizer = ParseTreeVisualizer;
window.LRDfaVisualizer     = LRDfaVisualizer;
window.WelcomeScene        = WelcomeScene;
