import {channels} from './expressions.js';
import {faceEffects,expressionLips} from './face-effects.js';
// Hybrid Live2D Cubism Core (moc3 v6) + Custom WebGL2 3D Ellipsoid & Physics Engine
// Preserves 100% of the user's hand-rigged Cubism eye open/close (smile eyes), eyeball gaze,
// and talking mouth deformations while layering custom 3D head turn/nod, chin-on-neck cast shadow,
// 2-segment arms, blue plaid skirt, cherries, spiral drill, and hair spring-damper physics.

// Shared waist bend and depth for skin, clothing, masks and face effects.
const PROJECT_POSE = `
uniform vec2 u_pose;
vec2 posePoint(vec2 p){
  float upper=1.0-smoothstep(625.,1570.,p.y);
  float scale=1.0+u_pose.x*.208*upper;
  vec2 pivot=vec2(1025.,325.);
  vec2 q=pivot+(p-pivot)*scale;
  q.y+=upper*(u_pose.y*122.+u_pose.x*39.);
  return q;
}
`;
const VERT_TEX = `
attribute vec2 a_pos;
attribute vec2 a_uv;
uniform vec2 u_resolution;
uniform vec2 u_pan;
uniform float u_zoom;
uniform vec2 u_charCenter;
uniform float u_refHeight;
${PROJECT_POSE}
varying vec2 v_uv;

void main() {
  float baseScale = min(u_resolution.x, u_resolution.y) / u_refHeight * u_zoom;
  vec2 screenPos = u_resolution * 0.5 + u_pan + (posePoint(a_pos) - u_charCenter) * baseScale;
  vec2 ndc = vec2(
    (screenPos.x / u_resolution.x) * 2.0 - 1.0,
    1.0 - (screenPos.y / u_resolution.y) * 2.0
  );
  gl_Position = vec4(ndc, 0.0, 1.0);
  v_uv = a_uv;
}
`;

const FRAG_TEX = `
precision highp float;
uniform sampler2D u_tex;
uniform float u_alpha;
varying vec2 v_uv;
uniform vec4 u_light; // layer, gain, yaw, pitch
uniform sampler2D u_fringe;
uniform vec2 u_drift;
uniform int u_part; // 0 regular, 1 neck, 2 rear curl, 3 front curl, 4 front collar, 5 torso, 6 collar lining
uniform vec4 u_cast; // boundary at centre, slope, visibility, model units per screen pixel
uniform vec4 u_neckBox;

// Analytic skin and ink share one coverage mask. Output is premultiplied.
vec4 neckColor(vec2 p) {
  float x = p.x - 1025.0;
  float y = p.y;
  float flare = clamp(y - 653.0, 0.0, 23.0);
  float halfWidth = 48.4 + 0.0145 * flare * flare + 1.8 * (1.0 - smoothstep(525.0,605.0,y));
  float distanceIn = halfWidth - abs(x);
  float aa = max(0.36, 0.58 * u_cast.w);
  float coverage = smoothstep(-aa, aa, distanceIn + 0.78)
                 * smoothstep(504.0, 516.0, y) * (1.0 - smoothstep(688.0, 697.0, y))
                 * (1.0 - smoothstep(87.0, 108.0, abs(x)));
  float ink = (1.0 - smoothstep(0.78-aa, 0.78+aa, distanceIn)) * (1.0-smoothstep(672.0,678.0,y));
  float edge = u_cast.x + u_cast.y * x + 0.002 * x * x + 3.2 * (1.0 - smoothstep(-27.0, -3.0, x));
  float penumbra = 1.6 + aa;
  float shadeWeight = (1.0 - smoothstep(edge-penumbra, edge+penumbra, y)) * u_cast.z * (1.0 - smoothstep(675.0, 703.0, y));
  vec3 light = vec3(254.0,242.0,239.0);
  vec3 shade = mix(vec3(230.0,193.0,186.0),vec3(236.0,203.0,195.0),
                   smoothstep(593.0,672.0,y));
  vec3 skin = mix(light, shade, shadeWeight);
  skin = mix(skin, vec3(119.0,72.0,67.0), ink);
  return vec4(skin * (coverage / 255.0), coverage);
}

void main() {
  if (u_part == 1) {
    gl_FragColor = neckColor(mix(u_neckBox.xy,u_neckBox.zw,v_uv)) * u_alpha;
    return;
  }
  vec2 uv=v_uv;
  if(u_part==7){
    // Finish the slit inside the stable mesh. Both the white and iris use this mask.
    float mid=.49+.14*pow(abs(uv.x-.5)*2.,2.);
    uv.y=mid+(uv.y-mid)*u_drift.x;
    if(uv.y<0.||uv.y>1.) discard;
  }
  vec4 c = texture2D(u_tex,uv);
  if(u_part==8){
    // Fade only the thin, warm crease as the painted resting fold appears.
    float crease=smoothstep(.41,.61,c.r/max(c.a,.001));
    c*=1.-crease*(1.-smoothstep(.125,.22,u_drift.x));
  }
  if (u_part == 5) {
    // The archived torso preserves the strap tips. Only the old neck stub
    // fades away, with the outer edges reaching full opacity before the straps.
    vec2 p = v_uv * vec2(507.0,1182.0);
    float side = smoothstep(32.0,54.0,abs(p.x-253.5));
    c *= smoothstep(61.0,75.0-10.0*side,p.y);
    // Tighten only the faded edge where the painted side outline
    // curves away from the arm. Preserve premultiplied colour.
    float sideBand = smoothstep(304.0,341.0,p.y) * (1.0-smoothstep(375.0,392.0,p.y));
    float edgeAlpha = smoothstep(0.31,0.64,c.a);
    c *= mix(1.0,edgeAlpha / max(0.001,c.a),sideBand);
  } else if (u_part == 4 || u_part == 6) {
    // Route the two upturned tabs behind the neck. The V-shaped front
    // continues over it. Sample each texel just once in the two passes.
    vec2 q = v_uv * vec2(551.0,855.0);
    float d = abs(q.x-272.3);
    float rim = 24.65 - (d-52.0)*1.22;
    bool lining = q.y < clamp(rim,17.0,31.0) && d < 59.0;
    if ((u_part == 6) != lining) discard;
  } else if (u_part == 2 || u_part == 3) {
    // Follow the diagonal fold between the dark root and the first silver coil.
    // Both passes use identical UVs, so a pixel belongs to exactly one pass.
    vec2 q = v_uv * vec2(500.0,862.0);
    float crease = max(252.0 - 0.63 * (q.x - 200.0), 245.0 - 0.36 * (q.x - 210.0));
    bool rear = q.y < min(276.0,crease);
    if ((u_part == 2) != rear) discard;
  }
  if (c.a * u_alpha < 0.004) discard;
  if(u_light.y>0.0){
    float gain=u_light.y, yaw=u_light.z, pitch=u_light.w;
    float x=v_uv.x-.5, y=v_uv.y;
    if(u_light.x==1.0 || u_light.x==4.0){
      float fringeShade=0.0;
      if(u_light.x==1.0){
        // Sample the original bangs alpha in face coordinates, including spring lag.
        vec2 q=(vec2(95.44,65.11)+v_uv*vec2(336.45,422.98)
          -vec2(5.+yaw*5.,11.-pitch*5.)-u_drift)/vec2(515.19,511.95);
        vec2 d=vec2(.0036,.0028);
        fringeShade=.4*texture2D(u_fringe,q).a+.15*(texture2D(u_fringe,q+d).a+
          texture2D(u_fringe,q-d).a+texture2D(u_fringe,q+vec2(d.x,-d.y)).a+
          texture2D(u_fringe,q+vec2(-d.x,d.y)).a);
      }
      float side=smoothstep(.13,.52,x+.24*yaw);
      c.rgb*=1.-gain*(vec3(.115,.154,.105)*fringeShade+vec3(.044,.075,.048)*side);
    }else if(u_light.x==2.0){
      float h=y-.265-.26*x*x-.046*pitch-.064*yaw*x;
      float sheen=1.-smoothstep(.008,.078,abs(h));
      float silver=smoothstep(.25,.72,c.g/max(.001,c.a));
      c.rgb+=gain*sheen*silver*vec3(.17,.25,.28)*(c.a-c.rgb);
      c.rgb*=1.-gain*.058*smoothstep(.23,.5,x+.15*yaw);
    }else if(u_light.x==3.0){
      c.rgb*=1.-gain*vec3(.064,.083,.055)*(1.-smoothstep(.02,.24,y))*
        (1.-smoothstep(.07,.24,abs(x-.06*yaw)));
    }
  }
  gl_FragColor = c * u_alpha;
}
`;

const FRAG_TEX_MASKED = `
precision highp float;
uniform sampler2D u_tex;
uniform sampler2D u_maskTex;
uniform float u_starEyes;
uniform vec2 u_eyeLight;

// Top-down iris UVs. Both eyes catch the same light, even on a head turn.
float glint(vec2 uv, vec2 center, vec2 size, float slope, float edge) {
  vec2 d = uv - center;
  vec2 q = vec2(d.x+slope*d.y,d.y-slope*d.x) * inversesqrt(1.0+slope*slope);
  float dist = length(q/size);
  return 1.0-smoothstep(1.0-edge,1.0+edge,dist);
}
vec3 starIris(vec2 p) {
  float r = length(p-vec2(.5));
  vec3 iris = mix(vec3(.129,.132,.14),vec3(.54,.55,.57),smoothstep(.28,.92,p.y));
  iris += vec3(.084) * glint(p,vec2(.49,.725),vec2(.34,.165),0.,.12);
  iris += vec3(.15) * glint(p,vec2(.265,.325),vec2(.105,.091),-.54,.13);
  iris = mix(iris,vec3(.80,.81,.82),glint(p,vec2(.548,.892),vec2(.20,.093),-.14,.10));
  iris = mix(iris,vec3(.12,.11,.13),smoothstep(.459,.498,r));
  float a = glint(p,vec2(.615,.306),vec2(.245,.192),.55,.046);
  float b = glint(p,vec2(.375,.410),vec2(.109,.096),-.7,.092);
  float c = glint(p,vec2(.304,.718),vec2(.144,.098),1.1,.078);
  float d = glint(p,vec2(.737,.723),vec2(.087,.071),-1.,.12);
  return mix(iris,vec3(1.),max(max(a,b),max(c,d)));
}
uniform vec2 u_resolution;
uniform float u_alpha;
varying vec2 v_uv;

void main() {
  vec4 c = texture2D(u_tex, v_uv);
  vec2 screenUv = gl_FragCoord.xy / u_resolution;
  float maskA = texture2D(u_maskTex, screenUv).a;
  float a = u_alpha * maskA;
  if (c.a * a < 0.004) discard;
  if (u_starEyes > 0.0) c.rgb = mix(c.rgb, starIris(v_uv)*c.a, u_starEyes);
  float shade=1.-smoothstep(.09,.43,v_uv.y-.46*(1.-u_eyeLight.y));
  c.rgb*=1.-vec3(.115,.115,.063)*shade*u_eyeLight.x;
  gl_FragColor = c * a;
}
`;

const VERT_COLOR = `
attribute vec2 a_pos;
attribute vec4 a_color;
uniform vec2 u_resolution;
uniform vec2 u_pan;
uniform float u_zoom;
uniform vec2 u_charCenter;
uniform float u_refHeight;
${PROJECT_POSE}
varying vec4 v_color;

void main() {
  float baseScale = min(u_resolution.x, u_resolution.y) / u_refHeight * u_zoom;
  vec2 screenPos = u_resolution * 0.5 + u_pan + (posePoint(a_pos) - u_charCenter) * baseScale;
  vec2 ndc = vec2(
    (screenPos.x / u_resolution.x) * 2.0 - 1.0,
    1.0 - (screenPos.y / u_resolution.y) * 2.0
  );
  gl_Position = vec4(ndc, 0.0, 1.0);
  v_color = a_color;
}
`;

const FRAG_COLOR = `
precision highp float;
varying vec4 v_color;

void main() {
  gl_FragColor = vec4(v_color.rgb * v_color.a, v_color.a);
}
`;

const FRAG_COLOR_MASKED = `
precision highp float;
uniform sampler2D u_maskTex;
uniform vec2 u_resolution;
varying vec4 v_color;

void main() {
  vec2 screenUv = gl_FragCoord.xy / u_resolution;
  float maskA = texture2D(u_maskTex, screenUv).a;
  float a = v_color.a * maskA;
  if (a < 0.004) discard;
  gl_FragColor = vec4(v_color.rgb * a, a);
}
`;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// The original ellipsoid has a steep, abruptly clamped rim. At simultaneous
// yaw/pitch extremes that rim turns past the camera and folds 2D ArtMesh
// triangles over one another. Use a C1-continuous, bounded-slope extension for
// the *rotation* depth, blended in only as the head approaches an extreme pose.
function headStabilityWeight(p) {
  return smoothstep(9, 21.5, Math.hypot(p.headX * 0.84, p.headY * 0.84));
}

function headHairStabilityWeight(p, physics) {
  const angle = Math.hypot(p.headX * 0.84, p.headY * 0.84);
  const base = headStabilityWeight(p);
  // A large residual hair spring impulse can still pinch the old rim even
  // after the head returns to a medium angle. Extend the stable surface only
  // for the hair while that impulse decays; never make the face react to it.
  const impulse = smoothstep(28, 66,
    Math.max(Math.abs(physics.hairX), 1.3 * Math.abs(physics.bangsX)));
  const extra = impulse * smoothstep(4, 11, angle);
  return 1 - (1 - base) * (1 - extra);
}

// Cubism's existing downward iris keyform moves the pupil by only about
// two artwork pixels. Supplement that direction in the same local eye
// plane, before the normal head projection and sclera clipping.
function downwardIrisFollow(p, eyeOpen) {
  const gaze = clamp(p.gazeY, -1, 1);
  const pitch = smoothstep(7, 26, -p.headY);
  const explicitDown = Math.max(0, -gaze);
  // Neutral gaze follows a bowed head. A deliberate upward/downward gaze
  // remains independently controllable and has priority at its endpoints.
  const follow = 0.74 * pitch * (1 - Math.abs(gaze));
  const visible = smoothstep(0.08, 0.45, eyeOpen);
  return 13.0 * clamp(explicitDown + follow, 0, 1) * visible;
}

// Let normal spring motion pass through untouched, then smoothly limit only
// large rendering offsets. This keeps the user's full physics slider range
// while preventing a combined roll/wind/drag impulse from folding the hair.
function softLimit(v, free, limit) {
  const a = Math.abs(v);
  if (a <= free) return v;
  return Math.sign(v) * (free + (limit - free) * Math.tanh((a - free) / (limit - free)));
}

const HEAD_CAMERA_DISTANCE = 1420.0;
const NB3_REPLACED_CUBISM_IDS = new Set([
  'ArtMesh3', 'ArtMesh4', 'ArtMesh5', 'ArtMesh6',
  'ArtMesh11', 'ArtMesh12', 'ArtMesh13', 'ArtMesh14', 'ArtMesh15',
  'ArtMesh17', 'ArtMesh18', 'ArtMesh19', 'ArtMesh20', 'ArtMesh21',
  'ArtMesh22', 'ArtMesh23', 'ArtMesh33', 'ArtMesh34',
]);
const NB3_REPLACED_UNIFORM_IDS = new Set([
  'ArtMesh', 'ArtMesh2', 'ArtMesh26', 'ArtMesh27',
  'ArtMesh28', 'ArtMesh29', 'ArtMesh30', 'ArtMesh31',
]);

function headShellDepth(lx, y, zDepth, stable = false, noseBump = true) {
  const rxNorm = lx / 230.0;
  const ryNorm = (y - 410.0) / 280.0;
  const r2 = rxNorm * rxNorm + ryNorm * ryNorm;
  let dome;
  if (!stable) {
    // Preserve the established neutral and small-angle appearance exactly.
    dome = Math.sqrt(Math.max(0.02, 1.0 - Math.min(0.96, r2 * 0.80)));
  } else {
    const r = Math.sqrt(r2 * 0.80);
    const join = 0.62;
    const floor = 0.20;
    const atJoin = Math.sqrt(1 - join * join);
    // The exponential continuation meets the spherical section with the same
    // value and derivative, rather than dropping sharply at the silhouette.
    dome = r <= join
      ? Math.sqrt(1 - r * r)
      : floor + (atJoin - floor) * Math.exp(
          -(r - join) * join / (atJoin * (atJoin - floor))
        );
  }
  if (zDepth < 0) return -132.0 * dome * Math.abs(zDepth) - 24.0;
  const shellRadius = 140.0 * (0.46 + 0.64 * zDepth);
  const centerBump = Math.exp(-r2 * 1.8) * 32.0 * zDepth;
  const noseWeight = !noseBump ? 0 : stable
    ? 1 - smoothstep(0.90, 1.03, zDepth)
    : (zDepth < 1.0 ? 1 : 0);
  const noseMouthMound =
    Math.exp(-Math.pow(lx / 66.0, 2) - Math.pow((y - 512.0) / 68.0, 2)) * 40.0 * noseWeight;
  return shellRadius * dome + centerBump + noseMouthMound - 42.0;
}

function neutralHeadPoint(x, y, zDepth, centerX, pivotY) {
  const scale = HEAD_CAMERA_DISTANCE /
    (HEAD_CAMERA_DISTANCE - headShellDepth(x - centerX, y, zDepth));
  return [centerX + (x - centerX) * scale, pivotY + (y - pivotY) * scale];
}

