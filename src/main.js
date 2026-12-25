function clamp01(value) { return Math.min(1, Math.max(0, value)); }
function damp(current, target, speed, seconds) { return current + (target - current) * (1 - Math.exp(-speed * seconds)); }
function blurRadiusFor(width) { return Math.max(26, Math.round(width * 0.05)); }

const canvas = document.querySelector('.water');
const gl = canvas.getContext('webgl', {
  alpha: false,
  antialias: false,
  powerPreference: 'high-performance',
});

if (!gl) {
  canvas.classList.add('water-fallback');
} else {
  document.documentElement.classList.add('has-water-gl');
  startWater(gl, canvas);
}

function startWater(gl, canvas) {
  const vertexSource = `
    attribute vec2 aPosition;
    varying vec2 vUv;
    void main() {
      vUv = aPosition * 0.5 + 0.5;
      gl_Position = vec4(aPosition, 0.0, 1.0);
    }
  `;

  const fragmentSource = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uImage;
    uniform sampler2D uColor;
    uniform sampler2D uDisplacement;
    uniform vec2 uResolution;
    uniform vec2 uImageSize;
    uniform vec2 uMouse;
    uniform vec2 uTrailA;
    uniform vec2 uTrailB;
    uniform float uTime;
    uniform float uStrength;

    vec2 coverUv(vec2 uv) {
      float screenAspect = uResolution.x / uResolution.y;
      float imageAspect = uImageSize.x / uImageSize.y;
      vec2 scale = vec2(1.0);
      if (screenAspect > imageAspect) scale.y = imageAspect / screenAspect;
      else scale.x = screenAspect / imageAspect;
      return (uv - 0.5) * scale / 1.72 + vec2(0.50, 0.48);
    }

    vec2 ripple(vec2 uv, vec2 center, float phase, float weight) {
      vec2 aspect = vec2(uResolution.x / uResolution.y, 1.0);
      vec2 delta = (uv - center) * aspect;
      float distanceToMouse = length(delta);
      float wave = sin(distanceToMouse * 32.0 - uTime * 6.0 + phase);
      float envelope = exp(-distanceToMouse * 2.8) * smoothstep(0.78, 0.015, distanceToMouse);
      vec2 direction = normalize(delta + vec2(0.0001));
      return direction / aspect * wave * envelope * 0.12 * weight * uStrength;
    }

    vec3 sampleBlur(vec2 uv) {
      vec2 px = vec2(0.004, 0.004) / 1.72;
      vec3 color = texture2D(uImage, uv).rgb * 0.22;
      color += texture2D(uImage, uv + vec2(px.x, 0.0)).rgb * 0.12;
      color += texture2D(uImage, uv - vec2(px.x, 0.0)).rgb * 0.12;
      color += texture2D(uImage, uv + vec2(0.0, px.y)).rgb * 0.12;
      color += texture2D(uImage, uv - vec2(0.0, px.y)).rgb * 0.12;
      color += texture2D(uImage, uv + px).rgb * 0.075;
      color += texture2D(uImage, uv - px).rgb * 0.075;
      color += texture2D(uImage, uv + vec2(px.x, -px.y)).rgb * 0.075;
      color += texture2D(uImage, uv + vec2(-px.x, px.y)).rgb * 0.075;
      return color;
    }

    void main() {
      vec2 displacement = ripple(vUv, uMouse, 0.0, 1.0);
      displacement += ripple(vUv, uTrailA, 1.35, 0.65);
      displacement += ripple(vUv, uTrailB, 2.7, 0.35);
      float brush = texture2D(uDisplacement, vUv).a;
      float angle = brush * 6.2831853;
      vec2 direction = vec2(sin(angle), cos(angle));
      vec2 fluidUv = clamp(vUv + direction * brush * 0.20, 0.0, 1.0);
      vec2 sourceUv = coverUv(vUv + displacement);
      vec3 color = sampleBlur(sourceUv);
      color = clamp((color - 0.45) * 1.6 + 0.48, 0.0, 1.0);
      float grey = dot(color, vec3(0.299, 0.587, 0.114));
      color = mix(color, vec3(grey), 0.90);
      color = color * vec3(0.94, 0.91, 0.82) + vec3(0.055, 0.05, 0.04);
      vec3 fluidColor = texture2D(uColor, fluidUv).rgb;
      gl_FragColor = vec4(mix(color, fluidColor, 0.97), 1.0);
    }
  `;

  const program = createProgram(gl, vertexSource, fragmentSource);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

  const position = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniforms = Object.fromEntries(
    ['uImage', 'uColor', 'uDisplacement', 'uResolution', 'uImageSize', 'uMouse', 'uTrailA', 'uTrailB', 'uTime', 'uStrength']
      .map(name => [name, gl.getUniformLocation(program, name)])
  );

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([137, 133, 119, 255]));

  const colorTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, colorTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([150, 170, 190, 255]));
  const paletteImage = new Image();
  paletteImage.addEventListener('load', () => {
    updateColorTexture(gl, colorTexture, paletteImage);
    requestAnimationFrame(draw);
  }, { once: true });
  paletteImage.src = window.__portfolioPalette;

  const displacementTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, displacementTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
  const displacementCanvas = document.createElement('canvas');
  const displacementContext = displacementCanvas.getContext('2d');
  const brush = makeBrush();
  let brushCount = 0;
  let lastStampX = 0;
  let lastStampY = 0;

  const image = new Image();
  image.src = 'assets/portrait.jpg';

  const target = { x: 0.52, y: 0.5 };
  const mouse = { ...target };
  const trailA = { ...target };
  const trailB = { ...target };
  let lastTime = performance.now();
  let strengthTarget = 0;
  let strength = 0;
  let pointerReady = false;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let lastPointerTime = 0;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  addEventListener('pointermove', event => {
    const x = clamp01(event.clientX / innerWidth);
    const y = clamp01(1 - event.clientY / innerHeight);
    if (!pointerReady) {
      target.x = mouse.x = trailA.x = trailB.x = x;
      target.y = mouse.y = trailA.y = trailB.y = y;
      pointerReady = true;
      strength = strengthTarget = 0;
    } else if (Math.hypot(event.clientX - lastPointerX, event.clientY - lastPointerY) > 2) {
      strengthTarget = reducedMotion ? 0 : 1;
      if (!reducedMotion && Math.hypot(event.clientX - lastStampX, event.clientY - lastStampY) > 12) {
        const size = Math.min(innerWidth, innerHeight) * .42;
        const scaleX = displacementCanvas.width / innerWidth;
        const scaleY = displacementCanvas.height / innerHeight;
        displacementContext.save();
        displacementContext.translate(event.clientX * scaleX, event.clientY * scaleY);
        displacementContext.rotate(brushCount++ * 2.4);
        displacementContext.globalAlpha = .38;
        displacementContext.drawImage(brush, -size * scaleX / 2, -size * scaleY / 2, size * scaleX, size * scaleY);
        displacementContext.restore();
        lastStampX = event.clientX;
        lastStampY = event.clientY;
      }
    }
    target.x = x;
    target.y = y;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    lastPointerTime = performance.now();
  }, { passive: true });

  addEventListener('pointerleave', () => {
    strengthTarget = 0;
    pointerReady = false;
  }, { passive: true });

  function resize() {
    const ratio = Math.min(devicePixelRatio, 1.75);
    const width = Math.round(innerWidth * ratio);
    const height = Math.round(innerHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
      updateColorTexture(gl, colorTexture, paletteImage);
      displacementCanvas.width = Math.max(2, Math.round(innerWidth / 2));
      displacementCanvas.height = Math.max(2, Math.round(innerHeight / 2));
    }
  }

  function draw(now) {
    resize();
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    if (now - lastPointerTime > 120) strengthTarget = 0;

    displacementContext.globalCompositeOperation = 'destination-out';
    displacementContext.fillStyle = 'rgba(0,0,0,.023)';
    displacementContext.fillRect(0, 0, displacementCanvas.width, displacementCanvas.height);
    displacementContext.globalCompositeOperation = 'source-over';
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, displacementTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, displacementCanvas);

    mouse.x = damp(mouse.x, target.x, 16, dt);
    mouse.y = damp(mouse.y, target.y, 16, dt);
    trailA.x = damp(trailA.x, mouse.x, 7, dt);
    trailA.y = damp(trailA.y, mouse.y, 7, dt);
    trailB.x = damp(trailB.x, trailA.x, 3.4, dt);
    trailB.y = damp(trailB.y, trailA.y, 3.4, dt);
    strength = damp(strength, strengthTarget, strengthTarget ? 7 : 2, dt);

    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(uniforms.uImage, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, colorTexture);
    gl.uniform1i(uniforms.uColor, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, displacementTexture);
    gl.uniform1i(uniforms.uDisplacement, 2);
    gl.uniform2f(uniforms.uResolution, canvas.width, canvas.height);
    gl.uniform2f(uniforms.uImageSize, image.naturalWidth || 640, image.naturalHeight || 640);
    gl.uniform2f(uniforms.uMouse, mouse.x, mouse.y);
    gl.uniform2f(uniforms.uTrailA, trailA.x, trailA.y);
    gl.uniform2f(uniforms.uTrailB, trailB.x, trailB.y);
    gl.uniform1f(uniforms.uTime, now / 1000);
    gl.uniform1f(uniforms.uStrength, strength);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(draw);
  }

  image.addEventListener('load', () => {
    const blurred = document.createElement('canvas');
    blurred.width = image.naturalWidth;
    blurred.height = image.naturalHeight;
    const context = blurred.getContext('2d');
    const overscan = image.naturalWidth * 0.12;
    context.filter = `blur(${blurRadiusFor(image.naturalWidth) * 0.72}px)`;
    context.drawImage(image, -overscan, -overscan, blurred.width + overscan * 2, blurred.height + overscan * 2);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, blurred);
  }, { once: true });
}

function makeBrush() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  for (const [x, y, radius, opacity] of [
    [105, 120, 102, .84], [157, 100, 82, .52], [149, 165, 72, .48], [72, 155, 57, .38],
  ]) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(255,255,255,${opacity})`);
    gradient.addColorStop(.42, `rgba(255,255,255,${opacity * .7})`);
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  }
  ctx.globalCompositeOperation = 'destination-out';
  for (const [x, y, radius, opacity] of [
    [81, 75, 31, .85], [168, 136, 27, .8], [106, 180, 25, .72], [187, 67, 18, .7],
  ]) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(0,0,0,${opacity})`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  }
  return canvas;
}

function updateColorTexture(gl, texture, image) {
  const field = document.createElement('canvas');
  field.width = Math.max(2, Math.round(innerWidth / 2));
  field.height = Math.max(2, Math.round(innerHeight / 2));
  const ctx = field.getContext('2d');
  const { width: w, height: h } = field;
  ctx.fillStyle = '#f9fbff';
  ctx.fillRect(0, 0, w, h);
  if (image.complete && image.naturalWidth) {
    ctx.filter = 'blur(22px)';
    ctx.drawImage(image, -28, -28, w + 56, h + 56);
    ctx.filter = 'none';
  }
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, field);
}

function createProgram(gl, vertexSource, fragmentSource) {
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) || 'WebGL program linking failed');
  }
  return program;
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) || 'WebGL shader compilation failed');
  }
  return shader;
}
