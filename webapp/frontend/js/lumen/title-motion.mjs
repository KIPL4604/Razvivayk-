const vertexSource = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv = vec2(position.x + 1.0, 1.0 - position.y) * 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const fragmentSource = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D scene;
uniform float time;
varying vec2 uv;

const vec2 size = vec2(1672.0, 941.0);
const vec2 lamp = vec2(1426.0, 150.0);

float area(vec2 p, vec2 center, vec2 radius) {
  return 1.0 - smoothstep(0.25, 1.0, length((p - center) / radius));
}

vec3 photo(vec2 p) {
  return texture2D(scene, p / size).rgb;
}

float grass(vec2 p, vec2 roots, vec2 reach, float gust) {
  return area(p, roots - vec2(0.0, reach.y * 0.58), reach)
    * smoothstep(0.0, reach.y, roots.y - p.y)
    * (0.55 * gust + sin(time * 2.2 + p.x * 0.021));
}

void main() {
  vec2 p = uv * size;
  vec2 q = p;
  float gust = sin(time * 1.18) + 0.44 * sin(time * 2.8);

  // Keep the shoulder fixed as the loose edges of the cloak catch the gust.
  float cape = area(p, vec2(651.0, 724.0), vec2(117.0, 87.0))
    * smoothstep(11.0, 115.0, 745.0 - p.x);
  q += cape * vec2(-3.5 * gust, 14.0 * sin(time * 2.6 + p.x * 0.043 + p.y * 0.016));

  q.x += 8.0 * grass(p, vec2(296.0, 827.0), vec2(60.0, 121.0), gust);
  q.x += 8.0 * grass(p, vec2(371.0, 875.0), vec2(82.0, 109.0), gust);
  q.x += 13.0 * grass(p, vec2(1096.0, 929.0), vec2(115.0, 144.0), gust);
  q.x += 9.0 * grass(p, vec2(1310.0, 938.0), vec2(58.0, 86.0), gust);
  q.x += 6.0 * grass(p, vec2(1534.0, 941.0), vec2(105.0, 125.0), gust);

  // Binary clusters drift independently of the face's outline.
  float face = area(p, vec2(721.0, 178.0), vec2(207.0, 436.0));
  float eye = area(p, vec2(760.0, 141.0), vec2(67.0, 34.0));
  float blink = smoothstep(0.96, 1.0, cos(time * 0.89 - 2.5)) * eye;
  q += face * vec2(2.1 * sin(time * 1.25 + p.y * 0.032), 1.7 * sin(time + p.x * 0.026));
  q.y -= 9.0 * blink;

  vec3 color = photo(q);
  float band = sin(floor(p.x / 7.0) * 1.71 + floor(p.y / 8.0) * 2.41 + time * 2.4);
  color *= 1.0 + face * (0.19 * band + 0.09 * sin(p.y * 0.057 + time * 3.3)) - blink * 0.32;

  // Only steer warm light in the cone. The cool sky and stone stay in place.
  float distance = lamp.x - p.x;
  float halfWidth = max(15.0, distance * 0.192);
  float center = lamp.y + distance * 0.114;
  float cone = (1.0 - smoothstep(halfWidth * 0.72, halfWidth + 32.0, abs(p.y - center)))
    * smoothstep(25.0, 116.0, distance) * (1.0 - smoothstep(502.0, 615.0, distance));
  vec3 gold = vec3(1.0, 0.72, 0.39);
  if (cone > 0.001) {
    float sweep = sin(time * 0.78) * distance * 0.064;
    vec3 from = photo(p);
    vec3 to = photo(p + vec2(0.0, sweep));
    float warmFrom = max(0.0, from.r - from.b);
    float warmTo = max(0.0, to.r - to.b);
    color += cone * gold * (warmTo * (1.0 + 0.2 * sin(time * 0.78 + 0.4)) - warmFrom);
  }
  color += area(p, lamp, vec2(100.0, 90.0)) * gold * (0.045 + 0.043 * sin(time * 2.1));
  color += area(p, vec2(806.0, 770.0), vec2(46.0, 52.0)) * gold
    * (0.021 * sin(time * 3.8) + 0.014 * sin(time * 7.3));

  // Thin, intermittent threads of wind pick up a little of the lantern light.
  vec2 wind = p + vec2(time * 36.0, -time * 6.0);
  vec2 cell = floor(wind / vec2(173.0, 48.0));
  vec2 local = fract(wind / vec2(173.0, 48.0));
  float seed = fract(sin(dot(mod(cell, 47.0), vec2(33.3, 73.1))) * 127.1);
  float trail = smoothstep(0.15, 0.35, local.x) * (1.0 - smoothstep(0.35, 0.53, local.x));
  float thread = 1.0 - smoothstep(0.0, 0.033, abs(local.y - seed - local.x * 0.12));
  color += gold * 0.079 * trail * thread * smoothstep(0.65, 0.98, seed)
    * area(p, vec2(986.0, 650.0), vec2(670.0, 255.0));
  gl_FragColor = vec4(color, 1.0);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
  return shader;
}

