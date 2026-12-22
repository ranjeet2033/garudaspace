import * as THREE from './vendor/three.module.min.js';

const clamp = THREE.MathUtils.clamp;

function glowingPlume(length, width) {
    const group = new THREE.Group();
    const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { time: { value: 0 }, strength: { value: 1 } },
        vertexShader: `
            varying vec2 coords;
            void main() {
                coords = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            varying vec2 coords;
            uniform float time;
            uniform float strength;
            void main() {
                float axial = 1.0 - coords.y;
                float flicker = 0.91 + 0.09 * sin(time * 26.0 + axial * 38.0);
                float width = (0.22 + axial * 0.34) * flicker;
                float radial = abs(coords.x - 0.5) / width;
                float halo = exp(-radial * radial * 3.1);
                float core = exp(-radial * radial * 18.0);
                float shockWave = pow(max(0.0, sin(axial * 30.0 - time * 10.0)), 6.0) * (1.0 - smoothstep(0.15, 0.85, axial));
                float diamonds = exp(-radial * radial * 24.0) * shockWave * 0.85;
                float fade = (1.0 - smoothstep(0.20, 1.0, axial)) * flicker;
                vec3 hotCore = mix(vec3(1.0, 0.96, 0.78), vec3(0.76, 0.92, 1.0), diamonds * 0.7);
                vec3 color = mix(vec3(1.0, 0.31, 0.04), hotCore, clamp(core + diamonds, 0.0, 1.0));
                gl_FragColor = vec4(color, (halo + diamonds * 0.45) * fade * strength * 0.92);
            }
        `,
    });
    const geometry = new THREE.PlaneGeometry(width, length);
    for (let index = 0; index < 3; index += 1) {
        const sheet = new THREE.Mesh(geometry, material);
        sheet.position.y = -length / 2;
        sheet.rotation.y = index * Math.PI / 3;
        group.add(sheet);
    }
    return { group, material };
}

function controlsFor(root, buttonSelector, copySelector) {
    const buttons = Array.from(root.querySelectorAll(buttonSelector));
    const descriptions = Array.from(root.querySelectorAll(copySelector));
    return {
        buttons,
        show(index) {
            buttons.forEach((button, item) => button.setAttribute('aria-pressed', String(item === index)));
            descriptions.forEach((description, item) => { description.hidden = item !== index; });
        },
        reset() {
            descriptions.forEach((description) => { description.hidden = false; });
        },
    };
}