class Spring1D {
  constructor(stiffness = 120, damping = 12) {
    this.pos = 0;
    this.vel = 0;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  step(target, impulse, dt) {
    const force = (target - this.pos) * this.stiffness - this.vel * this.damping + impulse;
    this.vel += force * dt;
    this.pos += this.vel * dt;
    return this.pos;
  }
}

export class CubismHybridEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl =
      canvas.getContext('webgl2', {
        alpha: true,
        antialias: true,
        stencil: true,
        premultipliedAlpha: true,
      }) ||
      canvas.getContext('webgl', {
        alpha: true,
        antialias: true,
        stencil: true,
        premultipliedAlpha: true,
      });

    if (!this.gl) {
      throw new Error('当前浏览器不支持 WebGL。');
    }

    this.config = null;
    this.moc = null;
    this.cubismModel = null;
    this.paramIdx = {};
    this.drawables = [];
    this.drawableById = new Map();
    this.extraLayers = [];
    this.extraLayerById = new Map();
    this.nb3HeadMeta = null;
    this.hasNb3Head = false;
    this.hasNb3Uniform = false;
    this.hasNb3ClosedEyes = false;
    this.hasNb3Neck = false;
    this.atlasTex = null;
    this.showMesh = false;
    this._cacheBust = '381';
    this._contextLost = false;
    this._sortedItems = null;
    this._headFrame = null;
    this._updateAllDrawables = false;
    this._turnShadePos = new Float32Array(22 * 2);
    this._turnShadeCol = new Float32Array(22 * 4);
    this._blushPos = new Float32Array(22 * 2);
    this._blushCol = new Float32Array(22 * 4);
    this._blushLinePos = new Float32Array(20 * 2);
    this._blushLineCol = new Float32Array(20 * 4);

    // Camera framing presets for the full standing 35-component Hazel (crown y=91 .. loafers y=3248)
    this.viewPresets = {
      full:    { charCenter: [1025, 1660], refHeight: 3340.0, panX: -32, panY: 22, zoom: 1.0 },
      half:    { charCenter: [1025, 985],  refHeight: 1980.0, panX: -32, panY: 38, zoom: 1.0 },
      closeup: { charCenter: [1025, 530],  refHeight: 1020.0, panX: -32, panY: 26, zoom: 1.0 },
    };
    this.viewMode = 'full';
    this.refHeight = this.viewPresets.full.refHeight;
    this.charCenter = [...this.viewPresets.full.charCenter];
    this.panX = this.viewPresets.full.panX;
    this.panY = this.viewPresets.full.panY;
    this.zoom = 1.0;
    this.dpr = 1;

    // Mask FBO for 100% anti-aliased Cubism clipping masks (irises inside sclera, tongue/teeth inside mouth)
    this.maskFbo = null;
    this.maskTex = null;
    this.maskW = 0;
    this.maskH = 0;

    // Live rig parameters (matching UI sliders)
    this.params = {
      ...channels,depth:0,dip:0,
      headX: 0,
      headY: 0,
      headZ: 0,
      leftEyeOpen: 1.0,
      rightEyeOpen: 1.0,
      eyeSmile: 0.0,
      gazeX: 0,
      gazeY: 0,
      browEmotion: 0,
      mouthOpen: 0,
      mouthForm: 0.35,
      blush: 0.0,
      bodyX: 0,
      bodyZ: 0,
      breath: 0.5,
      physicsStrength: 1.0,
      chestBounce: 0.65,
      skirtSway: 1.0,
      hairSway: 0.85,
      light: 0.76, wind: 0.12,
      armPose: 0.0,
      talkEnergy: 0.0,
    };

    // Physics state
    this.time = 0;
    this.prevHeadX = 0;
    this.prevHeadY = 0;
    this.prevHeadZ = 0;
    this.prevBodyX = 0;
    this.prevBounceY = 0;
    this.prevBreath = 0.5;

    this.bounceSpring = new Spring1D(250, 14.0);
    this.drillSpring1 = new Spring1D(70, 6.0);
    this.drillSpring2 = new Spring1D(50, 4.8);
    this.drillBounce = new Spring1D(130, 8.2);
    this.cherrySpringX = new Spring1D(115, 7.2);
    this.hairSpringX = new Spring1D(92, 7.2);
    this.hairSpringY = new Spring1D(135, 9.2);
    this.bangsSpringX = new Spring1D(125, 8.2);
    this.chestSpringX = new Spring1D(132, 6.2);
    this.chestSpringY = new Spring1D(152, 5.6);
    this.skirtSpringX = new Spring1D(64, 5.2);
    this.skirtBounce = new Spring1D(118, 7.0);
    this.armSpringL = new Spring1D(68, 7.2);
    this.armSpringR = new Spring1D(68, 7.2);
    this.forearmSpringL = new Spring1D(56, 6.4);
    this.forearmSpringR = new Spring1D(56, 6.4);
    this.wristSpringL = new Spring1D(48, 5.8);
    this.wristSpringR = new Spring1D(48, 5.8);

    this.physics = {
      bounceY: 0,
      drillX1: 0,
      drillX2: 0,
      drillY: 0,
      cherryX: 0,
      hairX: 0,
      hairY: 0,
      bangsX: 0,
      chestX: 0,
      chestY: 0,
      skirtX: 0,
      skirtY: 0,
      armL: 0,
      armR: 0,
      forearmL: 0,
      forearmR: 0,
      wristL: 0,
      wristR: 0,
    };

    // Cached per-frame neck & arm transforms
    this._frame = {
      neckDeltaX: 0,
      neckDeltaY: 0,
      pitchUpLift: 0,
      upperArmL: null,
      upperArmR: null,
    };

