import * as THREE from './vendor/three.module.min.js';
import { createEngineExperience, createFlightExperience, createNozzleExperience, createRocketExperience, createSatelliteExperience, createTrackingExperience } from './experiences.js';
import { createEngineAssembly, engineFinishes } from './engine-model.js';
import { createNozzleAssembly, nozzleFinishes } from './nozzle-model.js';
import { createRocketAssembly } from './rocket-model.js';
import { createSatelliteAssembly } from './satellite-model.js';

const fallbackMessage = 'Concept illustration · Interactive 3D is unavailable on this device.';
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function addMesh(parent, geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
}

function lathe(parent, profile, material, segments = 96) {
    return addMesh(parent, new THREE.LatheGeometry(
        profile.map(([radius, elevation]) => new THREE.Vector2(radius, elevation)), segments
    ), material);
}

function ring(parent, radius, width, elevation, material) {
    const band = addMesh(parent, new THREE.TorusGeometry(radius, width, 9, 96), material, 0, elevation);
    band.rotation.x = Math.PI / 2;
    return band;
}

function decal(parent, text, x, y, z, width, color) {
    const textureCanvas = document.createElement('canvas');
    textureCanvas.width = 512;
    textureCanvas.height = 128;
    const context = textureCanvas.getContext('2d');
    context.fillStyle = color;
    context.font = '700 71px Arial';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, 256, 67);
    const map = new THREE.CanvasTexture(textureCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    addMesh(parent, new THREE.PlaneGeometry(width, width / 4),
        new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), x, y, z);
}

function kaptonFoilBump() {
    const size = 128;
    const data = new Uint8Array(size * size);
    let seed = 93;
    for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            const wave = Math.sin(x * .27 + Math.cos(y * .22) * 2.1) * 34
                + Math.cos(y * .31 - Math.sin(x * .19) * 1.9) * 30;
            const crinkle = ((seed >>> 24) - 128) * .22;
            data[y * size + x] = THREE.MathUtils.clamp(Math.round(128 + wave + crinkle), 0, 255);
        }
    }
    const texture = new THREE.DataTexture(data, size, size, THREE.RedFormat);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
}

function solarCellTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#173869';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#6db6ff55';
    ctx.lineWidth = 3;
    for (let i = 32; i < 256; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 256);
        ctx.stroke();
    }
    ctx.strokeStyle = '#9cd0ff88';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(256, i);
        ctx.stroke();
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
}

function starfield(count, spread, depth) {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    let seed = 1337;
    const nextRand = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    const palette = [new THREE.Color('#eef7ef'), new THREE.Color('#d3fa56'), new THREE.Color('#a6d8ff')];
    for (let i = 0; i < count; i += 1) {
        positions[i * 3] = (nextRand() - 0.5) * spread;
        positions[i * 3 + 1] = (nextRand() - 0.5) * spread * 0.72;
        positions[i * 3 + 2] = -2 - nextRand() * depth;
        const c = palette[i % 9 === 0 ? 1 : i % 4 === 0 ? 2 : 0];
        const dim = 0.45 + nextRand() * 0.55;
        colors[i * 3] = c.r * dim;
        colors[i * 3 + 1] = c.g * dim;
        colors[i * 3 + 2] = c.b * dim;
    }
    const sprite = document.createElement('canvas');
    sprite.width = 32;
    sprite.height = 32;
    const ctx = sprite.getContext('2d');
    const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(220,255,230,0.65)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return new THREE.Points(geometry, new THREE.PointsMaterial({
        size: 0.14,
        map: new THREE.CanvasTexture(sprite),
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    }));
}

function rocketConcept(material) {
    return createRocketAssembly(material, false);
}

function satelliteConcept(material) {
    return createSatelliteAssembly(material, false);
}

function reflectionStudio(renderer) {
    const studio = new THREE.Scene();
    studio.background = new THREE.Color('#444f48');
    const panels = [
        [[-5, 4, 4], 6, 7, '#e9fff1', 3.1],
        [[3, 3, -5], 2.2, 6, '#bcfa51', 3.0],
        [[5, 1, 2], 1.5, 6, '#cadbfa', 2.0],
        [[1, -3, 3], 6, 2, '#709484', 1.4],
    ];
    for (const [position, width, height, color, intensity] of panels) {
        const panel = addMesh(studio, new THREE.PlaneGeometry(width, height),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) }), ...position);
        panel.lookAt(0, 0, 0);
    }
    const generator = new THREE.PMREMGenerator(renderer);
    const renderTarget = generator.fromScene(studio, .032);
    studio.traverse((item) => {
        item.geometry?.dispose();
        item.material?.dispose();
    });
    generator.dispose();
    return renderTarget;
}