export function createFlightExperience(track, pin, model, motion, repaint) {
    const chapters = controlsFor(pin, '[data-flight-step]', '[data-flight-copy]');
    const hint = pin.querySelector('[data-help]');
    const telemetryBox = pin.querySelector('[data-flight-telemetry]');
    const altOutput = pin.querySelector('[data-telemetry="alt"]');
    const velOutput = pin.querySelector('[data-telemetry="vel"]');
    const pitchOutput = pin.querySelector('[data-telemetry="pitch"]');
    const plume = glowingPlume(2.15, 1.38);
    plume.group.position.y = -2.47;
    const plumeLight = new THREE.PointLight('#ff8b3d', 2.4, 6);
    plumeLight.position.set(0, -0.35, 0.35);
    plume.group.add(plumeLight);
    model.add(plume.group);
    model.rotation.order = 'ZYX';

    const particleCount = 72;
    const positions = new Float32Array(particleCount * 3);
    const particleGeometry = new THREE.BufferGeometry();
    const positionBuffer = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
    particleGeometry.setAttribute('position', positionBuffer);
    const particles = new THREE.Points(particleGeometry, new THREE.PointsMaterial({
        color: '#ffc378', size: .042, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    particles.frustumCulled = false;
    plume.group.add(particles);

    const frames = [
        { at: 0, x: -.08, y: .72, tilt: .01, yaw: .24, scale: .76, power: .92 },
        { at: .42, x: .08, y: .66, tilt: -.52, yaw: 1.30, scale: .84, power: 1 },
        { at: .72, x: .18, y: .28, tilt: -1.12, yaw: 2.63, scale: .75, power: .54 },
        { at: 1, x: .36, y: .12, tilt: -1.51, yaw: 3.78, scale: .72, power: 0 },
    ];
    const chapterPositions = [0, .46, .96];
    let chapter = -1;
    let target = 0;
    let progress = 0;
    let time = 0;
    let ready = false;
    let lastPaint = -1;
    let range = 0;

    function sync() {
        if (!ready || motion.matches || !range) return;
        const nextTarget = clamp(-track.getBoundingClientRect().top / range, 0, 1);
        if (nextTarget === target) return;
        target = nextTarget;
        repaint();
    }

    function measure() {
        range = Math.max(0, track.offsetHeight - pin.offsetHeight);
        hint.textContent = motion.matches || !range
            ? 'Select a chapter to explore the flight.'
            : 'Scroll to fly or select a chapter.';
        sync();
    }

    chapters.buttons.forEach((button, index) => button.addEventListener('click', () => {
        const destination = chapterPositions[index];
        if (!motion.matches && range > 0) {
            const top = scrollY + track.getBoundingClientRect().top;
            window.scrollTo({ top: top + range * destination, behavior: 'smooth' });
        } else {
            target = destination;
            repaint();
        }
    }));
    window.addEventListener('scroll', sync, { passive: true });

    return {
        measure,
        setReady(value) {
            ready = value;
            track.classList.toggle('has-flight', value);
            if (telemetryBox) telemetryBox.hidden = !value;
            if (value) {
                measure();
                progress = target;
                repaint();
            } else {
                chapters.reset();
                chapter = -1;
            }
        },
        update(elapsed, active) {
            const instant = motion.matches || range === 0;
            progress = instant || Math.abs(target - progress) < .0009
                ? target : THREE.MathUtils.damp(progress, target, 12, elapsed);

            if (progress !== lastPaint) {
                lastPaint = progress;
                track.style.setProperty('--flight-progress', progress.toFixed(4));
                track.style.setProperty('--flight-orbit', THREE.MathUtils.smoothstep(progress, .28, .85).toFixed(4));
                if (altOutput && velOutput && pitchOutput) {
                    const alt = Math.pow(progress, 1.35) * 415;
                    const vel = Math.sin(progress * Math.PI * 0.5) * 7.66;
                    const pitchDeg = Math.round(90 * (1 - THREE.MathUtils.smoothstep(progress, 0.08, 0.92)));
                    altOutput.textContent = alt.toFixed(1) + ' km';
                    velOutput.textContent = vel.toFixed(2) + ' km/s';
                    pitchOutput.textContent = pitchDeg + '°';
                }
            }

            const nextChapter = progress < .22 ? 0 : progress < .70 ? 1 : 2;
            if (nextChapter !== chapter) {
                chapters.show(nextChapter);
                chapter = nextChapter;
            }

            const endIndex = frames.findIndex((pose, index) => index > 0 && pose.at >= progress);
            const before = frames[endIndex - 1];
            const after = frames[endIndex];
            const fraction = THREE.MathUtils.smoothstep(progress, before.at, after.at);
            const interpolate = (key) => THREE.MathUtils.lerp(before[key], after[key], fraction);
            const power = interpolate('power');
            const scale = interpolate('scale');
            model.position.set(interpolate('x'), interpolate('y'), 0);
            model.rotation.set(0, interpolate('yaw'), interpolate('tilt'));
            model.scale.set(scale * .65, scale, scale * .65);
            plume.group.visible = power > .04;
            plume.group.scale.set(1, .60 + power * .44, 1);
            plumeLight.intensity = power * 2.8;
            plume.material.uniforms.strength.value = power;
            if (active && !motion.matches) time += elapsed;
            plume.material.uniforms.time.value = time;

            if (plume.group.visible) {
                for (let index = 0; index < particleCount; index += 1) {
                    const streak = (index * .6180339 + time * 1.65) % 1;
                    const angle = index * 2.399963;
                    const radius = (.07 + streak * .48) * (index % 5 + 2) / 8;
                    positions[index * 3] = Math.cos(angle) * radius;
                    positions[index * 3 + 1] = -.08 - streak * 2.25;
                    positions[index * 3 + 2] = Math.sin(angle) * radius;
                }
                particles.material.opacity = power * .72;
                positionBuffer.needsUpdate = true;
            }
            return !motion.matches && (target !== progress || plume.group.visible);
        },
    };
}

export function createNozzleExperience(viewer, exteriorModel, cutawayModel, scene, clipPlane, motion, repaint) {
    scene.add(cutawayModel);
    const modeControls = viewer.querySelector('[data-nozzle-modes]');
    const cutawayButton = modeControls?.querySelector('[data-nozzle-cutaway]');
    const exteriorButton = modeControls?.querySelector('[data-nozzle-exterior]');
    const printButton = viewer.querySelector('[data-nozzle-print]');
    const partButtons = Array.from(viewer.querySelectorAll('[data-focus-target]'));
    const partNotes = Array.from(viewer.querySelectorAll('[data-nozzle-note]'));

    // Coolant flow paths inside the cutaway printed channels (bottom collector -> throat -> upper manifold)
    const flowPaths = [
        [
            [1.37, -1.50, .18], [1.26, -1.24, .16], [0.95, -.74, .12],
            [0.62, -.16, .08], [0.34, .42, .05], [0.32, .74, .05], [0.54, 1.32, .08],
        ],
        [
            [-1.37, -1.50, .18], [-1.26, -1.24, .16], [-0.95, -.74, .12],
            [-0.62, -.16, .08], [-0.34, .42, .05], [-0.32, .74, .05], [-0.54, 1.32, .08],
        ],
    ];
    const coolantMat = new THREE.MeshBasicMaterial({ color: '#5ce1ff' });
    const coolantGeom = new THREE.SphereGeometry(.024, 10, 8);
    const coolantStreams = flowPaths.map((pts) => {
        const curve = new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v)));
        const beads = Array.from({ length: 7 }, () => {
            const bead = new THREE.Mesh(coolantGeom, coolantMat);
            cutawayModel.add(bead);
            return bead;
        });
        return { curve, beads };
    });

    // LPBF Laser Sintering Build Scan Ring & Laser Beam Spot
    const laserGroup = new THREE.Group();
    const scanRingMat = new THREE.MeshBasicMaterial({
        color: '#5ce8ff', transparent: true, opacity: .88, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const scanRing = new THREE.Mesh(new THREE.TorusGeometry(1, .022, 10, 64), scanRingMat);
    scanRing.rotation.x = Math.PI / 2;
    const laserSpot = new THREE.Mesh(new THREE.SphereGeometry(.055, 12, 10), new THREE.MeshBasicMaterial({
        color: '#d3fa56', transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    const beamGeom = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 2.35, 0), new THREE.Vector3(0, 0, 0)]);
    const laserBeam = new THREE.Line(beamGeom, new THREE.LineBasicMaterial({
        color: '#7bf0ff', transparent: true, opacity: .85, blending: THREE.AdditiveBlending,
    }));
    laserGroup.add(scanRing, laserSpot, laserBeam);
    laserGroup.visible = false;
    scene.add(laserGroup);

    // Approximate nozzle outer radius by height Y for the laser scan ring
    const radiusAtY = (y) => {
        const pts = [
            [-1.62, 1.46], [-1.26, 1.34], [-0.76, 1.02], [-0.18, .69],
            [.40, .47], [.72, .43], [1.24, .63], [1.46, .66],
        ];
        if (y <= pts[0][0]) return pts[0][1];
        for (let i = 1; i < pts.length; i += 1) {
            if (y <= pts[i][0]) {
                const t = (y - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
                return THREE.MathUtils.lerp(pts[i - 1][1], pts[i][1], t);
            }
        }
        return pts[pts.length - 1][1];
    };

    let isCutaway = true;
    let printing = false;
    let printProgress = 1;
    let runTime = 0;

    function showNote(key) {
        partNotes.forEach((note) => {
            note.hidden = note.dataset.nozzleNote !== key;
        });
    }

    function setMode(cutaway) {
        const changed = isCutaway !== cutaway;
        isCutaway = cutaway;
        cutawayModel.visible = cutaway;
        exteriorModel.visible = !cutaway;
        cutawayButton?.setAttribute('aria-pressed', String(cutaway));
        exteriorButton?.setAttribute('aria-pressed', String(!cutaway));
        viewer.dataset.nozzleMode = cutaway ? 'cutaway' : 'exterior';
        repaint(changed);
    }

    function setPrintSim(active) {
        printing = active;
        if (active) {
            printProgress = 0.04;
        } else {
            printProgress = 1;
            clipPlane.constant = 4;
            laserGroup.visible = false;
        }
        if (printButton) {
            printButton.setAttribute('aria-pressed', String(active));
            printButton.textContent = active ? 'Complete print' : 'Laser print sim';
        }
        repaint();
    }

    cutawayButton?.addEventListener('click', () => setMode(true));
    exteriorButton?.addEventListener('click', () => setMode(false));
    printButton?.addEventListener('click', () => setPrintSim(!printing));
    partButtons.forEach((btn) => btn.addEventListener('click', () => {
        if ((btn.dataset.focusTarget === 'channels' || btn.dataset.focusTarget === 'throat') && !isCutaway) {
            setMode(true);
        }
        showNote(btn.dataset.focusTarget);
    }));

    clipPlane.constant = 4;
    setMode(true);
    showNote('all');

    return {
        setReady(value) {
            if (modeControls) modeControls.hidden = !value;
            if (printButton) printButton.hidden = !value;
        },
        reset() {
            setPrintSim(false);
            setMode(true);
            showNote('all');
        },
        update(elapsed, active) {
            if (active && !motion.matches) runTime += elapsed;

            // Animate coolant beads flowing inside printed channels
            for (const stream of coolantStreams) {
                stream.beads.forEach((bead, i) => {
                    bead.visible = isCutaway && !printing;
                    stream.curve.getPointAt((i / stream.beads.length + runTime * .46) % 1, bead.position);
                });
            }

            if (printing && active && !motion.matches) {
                printProgress += elapsed * .16;
                if (printProgress >= 1) {
                    setPrintSim(false);
                    return false;
                }
                const buildY = THREE.MathUtils.lerp(-1.66, 1.56, printProgress);
                clipPlane.constant = buildY;
                const r = radiusAtY(buildY);
                const scanAngle = runTime * 9.5;
                const sx = Math.sin(scanAngle) * r;
                const sz = Math.cos(scanAngle) * r;
                scanRing.position.y = buildY;
                scanRing.scale.set(r, r, 1);
                laserSpot.position.set(sx, buildY, sz);
                beamGeom.setFromPoints([new THREE.Vector3(0, 2.35, 0), new THREE.Vector3(sx, buildY, sz)]);
                laserGroup.visible = true;
                return true;
            }
            return active && isCutaway && !motion.matches;
        },
    };
}

export function createSatelliteExperience(viewer, exteriorModel, cutawayModel, scene, motion, repaint) {
    scene.add(cutawayModel);
    const modeControls = viewer.querySelector('[data-sat-modes]');
    const exteriorButton = modeControls?.querySelector('[data-sat-exterior]');
    const cutawayButton = modeControls?.querySelector('[data-sat-cutaway]');
    const partButtons = Array.from(viewer.querySelectorAll('[data-focus-target]'));

    let isCutaway = false;
    let pulseTime = 0;

    function setMode(cutaway) {
        const changed = isCutaway !== cutaway;
        isCutaway = cutaway;
        cutawayModel.visible = cutaway;
        exteriorModel.visible = !cutaway;
        cutawayButton?.setAttribute('aria-pressed', String(cutaway));
        exteriorButton?.setAttribute('aria-pressed', String(!cutaway));
        viewer.dataset.satMode = cutaway ? 'cutaway' : 'exterior';
        repaint(changed);
    }

    exteriorButton?.addEventListener('click', () => setMode(false));
    cutawayButton?.addEventListener('click', () => setMode(true));
    partButtons.forEach((btn) => btn.addEventListener('click', () => {
        if (btn.dataset.focusTarget === 'bus' && !isCutaway) setMode(true);
    }));

    setMode(false);

    return {
        cutawayModel,
        setReady(value) {
            if (modeControls) modeControls.hidden = !value;
        },
        reset() {
            setMode(false);
        },
        update(elapsed, active) {
            if (active && !motion.matches) pulseTime += elapsed;
            const pulse = 0.85 + 0.15 * Math.sin(pulseTime * 9.0);
            for (const craft of [exteriorModel, cutawayModel]) {
                if (!craft.visible) continue;
                if (craft.userData.ionMaterials) {
                    craft.userData.ionMaterials[0].opacity = 0.82 * pulse;
                    craft.userData.ionMaterials[1].opacity = 0.42 * pulse;
                }
                if (craft.userData.ionCore) {
                    craft.userData.ionCore.scale.set(1, 0.94 + 0.08 * pulse, 1);
                }
                if (active && !motion.matches && craft.userData.wheels) {
                    for (const wheel of craft.userData.wheels) {
                        wheel.rotation.y += elapsed * 8.5;
                    }
                }
            }
            return active && !motion.matches;
        },
    };
}

export function createRocketExperience(viewer, exteriorModel, cutawayModel, scene, motion, repaint) {
    scene.add(cutawayModel);
    const modeControls = viewer.querySelector('[data-rocket-modes]');
    const cutawayButton = modeControls?.querySelector('[data-rocket-cutaway]');
    const exteriorButton = modeControls?.querySelector('[data-rocket-exterior]');
    const explodeButton = viewer.querySelector('[data-rocket-explode]');
    const sectionButtons = Array.from(viewer.querySelectorAll('[data-focus-target]'));
    const sectionNotes = Array.from(viewer.querySelectorAll('[data-rocket-note]'));

    let isCutaway = true;
    let exploded = false;
    let explodeProgress = 0;

    function showSectionNote(key) {
        sectionNotes.forEach((note) => {
            note.hidden = note.dataset.rocketNote !== key;
        });
    }

    function setMode(cutaway) {
        const changed = isCutaway !== cutaway;
        isCutaway = cutaway;
        cutawayModel.visible = cutaway;
        exteriorModel.visible = !cutaway;
        cutawayButton?.setAttribute('aria-pressed', String(cutaway));
        exteriorButton?.setAttribute('aria-pressed', String(!cutaway));
        viewer.dataset.rocketMode = cutaway ? 'cutaway' : 'exterior';
        repaint(changed);
    }

    function applyExplode(amount) {
        const offsets = { fairing: 0.72, airframe: 0.08, aft: -0.52 };
        for (const model of [exteriorModel, cutawayModel]) {
            model.position.y = 0.14 * amount;
            const sections = model.userData.sections;
            if (!sections) continue;
            for (const [key, offset] of Object.entries(offsets)) {
                if (sections[key]) sections[key].position.y = offset * amount;
            }
        }
    }

    cutawayButton?.addEventListener('click', () => setMode(true));
    exteriorButton?.addEventListener('click', () => setMode(false));
    explodeButton?.addEventListener('click', () => {
        exploded = !exploded;
        explodeButton.setAttribute('aria-pressed', String(exploded));
        explodeButton.textContent = exploded ? 'Assemble rocket' : 'Explode sections';
        repaint();
    });
    sectionButtons.forEach((btn) => btn.addEventListener('click', () => showSectionNote(btn.dataset.focusTarget)));

    setMode(true);
    showSectionNote('all');

    return {
        setReady(value) {
            if (modeControls) modeControls.hidden = !value;
            if (explodeButton) explodeButton.hidden = !value;
        },
        reset() {
            exploded = false;
            if (explodeButton) {
                explodeButton.setAttribute('aria-pressed', 'false');
                explodeButton.textContent = 'Explode sections';
            }
            showSectionNote('all');
            repaint();
        },
        update(elapsed) {
            const goal = exploded ? 1 : 0;
            if (Math.abs(explodeProgress - goal) > .001) {
                explodeProgress = motion.matches ? goal : THREE.MathUtils.damp(explodeProgress, goal, 8, elapsed);
                applyExplode(explodeProgress);
                return !motion.matches;
            }
            if (explodeProgress !== goal) {
                explodeProgress = goal;
                applyExplode(explodeProgress);
            }
            return false;
        },
    };
}

export function createEngineExperience(viewer, exteriorModel, cutaway, scene, motion, repaint) {
    const chapters = controlsFor(viewer, '[data-engine-phase]', '[data-engine-copy]');
    const panel = viewer.querySelector('[data-engine-controls]');
    const playButton = panel.querySelector('[data-engine-play]');
    const modeControls = viewer.querySelector('[data-engine-modes]');
    const exteriorButton = modeControls.querySelector('[data-engine-exterior]');
    const cutawayButton = modeControls.querySelector('[data-engine-cutaway]');
    const pressureOut = viewer.querySelector('[data-engine-telemetry="pressure"]');
    const rpmOut = viewer.querySelector('[data-engine-telemetry="rpm"]');
    const velOut = viewer.querySelector('[data-engine-telemetry="vel"]');
    const telemetryBox = viewer.querySelector('[data-engine-telemetry-box]');
    const partButtons = Array.from(viewer.querySelectorAll('[data-focus-target]'));
    const partNotes = Array.from(viewer.querySelectorAll('[data-engine-part-note]'));
    scene.add(cutaway);

    // Internal flow paths matching actual turbopump inlets -> volutes -> injector dome -> orifices
    const inletPaths = [
        { points: [[-.42, 1.82, .08], [-.38, 1.44, .12], [-.33, 1.13, .11], [-.28, .86, .09], [-.20, .61, .06], [-.14, .44, .08]], color: '#5ce1ff' },
        { points: [[.42, 1.82, .08], [.38, 1.44, .12], [.33, 1.13, .11], [.28, .86, .09], [.20, .61, .06], [.14, .44, .08]], color: '#c6f764' },
        // Regenerative cooling jacket paths hugging the cutaway inner wall edge
        { points: [[.99, -1.62, .52], [.71, -1.24, .38], [.47, -.82, .25], [.39, -.42, .21], [.46, .22, .25], [.48, .55, .26]], color: '#70f5a8' },
        { points: [[-.99, -1.62, .52], [-.71, -1.24, .38], [-.47, -.82, .25], [-.39, -.42, .21], [-.46, .22, .25], [-.48, .55, .26]], color: '#70f5a8' },
    ];
    const streams = inletPaths.map(({ points, color }, idx) => {
        const curve = new THREE.CatmullRomCurve3(points.map((values) => new THREE.Vector3(...values)));
        const isCoolant = idx >= 2;
        const line = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 32, isCoolant ? .015 : .024, 8),
            new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, opacity: isCoolant ? .35 : .68 })
        );
        cutaway.add(line);
        const material = new THREE.MeshBasicMaterial({ color });
        const geometry = new THREE.SphereGeometry(isCoolant ? .022 : .034, 10, 8);
        const beads = Array.from({ length: isCoolant ? 6 : 9 }, () => {
            const bead = new THREE.Mesh(geometry, material);
            cutaway.add(bead);
            return bead;
        });
        return { curve, line, beads, isCoolant };
    });

    // Atomized injector spray droplets below injector plate
    const sprayCount = 48;
    const sprayPos = new Float32Array(sprayCount * 3);
    const sprayColors = new Float32Array(sprayCount * 3);
    const sprayGeom = new THREE.BufferGeometry();
    const sprayBuf = new THREE.BufferAttribute(sprayPos, 3).setUsage(THREE.DynamicDrawUsage);
    sprayGeom.setAttribute('position', sprayBuf);
    const loxCol = new THREE.Color('#5ce1ff');
    const fuelCol = new THREE.Color('#c6f764');
    for (let i = 0; i < sprayCount; i += 1) {
        const c = i % 2 === 0 ? loxCol : fuelCol;
        sprayColors[i * 3] = c.r;
        sprayColors[i * 3 + 1] = c.g;
        sprayColors[i * 3 + 2] = c.b;
    }
    sprayGeom.setAttribute('color', new THREE.BufferAttribute(sprayColors, 3));
    const sprayMat = new THREE.PointsMaterial({
        size: .042, vertexColors: true, transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const sprayPoints = new THREE.Points(sprayGeom, sprayMat);
    sprayPoints.frustumCulled = false;
    cutaway.add(sprayPoints);

    // Sculpted De Laval chamber-to-throat combustion flame core
    const heat = new THREE.ShaderMaterial({
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { strength: { value: .2 }, time: { value: 0 } },
        vertexShader: `
            varying vec3 normalView;
            varying vec3 eye;
            varying vec2 coords;
            void main() {
                vec4 pointView = modelViewMatrix * vec4(position, 1.0);
                normalView = normalize(normalMatrix * normal);
                eye = -pointView.xyz;
                coords = uv;
                gl_Position = projectionMatrix * pointView;
            }
        `,
        fragmentShader: `
            uniform float strength;
            uniform float time;
            varying vec3 normalView;
            varying vec3 eye;
            varying vec2 coords;
            void main() {
                float density = max(abs(dot(normalize(normalView), normalize(eye))), 0.0);
                float axial = smoothstep(0.0, 0.22, coords.y) * (1.0 - smoothstep(0.82, 1.0, coords.y));
                float swirl = .74 + .26 * sin(coords.y * 24.0 - time * 18.0 + sin(coords.x * 36.0 + time * 5.0));
                vec3 color = mix(vec3(1.0, .28, .03), vec3(1.0, .94, .65), pow(density, 2.4));
                gl_FragColor = vec4(color, strength * pow(density, 1.25) * axial * swirl);
            }
        `,
    });
    const flameProfile = [
        [0, -.78], [.34, -.74], [.27, -.52], [.25, -.42],
        [.37, -.16], [.41, .16], [.35, .40], [.18, .47], [0, .48],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const chamber = new THREE.Mesh(new THREE.LatheGeometry(flameProfile, 40), heat);
    cutaway.add(chamber);

    const chamberLight = new THREE.PointLight('#ff8238', .65, 3.6);
    chamberLight.position.set(0, .05, .28);
    cutaway.add(chamberLight);

    // Full De Laval supersonic exhaust plume + shock diamonds extending below bell
    const exhaust = glowingPlume(3.35, 1.84);
    exhaust.group.position.set(0, -.50, .02);
    cutaway.add(exhaust.group);

    // High-velocity exhaust particles exiting the nozzle bell
    const exhaustParticleCount = 56;
    const exhaustPos = new Float32Array(exhaustParticleCount * 3);
    const exhaustGeom = new THREE.BufferGeometry();
    const exhaustBuf = new THREE.BufferAttribute(exhaustPos, 3).setUsage(THREE.DynamicDrawUsage);
    exhaustGeom.setAttribute('position', exhaustBuf);
    const exhaustParticles = new THREE.Points(exhaustGeom, new THREE.PointsMaterial({
        color: '#ffd089', size: .046, transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    exhaustParticles.frustumCulled = false;
    exhaust.group.add(exhaustParticles);

    const phaseTargets = [
        { pressure: 1.8, rpm: 12400, vel: 0.42 },
        { pressure: 25.4, rpm: 34800, vel: 1.95 },
        { pressure: 24.8, rpm: 36200, vel: 3.62 },
    ];
    const telemetryCurrent = { pressure: 1.8, rpm: 12400, vel: 0.42 };

    let phase = 0;
    let phaseTime = 0;
    let runningTime = 0;
    let playing = !motion.matches;
    let advance = true;
    let exterior = false;

    function showPhase(index) {
        chapters.show(index);
        phase = index;
        phaseTime = 0;
        repaint();
    }

    function showExterior(value) {
        const modeChanged = exterior !== value;
        exterior = value;
        exteriorModel.visible = value;
        cutaway.visible = !value;
        exteriorButton.setAttribute('aria-pressed', String(value));
        cutawayButton.setAttribute('aria-pressed', String(!value));
        viewer.dataset.engineMode = value ? 'exterior' : 'cutaway';
        playButton.disabled = value;
        repaint(modeChanged);
    }

    function showPartNote(key) {
        partNotes.forEach((note) => {
            note.hidden = note.dataset.enginePartNote !== key;
        });
    }

    partButtons.forEach((btn) => btn.addEventListener('click', () => {
        if (exterior && btn.dataset.focusTarget !== 'all') showExterior(false);
        showPartNote(btn.dataset.focusTarget);
    }));
    showPartNote('all');

    chapters.buttons.forEach((button, index) => button.addEventListener('click', () => {
        if (exterior) showExterior(false);
        advance = false;
        showPhase(index);
    }));
    exteriorButton.addEventListener('click', () => showExterior(true));
    cutawayButton.addEventListener('click', () => showExterior(false));
    playButton.addEventListener('click', () => {
        playing = !playing;
        advance = playing;
        playButton.textContent = playing ? 'Pause' : 'Play';
        repaint();
    });
    motion.addEventListener('change', () => {
        playButton.hidden = motion.matches;
        repaint();
    });
    playButton.textContent = playing ? 'Pause' : 'Play';
    playButton.hidden = motion.matches;
    showExterior(false);

    return {
        setReady(value) {
            panel.hidden = !value;
            modeControls.hidden = !value;
            if (telemetryBox) telemetryBox.hidden = !value;
            if (value) chapters.show(phase);
            else chapters.reset();
        },
        update(elapsed, active) {
            const animated = active && !exterior && playing && !motion.matches;
            if (animated) {
                runningTime += elapsed;
                phaseTime += elapsed;
                if (advance && phaseTime >= 3.6) showPhase((phase + 1) % chapters.buttons.length);
            }

            // Spin turbopump impellers and central turbine shaft
            if (animated && cutaway.userData.impellers) {
                const spinSpeed = phase === 0 ? 11 : 22;
                for (const imp of cutaway.userData.impellers) {
                    imp.group.rotation.y += elapsed * spinSpeed * imp.dir;
                }
                if (cutaway.userData.turbineShaft) {
                    cutaway.userData.turbineShaft.rotation.y += elapsed * spinSpeed * 1.2;
                }
            }

            // Smooth telemetry interpolation
            const targetStats = phaseTargets[phase];
            telemetryCurrent.pressure = motion.matches
                ? targetStats.pressure
                : THREE.MathUtils.damp(telemetryCurrent.pressure, targetStats.pressure, 7, elapsed);
            telemetryCurrent.rpm = motion.matches
                ? targetStats.rpm
                : THREE.MathUtils.damp(telemetryCurrent.rpm, targetStats.rpm, 7, elapsed);
            telemetryCurrent.vel = motion.matches
                ? targetStats.vel
                : THREE.MathUtils.damp(telemetryCurrent.vel, targetStats.vel, 7, elapsed);
            if (pressureOut && rpmOut && velOut) {
                pressureOut.textContent = telemetryCurrent.pressure.toFixed(1) + ' MPa';
                rpmOut.textContent = Math.round(telemetryCurrent.rpm).toLocaleString('en-US');
                velOut.textContent = telemetryCurrent.vel.toFixed(2) + ' km/s';
            }

            // Animate propellant & regenerative coolant beads
            for (const stream of streams) {
                stream.line.material.opacity = phase === 0 ? (stream.isCoolant ? .52 : .85) : (stream.isCoolant ? .36 : .24);
                stream.beads.forEach((bead, index) => {
                    bead.visible = phase === 0 || (stream.isCoolant && phase === 1);
                    const speed = stream.isCoolant ? .38 : .68;
                    stream.curve.getPointAt((index / stream.beads.length + runningTime * speed) % 1, bead.position);
                });
            }

            // Animate injector spray mist
            sprayMat.opacity = phase === 0 ? .88 : phase === 1 ? .42 : 0;
            sprayPoints.visible = sprayMat.opacity > 0;
            if (sprayPoints.visible) {
                for (let i = 0; i < sprayCount; i += 1) {
                    const cycle = (i * .37 + runningTime * 1.9) % 1;
                    const angle = i * 2.399963;
                    const r = (.06 + cycle * .26) * ((i % 4 + 2) / 5);
                    sprayPos[i * 3] = Math.cos(angle) * r;
                    sprayPos[i * 3 + 1] = .47 - cycle * .44;
                    sprayPos[i * 3 + 2] = Math.sin(angle) * r;
                }
                sprayBuf.needsUpdate = true;
            }

            // Animate combustion flame core & chamber illumination
            const pulse = animated ? Math.sin(runningTime * 14) * .025 : 0;
            chamber.scale.set(1 + pulse, 1, 1 + pulse);
            heat.uniforms.time.value = runningTime;
            heat.uniforms.strength.value = phase === 1 ? 1.48 : phase === 2 ? .95 : .14;
            chamberLight.intensity = phase === 1 ? 2.1 + pulse * 10 : phase === 2 ? 1.35 : .22;

            // Animate supersonic De Laval exhaust & Mach particles
            exhaust.material.uniforms.time.value = runningTime;
            exhaust.material.uniforms.strength.value = phase === 2 ? 1.35 : phase === 1 ? .52 : .06;
            exhaust.group.scale.set(1, phase === 2 ? 1.12 : .78, 1);
            exhaustParticles.visible = phase >= 1;
            if (exhaustParticles.visible) {
                exhaustParticles.material.opacity = phase === 2 ? .78 : .28;
                for (let i = 0; i < exhaustParticleCount; i += 1) {
                    const streak = (i * .6180339 + runningTime * 2.1) % 1;
                    const angle = i * 2.399963;
                    const r = (.08 + streak * .46) * ((i % 5 + 2) / 8);
                    exhaustPos[i * 3] = Math.cos(angle) * r;
                    exhaustPos[i * 3 + 1] = -.45 - streak * 2.75;
                    exhaustPos[i * 3 + 2] = Math.sin(angle) * r;
                }
                exhaustBuf.needsUpdate = true;
            }
            return animated;
        },
    };
}

function planetSurfaceTexture(baseHex, bandHex, noiseAmp = 18) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 128);
    let seed = 41;
    const rand = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    ctx.fillStyle = bandHex;
    for (let y = 0; y < 128; y += 6) {
        ctx.globalAlpha = 0.15 + rand() * 0.35;
        ctx.fillRect(0, y, 256, 2 + rand() * 5);
    }
    ctx.globalAlpha = 0.22;
    for (let i = 0; i < noiseAmp; i += 1) {
        ctx.beginPath();
        ctx.arc(rand() * 256, rand() * 128, 3 + rand() * 8, 0, Math.PI * 2);
        ctx.fill();
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
}

export function createTrackingExperience(viewer, scene, view, target, targetGoal, motion, repaint) {
    const stageButtons = Array.from(viewer.querySelectorAll('[data-tracking-stage]'));
    const copyNotes = Array.from(viewer.querySelectorAll('[data-tracking-copy]'));
    const modeBox = viewer.querySelector('[data-tracking-modes]');
    const autoBtn = modeBox?.querySelector('[data-tracking-auto]');
    const globalBtn = modeBox?.querySelector('[data-tracking-global]');
    const solarBtn = modeBox?.querySelector('[data-tracking-solar]');
    const playBtn = viewer.querySelector('[data-tracking-play]');
    const altOut = viewer.querySelector('[data-track-telemetry="alt"]');
    const velOut = viewer.querySelector('[data-track-telemetry="vel"]');
    const rangeOut = viewer.querySelector('[data-track-telemetry="range"]');
    const clockOut = viewer.querySelector('[data-track-clock]');
    const progressBar = viewer.querySelector('[data-track-bar]');

    const loader = new THREE.TextureLoader();
    const loadTex = (file, srgb = false) => loader.load(`assets/images/planets/${file}`, (tex) => {
        if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        repaint();
    });

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // ------------------------------------------------------------------
    // 1. REAL NASA BLUE MARBLE EARTH + CLOUDS + ATMOSPHERE + MOON
    // ------------------------------------------------------------------
    const earthCenter = new THREE.Vector3(0, -.35, 0);
    const earthRadius = 2.05;

    const earthMat = new THREE.MeshPhongMaterial({
        map: loadTex('earth_atmos_2048.jpg', true),
        normalMap: loadTex('earth_normal_2048.jpg'),
        normalScale: new THREE.Vector2(.85, .85),
        specularMap: loadTex('earth_specular_2048.jpg'),
        specular: new THREE.Color('#6a91b8'),
        shininess: 22,
    });
    const earth = new THREE.Mesh(new THREE.SphereGeometry(earthRadius, 64, 48), earthMat);
    earth.position.copy(earthCenter);
    earth.rotation.y = 2.92; // Orient New Delhi / India (28.70°N, 77.27°E) directly toward camera
    worldGroup.add(earth);

    // Real Rotating Cloud Layer
    const cloudMat = new THREE.MeshStandardMaterial({
        map: loadTex('earth_clouds_1024.png', true),
        transparent: true,
        opacity: .84,
        depthWrite: false,
        roughness: .9,
    });
    const clouds = new THREE.Mesh(new THREE.SphereGeometry(earthRadius * 1.016, 64, 48), cloudMat);
    clouds.position.copy(earthCenter);
    clouds.rotation.y = 2.92;
    worldGroup.add(clouds);

    // Atmospheric Rayleigh Blue-Cyan Rim Glow
    const atmoMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uOpacity: { value: 1 } },
        vertexShader: `
            varying vec3 vNormal;
            varying vec3 vEye;
            void main() {
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                vNormal = normalize(normalMatrix * normal);
                vEye = normalize(-mv.xyz);
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: `
            uniform float uOpacity;
            varying vec3 vNormal;
            varying vec3 vEye;
            void main() {
                float rim = pow(clamp(0.70 - dot(vNormal, vEye), 0.0, 1.0), 2.5);
                vec3 col = mix(vec3(0.22, 0.68, 1.0), vec3(0.55, 0.92, 1.0), rim * 0.5);
                gl_FragColor = vec4(col, rim * 0.85 * uOpacity);
            }
        `,
    });
    const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(earthRadius * 1.068, 48, 36), atmoMat);
    atmosphere.position.copy(earthCenter);
    worldGroup.add(atmosphere);

    // Real 3D Moon orbiting Earth
    const moonMat = new THREE.MeshStandardMaterial({
        map: loadTex('moon_1024.jpg', true),
        roughness: .88,
        metalness: .05,
    });
    const moon = new THREE.Mesh(new THREE.SphereGeometry(.32, 32, 24), moonMat);
    const moonOrbitRing = new THREE.Mesh(
        new THREE.TorusGeometry(4.55, .008, 6, 96),
        new THREE.MeshBasicMaterial({ color: '#9ab8c9', transparent: true, opacity: .18 })
    );
    moonOrbitRing.position.copy(earthCenter);
    moonOrbitRing.rotation.x = Math.PI / 2 - .16;
    moonOrbitRing.rotation.y = .12;
    worldGroup.add(moonOrbitRing, moon);

    // ------------------------------------------------------------------
    // 2. SATELLITE CONSTELLATION NETWORK OUTSIDE EARTH (3 ORBITAL PLANES)
    // ------------------------------------------------------------------
    const satGroup = new THREE.Group();
    satGroup.position.copy(earthCenter);
    worldGroup.add(satGroup);

    const satBodyMat = new THREE.MeshStandardMaterial({ color: '#c9933b', metalness: .82, roughness: .28 });
    const satWingMat = new THREE.MeshStandardMaterial({ color: '#2f6cc4', metalness: .72, roughness: .24 });
    const satNodeMat = new THREE.MeshBasicMaterial({ color: '#d3fa56' });
    const orbitShells = [
        { radius: 2.58, tiltX: .58, tiltZ: .22, speed: .32, count: 4 },
        { radius: 2.86, tiltX: -.62, tiltZ: -.48, speed: -.26, count: 4 },
        { radius: 3.16, tiltX: 1.32, tiltZ: .18, speed: .22, count: 4 },
    ];
    const constellation = [];

    for (const shell of orbitShells) {
        const plane = new THREE.Group();
        plane.rotation.set(shell.tiltX, 0, shell.tiltZ);
        satGroup.add(plane);

        const ringTrack = new THREE.Mesh(
            new THREE.TorusGeometry(shell.radius, .007, 6, 96),
            new THREE.MeshBasicMaterial({ color: '#5ce1ff', transparent: true, opacity: .24, depthWrite: false })
        );
        ringTrack.rotation.x = Math.PI / 2;
        plane.add(ringTrack);

        for (let i = 0; i < shell.count; i += 1) {
            const sat = new THREE.Group();
            const bus = new THREE.Mesh(new THREE.BoxGeometry(.075, .055, .065), satBodyMat);
            const wing = new THREE.Mesh(new THREE.BoxGeometry(.26, .008, .065), satWingMat);
            const beaconDot = new THREE.Mesh(new THREE.SphereGeometry(.024, 8, 8), satNodeMat);
            beaconDot.position.y = .042;
            sat.add(bus, wing, beaconDot);
            plane.add(sat);
            constellation.push({
                sat,
                plane,
                radius: shell.radius,
                speed: shell.speed,
                phase: (i / shell.count) * Math.PI * 2,
                worldPos: new THREE.Vector3(),
            });
        }
    }

    // Dynamic Inter-Satellite Mesh Links + Rocket Network Link
    const maxMeshLinks = 40;
    const meshPositions = new Float32Array(maxMeshLinks * 6);
    const meshGeom = new THREE.BufferGeometry();
    const meshBuf = new THREE.BufferAttribute(meshPositions, 3).setUsage(THREE.DynamicDrawUsage);
    meshGeom.setAttribute('position', meshBuf);
    const meshLines = new THREE.LineSegments(meshGeom, new THREE.LineBasicMaterial({
        color: '#5ce1ff', transparent: true, opacity: .28, depthWrite: false,
    }));
    meshLines.frustumCulled = false;
    worldGroup.add(meshLines);

    // ------------------------------------------------------------------
    // 3. SOLAR SYSTEM (GLOWING SUN + 8 PLANETS + ASTEROID BELT + ORBITS)
    // ------------------------------------------------------------------
    const sunPos = new THREE.Vector3(-11.5, 0, 0); // Distance to earthCenter (0, -0.35, 0) ~ 11.5
    const solarGroup = new THREE.Group();
    solarGroup.position.copy(sunPos);
    worldGroup.add(solarGroup);

    // Glowing Sun & Animated Corona
    const sunMat = new THREE.MeshBasicMaterial({ color: '#ffcf66' });
    const sun = new THREE.Mesh(new THREE.SphereGeometry(1.45, 36, 28), sunMat);
    const coronaMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        vertexShader: `
            varying vec3 vN; varying vec3 vE;
            void main() {
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                vN = normalize(normalMatrix * normal);
                vE = normalize(-mv.xyz);
                gl_Position = projectionMatrix * mv;
            }
        `,
        fragmentShader: `
            varying vec3 vN; varying vec3 vE;
            void main() {
                float glow = pow(clamp(0.82 - dot(vN, vE), 0.0, 1.0), 2.0);
                gl_FragColor = vec4(1.0, 0.58, 0.14, glow * 0.95);
            }
        `,
    });
    const corona = new THREE.Mesh(new THREE.SphereGeometry(1.88, 36, 28), coronaMat);
    const sunLight = new THREE.PointLight('#fff1d6', 2.8, 90, 0.35);
    solarGroup.add(sun, corona, sunLight);

    // Sun Directional Key Light onto Earth
    const solarDir = new THREE.DirectionalLight('#fff6e5', 2.6);
    solarDir.position.set(-16, 4, 8);
    worldGroup.add(solarDir);

    // Earth Orbital Track around the Sun
    const earthSolarRing = new THREE.Mesh(
        new THREE.TorusGeometry(11.5, .022, 6, 140),
        new THREE.MeshBasicMaterial({ color: '#5ce1ff', transparent: true, opacity: .28 })
    );
    earthSolarRing.rotation.x = Math.PI / 2;
    earthSolarRing.position.y = earthCenter.y;
    solarGroup.add(earthSolarRing);

    const planetDefs = [
        { name: 'Mercury', r: 3.1, size: .20, angle: .8, speed: .28, color: '#9c968e', band: '#6c665f' },
        { name: 'Venus', r: 5.4, size: .38, angle: 2.3, speed: .18, color: '#d8b06d', band: '#b5843c' },
        { name: 'Mars', r: 15.2, size: .34, angle: 5.5, speed: .09, color: '#c45b3b', band: '#8a321d' },
        { name: 'Jupiter', r: 21.5, size: 1.05, angle: .42, speed: .045, color: '#d6a97a', band: '#9b633c' },
        { name: 'Saturn', r: 27.2, size: .88, angle: 5.85, speed: .032, color: '#dfc188', band: '#b59457', rings: true },
        { name: 'Uranus', r: 32.2, size: .55, angle: .95, speed: .022, color: '#7ad8e6', band: '#53b1c2' },
        { name: 'Neptune', r: 36.8, size: .52, angle: 5.35, speed: .016, color: '#3b6fe0', band: '#2349a8' },
    ];
    const solarPlanets = [];
    for (const p of planetDefs) {
        const orbit = new THREE.Mesh(
            new THREE.TorusGeometry(p.r, .018, 6, 140),
            new THREE.MeshBasicMaterial({ color: '#7da18e', transparent: true, opacity: .20 })
        );
        orbit.rotation.x = Math.PI / 2;
        solarGroup.add(orbit);

        const pGroup = new THREE.Group();
        const pMat = new THREE.MeshStandardMaterial({
            map: planetSurfaceTexture(p.color, p.band),
            roughness: .68,
            metalness: .08,
        });
        const sphere = new THREE.Mesh(new THREE.SphereGeometry(p.size, 28, 20), pMat);
        pGroup.add(sphere);

        if (p.rings) {
            const ringMesh = new THREE.Mesh(
                new THREE.RingGeometry(p.size * 1.32, p.size * 2.25, 48),
                new THREE.MeshStandardMaterial({ color: '#d8c295', transparent: true, opacity: .76, side: THREE.DoubleSide, roughness: .6 })
            );
            ringMesh.rotation.x = Math.PI / 2 - .38;
            pGroup.add(ringMesh);
        }
        solarGroup.add(pGroup);
        solarPlanets.push({ group: pGroup, sphere, ...p });
    }

    // Asteroid Belt between Mars & Jupiter
    const asteroidCount = 340;
    const astPos = new Float32Array(asteroidCount * 3);
    let astSeed = 505;
    const astRand = () => {
        astSeed = (Math.imul(astSeed, 1664525) + 1013904223) >>> 0;
        return astSeed / 4294967296;
    };
    for (let i = 0; i < asteroidCount; i += 1) {
        const a = astRand() * Math.PI * 2;
        const rad = 17.6 + astRand() * 2.2;
        astPos[i * 3] = Math.cos(a) * rad;
        astPos[i * 3 + 1] = (astRand() - .5) * .65;
        astPos[i * 3 + 2] = Math.sin(a) * rad;
    }
    const astGeom = new THREE.BufferGeometry();
    astGeom.setAttribute('position', new THREE.BufferAttribute(astPos, 3));
    const asteroidBelt = new THREE.Points(astGeom, new THREE.PointsMaterial({
        color: '#9db5a4', size: .12, transparent: true, opacity: .65,
    }));
    solarGroup.add(asteroidBelt);

    // ------------------------------------------------------------------
    // 4. LAUNCH PAD, CURVED ORBITAL TRAJECTORY & ASCENDING ROCKET
    // ------------------------------------------------------------------
    // Exact 3D surface normal for Yamuna Vihar, New Delhi (28.7017°N, 77.2713°E) with earth.rotation.y = 2.92
    const padNormal = new THREE.Vector3(-.3765, .4802, .7923).normalize();
    const padPos = earthCenter.clone().addScaledVector(padNormal, earthRadius + .014);
    const padGroup = new THREE.Group();
    padGroup.position.copy(padPos);
    padGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), padNormal);

    // 3D Yamuna Vihar Ground Map Terrain Disc + Concrete Launch Pad + Steel Gantry Tower
    const groundCanvas = document.createElement('canvas');
    groundCanvas.width = 512;
    groundCanvas.height = 512;
    const gctx = groundCanvas.getContext('2d');
    const gGrad = gctx.createRadialGradient(256, 256, 30, 256, 256, 256);
    gGrad.addColorStop(0, '#182b20');
    gGrad.addColorStop(0.68, '#102019');
    gGrad.addColorStop(1, 'rgba(10, 20, 16, 0)');
    gctx.fillStyle = gGrad;
    gctx.fillRect(0, 0, 512, 512);
    // Street blocks around Yamuna Vihar Block B
    gctx.strokeStyle = 'rgba(170, 215, 165, 0.25)';
    gctx.lineWidth = 2;
    for (let x = 80; x <= 432; x += 44) {
        gctx.beginPath();
        gctx.moveTo(x, 80);
        gctx.lineTo(x, 432);
        gctx.stroke();
    }
    for (let y = 80; y <= 432; y += 44) {
        gctx.beginPath();
        gctx.moveTo(80, y);
        gctx.lineTo(432, y);
        gctx.stroke();
    }
    // Yamuna River curve nearby
    gctx.strokeStyle = 'rgba(65, 175, 225, 0.55)';
    gctx.lineWidth = 14;
    gctx.beginPath();
    gctx.moveTo(40, 390);
    gctx.quadraticCurveTo(150, 240, 95, 70);
    gctx.stroke();
    // Launch pad apron & label
    gctx.fillStyle = 'rgba(211, 250, 86, 0.16)';
    gctx.beginPath();
    gctx.arc(256, 256, 48, 0, Math.PI * 2);
    gctx.fill();
    gctx.strokeStyle = '#d3fa56';
    gctx.lineWidth = 3;
    gctx.stroke();
    gctx.fillStyle = '#e8f7e5';
    gctx.font = '700 22px monospace';
    gctx.textAlign = 'center';
    gctx.fillText('YAMUNA VIHAR · DELHI', 256, 336);
    const groundMapTex = new THREE.CanvasTexture(groundCanvas);
    groundMapTex.colorSpace = THREE.SRGBColorSpace;
    const groundDisc = new THREE.Mesh(
        new THREE.CircleGeometry(.34, 48),
        new THREE.MeshBasicMaterial({ map: groundMapTex, transparent: true, depthWrite: false })
    );
    groundDisc.rotation.x = -Math.PI / 2;
    groundDisc.position.y = .006;

    // 3D Gantry Tower + Umbilical Arm beside the launch pad
    const gantryMat = new THREE.MeshStandardMaterial({ color: '#78887f', metalness: .72, roughness: .38 });
    const padDeck = new THREE.Mesh(new THREE.CylinderGeometry(.072, .088, .018, 24), gantryMat);
    padDeck.position.y = .009;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(.028, .24, .028), gantryMat);
    tower.position.set(-.075, .12, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.07, .012, .012), new THREE.MeshBasicMaterial({ color: '#d3fa56' }));
    arm.position.set(-.038, .17, 0);

    const padRingMat = new THREE.MeshBasicMaterial({ color: '#d3fa56', transparent: true, opacity: .88, side: THREE.DoubleSide });
    const padDot = new THREE.Mesh(new THREE.SphereGeometry(.032, 12, 10), new THREE.MeshBasicMaterial({ color: '#d3fa56' }));
    padDot.position.y = .018;
    const padPulse = new THREE.Mesh(new THREE.RingGeometry(.075, .098, 28), padRingMat);
    padPulse.rotation.x = -Math.PI / 2;
    padPulse.position.y = .012;
    padGroup.add(groundDisc, padDeck, tower, arm, padDot, padPulse);
    worldGroup.add(padGroup);

    const orbitPoint = (dir, altitude) => earthCenter.clone().addScaledVector(dir.clone().normalize(), earthRadius + altitude);
    const curvePoints = [
        orbitPoint(padNormal, .03),
        orbitPoint(new THREE.Vector3(-.34, .54, .78), .30),
        orbitPoint(new THREE.Vector3(-.18, .66, .72), .62),
        orbitPoint(new THREE.Vector3(.08, .76, .64), .92),
        orbitPoint(new THREE.Vector3(.42, .74, .52), 1.08),
        orbitPoint(new THREE.Vector3(.78, .58, .28), 1.13),
        orbitPoint(new THREE.Vector3(1.00, .24, -.04), 1.14),
        orbitPoint(new THREE.Vector3(.94, -.24, -.38), 1.14),
    ];
    const trajectoryCurve = new THREE.CatmullRomCurve3(curvePoints);

    const guideTube = new THREE.Mesh(
        new THREE.TubeGeometry(trajectoryCurve, 96, .008, 6, false),
        new THREE.MeshBasicMaterial({ color: '#5ce1ff', transparent: true, opacity: .15, depthWrite: false })
    );
    worldGroup.add(guideTube);

    const trailMax = 120;
    const trailPositions = new Float32Array(trailMax * 3);
    const trailGeom = new THREE.BufferGeometry();
    const trailBuf = new THREE.BufferAttribute(trailPositions, 3).setUsage(THREE.DynamicDrawUsage);
    trailGeom.setAttribute('position', trailBuf);
    const flownTrail = new THREE.Line(trailGeom, new THREE.LineBasicMaterial({ color: '#d3fa56', transparent: true, opacity: .94 }));
    flownTrail.frustumCulled = false;
    worldGroup.add(flownTrail);

    const radarPositions = new Float32Array(6);
    const radarGeom = new THREE.BufferGeometry();
    const radarBuf = new THREE.BufferAttribute(radarPositions, 3).setUsage(THREE.DynamicDrawUsage);
    radarGeom.setAttribute('position', radarBuf);
    const radarLine = new THREE.Line(radarGeom, new THREE.LineBasicMaterial({ color: '#d3fa56', transparent: true, opacity: .68 }));
    radarLine.frustumCulled = false;
    worldGroup.add(radarLine);

    const rocket = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#e9efe8', roughness: .32, metalness: .35 });
    const skirtMat = new THREE.MeshStandardMaterial({ color: '#222d2c', roughness: .42, metalness: .70 });
    const accentMat = new THREE.MeshStandardMaterial({ color: '#d3fa56', emissive: '#7fa824', emissiveIntensity: .38 });
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(.032, .038, .28, 16), bodyMat);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(.032, .09, 16), bodyMat);
    nose.position.y = .185;
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(.038, .042, .08, 16), skirtMat);
    skirt.position.y = -.16;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(.036, .005, 8, 20), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = .08;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(.055, 12, 10), new THREE.MeshBasicMaterial({
        color: '#d3fa56', transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    rocket.add(hull, nose, skirt, collar, beacon);

    const plume = glowingPlume(.36, .16);
    plume.group.position.y = -.21;
    rocket.add(plume.group);
    worldGroup.add(rocket);

    const stageStarts = [0.02, 0.28, 0.56, 0.80];
    const upAxis = new THREE.Vector3(0, 1, 0);
    let progress = 0.03;
    let playing = !motion.matches;
    let cameraMode = 'auto'; // 'auto' | 'global' | 'solar'
    let distanceScale = .32;
    let activeStage = -1;
    let runTime = 0;

    // Start target right on Yamuna Vihar launch pad
    target.copy(padPos);
    targetGoal.x = padPos.x;
    targetGoal.y = padPos.y;
    targetGoal.z = padPos.z;

    function showStage(index) {
        activeStage = index;
        stageButtons.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === index)));
        copyNotes.forEach((note, i) => { note.hidden = i !== index; });
    }

    function setCameraMode(mode) {
        cameraMode = mode;
        autoBtn?.setAttribute('aria-pressed', String(mode === 'auto'));
        globalBtn?.setAttribute('aria-pressed', String(mode === 'global'));
        solarBtn?.setAttribute('aria-pressed', String(mode === 'solar'));
        if (mode === 'global') {
            targetGoal.x = 0;
            targetGoal.y = -.05;
            targetGoal.z = 0;
        } else if (mode === 'solar') {
            targetGoal.x = -5.0;
            targetGoal.y = .2;
            targetGoal.z = 0;
        }
        repaint();
    }

    stageButtons.forEach((btn, i) => btn.addEventListener('click', () => {
        progress = stageStarts[i];
        setCameraMode('auto');
        showStage(i);
        repaint();
    }));
    autoBtn?.addEventListener('click', () => setCameraMode('auto'));
    globalBtn?.addEventListener('click', () => setCameraMode('global'));
    solarBtn?.addEventListener('click', () => setCameraMode('solar'));
    playBtn?.addEventListener('click', () => {
        playing = !playing;
        playBtn.textContent = playing ? 'Pause' : 'Play';
        repaint();
    });
    if (playBtn) {
        playBtn.textContent = playing ? 'Pause' : 'Play';
        playBtn.hidden = motion.matches;
    }
    showStage(0);
    setCameraMode('auto');

    return {
        materials: [earthMat, bodyMat, skirtMat, accentMat, moonMat, satBodyMat, satWingMat],
        getDistanceScale: () => distanceScale,
        setReady(value) {
            if (modeBox) modeBox.hidden = !value;
        },
        reset() {
            setCameraMode('auto');
            progress = 0.03;
            showStage(0);
            repaint();
        },
        update(elapsed, active) {
            const moving = active && playing && !motion.matches;
            if (moving) {
                runTime += elapsed;
                progress += elapsed * .044; // ~22s smooth continuous Ground -> Earth -> Satellites -> Solar System journey
                if (progress > 1) progress = 0.01;
            }

            // Place rocket & orient nose along trajectory tangent, scaling cleanly with camera zoom
            const pos = trajectoryCurve.getPointAt(progress);
            const tangent = trajectoryCurve.getTangentAt(progress).normalize();
            rocket.position.copy(pos);
            rocket.quaternion.setFromUnitVectors(upAxis, tangent);
            const rScale = THREE.MathUtils.lerp(.72, 1.85, THREE.MathUtils.clamp((distanceScale - .32) / 3.2, 0, 1));
            rocket.scale.setScalar(rScale);

            const enginePower = progress < .70 ? 1 : Math.max(0, 1 - (progress - .70) / .08);
            plume.group.visible = enginePower > .03;
            plume.material.uniforms.strength.value = enginePower * 1.35;
            plume.material.uniforms.time.value = runTime;

            // Update flown trail & ground-station radar line
            for (let i = 0; i < trailMax; i += 1) {
                const pt = trajectoryCurve.getPointAt((i / (trailMax - 1)) * progress);
                trailPositions[i * 3] = pt.x;
                trailPositions[i * 3 + 1] = pt.y;
                trailPositions[i * 3 + 2] = pt.z;
            }
            trailBuf.needsUpdate = true;

            radarPositions[0] = padPos.x;
            radarPositions[1] = padPos.y;
            radarPositions[2] = padPos.z;
            radarPositions[3] = pos.x;
            radarPositions[4] = pos.y;
            radarPositions[5] = pos.z;
            radarBuf.needsUpdate = true;

            const pulseCycle = (runTime * .85) % 1;
            padPulse.scale.setScalar(1 + pulseCycle * 2.4);
            padRingMat.opacity = (1 - pulseCycle) * .85;

            // Gently drift clouds, Moon, Asteroid Belt & Solar Planets
            if (moving) {
                clouds.rotation.y += elapsed * .018;
                asteroidBelt.rotation.y += elapsed * .01;
            }
            const moonAngle = runTime * .14 + .55;
            moon.position.set(
                earthCenter.x + Math.cos(moonAngle) * 4.55,
                earthCenter.y + Math.sin(moonAngle) * .72,
                earthCenter.z + Math.sin(moonAngle) * 4.55
            );
            moon.rotation.y = moonAngle;

            // Update 12-Satellite Constellation Network & Dynamic Mesh Links
            satGroup.updateMatrixWorld();
            for (const node of constellation) {
                const a = node.phase + runTime * node.speed;
                node.sat.position.set(Math.cos(a) * node.radius, 0, Math.sin(a) * node.radius);
                node.sat.lookAt(earthCenter);
                node.sat.getWorldPosition(node.worldPos);
            }
            let linkIdx = 0;
            for (let i = 0; i < constellation.length && linkIdx < maxMeshLinks; i += 1) {
                for (let j = i + 1; j < constellation.length && linkIdx < maxMeshLinks; j += 1) {
                    if (constellation[i].worldPos.distanceToSquared(constellation[j].worldPos) < 5.2) {
                        const base = linkIdx * 6;
                        meshPositions[base] = constellation[i].worldPos.x;
                        meshPositions[base + 1] = constellation[i].worldPos.y;
                        meshPositions[base + 2] = constellation[i].worldPos.z;
                        meshPositions[base + 3] = constellation[j].worldPos.x;
                        meshPositions[base + 4] = constellation[j].worldPos.y;
                        meshPositions[base + 5] = constellation[j].worldPos.z;
                        linkIdx += 1;
                    }
                }
            }
            let nearest = constellation[0];
            let bestDist = Infinity;
            for (const node of constellation) {
                const d = node.worldPos.distanceToSquared(pos);
                if (d < bestDist) {
                    bestDist = d;
                    nearest = node;
                }
            }
            if (nearest && linkIdx < maxMeshLinks) {
                const base = linkIdx * 6;
                meshPositions[base] = nearest.worldPos.x;
                meshPositions[base + 1] = nearest.worldPos.y;
                meshPositions[base + 2] = nearest.worldPos.z;
                meshPositions[base + 3] = pos.x;
                meshPositions[base + 4] = pos.y;
                meshPositions[base + 5] = pos.z;
                linkIdx += 1;
            }
            meshGeom.setDrawRange(0, linkIdx * 2);
            meshBuf.needsUpdate = true;

            for (const p of solarPlanets) {
                const a = p.angle + runTime * p.speed;
                p.group.position.set(Math.cos(a) * p.r, 0, Math.sin(a) * p.r);
                p.sphere.rotation.y += elapsed * .35;
            }

            // Automatic 4-Stage Zoom Choreography (Ground -> Earth -> Satellite Net -> Solar System)
            let goalScale = 1;
            if (cameraMode === 'solar') {
                goalScale = 3.55;
            } else if (cameraMode === 'global') {
                goalScale = 1;
            } else {
                // Auto journey camera scale + target
                if (progress < .22) {
                    goalScale = .32;
                    targetGoal.x = THREE.MathUtils.lerp(padPos.x, pos.x, .35);
                    targetGoal.y = THREE.MathUtils.lerp(padPos.y, pos.y, .35);
                    targetGoal.z = THREE.MathUtils.lerp(padPos.z, pos.z, .35);
                } else if (progress < .52) {
                    const f = THREE.MathUtils.smoothstep(progress, .22, .38);
                    goalScale = THREE.MathUtils.lerp(.32, 1.02, f);
                    targetGoal.x = THREE.MathUtils.lerp(pos.x, 0, f);
                    targetGoal.y = THREE.MathUtils.lerp(pos.y, -.05, f);
                    targetGoal.z = THREE.MathUtils.lerp(pos.z, 0, f);
                } else if (progress < .74) {
                    const f = THREE.MathUtils.smoothstep(progress, .52, .68);
                    goalScale = THREE.MathUtils.lerp(1.02, 1.24, f);
                    targetGoal.x = 0;
                    targetGoal.y = -.05;
                    targetGoal.z = 0;
                } else {
                    const f = THREE.MathUtils.smoothstep(progress, .74, .92);
                    goalScale = THREE.MathUtils.lerp(1.24, 3.55, f);
                    targetGoal.x = THREE.MathUtils.lerp(0, -5.0, f);
                    targetGoal.y = THREE.MathUtils.lerp(-.05, .20, f);
                    targetGoal.z = 0;
                }
            }

            const scaleSettled = Math.abs(distanceScale - goalScale) < .004;
            distanceScale = motion.matches || scaleSettled
                ? goalScale
                : THREE.MathUtils.damp(distanceScale, goalScale, 4.2, elapsed);

            const targetSettled = Math.abs(target.x - targetGoal.x) + Math.abs(target.y - targetGoal.y) + Math.abs(target.z - targetGoal.z) < .004;
            if (motion.matches || targetSettled) {
                target.set(targetGoal.x, targetGoal.y, targetGoal.z);
            } else if (active) {
                target.x = THREE.MathUtils.damp(target.x, targetGoal.x, 4.2, elapsed);
                target.y = THREE.MathUtils.damp(target.y, targetGoal.y, 4.2, elapsed);
                target.z = THREE.MathUtils.damp(target.z, targetGoal.z, 4.2, elapsed);
            }

            const nextStage = progress < .24 ? 0 : progress < .52 ? 1 : progress < .74 ? 2 : 3;
            if (nextStage !== activeStage) showStage(nextStage);

            return moving || !scaleSettled || !targetSettled;
        },
    };
}
