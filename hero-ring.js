// A curved copper surface and its reflected studio light share one orthographic camera.
// Coordinates are in hundredths of the original 1600 × 628 artboard.
const surfaceVertex = `
  varying vec3 localPoint;
  varying vec3 localNormal;
  varying vec3 viewNormal;
  void main() {
    localPoint = position;
    localNormal = normal;
    viewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const lighting = `
  float gaussian(float distance, float width) {
    float q = distance / width;
    return exp(-0.5 * q * q);
  }
  vec3 shoulder(vec3 color) {
    vec3 threshold = vec3(0.81);
    return min(color, threshold) + 0.19 * (1.0 - exp(-max(color - threshold, 0.0) / 0.21));
  }
`;

const copperFragment = `
  uniform float clock;
  uniform float amplitude;
  varying vec3 localPoint;
  varying vec3 localNormal;
  varying vec3 viewNormal;
  ${lighting}
  void main() {
    float angle = atan(localPoint.x, localPoint.y);
    vec2 radial = normalize(localPoint.xy);
    vec3 normal = normalize(localNormal);
    vec3 litNormal = normalize(viewNormal);
    float bevel = asin(clamp(dot(normal.xy, radial), -1.0, 1.0));
    float face = max(normal.z, 0.0);
    float travel = sin(clock * 0.55) * amplitude;
    float source = angle + 0.095 - 0.47 * travel;
    float direct = gaussian(source, 0.62);
    float center = gaussian(source, 0.32);
    float edge = 1.0 - 0.65 * smoothstep(0.6, 1.45, abs(angle));
    float grain = 0.5 * sin(angle * 1587.0 + bevel * 3.1)
                + 0.3 * sin(angle * 899.0 - bevel * 7.0);
    float broad = 0.035 * sin(angle * 8.0 + bevel * 1.7) * cos(bevel * 2.5);
    float metal = clamp(0.22 + 0.58 * direct + 0.22 * center + broad, 0.1, 1.05);
    vec3 color = vec3(0.062,0.066,0.083) + 0.031 * face;
    color += vec3(0.78,0.19,0.023) * (0.3 + 0.7 * face) * edge * metal;
    float softbox = gaussian(bevel - 0.25 + 0.33 * sin(angle + 0.4) - travel * 0.13, 0.78)
                    * gaussian(source, 0.63);
    color += vec3(0.27,0.29,0.10) * softbox;
    color += vec3(0.13,0.24,0.17) * center * gaussian(bevel - 0.63, 0.69);
    float sweep = gaussian(source, 0.18) * gaussian(bevel - 0.52 - 0.18 * travel, 0.29);
    color += vec3(0.15,0.15,0.085) * sweep;
    float lateral = gaussian(angle + 0.94, 0.23) + 0.70 * gaussian(angle - 1.0, 0.26);
    color += vec3(0.20,0.21,0.24) * lateral * (0.26 + 0.74 * gaussian(bevel + 0.25, 0.57));
    float fresnel = pow(1.0 - abs(litNormal.z), 3.4);
    color += vec3(0.62,0.62,0.63) * fresnel * (0.45 + 0.55 * direct);
    color += grain * 0.0045 * edge;
    gl_FragColor = vec4(shoulder(color), 1.0);
  }
`;

const haloFragment = `
  uniform float clock;
  uniform float amplitude;
  varying vec3 localPoint;
  ${lighting}
  void main() {
    vec2 point = localPoint.xy;
    float r = length(point);
    float angle = atan(point.x, point.y);
    float source = angle + 0.095 - 0.47 * sin(clock * 0.55) * amplitude;
    float light = gaussian(source, 0.63);
    float outer = r - 7.27;
    float inner = r - 6.01;
    vec3 base = vec3(8.0,10.0,16.0) / 255.0;
    vec3 glow = vec3(.31,.11,.029) * gaussian(outer, .68) * light;
    glow += vec3(.30,.14,.063) * gaussian(outer, .22) * light;
    glow += vec3(.26,.19,.12) * gaussian(outer, .073) * (.22 + .78 * light);
    glow += vec3(.26,.21,.18) * gaussian(outer, .024) * light;
    glow += vec3(.22,.085,.021) * gaussian(inner + .67, .56) * gaussian(source, .54);
    glow += vec3(.17,.15,.16) * gaussian(inner, .12) * (.5 + .5 * light);
    gl_FragColor = vec4(shoulder(base + glow), 1.0);
  }