function initialize(viewer) {
    const modelType = viewer.dataset.viewer;
    const engine = modelType === 'engine';
    const nozzle = modelType === 'nozzle';
    const satellite = modelType === 'satellite';
    const tracking = modelType === 'tracking';
    const hero = viewer.closest('.home-hero');
    const flightTrack = viewer.closest('[data-flight]');
    const stage = viewer.querySelector('[data-stage]');
    const controls = viewer.querySelector('[data-controls]');
    const help = viewer.querySelector('[data-help]');
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, hero || flightTrack ? 1.35 : 1.7));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.localClippingEnabled = nozzle;

    const scene = new THREE.Scene();
    let envTarget = reflectionStudio(renderer);
    scene.environment = envTarget.texture;
    const camera = new THREE.PerspectiveCamera(35, 1, .1, 260);
    const target = new THREE.Vector3(0, tracking ? .20 : engine ? -.21 : nozzle ? -.10 : satellite ? .10 : -.03, 0);
    const targetGoal = { x: 0, y: target.y, z: 0 };

    const metal = (color, roughness, metalness) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const foilBump = satellite ? kaptonFoilBump() : null;
    const solarMap = satellite ? solarCellTexture() : null;
    const materials = {
        steel: metal('#91a498', .27, .92),
        dark: metal('#273231', .35, .78),
        bright: metal('#bcc9b8', .24, .85),
        shadow: metal('#0d1814', .6, .48),
        accent: new THREE.MeshStandardMaterial({ color: '#d3fa56', emissive: '#6e8920', emissiveIntensity: .26, metalness: .36, roughness: .32 }),
        ceramic: metal('#e4eae3', .32, .40),
        foil: new THREE.MeshStandardMaterial({
            color: '#c9933b', roughness: .34, metalness: .82,
            bumpMap: foilBump, bumpScale: .028,
        }),
        solar: new THREE.MeshStandardMaterial({
            color: '#6ca0e6', map: solarMap, roughness: .22, metalness: .72,
        }),
    };
    const nozzleClip = nozzle ? new THREE.Plane(new THREE.Vector3(0, -1, 0), 4) : null;
    const finishes = engine ? engineFinishes() : nozzle ? nozzleFinishes([nozzleClip]) : null;
    const model = tracking
        ? null
        : engine
            ? createEngineAssembly(finishes)
            : nozzle
                ? createNozzleAssembly(finishes, false)
                : { rocket: rocketConcept, satellite: satelliteConcept }[modelType](materials);
    if (model) scene.add(model);

    // 3D Starfield depth layer
    const stars = starfield(tracking ? 420 : hero || flightTrack ? 260 : 150, tracking ? 95 : hero || flightTrack ? 22 : 18, tracking ? 45 : 18);
    scene.add(stars);

    if (hero || flightTrack || tracking) {
        if (model) model.rotation.order = 'ZYX';
    } else {
        const floorHeight = { engine: -2.56, nozzle: -1.86, rocket: -2.65, satellite: -1.43 }[modelType];
        const floorMaterial = new THREE.MeshBasicMaterial({ color: '#88b96a', transparent: true, opacity: engine || nozzle ? .18 : .32 });
        for (const radius of [1.76, 2.05, 2.4]) ring(scene, radius, .009, floorHeight, floorMaterial);
        const grid = new THREE.GridHelper(8, 28, '#45664a', '#45664a');
        grid.material.transparent = true;
        grid.material.opacity = engine || nozzle ? .125 : .22;
        grid.position.y = floorHeight - .012;
        scene.add(grid);
    }

    scene.add(new THREE.HemisphereLight('#e4f5ec', '#394a36', 1.12));
    const key = new THREE.DirectionalLight('#f2fff8', 2.6);
    key.position.set(-4, 6, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#c9fd59', 1.85);
    rim.position.set(3, 2, -4);
    scene.add(rim);

    const start = { yaw: tracking ? .20 : flightTrack ? .10 : engine ? .28 : nozzle ? .24 : .35, pitch: tracking ? .26 : satellite ? .34 : engine ? .14 : nozzle ? .12 : .03, zoom: 1 };
    const fit = flightTrack ? { distance: 11.4, aspect: .69 } : hero ? { distance: 9.35, aspect: .68 } : satellite
        ? { distance: 8.9, aspect: 1.05 }
        : tracking ? { distance: 10.6, aspect: .88 }
        : nozzle ? { distance: 7.4, aspect: .92 }
        : { distance: engine ? 8.6 : 11.8, aspect: engine ? .86 : .88 };
    const view = { ...start };
    let focusGoal = null;
    let scrollTarget = 0;
    let scrollProgress = 0;
    let frame = 0;
    let lastTime = 0;
    let idleTime = 0;
    let autoRotate = false;
    let arraysDeployed = true;
    let arrayFoldProgress = 0;
    let visible = true;
    let contextReady = true;
    let pointer;
    const parallaxGoal = { x: 0, y: 0 };
    const parallax = { x: 0, y: 0 };

    const focusPresets = {
        rocket: {
            all: { yaw: start.yaw, pitch: start.pitch, zoom: 1, y: -.03 },
            fairing: { yaw: .22, pitch: .16, zoom: 1.44, y: 1.72 },
            airframe: { yaw: .26, pitch: .10, zoom: 1.24, y: .12 },
            aft: { yaw: .28, pitch: -.06, zoom: 1.38, y: -1.68 },
        },
        engine: {
            all: { yaw: start.yaw, pitch: start.pitch, zoom: 1, y: -.21 },
            gimbal: { yaw: .20, pitch: .16, zoom: 1.65, y: 1.80 },
            turbopumps: { yaw: .12, pitch: .10, zoom: 1.66, y: 1.18 },
            valves: { yaw: .28, pitch: .12, zoom: 1.64, y: 1.10 },
            injector: { yaw: .14, pitch: .12, zoom: 1.72, y: .55 },
            chamber: { yaw: .18, pitch: .06, zoom: 1.65, y: .08 },
            nozzle: { yaw: .22, pitch: -.08, zoom: 1.24, y: -1.35 },
        },
        nozzle: {
            all: { yaw: start.yaw, pitch: start.pitch, zoom: 1, y: -.10 },
            channels: { yaw: .16, pitch: .08, zoom: 1.62, y: -.38 },
            lattice: { yaw: .68, pitch: .14, zoom: 1.48, y: -.52 },
            manifold: { yaw: .24, pitch: -.10, zoom: 1.42, y: -1.35 },
            throat: { yaw: .20, pitch: .14, zoom: 1.66, y: .72 },
        },
        satellite: {
            all: { yaw: start.yaw, pitch: start.pitch, zoom: 1, y: .10 },
            optics: { yaw: -.16, pitch: .02, zoom: 1.56, y: -.22 },
            bus: { yaw: .22, pitch: .16, zoom: 1.52, y: .08 },
            comms: { yaw: .45, pitch: .52, zoom: 1.55, y: .68 },
            thruster: { yaw: .35, pitch: -.36, zoom: 1.58, y: -.62 },
            arrays: { yaw: .88, pitch: .36, zoom: .90, y: .10 },
        },
    }[modelType] ?? null;

    const flight = flightTrack ? createFlightExperience(flightTrack, viewer, model, motion, requestRender) : null;
    const trackingExp = tracking ? createTrackingExperience(viewer, scene, view, target, targetGoal, motion, requestRender) : null;
    const satelliteAnatomy = satellite
        ? createSatelliteExperience(viewer, model, createSatelliteAssembly(materials, true), scene, motion, (modeChanged) => {
            if (modeChanged) {
                Object.assign(view, start);
                setAutoRotate(false);
            }
            requestRender();
        })
        : null;
    const rocketAnatomy = !hero && !flightTrack && modelType === 'rocket'
        ? createRocketExperience(viewer, model, createRocketAssembly(materials, true), scene, motion, (modeChanged) => {
            if (modeChanged) {
                Object.assign(view, start);
                setAutoRotate(false);
            }
            requestRender();
        })
        : null;
    const nozzleExp = nozzle
        ? createNozzleExperience(viewer, model, createNozzleAssembly(finishes, true), scene, nozzleClip, motion, (modeChanged) => {
            if (modeChanged) {
                Object.assign(view, start);
                setAutoRotate(false);
            }
            requestRender();
        })
        : null;
    const engineCycle = engine
        ? createEngineExperience(viewer, model, createEngineAssembly(finishes, true), scene, motion, (modeChanged) => {
            if (modeChanged) {
                Object.assign(view, start);
                setAutoRotate(false);
            }
            requestRender();
        })
        : null;
    const rotateButton = controls.querySelector('[data-action="rotate"]');
    const wireButton = controls.querySelector('[data-action="wireframe"]');
    const arraysButton = controls.querySelector('[data-action="arrays"]');
    const focusBar = viewer.querySelector('[data-focus-controls]');
    const focusButtons = focusBar ? Array.from(focusBar.querySelectorAll('[data-focus-target]')) : [];
    const canvas = renderer.domElement;
    if (flight) {
        canvas.setAttribute('aria-hidden', 'true');
    } else {
        canvas.setAttribute('aria-label', 'Interactive concept model: ' + viewer.dataset.modelName);
        if (help?.id) canvas.setAttribute('aria-describedby', help.id);
        canvas.tabIndex = 0;
    }

    function setFocusPreset(presetKey) {
        if (!focusPresets || !Object.hasOwn(focusPresets, presetKey)) return;
        focusGoal = { ...focusPresets[presetKey] };
        targetGoal.y = focusGoal.y;
        setAutoRotate(false);
        focusButtons.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.focusTarget === presetKey)));
        requestRender();
    }

    function setAutoRotate(enabled) {
        autoRotate = enabled;
        if (enabled) focusGoal = null;
        rotateButton?.setAttribute('aria-pressed', String(enabled));
        lastTime = 0;
        requestRender();
    }

    function setWireframe(enabled) {
        for (const material of Object.values(finishes ?? materials)) material.wireframe = enabled;
        if (trackingExp?.materials) {
            for (const material of trackingExp.materials) material.wireframe = enabled;
        }
        wireButton?.setAttribute('aria-pressed', String(enabled));
        requestRender();
    }

    function updateScrollTarget() {
        const bounds = hero.getBoundingClientRect();
        const travel = Math.min(bounds.height * .57, innerHeight * .52, 360);
        scrollTarget = motion.matches || travel <= 0 ? 0 : THREE.MathUtils.clamp(-bounds.top / travel, 0, 1);
        if (visible && !document.hidden) requestRender();
    }

    function render(time) {
        frame = 0;
        if (!contextReady) return;
        const active = visible && !document.hidden;
        const gap = (time - lastTime) / 1000;
        const elapsed = lastTime && gap <= .08 ? gap : 1 / 60;
        if (active && !motion.matches) idleTime += elapsed;
        if (autoRotate && active && lastTime) view.yaw += elapsed * .48;

        let focusing = false;
        if (focusGoal) {
            if (motion.matches) {
                view.yaw = focusGoal.yaw;
                view.pitch = focusGoal.pitch;
                view.zoom = focusGoal.zoom;
                target.y = targetGoal.y;
                focusGoal = null;
            } else {
                view.yaw = THREE.MathUtils.damp(view.yaw, focusGoal.yaw, 9, elapsed);
                view.pitch = THREE.MathUtils.damp(view.pitch, focusGoal.pitch, 9, elapsed);
                view.zoom = THREE.MathUtils.damp(view.zoom, focusGoal.zoom, 9, elapsed);
                target.y = THREE.MathUtils.damp(target.y, targetGoal.y, 9, elapsed);
                const diff = Math.abs(view.yaw - focusGoal.yaw) + Math.abs(view.pitch - focusGoal.pitch)
                    + Math.abs(view.zoom - focusGoal.zoom) + Math.abs(target.y - targetGoal.y);
                if (diff < .002) {
                    focusGoal = null;
                } else {
                    focusing = true;
                }
            }
        }

        if (hero) {
            const settled = Math.abs(scrollProgress - scrollTarget) < .001;
            scrollProgress = settled || motion.matches
                ? scrollTarget
                : THREE.MathUtils.damp(scrollProgress, scrollTarget, 13, elapsed);
            parallax.x = THREE.MathUtils.damp(parallax.x, parallaxGoal.x, 6, elapsed);
            parallax.y = THREE.MathUtils.damp(parallax.y, parallaxGoal.y, 6, elapsed);
            const hoverOffset = motion.matches ? 0 : Math.sin(idleTime * 1.4) * .04;
            model.position.y = .53 * scrollProgress + hoverOffset;
            model.rotation.y = -2.5 * scrollProgress + parallax.x * .22;
            model.rotation.z = -.15 - .34 * scrollProgress + parallax.y * .06;
            const scale = 1 - .08 * scrollProgress;
            model.scale.set(.74 * scale, scale, .74 * scale);
            stars.position.x = -parallax.x * .45;
            stars.position.y = -parallax.y * .32 + scrollProgress * .35;
        }

        let satelliteMoving = false;
        if (satellite && model.userData.wings) {
            const foldTarget = arraysDeployed ? 0 : 1;
            if (Math.abs(arrayFoldProgress - foldTarget) > .001) {
                arrayFoldProgress = motion.matches
                    ? foldTarget
                    : THREE.MathUtils.damp(arrayFoldProgress, foldTarget, 8, elapsed);
                satelliteMoving = true;
            } else {
                arrayFoldProgress = foldTarget;
            }
            for (const craft of [model, satelliteAnatomy?.cutawayModel].filter(Boolean)) {
                for (const wing of craft.userData.wings) {
                    wing.wingRoot.rotation.y = wing.side * arrayFoldProgress * -1.42;
                    wing.segments.forEach((seg, idx) => {
                        if (idx > 0) seg.pivot.rotation.y = seg.side * arrayFoldProgress * (idx === 1 ? 2.85 : -2.85);
                    });
                }
                if (!motion.matches && active) {
                    craft.position.y = Math.sin(idleTime * 1.15) * .045;
                    if (craft.userData.dish) craft.userData.dish.rotation.z = Math.sin(idleTime * .75) * .09;
                    satelliteMoving = true;
                }
            }
        }

        if (!motion.matches && active && !hero) {
            stars.rotation.y = idleTime * .018;
        }

        const flightMoving = flight?.update(elapsed, active);
        const rocketMoving = rocketAnatomy?.update(elapsed);
        const satExpMoving = satelliteAnatomy?.update(elapsed, active);
        const nozzleMoving = nozzleExp?.update(elapsed, active);
        const engineMoving = engineCycle?.update(elapsed, active);
        const trackingMoving = trackingExp?.update(elapsed, active);
        lastTime = time;
        const distance = fit.distance * (trackingExp?.getDistanceScale() ?? 1) * Math.max(1, fit.aspect / camera.aspect) / view.zoom;
        const horizontal = Math.cos(view.pitch) * distance;
        camera.position.set(
            target.x + Math.sin(view.yaw) * horizontal,
            target.y + Math.sin(view.pitch) * distance,
            target.z + Math.cos(view.yaw) * horizontal
        );
        camera.lookAt(target);
        renderer.render(scene, camera);

        const parallaxMoving = hero && (Math.abs(parallax.x - parallaxGoal.x) > .001 || Math.abs(parallax.y - parallaxGoal.y) > .001);
        const keepHeroAlive = hero && active && !motion.matches;
        if (active && (autoRotate || scrollProgress !== scrollTarget || flightMoving || rocketMoving || satExpMoving || nozzleMoving || engineMoving || trackingMoving || focusing || satelliteMoving || parallaxMoving || keepHeroAlive)) {
            requestRender();
        }
    }

    function requestRender() {
        if (!frame && contextReady) frame = requestAnimationFrame(render);
    }

    function resize() {
        const { width, height } = stage.getBoundingClientRect();
        if (!width || !height) return;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
        if (hero) updateScrollTarget();
        flight?.measure();
        requestRender();
    }

    function changeZoom(amount) {
        focusGoal = null;
        view.zoom = THREE.MathUtils.clamp(view.zoom * amount, .62, 1.75);
        requestRender();
    }

    function orbit(horizontal, vertical) {
        focusGoal = null;
        view.yaw += horizontal;
        view.pitch = THREE.MathUtils.clamp(view.pitch + vertical, -.64, .78);
        requestRender();
    }

    const keyActions = {
        ArrowLeft: () => orbit(-.14, 0),
        ArrowRight: () => orbit(.14, 0),
        ArrowUp: () => orbit(0, .10),
        ArrowDown: () => orbit(0, -.10),
        '+': () => changeZoom(1.16),
        '=': () => changeZoom(1.16),
        '-': () => changeZoom(1 / 1.16),
    };

    canvas.addEventListener('keydown', (event) => {
        const move = Object.hasOwn(keyActions, event.key) ? keyActions[event.key] : null;
        if (!move) return;
        event.preventDefault();
        setAutoRotate(false);
        move();
    });

    canvas.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 || pointer) return;
        pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        setAutoRotate(false);
    });
    canvas.addEventListener('pointermove', (event) => {
        if (pointer?.id !== event.pointerId) return;
        orbit((pointer.x - event.clientX) * .009, (event.clientY - pointer.y) * .008);
        pointer.x = event.clientX;
        pointer.y = event.clientY;
    });
    canvas.addEventListener('lostpointercapture', (event) => {
        if (pointer?.id === event.pointerId) pointer = null;
    });

    if (hero) {
        hero.addEventListener('pointermove', (event) => {
            if (event.pointerType === 'touch' || motion.matches) return;
            const rect = hero.getBoundingClientRect();
            parallaxGoal.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
            parallaxGoal.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
            requestRender();
        }, { passive: true });
        hero.addEventListener('pointerleave', () => {
            parallaxGoal.x = 0;
            parallaxGoal.y = 0;
            requestRender();
        });
    }

    rotateButton?.addEventListener('click', () => setAutoRotate(!autoRotate));
    wireButton?.addEventListener('click', () => setWireframe(wireButton.getAttribute('aria-pressed') !== 'true'));
    arraysButton?.addEventListener('click', () => {
        arraysDeployed = !arraysDeployed;
        arraysButton.setAttribute('aria-pressed', String(arraysDeployed));
        arraysButton.textContent = arraysDeployed ? 'Fold arrays' : 'Deploy arrays';
        requestRender();
    });
    focusButtons.forEach((btn) => btn.addEventListener('click', () => setFocusPreset(btn.dataset.focusTarget)));
    controls.querySelector('[data-action="zoom-in"]')?.addEventListener('click', () => changeZoom(1.19));
    controls.querySelector('[data-action="zoom-out"]')?.addEventListener('click', () => changeZoom(1 / 1.19));
    controls.querySelector('[data-action="orbit-left"]')?.addEventListener('click', () => orbit(-.42, 0));
    controls.querySelector('[data-action="orbit-right"]')?.addEventListener('click', () => orbit(.42, 0));
    controls.querySelector('[data-action="reset"]')?.addEventListener('click', () => {
        if (focusPresets) {
            setFocusPreset('all');
        } else {
            Object.assign(view, start);
        }
        setAutoRotate(false);
        setWireframe(false);
        rocketAnatomy?.reset();
        satelliteAnatomy?.reset();
        nozzleExp?.reset();
        trackingExp?.reset();
        if (arraysButton && !arraysDeployed) {
            arraysDeployed = true;
            arraysButton.setAttribute('aria-pressed', 'true');
            arraysButton.textContent = 'Fold arrays';
        }
    });
    motion.addEventListener('change', (event) => {
        if (event.matches) setAutoRotate(false);
        if (hero) updateScrollTarget();
        flight?.measure();
        requestRender();
    });

    function setReady(ready) {
        contextReady = ready;
        canvas.hidden = !ready;
        controls.hidden = !ready;
        if (focusBar) focusBar.hidden = !ready;
        viewer.classList.toggle('is-ready', ready);
        rocketAnatomy?.setReady(ready);
        satelliteAnatomy?.setReady(ready);
        nozzleExp?.setReady(ready);
        engineCycle?.setReady(ready);
        trackingExp?.setReady(ready);
        if (flight) {
            flight.setReady(ready);
        } else if (hero) {
            hero.classList.toggle('has-3d', ready);
            if (matchMedia('(pointer: coarse)').matches) help.textContent = 'Swipe sideways to rotate.';
        } else {
            help.textContent = ready
                ? 'Drag to rotate · Use + and − to zoom'
                : fallbackMessage;
        }
    }

    canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        setReady(false);
    });
    canvas.addEventListener('webglcontextrestored', () => {
        envTarget?.dispose();
        envTarget = reflectionStudio(renderer);
        scene.environment = envTarget.texture;
        setReady(true);
        resize();
    });
    stage.append(canvas);
    if (hero) {
        updateScrollTarget();
        scrollProgress = scrollTarget;
        window.addEventListener('scroll', updateScrollTarget, { passive: true });
    }
    new ResizeObserver(resize).observe(stage);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        lastTime = 0;
        if (visible) requestRender();
    }).observe(viewer);
    document.addEventListener('visibilitychange', () => {
        lastTime = 0;
        if (!document.hidden) requestRender();
    });
    setReady(true);
    resize();
}

function startViewer(viewer) {
    try {
        initialize(viewer);
    } catch {
        viewer.querySelector('[data-help]').textContent = fallbackMessage;
    }
}

for (const viewer of document.querySelectorAll('[data-viewer]')) {
    if (viewer.closest('[data-flight]') || viewer.closest('.home-page section')) {
        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            observer.disconnect();
            startViewer(viewer);
        }, { rootMargin: '360px 0px' });
        observer.observe(viewer);
    } else {
        startViewer(viewer);
    }
}