function makeRenderer(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = compile(gl, type, source);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
  const time = gl.getUniformLocation(program, 'time');
  return {
    image(img) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    },
    draw(seconds) {
      gl.uniform1f(time, seconds);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}

class LumenTitleMotion extends HTMLElement {
  connectedCallback() {
    const img = this.previousElementSibling;
    const shell = this.closest('.lumen-shell');
    const mount = shell.parentElement;
    const root = document.documentElement;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const canvas = document.createElement('canvas');
    const portrait = matchMedia('(max-aspect-ratio: 11/10)').matches;
    canvas.width = portrait ? 1004 : 1338;
    canvas.height = Math.round(canvas.width * 941 / 1672);
    this.append(canvas);

    let frame = 0, previous = 0, elapsed = 0, gl, renderer, source, unavailable = false;
    const listeners = new AbortController();
    const options = {signal: listeners.signal};
    const halt = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
      this.removeAttribute('data-rendering');
    };
    const animate = now => {
      if (now - previous >= 30) {
        if (previous) elapsed += Math.min(80, now - previous);
        renderer.draw(elapsed / 1000);
        previous = now;
        if (!this.hasAttribute('data-rendering')) this.setAttribute('data-rendering', '');
      }
      frame = requestAnimationFrame(animate);
    };
    const sync = () => {
      const active = !document.hidden && shell.dataset.page === 'home' && !mount.inert
        && root.classList.contains('lumen-menu-active');
      if (unavailable || !active || reduce.matches || root.dataset.menuMotion === 'off' || !img.naturalWidth) {
        halt();
        return;
      }
      try {
        if (!renderer) {
          gl = canvas.getContext('webgl', {alpha: false, antialias: false, depth: false, powerPreference: 'low-power'});
          if (!gl) {
            unavailable = true;
            return;
          }
          renderer = makeRenderer(gl);
        }
        if (source !== img.currentSrc) {
          renderer.image(img);
          source = img.currentSrc;
        }
        if (!frame) frame = requestAnimationFrame(animate);
      } catch {
        unavailable = true;
        halt();
      }
    };
    const observer = new MutationObserver(sync);
    observer.observe(root, {attributes: true, attributeFilter: ['class', 'data-menu-motion']});
    observer.observe(shell, {attributes: true, attributeFilter: ['data-page']});
    observer.observe(mount, {attributes: true, attributeFilter: ['inert']});
    reduce.addEventListener('change', sync, options);
    document.addEventListener('visibilitychange', sync, options);
    img.addEventListener('load', sync, options);
    canvas.addEventListener('webglcontextlost', () => {
      unavailable = true;
      halt();
    }, options);
    this.dispose = () => {
      halt();
      listeners.abort();
      observer.disconnect();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    };
    sync();
  }

  disconnectedCallback() {
    this.dispose?.();
  }
}

customElements.define('lumen-title-motion', LumenTitleMotion);