`;

export function startRing(stage, THREE) {
  if (!stage || !THREE) return null;

  const canvas = document.createElement('canvas');
  canvas.className = 'ring-canvas';
  canvas.hidden = true;
  canvas.setAttribute('aria-hidden', 'true');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas, alpha: false, antialias: true, powerPreference: 'low-power',
      stencil: false, depth: true
    });
  } catch {
    return null;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-8, 8, 8.4, 2.12, 0.1, 40);
  camera.position.z = 16;
  renderer.setClearColor(0x080a10);

  const uniforms = { clock: {value: 0}, amplitude: {value: 1} };
  const copper = new THREE.ShaderMaterial({vertexShader: surfaceVertex, fragmentShader: copperFragment, uniforms});
  const reflection = new THREE.ShaderMaterial({vertexShader: surfaceVertex, fragmentShader: haloFragment, uniforms, depthWrite: false});

  const ringGeometry = new THREE.TorusGeometry(6.64, 0.63, 48, 192, Math.PI + 0.42);
  ringGeometry.rotateZ(-0.21);
  const ring = new THREE.Mesh(ringGeometry, copper);
  const glowGeometry = new THREE.PlaneGeometry(23, 18);
  glowGeometry.translate(0, 5, -0.17);
  const glow = new THREE.Mesh(glowGeometry, reflection);
  glow.renderOrder = -1;
  const studio = new THREE.Group();
  studio.add(glow, ring);
  scene.add(studio);

  let running = true;
  let lost = false;
  let disposed = false;
  let visible = false;
  let frame = 0;
  let last = 0;
  let progress = 0;
  let displayedProgress = 0;
  let progressReceived = false;
  let compact = false;
  let width = 0;
  let resolution = 0;
  let needsValidation = true;

  function showCanvas(show) {
    if (visible === show) return;
    visible = show;
    stage.classList.toggle('ring-ready', show);
    canvas.hidden = !show;
  }

  function tick(now) {
    frame = 0;
    if (!running || lost || disposed || !width) return;
    // A slow light sweep does not need 120 redraws per second on high-refresh displays.
    const minimumInterval = compact ? 32 : 16;
    if (last && now - last < minimumInterval) {
      frame = requestAnimationFrame(tick);
      return;
    }
    const elapsed = last ? Math.min(0.064, (now - last) / 1000) : 0;
    last = now;
    uniforms.clock.value += elapsed;
    displayedProgress += (progress - displayedProgress) * (1 - Math.exp(-9 * elapsed));
    const time = uniforms.clock.value;
    const strength = uniforms.amplitude.value;
    studio.rotation.x = -0.025 + (Math.sin(time * .42) * .058 - displayedProgress * .21) * strength;
    studio.rotation.y = (Math.sin(time * .35 + .4) * .115 + displayedProgress * .095) * strength;
    studio.rotation.z = (Math.sin(time * .32) * .032 + displayedProgress * .042) * strength;
    studio.position.y = (1 - Math.cos(time * .60)) * .038 * strength;
    try {
      renderer.render(scene, camera);
      if (needsValidation) {
        // r134 logs shader-link failures without throwing. Inspect the GPU programs
        // once per context, before revealing the canvas over the finished poster.
        const gl = renderer.getContext();
        if (gl.isContextLost()) return;
        const programs = renderer.info.programs;
        if (!programs.length || !programs.every(p => gl.getProgramParameter(p.program, gl.LINK_STATUS))) {
          dispose();
          return;
        }
        needsValidation = false;
      }
      showCanvas(true);
    } catch {
      dispose();
    }
    if (running && !disposed && !lost) frame = requestAnimationFrame(tick);
  }

  function schedule() {
    if (width && running && !disposed && !lost && !frame) frame = requestAnimationFrame(tick);
  }

  function resize() {
    if (disposed || lost) return;
    const layoutWidth = stage.clientWidth;
    compact = window.matchMedia('(max-width: 720px)').matches;
    const density = Math.min(devicePixelRatio || 1, compact ? 1.25 : 1.45, 1650 / Math.max(1, layoutWidth));
    if (layoutWidth !== width || density !== resolution) {
      width = layoutWidth;
      resolution = density;
      uniforms.amplitude.value = compact ? .65 : 1;
      renderer.setPixelRatio(resolution);
      renderer.setSize(Math.max(1, width), Math.max(1, Math.round(width * 628 / 1600)), false);
    }
    schedule();
  }

  function pause() {
    running = false;
    last = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    showCanvas(false);
  }

  function resume() {
    if (disposed) return;
    running = true;
    displayedProgress = progress;
    resize();
  }

  function onLoss(event) {
    event.preventDefault();
    lost = true;
    last = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    showCanvas(false);
  }

  function onRestore() {
    if (disposed) return;
    lost = false;
    needsValidation = true;
    width = 0;
    resize();
  }

  function setProgress(value) {
    if (!Number.isFinite(value)) return;
    progress = Math.min(1, Math.max(0, value));
    if (!progressReceived) displayedProgress = progress;
    progressReceived = true;
  }

  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  canvas.addEventListener('webglcontextlost', onLoss);
  canvas.addEventListener('webglcontextrestored', onRestore);
  stage.append(canvas);
  observer?.observe(stage);
  window.addEventListener('resize', resize, {passive: true});

  function dispose() {
    if (disposed) return;
    disposed = true;
    pause();
    observer?.disconnect();
    window.removeEventListener('resize', resize);
    canvas.removeEventListener('webglcontextlost', onLoss);
    canvas.removeEventListener('webglcontextrestored', onRestore);
    ringGeometry.dispose();
    glowGeometry.dispose();
    copper.dispose();
    reflection.dispose();
    renderer.dispose();
    canvas.remove();
  }

  resize();
  return {setProgress, pause, resume, dispose};
}
