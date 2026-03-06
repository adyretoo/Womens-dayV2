console.clear();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000,
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
});
renderer.setClearColor(0x000000, 0);
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

camera.position.z = 1;

const controls = new THREE.TrackballControls(camera, renderer.domElement);
controls.noPan = true;
controls.maxDistance = 3;
controls.minDistance = 0.7;

const group = new THREE.Group();
scene.add(group);

// --- Build parametric heart ---
let tulip = null;
let sampler = null;
let originTulip = null;

// Heart surface parametric function
// u: 0..PI, v: 0..2*PI
function heartX(u, v) {
  return Math.sin(u) * (15 * Math.sin(v) - 4 * Math.sin(3 * v));
}
function heartY(u, v) {
  return 8 * Math.cos(u);
}
function heartZ(u, v) {
  return (
    Math.sin(u) *
    (15 * Math.cos(v) -
      5 * Math.cos(2 * v) -
      2 * Math.cos(3 * v) -
      Math.cos(4 * v))
  );
}

var heartVerts = [];
var uSteps = 60;
var vSteps = 60;
var heartScale = 0.02;

for (var i = 0; i < uSteps; i++) {
  for (var j = 0; j < vSteps; j++) {
    var u0 = (i / uSteps) * Math.PI;
    var u1 = ((i + 1) / uSteps) * Math.PI;
    var v0 = (j / vSteps) * 2 * Math.PI;
    var v1 = ((j + 1) / vSteps) * 2 * Math.PI;

    // Triangle 1
    heartVerts.push(
      heartX(u0, v0) * heartScale,
      heartZ(u0, v0) * heartScale,
      heartY(u0, v0) * heartScale,
      heartX(u1, v0) * heartScale,
      heartZ(u1, v0) * heartScale,
      heartY(u1, v0) * heartScale,
      heartX(u0, v1) * heartScale,
      heartZ(u0, v1) * heartScale,
      heartY(u0, v1) * heartScale,
    );
    // Triangle 2
    heartVerts.push(
      heartX(u1, v0) * heartScale,
      heartZ(u1, v0) * heartScale,
      heartY(u1, v0) * heartScale,
      heartX(u1, v1) * heartScale,
      heartZ(u1, v1) * heartScale,
      heartY(u1, v1) * heartScale,
      heartX(u0, v1) * heartScale,
      heartZ(u0, v1) * heartScale,
      heartY(u0, v1) * heartScale,
    );
  }
}

var heartGeometry = new THREE.BufferGeometry();
heartGeometry.setAttribute(
  "position",
  new THREE.Float32BufferAttribute(heartVerts, 3),
);
heartGeometry.computeVertexNormals();

// Center the geometry
var bbox = new THREE.Box3();
bbox.setFromBufferAttribute(heartGeometry.attributes.position);
var center = new THREE.Vector3();
bbox.getCenter(center);
heartGeometry.translate(-center.x, -center.y, -center.z);

tulip = new THREE.Mesh(
  heartGeometry,
  new THREE.MeshBasicMaterial({ color: 0xff2255 }),
);

group.add(tulip);

originTulip = Array.from(tulip.geometry.attributes.position.array);
sampler = new THREE.MeshSurfaceSampler(tulip).build();

// --- Grass spikes (particles on surface) ---
var positions = [];
var grassGeometry = new THREE.BufferGeometry();
var grassMaterial = new THREE.LineBasicMaterial({ color: 0xffffff });
var lines = new THREE.LineSegments(grassGeometry, grassMaterial);
group.add(lines);

var simplex = new SimplexNoise();
var samplePos = new THREE.Vector3();

function Grass() {
  sampler.sample(samplePos);
  this.pos = samplePos.clone();
  this.scale = Math.random() * 0.01 + 0.001;
  this.one = null;
  this.two = null;
}
Grass.prototype.update = function (a) {
  var noise =
    simplex.noise4D(
      this.pos.x * 1.5,
      this.pos.y * 1.5,
      this.pos.z * 1.5,
      a * 0.0005,
    ) + 1;
  this.one = this.pos.clone().multiplyScalar(1.01 + noise * 0.15 * beat.a);
  this.two = this.one.clone().add(this.one.clone().setLength(this.scale));
};

var spikes = [];
function init() {
  positions = [];
  for (var i = 0; i < 20000; i++) {
    var g = new Grass();
    spikes.push(g);
  }
}

var beat = { a: 0 };
gsap
  .timeline({
    repeat: -1,
    repeatDelay: 0.3,
  })
  .to(beat, {
    a: 1.2,
    duration: 0.6,
    ease: "power2.in",
  })
  .to(beat, {
    a: 0.0,
    duration: 0.6,
    ease: "power3.out",
  });
gsap.to(group.rotation, {
  y: Math.PI * 2,
  duration: 12,
  ease: "none",
  repeat: -1,
});

function render(a) {
  positions = [];
  for (var j = 0; j < spikes.length; j++) {
    spikes[j].update(a);
    positions.push(spikes[j].one.x, spikes[j].one.y, spikes[j].one.z);
    positions.push(spikes[j].two.x, spikes[j].two.y, spikes[j].two.z);
  }
  grassGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array(positions), 3),
  );

  var vs = tulip.geometry.attributes.position.array;
  for (var i = 0; i < vs.length; i += 3) {
    var v = new THREE.Vector3(
      originTulip[i],
      originTulip[i + 1],
      originTulip[i + 2],
    );
    var noise =
      simplex.noise4D(
        originTulip[i] * 1.5,
        originTulip[i + 1] * 1.5,
        originTulip[i + 2] * 1.5,
        a * 0.0005,
      ) + 1;
    v.multiplyScalar(1 + noise * 0.15 * beat.a);
    vs[i] = v.x;
    vs[i + 1] = v.y;
    vs[i + 2] = v.z;
  }
  tulip.geometry.attributes.position.needsUpdate = true;

  controls.update();
  renderer.render(scene, camera);
}

// Start everything
init();
renderer.setAnimationLoop(render);

window.addEventListener("resize", onWindowResize, false);
function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