    this._initGL();
    this._onContextLost = (e) => {
      e.preventDefault();
      this._contextLost = true;
    };
    this._onContextRestored = () => {
      this._contextLost = false;
      this._initGL();
      if (this._lastMapUrl) this.loadRig(this._lastMapUrl).catch(() => {});
    };
    if (typeof canvas.addEventListener === 'function') {
      canvas.addEventListener('webglcontextlost', this._onContextLost);
      canvas.addEventListener('webglcontextrestored', this._onContextRestored);
    }
  }

  _downwardIrisFollow(eyeOpen) {
    return downwardIrisFollow(this.params, eyeOpen);
  }

  _isReplacedCubism(id) {
    if (this.hasNb3Head && NB3_REPLACED_CUBISM_IDS.has(id)) return true;
    if (this.hasNb3Neck && id === 'ArtMesh32') return true;
    if (this.hasNb3Uniform && NB3_REPLACED_UNIFORM_IDS.has(id)) return true;
    return false;
  }

  dispose() {
    if (typeof this.canvas?.removeEventListener === 'function') {
      this.canvas.removeEventListener('webglcontextlost', this._onContextLost);
      this.canvas.removeEventListener('webglcontextrestored', this._onContextRestored);
    }
    const gl = this.gl;
    if (gl && !gl.isContextLost?.()) {
      for (const prog of [this.texProg, this.maskedProg, this.colorProg, this.maskedColorProg]) {
        if (prog) gl.deleteProgram(prog);
      }
      for (const buf of [this.dynPosBuf, this.dynColBuf]) {
        if (buf) gl.deleteBuffer(buf);
      }
      for (const item of [...this.drawables, ...this.extraLayers]) {
        for (const b of [item.posBuf, item.uvBuf, item.hdUvBuf, item.triBuf, item.wireBuf]) {
          if (b) gl.deleteBuffer(b);
        }
        if (item.tex && item.tex !== this.atlasTex) gl.deleteTexture(item.tex);
        if (item.hdTex) gl.deleteTexture(item.hdTex);
      }
      if (this._marks) {
        for (const tex of this._marks.values()) gl.deleteTexture(tex);
        this._marks.clear();
      }
      for (const m of [this._skinGrid, this._markGrid, this._lipStrip]) {
        if (m) {
          for (const b of [m.posBuf, m.uvBuf, m.triBuf, m.wireBuf]) if (b) gl.deleteBuffer(b);
        }
      }
      if (this.atlasTex) gl.deleteTexture(this.atlasTex);
      if (this.maskTex) gl.deleteTexture(this.maskTex);
      if (this.maskFbo) gl.deleteFramebuffer(this.maskFbo);
    }
    this.cubismModel?.release?.();
    this.moc?.release?.();
    this.cubismModel = null;
    this.moc = null;
    this._sortedItems = null;
  }

  _compileShader(type, src) {
    const gl = this.gl;
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh));
    }
    return sh;
  }

  _createProgram(vsSrc, fsSrc) {
    const gl = this.gl;
    const prog = gl.createProgram();
    gl.attachShader(prog, this._compileShader(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, this._compileShader(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog));
    }
    return prog;
  }

  _initGL() {
    const gl = this.gl;
    this.texProg = this._createProgram(VERT_TEX, FRAG_TEX);
    this.texLoc = {
      light:gl.getUniformLocation(this.texProg,'u_light'),
      drift:gl.getUniformLocation(this.texProg,'u_drift'),
      fringe:gl.getUniformLocation(this.texProg,'u_fringe'),
      pos: gl.getAttribLocation(this.texProg, 'a_pos'),
      uv: gl.getAttribLocation(this.texProg, 'a_uv'),
      res: gl.getUniformLocation(this.texProg, 'u_resolution'),
      pan: gl.getUniformLocation(this.texProg, 'u_pan'),
      zoom: gl.getUniformLocation(this.texProg, 'u_zoom'),
      center: gl.getUniformLocation(this.texProg, 'u_charCenter'),
      pose: gl.getUniformLocation(this.texProg, 'u_pose'),
      refH: gl.getUniformLocation(this.texProg, 'u_refHeight'),
      tex: gl.getUniformLocation(this.texProg, 'u_tex'),
      alpha: gl.getUniformLocation(this.texProg, 'u_alpha'),
      part: gl.getUniformLocation(this.texProg, 'u_part'),
      cast: gl.getUniformLocation(this.texProg, 'u_cast'),
      neckBox: gl.getUniformLocation(this.texProg, 'u_neckBox'),
    };

    this.maskedProg = this._createProgram(VERT_TEX, FRAG_TEX_MASKED);
    this.maskedLoc = {
      eyeLight:gl.getUniformLocation(this.maskedProg,'u_eyeLight'),
      pos: gl.getAttribLocation(this.maskedProg, 'a_pos'),
      uv: gl.getAttribLocation(this.maskedProg, 'a_uv'),
      res: gl.getUniformLocation(this.maskedProg, 'u_resolution'),
      pan: gl.getUniformLocation(this.maskedProg, 'u_pan'),
      zoom: gl.getUniformLocation(this.maskedProg, 'u_zoom'),
      center: gl.getUniformLocation(this.maskedProg, 'u_charCenter'),
      pose: gl.getUniformLocation(this.maskedProg, 'u_pose'),
      refH: gl.getUniformLocation(this.maskedProg, 'u_refHeight'),
      tex: gl.getUniformLocation(this.maskedProg, 'u_tex'),
      starEyes: gl.getUniformLocation(this.maskedProg, 'u_starEyes'),
      maskTex: gl.getUniformLocation(this.maskedProg, 'u_maskTex'),
      alpha: gl.getUniformLocation(this.maskedProg, 'u_alpha'),
    };

    this.colorProg = this._createProgram(VERT_COLOR, FRAG_COLOR);
    this.colorLoc = {
      pos: gl.getAttribLocation(this.colorProg, 'a_pos'),
      color: gl.getAttribLocation(this.colorProg, 'a_color'),
      res: gl.getUniformLocation(this.colorProg, 'u_resolution'),
      pan: gl.getUniformLocation(this.colorProg, 'u_pan'),
      zoom: gl.getUniformLocation(this.colorProg, 'u_zoom'),
      center: gl.getUniformLocation(this.colorProg, 'u_charCenter'),
      pose: gl.getUniformLocation(this.colorProg, 'u_pose'),
      refH: gl.getUniformLocation(this.colorProg, 'u_refHeight'),
    };

    this.maskedColorProg = this._createProgram(VERT_COLOR, FRAG_COLOR_MASKED);
    this.maskedColorLoc = {
      pos: gl.getAttribLocation(this.maskedColorProg, 'a_pos'),
      color: gl.getAttribLocation(this.maskedColorProg, 'a_color'),
      res: gl.getUniformLocation(this.maskedColorProg, 'u_resolution'),
      pan: gl.getUniformLocation(this.maskedColorProg, 'u_pan'),
      zoom: gl.getUniformLocation(this.maskedColorProg, 'u_zoom'),
      center: gl.getUniformLocation(this.maskedColorProg, 'u_charCenter'),
      pose: gl.getUniformLocation(this.maskedColorProg, 'u_pose'),
      refH: gl.getUniformLocation(this.maskedColorProg, 'u_refHeight'),
      maskTex: gl.getUniformLocation(this.maskedColorProg, 'u_maskTex'),
    };

    this.dynPosBuf = gl.createBuffer();
    this.dynColBuf = gl.createBuffer();

    this.anisoExt =
      gl.getExtension('EXT_texture_filter_anisotropic') ||
      gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic') ||
      gl.getExtension('MOZ_EXT_texture_filter_anisotropic');
    this.maxAniso = this.anisoExt
      ? Math.min(8, gl.getParameter(this.anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT))
      : 1;
  }

  _ensureMaskFbo(w, h) {
    if (this.maskW === w && this.maskH === h && this.maskFbo) return;
    const gl = this.gl;
    if (this.maskTex) gl.deleteTexture(this.maskTex);
    if (this.maskFbo) gl.deleteFramebuffer(this.maskFbo);

    this.maskW = w;
    this.maskH = h;
    this.maskTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.maskFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.maskFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.maskTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  async _waitForCubismCore() {
    for (let i = 0; i < 150; i++) {
      if (window.Live2DCubismCore) {
        try {
          if (window.Live2DCubismCore.Version.csmGetVersion()) {
            return window.Live2DCubismCore;
          }
        } catch {
          // WASM still initializing
        }
      }
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error('Live2D Cubism Core 运行时未能初始化。');
  }

  _loadTexture(url, flipY = true) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const gl = this.gl;
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        // Cubism atlas uses bottom-up V (flipY=true); standalone extra PNG layers use standard top-down UV (flipY=false)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipY);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

        const isPOT = (v) => (v & (v - 1)) === 0;
        const canMipmap =
          (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) ||
          (isPOT(img.width) && isPOT(img.height));
        if (canMipmap) {
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          if (this.anisoExt) {
            gl.texParameterf(gl.TEXTURE_2D, this.anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, this.maxAniso);
          }
        } else {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        }
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        resolve(tex);
      };
      img.onerror = () => reject(new Error(`贴图加载失败: ${url}`));
      const sep = url.includes('?') ? '&' : '?';
      img.src = `${url}${sep}v=${this._cacheBust}`;
    });
  }

  _createGridMesh(bbox, cols, rows) {
    const gl = this.gl;
    const [x0, y0, x1, y1] = bbox;
    const vCount = (cols + 1) * (rows + 1);
    const restPos = new Float32Array(vCount * 2);
    const curPos = new Float32Array(vCount * 2);
    const uvs = new Float32Array(vCount * 2);

    let k = 0;
    for (let r = 0; r <= rows; r++) {
      const ty = r / rows;
      const y = lerp(y0, y1, ty);
      for (let c = 0; c <= cols; c++) {
        const tx = c / cols;
        const x = lerp(x0, x1, tx);
        restPos[k] = x;
        restPos[k + 1] = y;
        curPos[k] = x;
        curPos[k + 1] = y;
        uvs[k] = tx;
        uvs[k + 1] = ty;
        k += 2;
      }
    }

    const triIndices = new Uint16Array(cols * rows * 6);
    let ti = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i00 = r * (cols + 1) + c;
        const i10 = i00 + 1;
        const i01 = i00 + (cols + 1);
        const i11 = i01 + 1;
        triIndices[ti++] = i00;
        triIndices[ti++] = i10;
        triIndices[ti++] = i01;
        triIndices[ti++] = i10;
        triIndices[ti++] = i11;
        triIndices[ti++] = i01;
      }
    }
    const wireIndices = this._buildWireIndices(triIndices);

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, curPos, gl.DYNAMIC_DRAW);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);

    const triBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triIndices, gl.STATIC_DRAW);

    const wireBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wireBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, wireIndices, gl.STATIC_DRAW);

    return {
      vertexCount: vCount,
      indexCount: triIndices.length,
      wireCount: wireIndices.length,
      restPos,
      curPos,
      posBuf,
      uvBuf,
      triBuf,
      wireBuf,
    };
  }

  _buildWireIndices(triIndices) {
    const seen = new Set();
    const edges = [];
    for (let i = 0; i < triIndices.length; i += 3) {
      const a = triIndices[i];
      const b = triIndices[i + 1];
      const c = triIndices[i + 2];
      const pairs = [
        [a, b],
        [b, c],
        [c, a],
      ];
      for (const [u, v] of pairs) {
        const lo = u < v ? u : v;
        const hi = u < v ? v : u;
        const key = (lo << 16) | hi;
        if (!seen.has(key)) {
          seen.add(key);
          edges.push(lo, hi);
        }
      }
    }
    return new Uint16Array(edges);
  }

  async loadRig(mapUrl = './assets/cubism/cubism_rig_map.json') {
    this._lastMapUrl = mapUrl;
    const Core = await this._waitForCubismCore();
    const res = await fetch(mapUrl, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`配置加载失败 (${res.status}): ${mapUrl}`);
    this.config = await res.json();

    // Keep default full-body framing (from viewPresets.full)
    // Load moc3, 2048x2048 atlas, full-body extra layers, and optional NB3 2K head & uniform layers in parallel
    const [mocAb, atlasTex, extrasMeta, nb3HeadMeta, nb3UniformMeta] = await Promise.all([
      fetch(this.config.moc3, { cache: 'no-cache' }).then((r) => {
        if (!r.ok) throw new Error(`MOC3 模型加载失败 (${r.status})`);
        return r.arrayBuffer();
      }),
      this._loadTexture(this.config.texture, true),
      fetch('./assets/cubism/fullbody_extras.json', { cache: 'no-cache' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('./assets/cubism/nb3_head_layers.json', { cache: 'no-cache' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('./assets/cubism/nb3_uniform_layers.json', { cache: 'no-cache' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]);

    this.atlasTex = atlasTex;
    this.moc = Core.Moc.fromArrayBuffer(mocAb);
    if (!this.moc) {
      throw new Error('MOC3 文件解析失败，请确认 Cubism Core 版本匹配。');
    }
    this.cubismModel = Core.Model.fromMoc(this.moc);
    this.cubismModel.update();

    // Map parameter IDs
    const pIds = this.cubismModel.parameters.ids;
    for (let i = 0; i < pIds.length; i++) {
      this.paramIdx[pIds[i]] = i;
    }

    // Initialize GPU buffers for all Cubism ArtMeshes
    const gl = this.gl;
    const dr = this.cubismModel.drawables;
    const ci = this.cubismModel.canvasinfo;
    this.drawables = [];
    this.drawableById.clear();

    const uiLayers = [];
    const renderOrders = this.cubismModel.getRenderOrders();

    for (let d = 0; d < dr.count; d++) {
      const id = dr.ids[d];
      const meta = this.config.drawables[id] || {
        label: id,
        group: 'head_misc',
        zDepth: 0.7,
      };
      const vCount = dr.vertexCounts[d];
      const iCount = dr.indexCounts[d];
      const uvs = Float32Array.from(dr.vertexUvs[d]);
      const indices = Uint16Array.from(dr.indices[d]);
      const wireIndices = this._buildWireIndices(indices);
      const curPos = new Float32Array(vCount * 2);

      // Compute rest pixel bounding box for per-part weights
      const vp = dr.vertexPositions[d];
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      for (let k = 0; k < vCount; k++) {
        const px = ci.CanvasOriginX + vp[k * 2] * ci.PixelsPerUnit;
        const py = ci.CanvasOriginY - vp[k * 2 + 1] * ci.PixelsPerUnit;
        curPos[k * 2] = px;
        curPos[k * 2 + 1] = py;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, curPos, gl.DYNAMIC_DRAW);

      const uvBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);

      const triBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

      const wireBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wireBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, wireIndices, gl.STATIC_DRAW);

      const masks = dr.masks && dr.masks[d] ? Array.from(dr.masks[d]) : [];
      const item = {
        index: d,
        id,
        label: meta.label,
        group: meta.group,
        zDepth: meta.zDepth,
        visible: true,
        masks,
        blendMode: dr.blendModes ? dr.blendModes[d] : 0,
        vertexCount: vCount,
        indexCount: iCount,
        wireCount: wireIndices.length,
        curPos,
        posBuf,
        uvBuf,
        triBuf,
        wireBuf,
        restBbox: [minX, minY, maxX, maxY],
        renderOrder: renderOrders[d],
      };
      this.drawables.push(item);
      this.drawableById.set(id, item);
    }

    // Load optional full-body extra layers (inner body + left/right lower legs with socks & loafers)
    this.extraLayers = [];
    this.extraLayerById.clear();
    if (extrasMeta) {
      const entries = Object.values(extrasMeta);
      const textures = await Promise.all(entries.map((e) => this._loadTexture(e.texture, false)));
      for (let i = 0; i < entries.length; i++) {
        const meta = entries[i];
        const mesh = this._createGridMesh(meta.bbox, meta.grid[0], meta.grid[1]);
        const ex = {
          isExtra: true,
          id: meta.id,
          label: meta.label,
          group: meta.group,
          visible: true,
          masks: [],
          blendMode: 0,
          renderOrder: meta.renderOrder,
          tex: textures[i],
          bbox: meta.bbox,
          ...mesh,
        };
        this.extraLayers.push(ex);
        this.extraLayerById.set(ex.id, ex);
      }
    }

    // Load optional NB3 2K precision head layers (replaces legacy head ArtMeshes visually while keeping full moc3 rigging!)
    this.nb3HeadMeta = null;
    this.hasNb3Head = false;
    if (nb3HeadMeta && nb3HeadMeta.layers) {
      const entries = Object.values(nb3HeadMeta.layers);
      const textures = await Promise.all(entries.map((e) =>
        e.material === 'procedural-neck' ? this.atlasTex : this._loadTexture(e.texture, false)));
      for (let i = 0; i < entries.length; i++) {
        const meta = entries[i];
        const mesh = this._createGridMesh(meta.bbox, meta.grid[0], meta.grid[1]);
        const ex = {
          isExtra: true,
          isNb3Head: true,
          id: meta.id,
          label: meta.label,
          group: meta.group,
          eyePart: meta.eyePart || null,
          maskRef: meta.maskRef || null,
          zDepth: meta.zDepth ?? 0.7,
          visible: true,
          masks: [],
          blendMode: 0,
          renderOrder: meta.renderOrder,
          tex: textures[i],
          bbox: meta.bbox,
          restBbox: meta.bbox,
          ...mesh,
        };
        this.extraLayers.push(ex);
        this.extraLayerById.set(ex.id, ex);
      }
      this.nb3HeadMeta = nb3HeadMeta;
      this.hasNb3Head = true;
      this.hasNb3ClosedEyes = Boolean(
        this.extraLayerById.get('Extra_NB3_ClosedEyeL') &&
        this.extraLayerById.get('Extra_NB3_ClosedEyeR')
      );
      this.hasNb3Neck = Boolean(this.extraLayerById.get('Extra_NB3_Neck'));

      // Attach optional 2K HD texture overrides onto native Cubism drawables (e.g. ArtMesh7/8/9 mouth)
      // while preserving 100% of the user's original .moc3 rigging, FBO clipping, and keyform deformation!
      if (nb3HeadMeta.hdCubismTextures) {
        const hdEntries = Object.entries(nb3HeadMeta.hdCubismTextures);
        const hdTextures = await Promise.all(
          hdEntries.map(([, cfg]) => this._loadTexture(cfg.texture, true))
        );
        for (let i = 0; i < hdEntries.length; i++) {
          const [meshId, cfg] = hdEntries[i];
          const item = this.drawableById.get(meshId);
          if (!item || !cfg.uvBounds) continue;
          const [minU, minV, maxU, maxV] = cfg.uvBounds;
          const du = Math.max(1e-6, maxU - minU);
          const dv = Math.max(1e-6, maxV - minV);
          const srcUvs = dr.vertexUvs[item.index];
          const remapped = new Float32Array(srcUvs.length);
          for (let k = 0; k < srcUvs.length; k += 2) {
            remapped[k] = clamp((srcUvs[k] - minU) / du, 0, 1);
            remapped[k + 1] = clamp((srcUvs[k + 1] - minV) / dv, 0, 1);
          }
          const hdUvBuf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, hdUvBuf);
          gl.bufferData(gl.ARRAY_BUFFER, remapped, gl.STATIC_DRAW);
          item.hdTex = hdTextures[i];
          item.hdUvBuf = hdUvBuf;
        }
      }
    }

    // Load optional NB3 2K uniform + A-pose sleeves + cherries + spiral drill layers
    this.hasNb3Uniform = false;
    if (nb3UniformMeta && nb3UniformMeta.layers) {
      const entries = Object.values(nb3UniformMeta.layers);
      const textures = await Promise.all(entries.map((e) => this._loadTexture(e.texture, false)));
      for (let i = 0; i < entries.length; i++) {
        const meta = entries[i];
        const mesh = this._createGridMesh(meta.bbox, meta.grid[0], meta.grid[1]);
        const ex = {
          isExtra: true,
          isNb3Uniform: true,
          id: meta.id,
          label: meta.label,
          group: meta.group,
          zDepth: meta.zDepth ?? 0.0,
          visible: true,
          masks: [],
          blendMode: 0,
          renderOrder: meta.renderOrder,
          tex: textures[i],
          bbox: meta.bbox,
          restBbox: meta.bbox,
          ...mesh,
        };
        this.extraLayers.push(ex);
        this.extraLayerById.set(ex.id, ex);
      }
      this.hasNb3Uniform = true;
    }

    // Build unified UI layer list sorted back-to-front (app.js reverses it to show front-most first)
    const activeDrawables = this.drawables.filter((d) => {
      if (this.hasNb3Head && NB3_REPLACED_CUBISM_IDS.has(d.id)) return false;
      if (this.hasNb3Neck && d.id === 'ArtMesh32') return false;
      if (this.hasNb3Uniform && NB3_REPLACED_UNIFORM_IDS.has(d.id)) return false;
      return true;
    });
    const allForUi = [...activeDrawables, ...this.extraLayers].sort(
      (a, b) => this._effectiveRenderOrder(a, renderOrders) - this._effectiveRenderOrder(b, renderOrders)
    );
    this._sortedItems = [...this.drawables, ...this.extraLayers].sort(
      (a, b) => this._effectiveRenderOrder(a, renderOrders) - this._effectiveRenderOrder(b, renderOrders)
    );
    for (const item of allForUi) {
      uiLayers.push({
        id: item.id,
        label: item.label,
        visible: true,
        badge: `${item.vertexCount}v/${Math.round(item.indexCount / 3)}t`,
      });
    }

    return {
      characterName: `Hazel · Live2D 全身混合引擎 (${allForUi.length}组件)`,
      layers: uiLayers,
    };
  }

  _effectiveRenderOrder(item, renderOrders) {
    if (item.isExtra) return item.renderOrder;
    // Keep forearms, cuffs & hands strictly ABOVE BOTH blue plaid skirt (7) AND grey vest (8),
    // while upper arms (3/5) remain seamlessly tucked inside the grey vest armholes!
    if (item.group === 'forearm_left') return 8.15;
    if (item.group === 'forearm_right') return 8.20;
    if (item.group === 'spiral_drill') return 8.4;
    if (item.group === 'cherries') return 28.5;
    return renderOrders[item.index];
  }

  setLayerVisible(id, visible) {
    const item = this.drawableById.get(id) || this.extraLayerById.get(id);
    if (item) item.visible = visible;
  }

  setViewMode(mode) {
    const preset = this.viewPresets[mode];
    if (!preset) return;
    this.viewMode = mode;
    this.charCenter = [...preset.charCenter];
    this.refHeight = preset.refHeight;
    this.panX = preset.panX;
    this.panY = preset.panY;
    this.zoom = preset.zoom;
  }

  resetView() {
    this.setViewMode(this.viewMode);
  }

  triggerBounce(strength = 1.0) {
    const p = this.params;
    this.bounceSpring.vel -= 740 * strength;
    this.drillBounce.vel += 340 * strength;
    this.hairSpringY.vel += 210 * strength;
    this.chestSpringY.vel += 620 * strength * clamp(p.chestBounce, 0, 1.5);
    this.chestSpringX.vel += (Math.random() - 0.5) * 90 * strength * clamp(p.chestBounce, 0, 1.5);
    this.skirtBounce.vel += 320 * strength * clamp(p.skirtSway, 0, 1.5);
    this.armSpringL.vel += 95 * strength * clamp(p.skirtSway, 0, 1.5);
    this.armSpringR.vel -= 95 * strength * clamp(p.skirtSway, 0, 1.5);
    this.forearmSpringL.vel += 115 * strength * clamp(p.skirtSway, 0, 1.5);
    this.forearmSpringR.vel -= 115 * strength * clamp(p.skirtSway, 0, 1.5);
    this.wristSpringL.vel -= 65 * strength * clamp(p.skirtSway, 0, 1.5);
    this.wristSpringR.vel += 65 * strength * clamp(p.skirtSway, 0, 1.5);
  }

  _setCubismParam(name, val) {
    const idx = this.paramIdx[name];
    if (idx === undefined) return;
    const min = this.cubismModel.parameters.minimumValues[idx];
    const max = this.cubismModel.parameters.maximumValues[idx];
    this.cubismModel.parameters.values[idx] = clamp(val, min, max);
  }

  _stepPhysics(dt) {
    const p = this.params;
    const ph = this.physics;
    const strength = p.physicsStrength;

    const dHeadX = (p.headX - this.prevHeadX) / dt;
    const dHeadY = (p.headY - this.prevHeadY) / dt;
    const dHeadZ = (p.headZ - this.prevHeadZ) / dt;
    const dBodyX = (p.bodyX - this.prevBodyX) / dt;
    const dBreath = (p.breath - this.prevBreath) / dt;
    this.prevHeadX = p.headX;
    this.prevHeadY = p.headY;
    this.prevHeadZ = p.headZ;
    this.prevBodyX = p.bodyX;
    this.prevBreath = p.breath;

    ph.bounceY = this.bounceSpring.step(0, 0, dt);
    const dBounce = (ph.bounceY - this.prevBounceY) / dt;
    this.prevBounceY = ph.bounceY;

    const windBias = p.wind * (15.0 + 7.5 * Math.sin(this.time * 2.15) + 4.0 * Math.cos(this.time * 3.7));
    const headRollGravity = -p.headZ * 1.15 - p.bodyZ * 0.65;
    // Boosted horizontal turn impulse gives silky secondary follow-through even on medium-speed head turns
    const headAccelX = clamp(-dHeadX * 0.82 - dHeadZ * 1.02 - dBodyX * 1.15, -960, 960);
    const headAccelY = clamp(-dHeadY * 0.50 - dBounce * 0.52, -720, 720);
    const skirtMul = clamp(p.skirtSway ?? 1.0, 0, 1.5);
    const chestMul = clamp(p.chestBounce ?? 0.65, 0, 1.5);

    // 2-stage chain pendulum for the spiral drill + cute cherry bob
    const drillTarget1 = (headRollGravity * 1.3 + windBias * 1.55) * p.hairSway * strength;
    ph.drillX1 = this.drillSpring1.step(drillTarget1, headAccelX * 0.95 * p.hairSway * strength, dt);
    const drillTarget2 = ph.drillX1 * 1.38 + windBias * 0.72 * p.hairSway * strength;
    ph.drillX2 = this.drillSpring2.step(drillTarget2, headAccelX * 0.62 * p.hairSway * strength, dt);
    ph.drillY = this.drillBounce.step(0, headAccelY * 0.65 * p.hairSway * strength, dt);

    const cherryTarget = (headRollGravity * 0.45 + windBias * 0.35) * p.hairSway * strength;
    ph.cherryX = this.cherrySpringX.step(cherryTarget, headAccelX * 0.42 * p.hairSway * strength, dt);

    // Front & back hair sway
    const hairTargetX = (headRollGravity * 0.65 + windBias * 0.95) * p.hairSway * strength;
    ph.hairX = this.hairSpringX.step(hairTargetX, headAccelX * 0.58 * p.hairSway * strength, dt);
    ph.hairY = this.hairSpringY.step(0, headAccelY * 0.45 * p.hairSway * strength, dt);
    ph.bangsX = this.bangsSpringX.step(
      (headRollGravity * 0.42 + windBias * 0.72) * p.hairSway * strength,
      headAccelX * 0.48 * p.hairSway * strength,
      dt
    );

    // Chest elastic inertia — scaled cleanly for 2048 full-body so chestBounce slider is clearly visible & natural!
    ph.chestX = this.chestSpringX.step(
      (-p.bodyX * 1.45 - p.bodyZ * 0.85) * chestMul * strength,
      clamp(-dBodyX * 4.2 - dHeadX * 0.48 - dHeadZ * 0.65, -1400, 1400) * chestMul * strength,
      dt
    );
    ph.chestY = this.chestSpringY.step(
      -(p.breath - 0.5) * 8.5 * chestMul * strength,
      clamp(-dBounce * 1.35 - dHeadY * 0.42 - dBreath * 48.0, -1400, 1400) * chestMul * strength,
      dt
    );

    // Blue plaid pleated skirt sway & wind (controlled by skirtSway slider!)
    const skirtTarget = (-p.bodyZ * 2.1 - p.bodyX * 1.6 + windBias * 1.95) * skirtMul * strength;
    ph.skirtX = this.skirtSpringX.step(
      skirtTarget,
      clamp(-dBodyX * 2.8 - dHeadZ * 0.72, -950, 950) * skirtMul * strength,
      dt
    );
    ph.skirtY = this.skirtBounce.step(0, clamp(-dBounce * 0.72, -750, 750) * skirtMul * strength, dt);

    // Subtle, cohesive, natural VTuber arm + forearm + wrist follow-through:
    // Moves gently WITH upper-body sway & breathing without exaggerated flailing or awkward wrist bending!
    const poseOpen = clamp(p.armPose || 0, -1, 1);
    const talkG = clamp(p.talkEnergy || 0, 0, 1);
    const breathFloat = (p.breath - 0.5) * 2.4;
    const swayWave = Math.sin(this.time * 1.35) * 1.45 + Math.sin(this.time * 2.15 + 0.7) * 0.55;
    const talkWaveL = Math.sin(this.time * 4.0) * 1.8 * talkG;
    const talkWaveR = Math.sin(this.time * 4.0 + 1.1) * 1.8 * talkG;

    // Gentle natural resting clearance (+1.4deg) + soft expression opening (±2.4deg)
    const outOpen = 1.4 + poseOpen * 2.4 + breathFloat * 0.55;
    // Arms trail softly with torso lean/sway
    const sharedSway = -p.bodyZ * 0.95 - p.bodyX * 0.72 - swayWave + windBias * 0.18;
    const armTargetL = (outOpen + sharedSway + talkWaveL) * skirtMul * strength;
    const armTargetR = (-outOpen + sharedSway - talkWaveR) * skirtMul * strength;

    const armImpulse = clamp(-dBodyX * 1.05 - dHeadZ * 0.30, -340, 340) * skirtMul * strength;
    ph.armL = this.armSpringL.step(armTargetL, armImpulse, dt);
    ph.armR = this.armSpringR.step(armTargetR, armImpulse, dt);

    // Forearms add gentle delayed lag behind upper arms (keeps natural human arm line)
    const elbowTargetL = (ph.armL * 0.55 + Math.sin(this.time * 1.35 - 0.55) * 1.1 + talkWaveL * 0.45 + windBias * 0.22) * skirtMul * strength;
    const elbowTargetR = (ph.armR * 0.55 + Math.sin(this.time * 1.35 - 0.55) * 1.1 - talkWaveR * 0.45 + windBias * 0.22) * skirtMul * strength;
    const forearmImpulse = clamp(-dBodyX * 1.35 - dHeadZ * 0.35, -420, 420) * skirtMul * strength;
    ph.forearmL = this.forearmSpringL.step(elbowTargetL, forearmImpulse, dt);
    ph.forearmR = this.forearmSpringR.step(elbowTargetR, forearmImpulse, dt);

    // Subtle delicate wrist feathering (never over-bent!)
    const wristVelL = (ph.forearmL - ph.armL) * 0.65;
    const wristVelR = (ph.forearmR - ph.armR) * 0.65;
    ph.wristL = this.wristSpringL.step(
      (-wristVelL + Math.sin(this.time * 1.35 - 1.1) * 1.8 + talkWaveL * 0.6) * skirtMul * strength,
      clamp(dBodyX * 0.85, -280, 280) * skirtMul * strength,
      dt
    );
    ph.wristR = this.wristSpringR.step(
      (-wristVelR + Math.sin(this.time * 1.35 - 1.1) * 1.8 - talkWaveR * 0.6) * skirtMul * strength,
      clamp(dBodyX * 0.85, -280, 280) * skirtMul * strength,
      dt
    );
  }

  // Upper body, torso, shoulders & waist deformer in 2048x2048 space
  _deformBodyPoint(x, y, applyChest = false) {
    const p = this.params;
    const ph = this.physics;
    const [bpx, bpy] = this.config.landmarks.bodyPivot; // [1025, 1380]
    const [ccx, ccy] = this.config.landmarks.chestCenter; // [1025, 960]

    const upperW = smoothstep(1540, 640, y);
    const dx0 = x - bpx;
    const dy0 = y - bpy;

    // Gentle body twist/lean around waist-hip pivot
    const rotRad = (p.bodyZ * 0.46 * Math.PI) / 180;
    const cr = Math.cos(rotRad);
    const sr = Math.sin(rotRad);
    let tx = bpx + (dx0 * cr - dy0 * sr);
    let ty = bpy + (dx0 * sr + dy0 * cr);

    // Horizontal weight shift + pseudo-3D torso yaw perspective twist (near shoulder widens, far shoulder narrows)
    tx += p.bodyX * 3.2 * upperW;
    const torsoYaw = clamp(p.bodyX / 10.0 + (p.headX / 30.0) * 0.14, -1.2, 1.2);
    if (Math.abs(torsoYaw) > 0.001) {
      const shoulderBand = smoothstep(1380, 740, y);
      const dxMid = tx - bpx;
      const sideSign = Math.sign(dxMid);
      const sideFactor = Math.min(1.0, Math.abs(dxMid) / 185.0);
      // Perspective foreshortening across chest/shoulders + subtle collar/tie centerline shift
      const yawScale = 1.0 - torsoYaw * sideSign * 0.036 * sideFactor * shoulderBand;
      tx = bpx + dxMid * yawScale + torsoYaw * 5.2 * (1.0 - sideFactor * 0.65) * shoulderBand;
    }

    // Breathing: gentle shoulder lift + ribcage expansion
    const breathDelta = p.breath - 0.5;
    ty -= breathDelta * 7.0 * upperW;
    const chestDist2 = Math.pow((x - ccx) / 185, 2) + Math.pow((y - ccy) / 155, 2);
    const chestMask = Math.exp(-chestDist2 * 1.35);
    tx += (x - ccx) * breathDelta * 0.022 * chestMask;
    ty += (y - ccy) * breathDelta * 0.018 * chestMask;

    // Click bounce vertical translation + subtle squash & stretch
    const bounce = clamp(ph.bounceY, -60, 60);
    const squash = clamp(-bounce / 48.0, -1, 1);
    tx = bpx + (tx - bpx) * (1.0 - squash * 0.014);
    ty = bpy + (ty - bpy) * (1.0 + squash * 0.018) + bounce * 0.92;

    if (applyChest) {
      // True dual-lobe chest physics centered on LEFT (x=932, y=990) & RIGHT (x=1118, y=990) chest sides,
      // keeping the center sternum & necktie (x=1025) naturally anchored!
      const lobeCy = 990.0;
      const lx = x - 932.0;
      const rx = x - 1118.0;
      const dyC = y - lobeCy;
      const leftMask = Math.exp(-(Math.pow(lx / 78.0, 2) + Math.pow(dyC / 84.0, 2)) * 1.45);
      const rightMask = Math.exp(-(Math.pow(rx / 78.0, 2) + Math.pow(dyC / 84.0, 2)) * 1.45);
      // Suppress midline sternum/tie distortion cleanly
      const centerNotch = smoothstep(10.0, 44.0, Math.abs(x - 1025.0));
      const wL = leftMask * centerNotch;
      const wR = rightMask * centerNotch;

      const cxOff = clamp(ph.chestX, -32, 32) * 0.82;
      const cyOff = clamp(ph.chestY, -36, 36) * 0.94;
      // Left & right lobes bounce together vertically and subtly flare outward/inward horizontally on squash/lift!
      const flare = clamp(cyOff / 36.0, -1, 1) * 7.5;
      tx += (cxOff - flare) * wL + (cxOff + flare) * wR;
      ty += cyOff * (wL + wR);

      // Localized subtle volume compression/stretch centered on each individual lobe
      const stretch = clamp(-cyOff / 36.0, -1, 1) * 0.055;
      tx += lx * (-stretch * 0.65) * wL + rx * (-stretch * 0.65) * wR;
      ty += dyC * (stretch * 0.85) * (wL + wR);
    }

    return [tx, ty];
  }

  // Natural parallel full-body leg follow-through (matches reference livestream S-curve!):
  // - Both thighs & knees sway TOGETHER in parallel with upper-body/hip motion (NEVER rotating inward into each other!)
  // - Feet stay cleanly separated & parallel with subtle micro-shift and smooth vertical bounce lift!
  _deformLegPoint(x, y, isViewerLeft) {
    const p = this.params;
    const ph = this.physics;
    const hipY = 1660.0;
    const kneeY = 2280.0;
    const ankleY = 3080.0;
    const sideSign = isViewerLeft ? -1 : 1;

    // 1. Measure exact upper-body pelvis displacement at this point
    const [bx, by] = this._deformBodyPoint(x, y, false);
    const dxBody = bx - x;
    const dyBody = by - y;

    // 2. Smooth parallel lateral S-curve from hips (1.0) -> knees (~0.56) -> gently shifting feet (~0.18)
    //    Because both legs share the SAME lateral displacement direction, feet NEVER collide or cross!
    const hipToFoot = smoothstep(ankleY + 90, hipY, y); // 1 at hips -> 0 at soles
    const latWeight = 0.16 + 0.84 * Math.pow(hipToFoot, 0.85);
    // Subtle graceful knee counter-arc matching natural standing weight shift (just like the reference frame!)
    const kneeBell = Math.exp(-Math.pow((y - kneeY) / 310.0, 2));
    const swayArcX = (p.bodyX * 1.4 - p.bodyZ * 1.2) * kneeBell;
    let lx = x + dxBody * latWeight + swayArcX;

    // 3. Vertical motion:
    //    - Upward hop (bounceY < 0): whole legs & shoes lift smoothly upward together (feet stay parallel!)
    //    - Downward compression (bounceY > 0): soles stay planted on floor while knees absorb with subtle 3px outward cushion
    const bounce = clamp(ph.bounceY, -62, 62);
    const upwardLift = Math.min(0, bounce); // <= 0 when hopping up
    const downwardSq = Math.max(0, bounce); // >= 0 when compressing down
    const vertWeight = 0.62 + 0.38 * hipToFoot;
    let ly = y + (dyBody - bounce * 0.92) * hipToFoot + upwardLift * vertWeight + downwardSq * hipToFoot * 0.85;

    // Tiny gentle outward knee cushion on downward landing compression (never inward!)
    const squashCushion = clamp(downwardSq / 42.0, 0, 1);
    lx += sideSign * squashCushion * 3.5 * kneeBell;

    return [lx, ly];
  }

  // True 3D Ellipsoid-Shell Head Deformer in 2048x2048 space (R_z * R_y * R_x + Perspective)
  _prepareHeadFrame() {
    const p = this.params;
    const lm = this.config.landmarks;
    const [npx, npy] = lm.neckPivot;
    const [hcx] = lm.headCenter;
    const pivotY = lm.headPivotY;
    const [movedNeckX, movedNeckY] = this._deformBodyPoint(npx, npy, false);
    const yawNorm = clamp(p.headX / 30.0, -1, 1);
    const absYaw = Math.abs(yawNorm);
    const effHeadY = p.headY > 0 ? 18.5 * Math.tanh(p.headY / 19.0) : p.headY * 0.96;
    const yaw = ((p.headX * 0.84) * Math.PI) / 180;
    const pitch = ((-effHeadY * 1.04) * Math.PI) / 180;
    const roll = ((p.headZ + p.bodyZ * 0.45) * Math.PI) / 180;
    this._headFrame = {
      npx, npy, hcx, pivotY,
      bodyShiftX: movedNeckX - npx,
      bodyShiftY: movedNeckY - npy,
      yawNorm, absYaw, effHeadY,
      cp: Math.cos(pitch), sp: Math.sin(pitch),
      cy: Math.cos(yaw), syA: Math.sin(yaw),
      cr: Math.cos(roll), sr: Math.sin(roll),
      headStability: headStabilityWeight(p),
      hairStability: headHairStabilityWeight(p, this.physics),
      breathLift: -(p.breath - 0.5) * 3.8,
    };
    return this._headFrame;
  }

  _deformHeadPoint(x, y, zDepth = 0.7, isFaceBase = false, role = '') {
    const p = this.params;
    const hf = this._headFrame || this._prepareHeadFrame();
    const {
      npx, npy, hcx, pivotY, bodyShiftX, bodyShiftY,
      yawNorm, absYaw, effHeadY, cp, sp, cy, syA, cr, sr,
      headStability, hairStability, breathLift,
    } = hf;

    let sx = x;
    if(isFaceBase && p.puff>0){
      const cheek=Math.exp(-Math.pow((y-534)/36,2))*smoothstep(69,145,Math.abs(x-hcx));
      sx+=Math.sign(x-hcx)*8.6*cheek*p.puff;
    }
    let sy = y;
    if (isFaceBase && absYaw > 0.005) {
      const turnDir = Math.sign(yawNorm);
      const dxC = x - hcx;
      const sideSign = dxC * turnDir;
      const absDx = Math.abs(dxC);

      if (sideSign > 0) {
        // Far cheek: delicate temple tuck + cute soft anime cheek contour
        const outerEdgeW = smoothstep(92, 168, absDx);
        const templeBand = Math.exp(-Math.pow((y - 405) / 44, 2));
        const cheekBand = Math.exp(-Math.pow((y - 515) / 42, 2));
        sx += turnDir * (-5.2 * templeBand + 5.0 * cheekBand) * absYaw * outerEdgeW;
      } else {
        const nearEdgeW = smoothstep(96, 172, absDx);
        const jawBand = Math.exp(-Math.pow((y - 535) / 64, 2));
        sx -= turnDir * 4.2 * absYaw * nearEdgeW * jawBand;
      }

      const chinW = Math.exp(-Math.pow(dxC / 56, 2)) * smoothstep(550, 616, y);
      sx += yawNorm * 7.2 * chinW;
      sy -= absYaw * 2.8 * chinW;
    }
    if (isFaceBase && p.mouthOpen > 0.01) {
      const chinW = Math.exp(-Math.pow((x - hcx) / 56, 2)) * smoothstep(548, 616, y);
      sy += clamp(p.mouthOpen, 0, 1) * 3.4 * chinW;
    }

    const camD = HEAD_CAMERA_DISTANCE;
    let lx = sx - hcx;
    let ly = sy - pivotY;
    const originalDepth = headShellDepth(lx, sy, zDepth);
    const hairRole = role === 'frontHair' || role === 'backHair' ||
      role === 'cherries' || role === 'drill';
    const stability = hairRole ? hairStability : headStability;
    let lz = originalDepth;
    if (stability > 0) {
      const neutralScale = camD / (camD - originalDepth);
      const neutralX = hcx + lx * neutralScale;
      const neutralY = pivotY + ly * neutralScale;
      let stableZDepth = zDepth;
      if (role === 'frontHair') {
        const pitchW = smoothstep(8, 23, Math.abs(effHeadY));
        const sideW = smoothstep(60, 220, Math.abs(neutralX - hcx));
        stableZDepth = lerp(zDepth, Math.min(zDepth, 0.94 + 0.05 * sideW), pitchW);
      } else if (role === 'drill') {
        stableZDepth = lerp(0.88, 0.78, smoothstep(598, 912, neutralY));
      }
      let stableDepth = headShellDepth(
        neutralX - hcx, neutralY, stableZDepth, true,
        role !== 'frontHair' && role !== 'backHair' && role !== 'cherries' && role !== 'drill'
      );
      if (role === 'frontHair' || role === 'backHair') {
        const crownW = smoothstep(510, 295, neutralY);
        const crownDepth = headShellDepth(neutralX - hcx, neutralY, 0.50, true, false);
        stableDepth = lerp(stableDepth, crownDepth, crownW);
      }
      lz = lerp(originalDepth, stableDepth, stability);
      const relift = (camD - lz) / (camD - originalDepth);
      lx *= relift;
      ly *= relift;
    }

    // 1. Pitch around X
    const y1 = ly * cp + lz * sp;
    const z1 = -ly * sp + lz * cp;

    // 2. Yaw around Y
    const x2 = lx * cy + z1 * syA;
    const z2 = -lx * syA + z1 * cy;

    // 3. Perspective projection
    const persp = camD / Math.max(520.0, camD - z2);
    const worldX = hcx + x2 * persp;
    const worldY = pivotY + y1 * persp;

    // 4. Roll around neck pivot
    const rx0 = worldX - npx;
    const ry0 = worldY - npy;
    const fx = npx + (rx0 * cr - ry0 * sr);
    const fy = npy + (rx0 * sr + ry0 * cr);

    return [fx + bodyShiftX, fy + bodyShiftY + breathLift];
  }

  _rotateAroundWeighted(x, y, px, py, rad, w) {
    if (w <= 0.0001 || Math.abs(rad) <= 1e-6) return [x, y];
    const ca = Math.cos(rad);
    const sa = Math.sin(rad);
    const dx = x - px;
    const dy = y - py;
    return [
      px + (dx * ca - dy * sa) * w + dx * (1 - w),
      py + (dx * sa + dy * ca) * w + dy * (1 - w),
    ];
  }

  _updateCubismAndMeshes() {
    const gl = this.gl;
    const p = this.params;
    const ph = this.physics;
    const lm = this.config.landmarks;

    // 1. Drive ONLY the user's hand-rigged Cubism parameters:
    //    - Eyes open/close (also smiling eyes at 0.0!)
    //    - Eyeball X/Y gaze
    //    - Talking mouth OpenY & Form
    //    Keep Cubism's ParamAngleX/Y at 0 so our 3D ellipsoid head deformer owns head turns/nods cleanly!
    this._setCubismParam('ParamAngleX', 0);
    this._setCubismParam('ParamAngleY', 0);
    this._setCubismParam('ParamAngleZ', 0);
    this._setCubismParam('ParamEyeLOpen', clamp(p.leftEyeOpen, 0, 1));
    this._setCubismParam('ParamEyeROpen', clamp(p.rightEyeOpen, 0, 1));
    this._setCubismParam('ParamEyeBallX', clamp(p.gazeX, -1, 1));
    this._setCubismParam('ParamEyeBallY', clamp(p.gazeY, -1, 1));
    this._setCubismParam('ParamMouthOpenY', clamp(p.mouthOpen, 0, 1));
    this._setCubismParam('ParamMouthForm', clamp(p.mouthForm, -1, 1));

    this.cubismModel.update();

    const dr = this.cubismModel.drawables;
    const ci = this.cubismModel.canvasinfo;
    const ox = ci.CanvasOriginX;
    const oy = ci.CanvasOriginY;
    const ppu = ci.PixelsPerUnit;

    // Precompute frame helpers (cached head trig + neck follow + 2-segment arm chains)
    this._prepareHeadFrame();
    const [chinNowX, chinNowY] = this._deformHeadPoint(1025, 608, 0.70, false);
    const [neckBodyX, neckBodyY] = this._deformBodyPoint(1025, 608, false);
    this._frame.neckDeltaX = chinNowX - neckBodyX;
    this._frame.neckDeltaY = chinNowY - neckBodyY;
    this._frame.pitchUpLift = Math.max(0, p.headY / 30.0) * 34.0 + Math.abs(p.headZ / 20.0) * 12.0;

    const absYaw = Math.abs(p.headX) / 30.0;
    const yawNorm = clamp(p.headX / 30.0, -1, 1);
    const pitchUp = clamp(p.headY / 30.0, 0, 1);
    const headStability = headStabilityWeight(p);
    const headHairStability = headHairStabilityWeight(p, ph);
    const hairX = softLimit(ph.hairX, 24, 42);
    const hairY = softLimit(ph.hairY, 18, 36);
    const bangsX = softLimit(ph.bangsX, 18, 32);
    const cherryX = softLimit(ph.cherryX, 22, 45);
    const drillX1 = softLimit(ph.drillX1, 28, 60);
    const drillX2 = softLimit(ph.drillX2, 35, 68);
    const drillY = softLimit(ph.drillY, 18, 36);
    const hairWind = softLimit(p.wind * p.hairSway, 0.90, 1.15);

    // Precompute exact eye socket centers from sclera restBbox so sclera/iris/lashes/lids
    // share 100% pixel-locked horizontal foreshortening during head turns (zero mask drift!).
    const scleraL = this.drawableById.get('ArtMesh15');
    const scleraR = this.drawableById.get('ArtMesh21');
    const eyeLSocketCx = scleraL ? (scleraL.restBbox[0] + scleraL.restBbox[2]) * 0.5 : 1110.0;
    const eyeRSocketCx = scleraR ? (scleraR.restBbox[0] + scleraR.restBbox[2]) * 0.5 : 940.0;

    // 2. Transform active Cubism drawables' updated vertices through our 3D/Physics Post-Deformer
    for (let d = 0; d < this.drawables.length; d++) {
      const item = this.drawables[d];
      if (!this._updateAllDrawables && this._isReplacedCubism(item.id)) continue;
      const vp = dr.vertexPositions[d];
      const out = item.curPos;
      const n = item.vertexCount;
      const g = item.group;

      if (g === 'face_base') {
        for (let i = 0; i < n; i++) {
          const rx = ox + vp[i * 2] * ppu;
          const ry = oy - vp[i * 2 + 1] * ppu;
          const [fx, fy] = this._deformHeadPoint(rx, ry, item.zDepth, true);
          out[i * 2] = fx;
          out[i * 2 + 1] = fy;
        }
      } else if (g === 'ear_l' || g === 'ear_r') {
        const isViewerLeft = g === 'ear_r'; // PSD 右耳 = character's right = viewer's left (x~833..897)
        const signedTurn = isViewerLeft ? -yawNorm : yawNorm;
        const farAmt = clamp(signedTurn, 0, 1);
        const nearAmt = clamp(-signedTurn, 0, 1);
        const earDepth = clamp(0.24 - signedTurn * 0.14, 0.10, 0.38);
        const hingeX = isViewerLeft ? lm.leftEarHingeX : lm.rightEarHingeX;
        const farScaleX = 1.0 - farAmt * 0.42;
        const farTuck = farAmt * farAmt * 18.0 * (isViewerLeft ? 1 : -1);
        const nearReveal = nearAmt * 3.0 * (isViewerLeft ? -1 : 1);
        for (let i = 0; i < n; i++) {
          const rx0 = ox + vp[i * 2] * ppu;
          const ry = oy - vp[i * 2 + 1] * ppu;
          const rx = hingeX + (rx0 - hingeX) * farScaleX + farTuck + nearReveal;
          const [ex, ey] = this._deformHeadPoint(rx, ry, earDepth, false);
          out[i * 2] = ex;
          out[i * 2 + 1] = ey;
        }
      } else if (g === 'brow_l' || g === 'brow_r') {
        // Expressive brow emotion + anime 3/4 far-side foreshortening synced with eye sockets
        const [bx0, by0, bx1, by1] = item.restBbox;
        const bcx = (bx0 + bx1) * 0.5;
        const isViewerLeft = bcx < 1025.0; // Always derive left/right from actual geometry (never inverted!)
        const bw = Math.max(1, (bx1 - bx0) * 0.5);
        const emo = clamp(p.browEmotion, -1, 1); // +1 furrowed/tsun, -1 raised/surprised/shy
        const signedTurn = isViewerLeft ? -yawNorm : yawNorm; // >0 when this brow is on far side of turn
        const browScaleX = 1.0 - 0.10 * clamp(signedTurn, 0, 1) + 0.025 * clamp(-signedTurn, 0, 1);
        for (let i = 0; i < n; i++) {
          let rx = ox + vp[i * 2] * ppu;
          let ry = oy - vp[i * 2 + 1] * ppu;
          // tInner = +1 at nose bridge side, -1 at outer temple side
          const u = clamp((rx - bcx) / bw, -1, 1);
          const tInner = isViewerLeft ? u : -u;
          if (emo >= 0) {
            // Crisp unmistakable tsundere furrowed V-brows (\ /): inner corners dip down toward nose, outer tails lift!
            ry += emo * (19.5 * (0.36 + 0.78 * tInner) - 5.5);
            rx += (isViewerLeft ? 1 : -1) * emo * 6.0;
          } else {
            const lift = -emo;
            // Raised surprised or gentle worried arch
            ry -= lift * (14.5 - 4.0 * Math.abs(u));
          }
          rx = bcx + (rx - bcx) * browScaleX;
          const [hx, hy] = this._deformHeadPoint(rx, ry, item.zDepth, false);
          out[i * 2] = hx;
          out[i * 2 + 1] = hy;
        }
      } else if (g === 'mouth_closed') {
        // Expressive closed-lip smile/pout curve + subtle 3D muzzle forward lead & foreshortening
        const [mcx] = lm.mouthCenter;
        const form = clamp(p.mouthForm, -1, 1);
        const mouthScaleX = 1.0 - 0.08 * absYaw;
        const mouthLeadX = yawNorm * 4.2;
        for (let i = 0; i < n; i++) {
          let rx = ox + vp[i * 2] * ppu;
          let ry = oy - vp[i * 2 + 1] * ppu;
          const u = clamp((rx - mcx) / 26.0, -1, 1);
          if (form >= 0) {
            // Lift outer mouth corners into a warm anime smile
            ry -= form * (u * u * 5.6 - 1.2);
          } else {
            // Cute unmistakable anime tsundere inverted-U pout (︵): center pushes softly up, corners tuck down & narrow!
            const pout = -form;
            rx = mcx + (rx - mcx) * (1.0 - pout * 0.16);
            ry += pout * (u * u * 8.8 - 4.2);
          }
          rx = mcx + (rx - mcx) * mouthScaleX + mouthLeadX;
          const [hx, hy] = this._deformHeadPoint(rx, ry, item.zDepth, false);
          out[i * 2] = hx;
          out[i * 2 + 1] = hy;
        }
      } else if (g === 'eye_l' || g === 'eye_r' || g === 'eye_r_lash_low' || g === 'mouth_open' || g === 'nose') {
        // 100% user-rigged Cubism eyes, irises, lashes, and talking mouth with C1-smooth anime 3/4 foreshortening!
        const wideExtra =
          g === 'eye_l'
            ? Math.max(0, p.leftEyeOpen - 1.0)
            : g === 'eye_r' || g === 'eye_r_lash_low'
              ? Math.max(0, p.rightEyeOpen - 1.0)
              : 0;
        const eyeCy = 448;
        const irisDown = item.id === 'ArtMesh14'
          ? downwardIrisFollow(p, p.leftEyeOpen)
          : item.id === 'ArtMesh20'
            ? downwardIrisFollow(p, p.rightEyeOpen)
            : 0;
        const isEye = g === 'eye_l' || g === 'eye_r' || g === 'eye_r_lash_low';
        const socketCx = g === 'eye_l' ? eyeLSocketCx : eyeRSocketCx;
        const isViewerLeftEye = socketCx < 1025.0;
        const eyeSignedTurn = isViewerLeftEye ? -yawNorm : yawNorm; // >0 when this eye is on far side of turn
        const eyeScaleX = isEye
          ? (1.0 - 0.105 * clamp(eyeSignedTurn, 0, 1) + 0.025 * clamp(-eyeSignedTurn, 0, 1))
          : 1.0;
        const [mcx, mcy] = lm.mouthCenter;
        const nb3MouthDx = this.hasNb3Head && this.nb3HeadMeta?.mouthCenter ? (this.nb3HeadMeta.mouthCenter[0] - mcx) : 0;
        const nb3MouthDy = this.hasNb3Head && this.nb3HeadMeta?.mouthCenter ? (this.nb3HeadMeta.mouthCenter[1] - mcy) : 0;
        const mouthHeadScale = this.hasNb3Head ? 0.92 : 1.0;
        const mouthScaleX = (1.0 - 0.08 * absYaw) * mouthHeadScale * (1-.36*p.purse);
        const mouthLeadX = yawNorm * 4.2;
        // Seamless slit-to-open vertical expansion preserving 100% native Cubism 3-layer mouth rigging & FBO clipping
        const mouthOpenSlitY = (this.hasNb3Head
          ? Math.max(.278/(1-.36*p.purse),lerp(0.18,1.0,smoothstep(0.02,0.46,p.mouthOpen)))
          : 1.0) * mouthHeadScale;
        const noseLeadX = yawNorm * 7.8;
        const noseLiftY = -absYaw * 1.4;
        // Nearly shut native scleras contain long sliver triangles. Project the
        // two backup masks using one local basis per socket to preserve winding.
        let basis=null;
        if(this.hasNb3Head && (item===scleraL||item===scleraR)){
          const project=(x,y)=>this._deformHeadPoint(x,y,item.zDepth,false);
          const [cx,cy]=project(socketCx,eyeCy);
          const [xx,xy]=project(socketCx+10,eyeCy);
          const [yx,yy]=project(socketCx,eyeCy+10);
          basis=(x,y)=>[cx+((x-socketCx)*(xx-cx)+(y-eyeCy)*(yx-cx))*.1,
                        cy+((x-socketCx)*(xy-cy)+(y-eyeCy)*(yy-cy))*.1];
        }
        for (let i = 0; i < n; i++) {
          let rx = ox + vp[i * 2] * ppu;
          let ry = oy - vp[i * 2 + 1] * ppu;
          if (wideExtra > 0.001) {
            ry = eyeCy + (ry - eyeCy) * (1.0 + wideExtra * 0.45);
          }
          ry += irisDown;
          if (isEye) {
            rx = socketCx + (rx - socketCx) * eyeScaleX;
          } else if (g === 'mouth_open') {
            rx = mcx + (rx - mcx) * mouthScaleX + mouthLeadX + nb3MouthDx;
            ry = mcy + (ry - mcy) * mouthOpenSlitY + nb3MouthDy;
          } else if (g === 'nose') {
            rx += noseLeadX;
            ry += noseLiftY;
          }
          const [hx, hy] = basis ? basis(rx,ry) : this._deformHeadPoint(rx, ry, item.zDepth, false);
          out[i * 2] = hx;
          out[i * 2 + 1] = hy;
        }
      } else if (g === 'front_hair') {
        for (let i = 0; i < n; i++) {
          let rx = ox + vp[i * 2] * ppu;
          const ry = oy - vp[i * 2 + 1] * ppu;
          // Crown parting locked to depth 0.96 -> foreground bangs/locks at 1.26
          const lowerW = smoothstep(225, 595, ry);
          const dxC = rx - 1025;
          const sideFactor = smoothstep(55, 240, Math.abs(dxC));
          // Asymmetric anime side-lock wrap: far-side lock hugs cheek softly, near-side lock opens slightly
          const sideDir = Math.sign(dxC);
          const isFarLock = sideDir * yawNorm > 0 ? 1 : 0;
          const lockZone = smoothstep(105, 215, Math.abs(dxC)) * smoothstep(320, 560, ry);
          if (absYaw > 0.001 && lockZone > 0.001) {
            rx += (isFarLock ? -sideDir * 7.5 : sideDir * 4.5) * absYaw * lockZone;
          }
          const depth = lerp(0.96, 1.26, lowerW);
          const [hx, hy] = this._deformHeadPoint(rx, ry, depth, false, 'frontHair');

          const swayW = lowerW * (0.48 + 0.62 * sideFactor);
          // Subtle left/right phase asymmetry so side locks ripple organically instead of as one flat board
          const phase = dxC * 0.014 + ry * 0.015 + (dxC >= 0 ? 0.55 : 0.0);
          const windFlutter = Math.sin(this.time * 4.7 - phase) * hairWind * 13.5 * swayW;
          const springX = lerp(bangsX, hairX, sideFactor);
          const sideFlare = sideDir * Math.abs(springX) * 0.14 * sideFactor * lowerW;
          out[i * 2] = hx + springX * swayW + windFlutter + sideFlare;
          out[i * 2 + 1] = hy + hairY * swayW * 0.62;
        }
      } else if (g === 'back_hair' || g === 'back_head') {
        const baseBackD = g === 'back_head' ? -0.52 : -0.34;
        for (let i = 0; i < n; i++) {
          const rx = ox + vp[i * 2] * ppu;
          const ry = oy - vp[i * 2 + 1] * ppu;
          const crownW = smoothstep(380, 150, ry);
          // The shared crown projection handles extreme poses; retain only a
          // small amount of the old independent back-hair tuck there.
          const oldTuck = 1 - 0.75 * headHairStability;
          const tuckScale = 1.0 - crownW * (0.042 * absYaw + 0.05 * pitchUp) * oldTuck;
          const tx = 1025 + (rx - 1025) * tuckScale;
          const ty = 390 + (ry - 390) * tuckScale + crownW * pitchUp * 14.0 * oldTuck;
          const backDepth = lerp(baseBackD, -0.18, crownW);
          const [hx, hy] = this._deformHeadPoint(tx, ty, backDepth, false, 'backHair');
          const swayW = smoothstep(270, 620, ry);
          const windWave = Math.sin(this.time * 3.8 + ry * 0.02) * p.wind * 9.0 * swayW;
          out[i * 2] = hx + (hairX * 0.72 + windWave) * swayW;
          out[i * 2 + 1] = hy + hairY * 0.45 * swayW;
        }
      } else if (g === 'cherries') {
        const [, cpy] = lm.cherriesPivot;
        for (let i = 0; i < n; i++) {
          const rx = ox + vp[i * 2] * ppu;
          const ry = oy - vp[i * 2 + 1] * ppu;
          const [hx, hy] = this._deformHeadPoint(rx, ry, 0.88, false, 'cherries');
          const w = smoothstep(cpy - 10, cpy + 82, ry);
          const windBob = Math.sin(this.time * 4.5 + rx * 0.02) * hairWind * 3.0 * w;
          out[i * 2] = hx + cherryX * 0.45 * w + windBob;
          out[i * 2 + 1] = hy + drillY * 0.30 * w;
        }
      } else if (g === 'spiral_drill') {
        const drillPinY = 598;
        const drillBottom = 912;
        const [rootX, rootY] = lm.drillRootPivot;
        const [centerX] = lm.headCenter;
        const pivotY = lm.headPivotY;
        const [rootRestX, rootRestY] = neutralHeadPoint(rootX, rootY, 0.64, centerX, pivotY);
        const [rootNowX, rootNowY] = this._deformHeadPoint(rootX, rootY, 0.64, false, 'drill');
        const hangingRoll = (p.headZ + p.bodyZ * 0.45) * Math.PI / 180 * 0.35;
        const hangCos = Math.cos(hangingRoll), hangSin = Math.sin(hangingRoll);
        for (let i = 0; i < n; i++) {
          const rx = ox + vp[i * 2] * ppu;
          const ry = oy - vp[i * 2 + 1] * ppu;
          // Keep top root (ry <= 598) strictly locked behind jawline & cherries so root seam NEVER pulls open!
          const t = smoothstep(drillPinY, drillBottom, ry);
          const depth = lerp(0.64, 0.78, t);
          let [hx, hy] = this._deformHeadPoint(rx, ry, depth, false, 'drill');
          // A long spiral curl is attached to the head at its root, but is not
          // a rigid part of the skull. At large turns keep the tip hanging
          // toward gravity instead of pitching/compressing the whole curl.
          const hangW = headStability * smoothstep(drillPinY, 875, ry) * 0.85;
          if (hangW > 0) {
            const [restX, restY] = neutralHeadPoint(rx, ry, depth, centerX, pivotY);
            const dx = restX - rootRestX, dy = restY - rootRestY;
            const hangingX = rootNowX + dx * hangCos - dy * hangSin;
            const hangingY = rootNowY + dx * hangSin + dy * hangCos;
            hx = lerp(hx, hangingX, hangW);
            hy = lerp(hy, hangingY, hangW);
          }

          // 2-stage chain pendulum sway + arc lift + traveling green-ribbon wind ripple
          const bendX = drillX1 * t * 0.78 + drillX2 * t * t * 0.92;
          const windRipple = Math.sin(this.time * 5.0 - t * 4.8) * hairWind * 15.0 * t * t;
          const arcLift = -Math.min(30, (bendX * bendX) / 320) * t;
          const bounceY = drillY * t * 0.85;
          out[i * 2] = hx + bendX + windRipple;
          out[i * 2 + 1] = hy + arcLift + bounceY;
        }
      } else if (g === 'neck') {
        const { neckDeltaX, neckDeltaY, pitchUpLift } = this._frame;
        for (let i = 0; i < n; i++) {
          const rx = ox + vp[i * 2] * ppu;
          const ry = oy - vp[i * 2 + 1] * ppu;
          let [bx, by] = this._deformBodyPoint(rx, ry, false);
          if (ry < 678 && Math.abs(rx - 1025) < 88) {
            const nw = smoothstep(676, 560, ry) * smoothstep(88, 52, Math.abs(rx - 1025));
            bx += neckDeltaX * 0.65 * nw;
            by += Math.min(neckDeltaY * 0.75, 5.0) * nw - pitchUpLift * nw;
            bx = 1025 + (bx - 1025) * (1.0 - 0.04 * (pitchUpLift / 34.0) * nw);
          }
          out[i * 2] = bx;
          out[i * 2 + 1] = by;
        }
      } else if (g === 'upper_body') {
        for (let i = 0; i < n; i++) {
          const rx = ox + vp[i * 2] * ppu;
          const ry = oy - vp[i * 2 + 1] * ppu;
          const [bx, by] = this._deformBodyPoint(rx, ry, true);
          out[i * 2] = bx;
          out[i * 2 + 1] = by;
        }
      } else if (g === 'skirt') {
        const waistY = lm.waistY; // 1235
        const skirtMul = clamp(p.skirtSway ?? 1.0, 0, 1.5);
        for (let i = 0; i < n; i++) {
          const rx = ox + vp[i * 2] * ppu;
          const ry = oy - vp[i * 2 + 1] * ppu;
          const w = smoothstep(waistY + 15, 1795, ry);
          const [bx, by] = this._deformBodyPoint(rx, ry, false);
          const swayX = ph.skirtX * w * 1.25;
          const pleatWave =
            Math.sin(this.time * 4.3 + (rx - 1025) * 0.013 - ry * 0.008) * p.wind * 26.0 * skirtMul * w;
          // Subtle centrifugal flare on swing or click bounce
          const flare =
            Math.sign(rx - 1025) *
            smoothstep(40, 290, Math.abs(rx - 1025)) *
            (Math.abs(ph.skirtX) * 0.28 + Math.max(0, -ph.skirtY) * 0.26 + p.wind * 13.0 * skirtMul) *
            w;
          const liftY = -Math.min(22, (swayX * swayX) / 460) * w + ph.skirtY * 0.38 * w;
          out[i * 2] = bx + swayX + pleatWave + flare;
          out[i * 2 + 1] = by + liftY;
        }
      } else if (g === 'upper_arm_left' || g === 'upper_arm_right') {
        const isViewerLeft = g === 'upper_arm_left';
        const [spx, spy] = isViewerLeft ? lm.leftShoulderPivot : lm.rightShoulderPivot;
        const swingDeg = isViewerLeft ? ph.armL : ph.armR;
        const rad = ((clamp(swingDeg * 0.28, -9, 9) + (isViewerLeft ? 1 : -1) * (p.breath - 0.5) * 1.1) * Math.PI) / 180;
        for (let i = 0; i < n; i++) {
          const rx = ox + vp[i * 2] * ppu;
          const ry = oy - vp[i * 2 + 1] * ppu;
          const w = smoothstep(spy + 30, spy + 310, ry);
          const [sx, sy] = this._rotateAroundWeighted(rx, ry, spx, spy, rad, w);
          const [bx, by] = this._deformBodyPoint(sx, sy, false);
          const wave = Math.sin(this.time * 3.1 + ry * 0.015) * p.wind * 2.6 * w;
          out[i * 2] = bx + wave;
          out[i * 2 + 1] = by;
        }
      } else if (g === 'forearm_left' || g === 'forearm_right') {
        // Subtle, natural 3-Joint Articulated Chain: Shoulder -> Elbow -> Wrist/Hand
        const isViewerLeft = g === 'forearm_left';
        const [spx, spy] = isViewerLeft ? lm.leftShoulderPivot : lm.rightShoulderPivot;
        const [epx, epy] = isViewerLeft ? lm.leftElbowPivot : lm.rightElbowPivot;
        const wpx = isViewerLeft ? 706.0 : 1344.0;
        const wpy = 1545.0;

        const upperDeg = isViewerLeft ? ph.armL : ph.armR;
        const lowerDeg = isViewerLeft ? ph.forearmL : ph.forearmR;
        const wristDeg = isViewerLeft ? ph.wristL : ph.wristR;
        const upperRad = ((clamp(upperDeg * 0.28, -9, 9) + (isViewerLeft ? 1 : -1) * (p.breath - 0.5) * 1.1) * Math.PI) / 180;
        const lowerRad = (clamp(lowerDeg * 0.24, -7, 7) * Math.PI) / 180;
        const wristRad = (clamp(wristDeg * 0.22, -5.5, 5.5) * Math.PI) / 180;

        const [movedEpx, movedEpy] = this._rotateAroundWeighted(epx, epy, spx, spy, upperRad, 1.0);
        const [w1x, w1y] = this._rotateAroundWeighted(wpx, wpy, spx, spy, upperRad, 1.0);
        const [movedWpx, movedWpy] = this._rotateAroundWeighted(w1x, w1y, movedEpx, movedEpy, lowerRad, 1.0);

        for (let i = 0; i < n; i++) {
          const rx = ox + vp[i * 2] * ppu;
          const ry = oy - vp[i * 2 + 1] * ppu;
          const [ux, uy] = this._rotateAroundWeighted(rx, ry, spx, spy, upperRad, 1.0);
          const fw = smoothstep(epy + 10, epy + 400, ry);
          const [fx, fy] = this._rotateAroundWeighted(ux, uy, movedEpx, movedEpy, lowerRad, fw);
          const ww = smoothstep(wpy - 18, wpy + 250, ry);
          const [hx, hy] = this._rotateAroundWeighted(fx, fy, movedWpx, movedWpy, wristRad, ww);
          const [bx, by] = this._deformBodyPoint(hx, hy, false);
          const cuffWave = Math.sin(this.time * 3.3 + ry * 0.012) * p.wind * 3.8 * fw;
          const handLift = -((p.breath - 0.5) * 5.0 + Math.max(0, p.armPose || 0) * 5.5) * ww;
          out[i * 2] = bx + cuffWave;
          out[i * 2 + 1] = by + handLift;
        }
      } else {
        for (let i = 0; i < n; i++) {
          const rx = ox + vp[i * 2] * ppu;
          const ry = oy - vp[i * 2 + 1] * ppu;
          const [hx, hy] = this._deformHeadPoint(rx, ry, item.zDepth, false);
          out[i * 2] = hx;
          out[i * 2 + 1] = hy;
        }
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, item.posBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, out);
    }

    // 3. Deform extra full-body layers AND optional NB3 2K precision head layers
    for (const ex of this.extraLayers) {
      const rest = ex.restPos;
      const out = ex.curPos;
      const n = ex.vertexCount;
      if (ex.isNb3Head) {
        const g = ex.group;
        if (g === 'face_base') {
          for (let i = 0; i < n; i++) {
            const [fx, fy] = this._deformHeadPoint(rest[i * 2], rest[i * 2 + 1], ex.zDepth, true);
            out[i * 2] = fx;
            out[i * 2 + 1] = fy;
          }
        } else if (g === 'neck') {
          // Move a whole horizontal row together. The collar stays on the torso,
          // even when the jaw moves sideways or the body leans during a nod.
          const face = this.extraLayerById.get('Extra_NB3_FaceBase');
          const [cx, cy] = this._deformHeadPoint(1025, 618, face?.zDepth ?? 0.7, true);
          const [ax, ay] = this._deformBodyPoint(1025, 622.45, false);
          const dx = clamp(cx - ax, -60, 60), dy = clamp(cy - ay, -44, 28);
          const roll = Math.sin(p.headZ * Math.PI / 180);
          this._frame.castY = 652.0 + 0.82 * dy + 0.30 * dx + 4 * roll;
          this._frame.castSlope = -0.60 + 0.78 * roll + 0.002 * dx;
          for (let i = 0; i < n; i++) {
            const rx = rest[i * 2], ry = rest[i * 2 + 1];
            const follow = smoothstep(630, 513, ry);
            const [bx, by] = this._deformBodyPoint(rx + 0.46 * dx * follow, ry, false);
            out[i * 2] = bx;
            out[i * 2 + 1] = by;
          }
        } else if (g === 'back_hair') {
          for (let i = 0; i < n; i++) {
            const rx = rest[i * 2];
            const ry = rest[i * 2 + 1];
            const crownW = smoothstep(380, 150, ry);
            const oldTuck = 1 - 0.75 * headHairStability;
            const tuckScale = 1.0 - crownW * (0.042 * absYaw + 0.05 * pitchUp) * oldTuck;
            const tx = 1025 + (rx - 1025) * tuckScale;
            const ty = 390 + (ry - 390) * tuckScale + crownW * pitchUp * 14.0 * oldTuck;
            const backDepth = lerp(-0.34, -0.18, crownW);
            const [hx, hy] = this._deformHeadPoint(tx, ty, backDepth, false, 'backHair');
            const swayW = smoothstep(270, 620, ry);
            const windWave = Math.sin(this.time * 3.8 + ry * 0.02) * p.wind * 9.0 * swayW;
            out[i * 2] = hx + (hairX * 0.72 + windWave) * swayW;
            out[i * 2 + 1] = hy + hairY * 0.45 * swayW;
          }
        } else if (g === 'front_hair') {
          for (let i = 0; i < n; i++) {
            let rx = rest[i * 2];
            const ry = rest[i * 2 + 1];
            const lowerW = smoothstep(225, 595, ry);
            const dxC = rx - 1025;
            const sideFactor = smoothstep(55, 240, Math.abs(dxC));
            const sideDir = Math.sign(dxC);
            const isFarLock = sideDir * yawNorm > 0 ? 1 : 0;
            const lockZone = smoothstep(105, 215, Math.abs(dxC)) * smoothstep(320, 560, ry);
            if (absYaw > 0.001 && lockZone > 0.001) {
              rx += (isFarLock ? -sideDir * 7.5 : sideDir * 4.5) * absYaw * lockZone;
            }
            const depth = lerp(0.96, 1.26, lowerW);
            const [hx, hy] = this._deformHeadPoint(rx, ry, depth, false, 'frontHair');
            const swayW = lowerW * (0.48 + 0.62 * sideFactor);
            const phase = dxC * 0.014 + ry * 0.015 + (dxC >= 0 ? 0.55 : 0.0);
            const windFlutter = Math.sin(this.time * 4.7 - phase) * hairWind * 13.5 * (1 - 0.25 * absYaw) * swayW;
            const boundedHairX = bangsX + softLimit(hairX - bangsX, 12, 22);
            const springX = lerp(bangsX, boundedHairX, sideFactor);
            const sideFlare = sideDir * Math.abs(springX) * 0.14 * sideFactor * lowerW;
            out[i * 2] = hx + springX * swayW + windFlutter + sideFlare;
            out[i * 2 + 1] = hy + hairY * swayW * 0.62;
          }
        } else if (g === 'brow_l' || g === 'brow_r') {
          const [bx0, , bx1] = ex.restBbox;
          const bcx = (bx0 + bx1) * 0.5;
          const isViewerLeft = bcx < 1025.0;
          const bw = Math.max(1, (bx1 - bx0) * 0.5);
          const emo = clamp(p.browEmotion, -1, 1);
          const browEyeOpen = g === 'brow_l' ? clamp(p.leftEyeOpen, 0, 1.15) : clamp(p.rightEyeOpen, 0, 1.15);
          const browClosed = 1.0 - clamp(browEyeOpen, 0, 1);
          const browSurpriseLift = Math.max(0, browEyeOpen - 1.0) * 4.5;
          const eyeSmile = clamp(p.eyeSmile || 0, 0, 1);
          const signedTurn = isViewerLeft ? -yawNorm : yawNorm;
          const browScaleX = 1.0 - 0.10 * clamp(signedTurn, 0, 1) + 0.025 * clamp(-signedTurn, 0, 1);
          for (let i = 0; i < n; i++) {
            let rx = rest[i * 2];
            let ry = rest[i * 2 + 1];
            const u = clamp((rx - bcx) / bw, -1, 1);
            const tInner = isViewerLeft ? u : -u;
            if (emo >= 0) {
              ry += emo * (19.5 * (0.36 + 0.78 * tInner) - 5.5);
              rx += (isViewerLeft ? 1 : -1) * emo * 6.0;
            } else {
              const lift = -emo;
              ry -= lift * (14.5 - 4.0 * Math.abs(u));
            }
            // One brow can lead independently. Concern lifts the inner ends.
            ry += (isViewerLeft ? 1 : -1)*p.browBias*(9-3*tInner) - p.worry*(12*tInner+2);
            // Natural eyebrow downward follow during blink / smile / sleep (calibrated to reference Fig 5!)
            ry += browClosed * (11.5 - 2.2 * (1.0 - u * u) * eyeSmile) - browSurpriseLift;
            rx = bcx + (rx - bcx) * browScaleX;
            const [hx, hy] = this._deformHeadPoint(rx, ry, ex.zDepth, false);
            out[i * 2] = hx;
            out[i * 2 + 1] = hy;
          }
        } else if (g === 'nose') {
          const noseLeadX = yawNorm * 7.8;
          const noseLiftY = -absYaw * 1.4;
          for (let i = 0; i < n; i++) {
            const [hx, hy] = this._deformHeadPoint(rest[i * 2] + noseLeadX, rest[i * 2 + 1] + noseLiftY, ex.zDepth, false);
            out[i * 2] = hx;
            out[i * 2 + 1] = hy;
          }
        } else if (g === 'mouth_closed') {
          const [mcx] = this.nb3HeadMeta?.mouthCenter || lm.mouthCenter;
          const form = clamp(p.mouthForm, -1, 1);
          const mouthScaleX = 1.0 - 0.08 * absYaw;
          const mouthLeadX = yawNorm * 4.2;
          for (let i = 0; i < n; i++) {
            let rx = rest[i * 2];
            let ry = rest[i * 2 + 1];
            const u = clamp((rx - mcx) / 26.0, -1, 1);
            if (form >= 0) {
              ry -= form * (u * u * 5.6 - 1.2);
            } else {
              const pout = -form;
              rx = mcx + (rx - mcx) * (1.0 - pout * 0.16);
              ry += pout * (u * u * 8.8 - 4.2);
            }
            // Offset a single corner and compress the centre for the tight-lipped poses.
            ry -= p.smirk*(5.6*u + 1.6*u*u);
            ry += p.purse*2.1*Math.cos(u*5.8);
            rx = mcx + (rx - mcx) * mouthScaleX*(1-.39*p.purse) + mouthLeadX;
            const [hx, hy] = this._deformHeadPoint(rx, ry, ex.zDepth, false);
            out[i * 2] = hx;
            out[i * 2 + 1] = hy;
          }
        } else if (g === 'eye_l' || g === 'eye_r') {
          const sock = this.nb3HeadMeta?.sockets?.[g];
          const sockCx = sock ? sock.world_center[0] : (g === 'eye_l' ? 1117.0 : 933.0);
          const sockCy = sock ? sock.world_center[1] : 451.0;
          const sockW = sock ? sock.world_size[0] : 84.0;
          const sockH = sock ? sock.world_size[1] : 57.0;
          const eyeOpen = g === 'eye_l' ? clamp(p.leftEyeOpen, 0, 1.15) : clamp(p.rightEyeOpen, 0, 1.15);
          const eyeSmile = clamp(p.eyeSmile || 0, 0, 1);
          const wideExtra = Math.max(0, eyeOpen - 1.0);
          const closedness = 1.0 - clamp(eyeOpen, 0, 1);
          const closeY = sockCy + sockH * 0.15;
          const isViewerLeftEye = sockCx < 1025.0;
          const eyeSignedTurn = isViewerLeftEye ? -yawNorm : yawNorm;
          const eyeScaleX = 1.0 - 0.105 * clamp(eyeSignedTurn, 0, 1) + 0.025 * clamp(-eyeSignedTurn, 0, 1);

          // All lid layers converge on the painted closed lash in socket space.
          // Leave the iris round. The moving sclera mesh clips it in screen space.
          const aperture = Math.max(.035, 1-closedness) * (1 + wideExtra*.42);
          const follow = downwardIrisFollow(p,eyeOpen)*.72;
          const relax = p.doze*closedness;
          for(let i=0;i<n;i++){
            const x=rest[i*2], y=rest[i*2+1];
            const u=clamp((x-sockCx)/(sockW*.56),-1,1);
            const arc=1-u*u;
            const shift=((1-eyeSmile)*2.2+15.7*p.doze-eyeSmile*3.6)*arc;
            const line=sockCy+10.5-11.5*arc+shift;
            let rx=x, ry=y;
            if(ex.eyePart==='iris'){
              const k=1-.39*p.irisSmall;
              rx=sockCx+(x-sockCx)*k+clamp(p.gazeX,-1,1)*sockW*.21;
              ry=sockCy+(y-sockCy)*k-clamp(p.gazeY,-1,1)*sockH*.22+follow;
            }else if(ex.eyePart==='sclera'){
              ry=line+(y-line)*Math.max(.205,aperture);
            }else if(ex.eyePart==='closed'){
              ry=closeY+(y-closeY)*(1-.27*relax)+shift*closedness-(1-closedness)*28;
            }else if(ex.eyePart==='lash_lower'){
              ry=line+(y-line)*Math.max(.205,aperture);
            }else{
              // Preserve ink thickness through the narrowest slit.
              const upper=sockCy-31+19*u*u;
              const center=line+(upper-line)*aperture;
              const contour=smoothstep(.12,.46,eyeOpen);
              const delta=y-upper;
              const crease=Math.min(0,delta+6)*.26;
              ry=center+delta*(1-.19*closedness)+(1-contour)*(crease-1.5+2*arc);
            }
            rx=sockCx+(rx-sockCx)*eyeScaleX;
            const [hx,hy]=this._deformHeadPoint(rx,ry,ex.zDepth,false);
            out[i*2]=hx;out[i*2+1]=hy;
          }
        }
      } else if (ex.isNb3Uniform) {
        const g = ex.group;
        if (g === 'upper_body') {
          for (let i = 0; i < n; i++) {
            // The painted opening is centred at 1021.9. Align the collar only,
            // leaving shoulders, tie and vest on their original control points.
            const x = rest[i * 2], y = rest[i * 2 + 1];
            const collar = smoothstep(793, 687, y) * smoothstep(164, 75, Math.abs(x - 1025));
            const dx = 3.1 - 0.026 * (x - 1021.9);
            const [bx, by] = this._deformBodyPoint(x + dx * collar, y - (12.5 - 3.0 * smoothstep(683, 644, y)) * collar, true);
            out[i * 2] = bx;
            out[i * 2 + 1] = by;
          }
        } else if (g === 'skirt') {
          const waistY = lm.waistY;
          const skirtMul = clamp(p.skirtSway ?? 1.0, 0, 1.5);
          for (let i = 0; i < n; i++) {
            const rx = rest[i * 2];
            const ry = rest[i * 2 + 1];
            const w = smoothstep(waistY + 15, 1795, ry);
            const [bx, by] = this._deformBodyPoint(rx, ry, false);
            const swayX = ph.skirtX * w * 1.25;
            const pleatWave =
              Math.sin(this.time * 4.3 + (rx - 1025) * 0.013 - ry * 0.008) * p.wind * 26.0 * skirtMul * w;
            const flare =
              Math.sign(rx - 1025) *
              smoothstep(40, 290, Math.abs(rx - 1025)) *
              (Math.abs(ph.skirtX) * 0.28 + Math.max(0, -ph.skirtY) * 0.26 + p.wind * 13.0 * skirtMul) *
              w;
            const liftY = -Math.min(22, (swayX * swayX) / 460) * w + ph.skirtY * 0.38 * w;
            out[i * 2] = bx + swayX + pleatWave + flare;
            out[i * 2 + 1] = by + liftY;
          }
        } else if (g === 'nb3_sleeve_left' || g === 'nb3_sleeve_right') {
          // Exact 100% locked 3-joint kinematic chain matching bare_arm_left / bare_arm_right!
          const isViewerLeft = g === 'nb3_sleeve_left';
          const spx = isViewerLeft ? 830.0 : 1220.0;
          const spy = 780.0;
          const epx = isViewerLeft ? 720.0 : 1330.0;
          const epy = 1175.0;
          const wpx = isViewerLeft ? 565.0 : 1485.0;
          const wpy = 1525.0;

          const upperDeg = isViewerLeft ? ph.armL : ph.armR;
          const lowerDeg = isViewerLeft ? ph.forearmL : ph.forearmR;
          const wristDeg = isViewerLeft ? ph.wristL : ph.wristR;
          const upperRad = ((clamp(upperDeg * 0.30, -9.5, 9.5) + (isViewerLeft ? 1 : -1) * (p.breath - 0.5) * 1.2) * Math.PI) / 180;
          const lowerRad = (clamp(lowerDeg * 0.26, -7.5, 7.5) * Math.PI) / 180;
          const wristRad = (clamp(wristDeg * 0.28, -8.0, 8.0) * Math.PI) / 180;

          const [movedEpx, movedEpy] = this._rotateAroundWeighted(epx, epy, spx, spy, upperRad, 1.0);
          const [w1x, w1y] = this._rotateAroundWeighted(wpx, wpy, spx, spy, upperRad, 1.0);
          const [movedWpx, movedWpy] = this._rotateAroundWeighted(w1x, w1y, movedEpx, movedEpy, lowerRad, 1.0);

          for (let i = 0; i < n; i++) {
            const rx = rest[i * 2];
            const ry = rest[i * 2 + 1];
            const sw = smoothstep(spy - 10, spy + 140, ry);
            const [ux, uy] = this._rotateAroundWeighted(rx, ry, spx, spy, upperRad, sw);
            const fw = smoothstep(epy - 20, epy + 340, ry);
            const [fx, fy] = this._rotateAroundWeighted(ux, uy, movedEpx, movedEpy, lowerRad, fw);
            const ww = smoothstep(wpy - 25, wpy + 210, ry);
            const [hx, hy] = this._rotateAroundWeighted(fx, fy, movedWpx, movedWpy, wristRad, ww);
            const [bx, by] = this._deformBodyPoint(hx, hy, false);
            out[i * 2] = bx;
            out[i * 2 + 1] = by;
          }
        } else if (g === 'cherries') {
          const [, cpy] = lm.cherriesPivot;
          for (let i = 0; i < n; i++) {
            const rx = rest[i * 2];
            const ry = rest[i * 2 + 1];
            const [hx, hy] = this._deformHeadPoint(rx, ry, 0.88, false, 'cherries');
            const w = smoothstep(cpy - 10, cpy + 82, ry);
            const windBob = Math.sin(this.time * 4.5 + rx * 0.02) * hairWind * 3.0 * w;
            out[i * 2] = hx + cherryX * 0.45 * w + windBob;
            out[i * 2 + 1] = hy + drillY * 0.30 * w;
          }
        } else if (g === 'spiral_drill') {
          const drillPinY = 598;
          const drillBottom = 912;
          const [rootX, rootY] = lm.drillRootPivot;
          const [centerX] = lm.headCenter;
          const pivotY = lm.headPivotY;
          const [rootRestX, rootRestY] = neutralHeadPoint(rootX, rootY, 0.64, centerX, pivotY);
          const [rootNowX, rootNowY] = this._deformHeadPoint(rootX, rootY, 0.64, false, 'drill');
          const hangingRoll = (p.headZ + p.bodyZ * 0.45) * Math.PI / 180 * 0.35;
          const hangCos = Math.cos(hangingRoll), hangSin = Math.sin(hangingRoll);
          for (let i = 0; i < n; i++) {
            const rx = rest[i * 2];
            const ry = rest[i * 2 + 1];
            const t = smoothstep(drillPinY, drillBottom, ry);
            const depth = lerp(0.64, 0.78, t);
            let [hx, hy] = this._deformHeadPoint(rx, ry, depth, false, 'drill');
            const hangW = headStability * smoothstep(drillPinY, 875, ry) * 0.85;
            if (hangW > 0) {
              const [restX, restY] = neutralHeadPoint(rx, ry, depth, centerX, pivotY);
              const dx = restX - rootRestX, dy = restY - rootRestY;
              const hangingX = rootNowX + dx * hangCos - dy * hangSin;
              const hangingY = rootNowY + dx * hangSin + dy * hangCos;
              hx = lerp(hx, hangingX, hangW);
              hy = lerp(hy, hangingY, hangW);
            }
            const bendX = drillX1 * t * 0.78 + drillX2 * t * t * 0.92;
            const windRipple = Math.sin(this.time * 5.0 - t * 4.8) * hairWind * 15.0 * t * t;
            const arcLift = -Math.min(30, (bendX * bendX) / 320) * t;
            const bounceY = drillY * t * 0.85;
            // Tuck the inner edge behind the neck without moving the silver coil.
            const tuck = smoothstep(1135, 1072, rx) * smoothstep(666, 626, ry);
            out[i * 2] = hx + bendX + windRipple - 7.5 * tuck;
            out[i * 2 + 1] = hy + arcLift + bounceY;
          }
        }
      } else if (ex.group === 'inner_body') {
        for (let i = 0; i < n; i++) {
          const [bx, by] = this._deformBodyPoint(rest[i * 2], rest[i * 2 + 1], true);
          out[i * 2] = bx;
          out[i * 2 + 1] = by;
        }
      } else if (ex.group === 'bare_arm_left' || ex.group === 'bare_arm_right') {
        // Standalone bare arms with matching natural shoulder -> elbow -> wrist subtle sway!
        const isViewerLeft = ex.group === 'bare_arm_left';
        const underVest = this.extraLayerById?.get('Extra_NB3_UpperBody')?.visible;
        const spx = isViewerLeft ? 830.0 : 1220.0;
        const spy = 780.0;
        const epx = isViewerLeft ? 720.0 : 1330.0;
        const epy = 1175.0;
        const wpx = isViewerLeft ? 565.0 : 1485.0;
        const wpy = 1525.0;

        const upperDeg = isViewerLeft ? ph.armL : ph.armR;
        const lowerDeg = isViewerLeft ? ph.forearmL : ph.forearmR;
        const wristDeg = isViewerLeft ? ph.wristL : ph.wristR;
        const upperRad = ((clamp(upperDeg * 0.30, -9.5, 9.5) + (isViewerLeft ? 1 : -1) * (p.breath - 0.5) * 1.2) * Math.PI) / 180;
        const lowerRad = (clamp(lowerDeg * 0.26, -7.5, 7.5) * Math.PI) / 180;
        const wristRad = (clamp(wristDeg * 0.28, -8.0, 8.0) * Math.PI) / 180;

        const [movedEpx, movedEpy] = this._rotateAroundWeighted(epx, epy, spx, spy, upperRad, 1.0);
        const [w1x, w1y] = this._rotateAroundWeighted(wpx, wpy, spx, spy, upperRad, 1.0);
        const [movedWpx, movedWpy] = this._rotateAroundWeighted(w1x, w1y, movedEpx, movedEpy, lowerRad, 1.0);

        for (let i = 0; i < n; i++) {
          const rx = rest[i * 2];
          const ry = rest[i * 2 + 1];
          // Pin shoulder ball cleanly into torso shoulder socket; smoothly rotate below spy+15
          const sw = smoothstep(spy - 10, spy + 140, ry);
          const [ux, uy] = this._rotateAroundWeighted(rx, ry, spx, spy, upperRad, sw);
          const fw = smoothstep(epy - 20, epy + 340, ry);
          const [fx, fy] = this._rotateAroundWeighted(ux, uy, movedEpx, movedEpy, lowerRad, fw);
          const ww = smoothstep(wpy - 25, wpy + 210, ry);
          const [hx, hy] = this._rotateAroundWeighted(fx, fy, movedWpx, movedWpy, wristRad, ww);
          // At the shoulder the torso and arm share anchors. Translate the cap only.
          const cap = smoothstep(820, 750, ry);
          const lift = underVest ? 0 : (isViewerLeft ? 2.7 : 1.7) * cap;
          const [bx, by] = this._deformBodyPoint(hx, hy - lift, false);
          out[i * 2] = bx;
          out[i * 2 + 1] = by;
        }
      } else {
        const isViewerLeft = ex.group === 'leg_left';
        for (let i = 0; i < n; i++) {
          const [lx, ly] = this._deformLegPoint(rest[i * 2], rest[i * 2 + 1], isViewerLeft);
          out[i * 2] = lx;
          out[i * 2 + 1] = ly;
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, ex.posBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, out);
    }
  }

  _bindTexProgram(alpha = 1.0) {
    const gl = this.gl;
    gl.useProgram(this.texProg);
    gl.uniform2f(this.texLoc.res, this.canvas.width, this.canvas.height);
    gl.uniform2f(this.texLoc.pan, this.panX * this.dpr, this.panY * this.dpr);
    gl.uniform1f(this.texLoc.zoom, this.zoom);
    gl.uniform2f(this.texLoc.center, this.charCenter[0], this.charCenter[1]);
    gl.uniform1f(this.texLoc.refH, this.refHeight);
    gl.uniform2f(this.texLoc.pose,this.params.depth||0,this.params.dip||0);
    gl.uniform1i(this.texLoc.tex, 0);
    gl.uniform1f(this.texLoc.alpha, alpha);
    gl.uniform1i(this.texLoc.part, 0);
    gl.uniform4f(this.texLoc.light,0,0,0,0);
  }

  _bindMaskedProgram(alpha = 1.0) {
    const gl = this.gl;
    gl.useProgram(this.maskedProg);
    gl.uniform2f(this.maskedLoc.res, this.canvas.width, this.canvas.height);
    gl.uniform2f(this.maskedLoc.pan, this.panX * this.dpr, this.panY * this.dpr);
    gl.uniform1f(this.maskedLoc.zoom, this.zoom);
    gl.uniform2f(this.maskedLoc.center, this.charCenter[0], this.charCenter[1]);
    gl.uniform1f(this.maskedLoc.refH, this.refHeight);
    gl.uniform2f(this.maskedLoc.pose,this.params.depth||0,this.params.dip||0);
    gl.uniform1i(this.maskedLoc.tex, 0);
    gl.uniform1i(this.maskedLoc.maskTex, 1);
    gl.uniform1f(this.maskedLoc.alpha, alpha);
  }

  _bindColorProgram() {
    const gl = this.gl;
    gl.useProgram(this.colorProg);
    gl.uniform2f(this.colorLoc.res, this.canvas.width, this.canvas.height);
    gl.uniform2f(this.colorLoc.pan, this.panX * this.dpr, this.panY * this.dpr);
    gl.uniform1f(this.colorLoc.zoom, this.zoom);
    gl.uniform2f(this.colorLoc.center, this.charCenter[0], this.charCenter[1]);
    gl.uniform1f(this.colorLoc.refH, this.refHeight);
    gl.uniform2f(this.colorLoc.pose,this.params.depth||0,this.params.dip||0);
  }

  _bindMaskedColorProgram() {
    const gl = this.gl;
    gl.useProgram(this.maskedColorProg);
    gl.uniform2f(this.maskedColorLoc.res, this.canvas.width, this.canvas.height);
    gl.uniform2f(this.maskedColorLoc.pan, this.panX * this.dpr, this.panY * this.dpr);
    gl.uniform1f(this.maskedColorLoc.zoom, this.zoom);
    gl.uniform2f(this.maskedColorLoc.center, this.charCenter[0], this.charCenter[1]);
    gl.uniform1f(this.maskedColorLoc.refH, this.refHeight);
    gl.uniform2f(this.maskedColorLoc.pose,this.params.depth||0,this.params.dip||0);
    gl.uniform1i(this.maskedColorLoc.maskTex, 1);
  }

  _setBlendMode(mode) {
    const gl = this.gl;
    if (mode === 1) {
      // Additive (premultiplied)
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    } else if (mode === 2) {
      // Multiply (premultiplied)
      gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    } else {
      // Normal premultiplied alpha
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
  }

  _drawDrawableMesh(item, loc) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, item.posBuf);
    gl.enableVertexAttribArray(loc.pos);
    gl.vertexAttribPointer(loc.pos, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, item.hdUvBuf || item.uvBuf);
    gl.enableVertexAttribArray(loc.uv);
    gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, item.triBuf);
    gl.drawElements(gl.TRIANGLES, item.indexCount, gl.UNSIGNED_SHORT, 0);
  }

  _renderDrawable(item, opacity, part = 0) {
    const gl = this.gl;
    if (!item.visible || opacity <= 0.002) return;
    const eye=item.group==='eye_l'?this.params.leftEyeOpen:this.params.rightEyeOpen;
    const slit=()=>{
      gl.uniform1i(this.texLoc.part,7);
      gl.uniform2f(this.texLoc.drift,.205/Math.max(.035,eye),0);
    };

    const maskExtra = item.maskRef ? this.extraLayerById.get(item.maskRef) : null;
    if (item.masks.length > 0 || maskExtra) {
      // Render smooth anti-aliased clipping mask into offscreen FBO
      this._ensureMaskFbo(this.canvas.width, this.canvas.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.maskFbo);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      this._bindTexProgram(1.0);
      gl.activeTexture(gl.TEXTURE0);
      if (maskExtra) {
        if(maskExtra.eyePart==="sclera" && eye<.205) slit();
        gl.bindTexture(gl.TEXTURE_2D, maskExtra.tex);
        this._drawDrawableMesh(maskExtra, this.texLoc);
      } else {
        for (const maskIdx of item.masks) {
          const maskItem = this.drawables[maskIdx];
          if (maskItem) {
            gl.bindTexture(gl.TEXTURE_2D, maskItem.hdTex || this.atlasTex);
            this._drawDrawableMesh(maskItem, this.texLoc);
          }
        }
      }

      // Restore main framebuffer and composite clipped drawable
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      this._setBlendMode(item.blendMode);
      this._bindMaskedProgram(opacity);
      gl.uniform2f(this.maskedLoc.eyeLight,item.eyePart==='iris'?this.params.light:0,
        item.group==='eye_l'?this.params.leftEyeOpen:this.params.rightEyeOpen);
      gl.uniform1f(this.maskedLoc.starEyes, item.eyePart==='iris' ? (this.params.starEyes || 0) : 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, item.isExtra ? item.tex : (item.hdTex || this.atlasTex));
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
      this._drawDrawableMesh(item, this.maskedLoc);
      if (item.id === 'Extra_NB3_IrisL') faceEffects(this, 'iris_l');
      else if (item.id === 'Extra_NB3_IrisR') faceEffects(this, 'iris_r');
      gl.activeTexture(gl.TEXTURE0);
    } else {
      this._setBlendMode(item.blendMode);
      this._bindTexProgram(opacity);
      if(item.eyePart==='sclera' && eye<.205) slit();
      if(item.eyePart==='lash_upper' && eye<.22){
        gl.uniform1i(this.texLoc.part,8);
        gl.uniform2f(this.texLoc.drift,eye,0);
      }
      const kind=item.id==='Extra_NB3_FaceBase'?1:item.isNb3Head&&
        ['front_hair','back_hair'].includes(item.group)?2:item.isNb3Uniform&&item.group==='upper_body'?3:0;
      if(kind && this.params.light>0){
        const p=this.params;
        if(kind===1){
          const hair=this.extraLayerById.get('Extra_NB3_FrontHair');
          if(hair?.visible){
            gl.uniform4f(this.texLoc.light,1,p.light,p.headX/30,p.headY/30);
            gl.activeTexture(gl.TEXTURE2);
            gl.bindTexture(gl.TEXTURE_2D,hair.tex);
            gl.uniform1i(this.texLoc.fringe,2);
            gl.uniform2f(this.texLoc.drift,softLimit(this.physics.bangsX,18,32)*.45,0);
            gl.activeTexture(gl.TEXTURE0);
          }else{
            gl.uniform4f(this.texLoc.light,4,p.light,p.headX/30,p.headY/30);
          }
        }else{
          gl.uniform4f(this.texLoc.light,kind,p.light,p.headX/30,p.headY/30);
        }
      }
      if (item.id === 'Extra_NB3_Neck') {
        const face = this.extraLayerById.get('Extra_NB3_FaceBase');
        gl.uniform1i(this.texLoc.part, 1);
        gl.uniform4fv(this.texLoc.neckBox, item.bbox);
        gl.uniform4f(this.texLoc.cast, this._frame.castY, this._frame.castSlope,
          face?.visible ? 1 : 0, this.refHeight / (Math.min(this.canvas.width, this.canvas.height) * this.zoom));
      } else if (part) {
        gl.uniform1i(this.texLoc.part, part);
      } else if (item.id === 'Extra_InnerBody') {
        gl.uniform1i(this.texLoc.part, 5);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, item.isExtra ? item.tex : (item.hdTex || this.atlasTex));
      this._drawDrawableMesh(item, this.texLoc);
    }
  }

  // Legacy ArtMesh32 fallback for projects without an NB3 neck.
  _drawDynamicNeckShadow() {
    const gl = this.gl;
    const neckItem = this.drawableById.get('ArtMesh32');
    if (!neckItem?.visible) return;
    const pitchDown = clamp(-this.params.headY / 28.0, 0, 1);
    const pitchUp = clamp(this.params.headY / 26.0, 0, 1);
    const yawNorm = clamp(this.params.headX / 30.0, -1, 1);
    const alpha = clamp((0.24 + pitchDown * 0.16 + Math.abs(yawNorm) * 0.04) * (1.0 - pitchUp * 0.72), 0, 0.40);
    if (alpha < 0.01) return;

    // 1. Render active neck alpha silhouette into maskFbo so cast shadow is 100% clipped inside neck outlines
    this._ensureMaskFbo(this.canvas.width, this.canvas.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.maskFbo);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this._bindTexProgram(1.0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, neckItem.isExtra ? neckItem.tex : (neckItem.hdTex || this.atlasTex));
    this._drawDrawableMesh(neckItem, this.texLoc);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);

    const cx = 1025 + this.params.headX * 1.15;
    const cy = 626 + pitchDown * 22.0 - pitchUp * 14.0;
    const rx = 56.0 + pitchDown * 8.0;
    const ry = 32.0 + pitchDown * 18.0;
    const segs = 24;

    const pos = this._turnShadePos;
    const col = this._turnShadeCol;
    const [bx0, by0] = this._deformBodyPoint(cx, cy - 8.0, false);
    pos[0] = bx0;
    pos[1] = by0;
    col[0] = 0.80; col[1] = 0.56; col[2] = 0.56; col[3] = alpha;

    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const vDrop = sa > 0 ? Math.pow(sa, 1.35) * 16.0 * (1.0 - Math.abs(ca) * 0.72) : 0.0;
      const px = cx + ca * rx;
      const py = cy + sa * ry + vDrop;
      const [bx, by] = this._deformBodyPoint(px, py, false);
      const k = i + 1;
      pos[k * 2] = bx;
      pos[k * 2 + 1] = by;
      col[k * 4] = 0.80; col[k * 4 + 1] = 0.56; col[k * 4 + 2] = 0.56; col[k * 4 + 3] = 0.0;
    }

    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this._bindMaskedColorProgram();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.dynPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STREAM_DRAW);
    gl.enableVertexAttribArray(this.maskedColorLoc.pos);
    gl.vertexAttribPointer(this.maskedColorLoc.pos, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.dynColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, col, gl.STREAM_DRAW);
    gl.enableVertexAttribArray(this.maskedColorLoc.color);
    gl.vertexAttribPointer(this.maskedColorLoc.color, 4, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_FAN, 0, segs + 2);
    gl.activeTexture(gl.TEXTURE0);
  }

  // Soft 3D far-cheek directional shading during head turns for natural anime volume
  _drawFaceTurnShading() {
    const yawNorm = clamp(this.params.headX / 30.0, -1, 1);
    const absYaw = Math.abs(yawNorm);
    if (absYaw < 0.08) return;
    const faceItem = this.hasNb3Head
      ? this.extraLayerById.get('Extra_NB3_FaceBase')
      : this.drawableById.get('ArtMesh23');
    if (!faceItem || !faceItem.visible) return;

    const gl = this.gl;
    const alpha = smoothstep(0.08, 0.95, absYaw) * 0.082;
    const side = Math.sign(yawNorm); // far cheek is in +side direction
    const cx = 1025 + side * 124.0;
    const cy = 485.0;
    const rx = 56.0;
    const ry = 105.0;
    const segs = 20;

    const pos = this._turnShadePos;
    const col = this._turnShadeCol;
    const [hx0, hy0] = this._deformHeadPoint(cx, cy, 0.703, true);
    pos[0] = hx0;
    pos[1] = hy0;
    col[0] = 0.74; col[1] = 0.58; col[2] = 0.62; col[3] = alpha;

    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const [hx, hy] = this._deformHeadPoint(cx + Math.cos(ang) * rx, cy + Math.sin(ang) * ry, 0.703, true);
      const k = i + 1;
      pos[k * 2] = hx;
      pos[k * 2 + 1] = hy;
      col[k * 4] = 0.74; col[k * 4 + 1] = 0.58; col[k * 4 + 2] = 0.62; col[k * 4 + 3] = 0.0;
    }

    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this._bindColorProgram();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dynPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STREAM_DRAW);
    gl.enableVertexAttribArray(this.colorLoc.pos);
    gl.vertexAttribPointer(this.colorLoc.pos, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.dynColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, col, gl.STREAM_DRAW);
    gl.enableVertexAttribArray(this.colorLoc.color);
    gl.vertexAttribPointer(this.colorLoc.color, 4, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_FAN, 0, segs + 2);
  }

  // Soft 3D-projected anime cheek blush (sticks 100% to Hazel's cheeks during turns & nods)
  _drawCheekBlush() {
    const blush = clamp(this.params.blush, 0, 1);
    if (blush <= 0.01) return;
    const faceItem = this.hasNb3Head
      ? this.extraLayerById.get('Extra_NB3_FaceBase')
      : this.drawableById.get('ArtMesh23');
    if (!faceItem || !faceItem.visible) return;

    const gl = this.gl;
    const lm = this.config.landmarks;
    const cheeks = [lm.leftCheekCenter, lm.rightCheekCenter];
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this._bindColorProgram();

    // 1. Soft rosy cheek oval gradients
    const segs = 20;
    const pos = this._blushPos;
    const col = this._blushCol;
    for (const [cx, cy] of cheeks) {
      const rx = 44.0;
      const ry = 23.0;
      const [hx0, hy0] = this._deformHeadPoint(cx, cy, 0.706, false);
      pos[0] = hx0;
      pos[1] = hy0;
      col[0] = 0.99; col[1] = 0.56; col[2] = 0.58; col[3] = blush * 0.42;

      for (let i = 0; i <= segs; i++) {
        const ang = (i / segs) * Math.PI * 2;
        const [hx, hy] = this._deformHeadPoint(cx + Math.cos(ang) * rx, cy + Math.sin(ang) * ry, 0.706, false);
        const k = i + 1;
        pos[k * 2] = hx;
        pos[k * 2 + 1] = hy;
        col[k * 4] = 0.99; col[k * 4 + 1] = 0.56; col[k * 4 + 2] = 0.58; col[k * 4 + 3] = 0.0;
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynPosBuf);
      gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STREAM_DRAW);
      gl.enableVertexAttribArray(this.colorLoc.pos);
      gl.vertexAttribPointer(this.colorLoc.pos, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynColBuf);
      gl.bufferData(gl.ARRAY_BUFFER, col, gl.STREAM_DRAW);
      gl.enableVertexAttribArray(this.colorLoc.color);
      gl.vertexAttribPointer(this.colorLoc.color, 4, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_FAN, 0, segs + 2);
    }

    // 2. Delicate anime diagonal blush strokes (fade in above blush > 0.35)
    const lineAlpha = smoothstep(0.32, 0.85, blush) * 0.45;
    if (lineAlpha > 0.02) {
      const linePos = this._blushLinePos;
      const lineCol = this._blushLineCol;
      let pi = 0, ci = 0;
      for (const [cx, cy] of cheeks) {
        for (let k = -2; k <= 2; k++) {
          const sx = cx + k * 9.5;
          const [x0, y0] = this._deformHeadPoint(sx + 3.2, cy - 7.0, 0.708, false);
          const [x1, y1] = this._deformHeadPoint(sx - 3.2, cy + 7.0, 0.708, false);
          const falloff = 1.0 - Math.abs(k) * 0.2;
          linePos[pi++] = x0; linePos[pi++] = y0; linePos[pi++] = x1; linePos[pi++] = y1;
          const a = lineAlpha * falloff;
          lineCol[ci++] = 0.95; lineCol[ci++] = 0.45; lineCol[ci++] = 0.48; lineCol[ci++] = a;
          lineCol[ci++] = 0.95; lineCol[ci++] = 0.45; lineCol[ci++] = 0.48; lineCol[ci++] = a;
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynPosBuf);
      gl.bufferData(gl.ARRAY_BUFFER, linePos, gl.STREAM_DRAW);
      gl.enableVertexAttribArray(this.colorLoc.pos);
      gl.vertexAttribPointer(this.colorLoc.pos, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynColBuf);
      gl.bufferData(gl.ARRAY_BUFFER, lineCol, gl.STREAM_DRAW);
      gl.enableVertexAttribArray(this.colorLoc.color);
      gl.vertexAttribPointer(this.colorLoc.color, 4, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.LINES, 0, pi / 2);
    }
  }

  _drawWireframeOverlay() {
    const gl = this.gl;
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this._bindColorProgram();
    gl.disableVertexAttribArray(this.colorLoc.color);

    const palette = {
      face_base: [0.35, 0.88, 1.0, 0.48],
      front_hair: [1.0, 0.48, 0.78, 0.48],
      spiral_drill: [0.42, 1.0, 0.72, 0.56],
      cherries: [1.0, 0.42, 0.42, 0.65],
      skirt: [0.48, 0.72, 1.0, 0.50],
      upper_body: [0.82, 0.86, 1.0, 0.42],
      eye_l: [1.0, 0.88, 0.35, 0.65],
      eye_r: [1.0, 0.88, 0.35, 0.65],
      mouth_open: [1.0, 0.52, 0.62, 0.70],
      mouth_closed: [1.0, 0.52, 0.62, 0.70],
      inner_body: [1.0, 0.78, 0.65, 0.42],
      leg_left: [0.62, 0.92, 0.78, 0.46],
      leg_right: [0.62, 0.92, 0.78, 0.46],
    };

    const allItems = [...this.drawables, ...this.extraLayers];
    for (const item of allItems) {
      if (this.hasNb3Head && !item.isExtra && NB3_REPLACED_CUBISM_IDS.has(item.id)) continue;
      if (this.hasNb3Neck && !item.isExtra && item.id === 'ArtMesh32') continue;
      if (this.hasNb3Uniform && !item.isExtra && NB3_REPLACED_UNIFORM_IDS.has(item.id)) continue;
      if (!item.visible) continue;
      if (!item.isExtra) {
        const op = this.cubismModel.drawables.opacities[item.index];
        if (op < 0.02 && item.group !== 'eye_r_lash_low') continue;
      }

      const c = palette[item.group] || [0.65, 0.82, 1.0, 0.38];
      gl.vertexAttrib4f(this.colorLoc.color, c[0], c[1], c[2], c[3]);

      gl.bindBuffer(gl.ARRAY_BUFFER, item.posBuf);
      gl.enableVertexAttribArray(this.colorLoc.pos);
      gl.vertexAttribPointer(this.colorLoc.pos, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, item.wireBuf);
      gl.drawElements(gl.LINES, item.wireCount, gl.UNSIGNED_SHORT, 0);
    }
  }

  _resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  render(dt, { externalFrame = false } = {}) {
    if (!this.cubismModel || this._contextLost) return;
    if (!externalFrame) this.time += dt;
    this._resizeCanvas();
    if (!externalFrame) this._stepPhysics(dt);
    this._updateCubismAndMeshes();

    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.disable(gl.CULL_FACE);

    const renderOrders = this.cubismModel.getRenderOrders();
    const sorted = this._sortedItems || [...this.drawables, ...this.extraLayers].sort(
      (a, b) => this._effectiveRenderOrder(a, renderOrders) - this._effectiveRenderOrder(b, renderOrders)
    );
    const curl = this.extraLayerById?.get('Extra_NB3_SpiralDrill');
    const shirt = this.extraLayerById?.get('Extra_NB3_UpperBody');
    const neck = this.extraLayerById?.get('Extra_NB3_Neck');
    const opacities = this.cubismModel.drawables.opacities;
    // Prevent "4 arms" automatically for legacy vertical sleeves; when NB3 A-pose sleeves are active,
    // bare arms remain visible underneath because their hands naturally protrude from the matching A-pose cuffs!
    const clothedLeftVisible = !this.hasNb3Uniform && (
      (this.drawableById.get('ArtMesh29')?.visible ?? false) ||
      (this.drawableById.get('ArtMesh28')?.visible ?? false)
    );
    const clothedRightVisible = !this.hasNb3Uniform && (
      (this.drawableById.get('ArtMesh31')?.visible ?? false) ||
      (this.drawableById.get('ArtMesh30')?.visible ?? false)
    );

    for (const item of sorted) {
      if (this.hasNb3Head && !item.isExtra && NB3_REPLACED_CUBISM_IDS.has(item.id)) continue;
      if (this.hasNb3Neck && !item.isExtra && item.id === 'ArtMesh32') continue;
      if (this.hasNb3Uniform && !item.isExtra && NB3_REPLACED_UNIFORM_IDS.has(item.id)) continue;
      if (item.group === 'bare_arm_left' && clothedLeftVisible) continue;
      if (item.group === 'bare_arm_right' && clothedRightVisible) continue;
      let op = item.isExtra ? 1.0 : opacities[item.index];
      // Symmetry polish: ArtMesh18 (右眼下睫毛) was left at 0.0 opacity in Editor, while ArtMesh12 (左眼下睫毛)
      // smoothly tracks ParamEyeLOpen. Mirror ParamEyeROpen onto ArtMesh18 so both eyes match cleanly!
      if (item.group === 'eye_r_lash_low' && op <= 0.001) {
        op = clamp(this.params.rightEyeOpen, 0, 1);
      }
      // Clean open <-> hand-drawn closed-eye handoff (zero double lashes or open-eye ghosting!)
      if (item.id === 'ArtMesh14' || item.id === 'ArtMesh15' || item.id === 'Extra_NB3_IrisL' || item.id === 'Extra_NB3_ScleraL') {
        op *= smoothstep(.036, .105, this.params.leftEyeOpen);
      } else if (item.id === 'ArtMesh20' || item.id === 'ArtMesh21' || item.id === 'Extra_NB3_IrisR' || item.id === 'Extra_NB3_ScleraR') {
        op *= smoothstep(.036, .105, this.params.rightEyeOpen);
      } else if (item.id === 'Extra_NB3_LashLowerL') {
        op *= smoothstep(.19, .37, this.params.leftEyeOpen);
      } else if (item.id === 'Extra_NB3_LashLowerR') {
        op *= smoothstep(.19, .37, this.params.rightEyeOpen);
      } else if (this.hasNb3ClosedEyes && item.id === 'Extra_NB3_LashL') {
        op *= smoothstep(.055, .115, this.params.leftEyeOpen);
      } else if (this.hasNb3ClosedEyes && item.id === 'Extra_NB3_LashR') {
        op *= smoothstep(.055, .115, this.params.rightEyeOpen);
      } else if (item.id === 'Extra_NB3_ClosedEyeL') {
        op *= 1.0 - smoothstep(.065, .125, this.params.leftEyeOpen);
      } else if (item.id === 'Extra_NB3_ClosedEyeR') {
        op *= 1.0 - smoothstep(.065, .125, this.params.rightEyeOpen);
      }
      // Seamless continuous mouth opening using 100% native 3-layer Cubism rigging (ArtMesh7/8/9) + 2K HD textures
      if (item.id === 'Extra_NB3_MouthClosed') {
        op *= 1.0 - smoothstep(0.04, 0.14, this.params.mouthOpen);
      } else if (this.hasNb3Head && item.group === 'mouth_open') {
        op = this.params.mouthOpen > 0.03 ? Math.max(op, smoothstep(0.03, 0.14, this.params.mouthOpen)) : 0.0;
      } else if (item.group === 'mouth_closed') {
        op = clamp(op * 1.9, 0, 1);
      }

      if (item === neck) {
        if (curl) this._renderDrawable(curl, 1, 2);
        if (shirt) this._renderDrawable(shirt, 1, 6);
      }
      const pass = !neck ? 0 : item === curl ? 3 : item === shirt ? 4 : 0;
      if(item.id==='Extra_NB3_MouthClosed' && item.visible && this.params.lipInk>.001){
        expressionLips(this,op*this.params.lipInk);
        op*=1-this.params.lipInk;
      }
      this._renderDrawable(item, op, pass);
      if (item.group === 'neck' && !this.hasNb3Neck) {
        this._drawDynamicNeckShadow();
      }
      // Layer soft 3D cheek blush + directional turn shading directly onto face skin (behind eyes, nose, mouth, bangs!)
      if (item.group === 'face_base') {
        this._drawFaceTurnShading();
        this._drawCheekBlush();
        faceEffects(this,"skin");
      }
      if(item.id==='Extra_NB3_ClosedEyeL') faceEffects(this,'eyes');
      // Anime "brows through hair": softly composite brows over front bangs so emotions stay expressive!
      if (item.group === 'front_hair') {
        if (this.hasNb3Head) {
          for (const browId of ['Extra_NB3_BrowL', 'Extra_NB3_BrowR']) {
            const browItem = this.extraLayerById.get(browId);
            if (browItem && browItem.visible) this._renderDrawable(browItem, 0.34 + .21*Math.max(this.params.worry, Math.abs(this.params.browBias),this.params.browEmotion));
          }
        } else {
          for (const browId of ['ArtMesh4', 'ArtMesh5']) {
            const browItem = this.drawableById.get(browId);
            if (browItem && browItem.visible) {
              const browOp = opacities[browItem.index];
              if (browOp > 0.02) this._renderDrawable(browItem, browOp * 0.34);
            }
          }
        }
      }
    }

    faceEffects(this,'overlay');
    if (this.showMesh) {
      this._drawWireframeOverlay();
    }
  }
}
