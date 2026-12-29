/* 1. Hamburger menu */
const menu = document.getElementById('menu');
const nav = document.getElementById('nav');
menu.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menu.setAttribute('aria-expanded', open);
});
nav.addEventListener('click', () => {
  nav.classList.remove('open');
  menu.setAttribute('aria-expanded', false);
});

/* 2. Fade sections in while scrolling */
if ('IntersectionObserver' in window) {
  document.documentElement.classList.add('js');
  const watcher = new IntersectionObserver(items => {
    items.forEach(item => { if (item.isIntersecting) item.target.classList.add('show'); });
  }, { threshold: 0.1 });
  document.querySelectorAll('.reveal').forEach(el => watcher.observe(el));
}

/* 3. Cards tilt in 3D towards the mouse */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!calm && matchMedia('(hover: hover)').matches) {
  document.querySelectorAll('.card').forEach(card => {
    card.addEventListener('pointermove', e => {
      const box = card.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width - 0.5;
      const y = (e.clientY - box.top) / box.height - 0.5;
      card.style.transform = `perspective(900px) rotateY(${x * 7}deg) rotateX(${-y * 7}deg) translateY(-4px)`;
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });
}

/* 4. The galaxy, made with Three.js (threejs.org) */
async function start3D() {
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
  camera.position.z = 10;
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('space'), alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));

  scene.add(new THREE.AmbientLight(0x6a63b5, 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-4, 3, 5);
  scene.add(sun);

  const solid = color => new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true });
  function add(parent, geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  // a soft round dot, used for stars and glows
  const paint = document.createElement('canvas');
  paint.width = paint.height = 64;
  const brush = paint.getContext('2d');
  const fade = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,255,255,1)');
  fade.addColorStop(0.35, 'rgba(255,255,255,0.5)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  brush.fillStyle = fade;
  brush.fillRect(0, 0, 64, 64);
  const dot = new THREE.CanvasTexture(paint);
  function glow(parent, color, size, opacity) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
    sprite.scale.setScalar(size);
    parent.add(sprite);
    return sprite;
  }
  function cloud(positions, colors, size) {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return new THREE.Points(shape, new THREE.PointsMaterial({ map: dot, size, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  }

  // spiral galaxy: 4 arms, warm in the middle, blue at the edges
  const positions = [], colors = [];
  const inner = new THREE.Color(0xffc9a3), middle = new THREE.Color(0xc46bff), outer = new THREE.Color(0x3fa9ff);
  for (let i = 0; i < 16000; i++) {
    const r = Math.pow(Math.random(), 1.6) * 6;
    const angle = (i % 4) * Math.PI / 2 + r * 0.9;
    const scatter = () => Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? -1 : 1) * (0.25 + r * 0.18);
    positions.push(Math.cos(angle) * r + scatter(), scatter() * 0.5, Math.sin(angle) * r + scatter());
    const color = r < 3 ? inner.clone().lerp(middle, r / 3) : middle.clone().lerp(outer, (r - 3) / 3);
    colors.push(color.r, color.g, color.b);
  }
  const galaxy = new THREE.Group();
  const spin = cloud(positions, colors, 0.09);
  galaxy.add(spin);
  glow(galaxy, 0xffd2b0, 2.6, 0.7);
  scene.add(galaxy);

  // far away stars
  const farPositions = [], farColors = [];
  for (let i = 0; i < 1800; i++) {
    farPositions.push((Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, -5 - Math.random() * 25);
    const c = new THREE.Color().setHSL(0.55 + Math.random() * 0.3, 0.6, 0.8);
    farColors.push(c.r, c.g, c.b);
  }
  const far = cloud(farPositions, farColors, 0.14);
  scene.add(far);

  // one planet for each section
  function planet(color, halo, size) {
    const group = new THREE.Group();
    const ball = add(group, new THREE.IcosahedronGeometry(size, 3), solid(color));
    glow(group, halo, size * 3.6, 0.35);
    scene.add(group);
    return { group, ball, moons: [] };
  }
  function ring(p, radius, width, color) {
    const mesh = add(p.group, new THREE.TorusGeometry(radius, width, 6, 120), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7 }));
    mesh.rotation.x = 1.25;
    mesh.rotation.y = 0.3;
  }
  function moons(p, count, radius) {
    for (let i = 0; i < count; i++) {
      const mesh = add(p.group, new THREE.IcosahedronGeometry(0.13, 1), solid([0xffc06e, 0x7de3ff, 0xff8fc7][i % 3]));
      p.moons.push({ mesh, radius, start: i / count * Math.PI * 2 });
    }
  }
  const about = planet(0xff9f8a, 0xff7a9c, 1.1);
  ring(about, 1.75, 0.07, 0xffd2b0);
  ring(about, 2.05, 0.025, 0xb9a7ff);
  const skills = planet(0x6c5ce7, 0x8f7bff, 1);
  moons(skills, 5, 1.75);
  const journey = planet(0x2fb8c6, 0x3fe0ff, 0.95);
  moons(journey, 3, 1.6);
  ring(journey, 1.6, 0.012, 0x7de3ff);
  const projects = planet(0xd65db1, 0xff6ad5, 1.15);
  ring(projects, 1.8, 0.16, 0x7a4ea8);
  moons(projects, 2, 2.2);
  const contact = planet(0xffc06e, 0xffb04d, 0.8);
  glow(contact.group, 0xffd9a0, 4.5, 0.5);
  const planets = [about, skills, journey, projects, contact];
  const sections = ['about', 'skills', 'journey', 'projects', 'contact'].map(id => document.getElementById(id));

  // a little astronaut floating beside you
  const astronaut = new THREE.Group();
  const suit = solid(0xf1eefc), orange = solid(0xff9f5a);
  add(astronaut, new THREE.CapsuleGeometry(0.22, 0.25, 6, 14), suit);
  add(astronaut, new THREE.SphereGeometry(0.26, 24, 24), suit, 0, 0.5, 0);
  add(astronaut, new THREE.SphereGeometry(0.19, 24, 24), new THREE.MeshStandardMaterial({ color: 0x1b1746, metalness: 0.6, roughness: 0.2 }), 0, 0.5, 0.13);
  add(astronaut, new THREE.BoxGeometry(0.36, 0.42, 0.2), orange, 0, 0.05, -0.24);
  [-1, 1].forEach(side => {
    add(astronaut, new THREE.CapsuleGeometry(0.075, 0.26, 4, 10), suit, side * 0.31, 0.08, 0).rotation.z = side * 0.9;
    add(astronaut, new THREE.CapsuleGeometry(0.09, 0.24, 4, 10), suit, side * 0.14, -0.43, 0).rotation.z = side * 0.25;
  });
  scene.add(astronaut);

  // shooting stars: one every few seconds, and one wherever you click
  const comets = [];
  function comet(x, y) {
    const group = new THREE.Group();
    for (let i = 0; i < 14; i++) glow(group, 0xcfe8ff, 0.3 - i * 0.018, 1 - i * 0.065).position.set(-i * 0.09, i * 0.045, 0);
    group.position.set(x, y, 0);
    scene.add(group);
    comets.push({ group, life: 90 });
  }

  let phone = false, halfHeight = 0, halfWidth = 0;
  function resize() {
    phone = innerWidth <= 768;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
    halfHeight = Math.tan(Math.PI / 6) * 10; // how much of space fits on screen
    halfWidth = halfHeight * camera.aspect;
  }
  addEventListener('resize', resize);
  resize();

  addEventListener('click', e => {
    if (e.target.closest('a, button, .card')) return;
    comet((e.clientX / innerWidth * 2 - 1) * halfWidth, (1 - e.clientY / innerHeight * 2) * halfHeight);
  });
  let mouseX = 0, mouseY = 0;
  addEventListener('pointermove', e => {
    mouseX = e.clientX / innerWidth - 0.5;
    mouseY = e.clientY / innerHeight - 0.5;
  });

  const bar = document.getElementById('progress');
  function animate(time) {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(scrollY / max, 1) : 0})`;
    const away = Math.min(scrollY / innerHeight, 1); // 0 at the top, 1 after one screen
    const t = calm ? 0 : time * 0.001;

    // the big galaxy tilts and drifts back as you leave the first screen
    galaxy.position.set((phone ? 0.3 : halfWidth * 0.42) * (1 - away * 0.6), away * 1.5 - (phone ? 3.7 * (1 - away) : 0), -away * 7);
    galaxy.rotation.set(0.75 + away * 0.5 + mouseY * 0.25, 0, -0.25 + mouseX * 0.2);
    galaxy.scale.setScalar(phone ? 0.55 : 1);
    spin.rotation.y = -t * 0.08;
    far.rotation.z = t * 0.004;
    far.position.y = scrollY * 0.0008;

    // each planet travels up the screen together with its section
    planets.forEach((p, i) => {
      const box = sections[i].getBoundingClientRect();
      const y = (0.5 - (box.top + Math.min(box.height, innerHeight) / 2) / innerHeight) * 2 * halfHeight;
      p.group.position.set(halfWidth * (phone ? 0.75 : 0.62), y, phone ? -4 : 0);
      p.group.scale.setScalar(phone ? 0.6 : 1);
      p.ball.rotation.y = t * 0.3;
      p.moons.forEach(m => m.mesh.position.set(
        Math.cos(t * 0.7 + m.start) * m.radius,
        Math.sin(t * 0.7 + m.start) * m.radius * 0.35,
        Math.sin(t * 0.7 + m.start) * m.radius
      ));
    });

    astronaut.position.set(halfWidth * (phone ? 0.5 : 0.8) + mouseX * 0.5, -halfHeight * (phone ? 0.75 : 0.55) + Math.sin(t) * 0.25, 1);
    astronaut.rotation.set(Math.sin(t * 0.7) * 0.2, -0.4 + mouseX, Math.sin(t * 0.5) * 0.25);
    astronaut.scale.setScalar(phone ? 0.65 : 1);

    if (!calm && Math.random() < 0.004) comet((Math.random() - 0.7) * halfWidth, halfHeight * (0.4 + Math.random() * 0.5));
    for (let i = comets.length - 1; i >= 0; i--) {
      const c = comets[i];
      c.group.position.x += 0.14;
      c.group.position.y -= 0.07;
      if (--c.life <= 0) {
        c.group.children.forEach(part => part.material.dispose());
        scene.remove(c.group);
        comets.splice(i, 1);
      }
    }
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
}
start3D().catch(err => console.log('3D could not load:', err));
