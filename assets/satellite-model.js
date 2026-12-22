import * as THREE from './vendor/three.module.min.js';

const fullTurn = Math.PI * 2;
const cutAngle = Math.PI * .34;

function addMesh(parent, geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
}

function lathe(parent, profile, material, segments = 64) {
    return addMesh(parent, new THREE.LatheGeometry(
        profile.map(([radius, elevation]) => new THREE.Vector2(radius, elevation)), segments
    ), material);
}

function ring(parent, radius, width, elevation, material) {
    const band = addMesh(parent, new THREE.TorusGeometry(radius, width, 10, 64), material, 0, elevation);
    band.rotation.x = Math.PI / 2;
    return band;
}

function decal(parent, text, x, y, z, width, color) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = color;
    ctx.font = '700 68px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 67);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    addMesh(parent, new THREE.PlaneGeometry(width, width / 4),
        new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), x, y, z);
}

export function createSatelliteAssembly(material, sectioned = false) {
    const craft = new THREE.Group();
    craft.userData.wings = [];
    craft.userData.wheels = [];

    const copperMat = new THREE.MeshStandardMaterial({
        color: '#c98842', roughness: .32, metalness: .82,
    });
    const laserLensMat = new THREE.MeshStandardMaterial({
        color: '#6ce8ff', emissive: '#1e90b8', emissiveIntensity: .65, roughness: .15, metalness: .6,
    });
    const xenonMat = new THREE.MeshStandardMaterial({
        color: '#5eb8e8', roughness: .24, metalness: .72,
    });

    // ------------------------------------------------------------------
    // 1. OCTAGONAL MODERN SPACECRAFT BUS + GOLD KAPTON MLI + RADIATORS
    // ------------------------------------------------------------------
    const busHeight = .98;
    const start = sectioned ? cutAngle : 0;
    const sweep = sectioned ? fullTurn - 2 * cutAngle : fullTurn;

    // Main octagonal spacecraft structural core & gold MLI thermal wrap
    const outerBus = new THREE.CylinderGeometry(.68, .68, busHeight, 8, 1, false, start, sweep);
    addMesh(craft, outerBus, material.foil);

    // Upper & lower carbon-composite octagonal structural decks
    addMesh(craft, new THREE.CylinderGeometry(.71, .71, .065, 8, 1, false, start, sweep), material.dark, 0, busHeight / 2 + .02, 0);
    addMesh(craft, new THREE.CylinderGeometry(.71, .71, .065, 8, 1, false, start, sweep), material.dark, 0, -busHeight / 2 - .02, 0);

    // Machined metallic corner longerons (structural ribs on octagonal edges)
    for (let i = 0; i < 8; i += 1) {
        const angle = i * fullTurn / 8 + Math.PI / 8;
        if (sectioned && Math.cos(angle) > .35) continue;
        const rib = addMesh(craft, new THREE.BoxGeometry(.055, busHeight + .06, .055), material.bright,
            Math.sin(angle) * .675, 0, Math.cos(angle) * .675);
        rib.rotation.y = angle;
    }

    // Internal spacecraft systems exposed in Cutaway view
    if (sectioned) {
        // Interior avionics bulkheads
        addMesh(craft, new THREE.CylinderGeometry(.62, .62, .035, 8), material.steel, 0, .18, 0);
        addMesh(craft, new THREE.CylinderGeometry(.62, .62, .035, 8), material.steel, 0, -.20, 0);

        // Radiation-hardened Flight Computer & Li-Ion Battery Modules (upper bay)
        addMesh(craft, new THREE.BoxGeometry(.42, .22, .26), material.dark, -.14, .34, -.04);
        for (let b = 0; b < 3; b += 1) {
            addMesh(craft, new THREE.BoxGeometry(.04, .18, .20), material.accent, -.26 + b * .10, .34, .06);
        }

        // 3 Orthogonal Reaction Wheels (spinning titanium attitude-control flywheels)
        const wheelAxes = [
            { pos: [.22, .32, .12], rot: [0, 0, 0], axis: 'y' },
            { pos: [.22, .32, -.12], rot: [Math.PI / 2, 0, 0], axis: 'y' },
            { pos: [.04, .32, .18], rot: [0, 0, Math.PI / 2], axis: 'y' },
        ];
        for (const spec of wheelAxes) {
            const wGroup = new THREE.Group();
            wGroup.position.set(...spec.pos);
            wGroup.rotation.set(...spec.rot);
            addMesh(wGroup, new THREE.CylinderGeometry(.095, .095, .036, 24), material.bright);
            addMesh(wGroup, new THREE.CylinderGeometry(.032, .032, .052, 14), material.accent);
            craft.add(wGroup);
            craft.userData.wheels.push(wGroup);
        }

        // High-Pressure Xenon Propellant Tank Sphere + Feed Lines (lower propulsion bay)
        addMesh(craft, new THREE.SphereGeometry(.24, 28, 20), xenonMat, 0, -.04, 0);
        ring(craft, .245, .014, -.04, material.bright);
        addMesh(craft, new THREE.CylinderGeometry(.024, .024, .36, 12), material.steel, 0, -.36, 0);
    } else {
        // Front Payload Instrumentation Faceplate & OSR Thermal Radiator Louvers
        addMesh(craft, new THREE.BoxGeometry(.56, .74, .06), material.dark, 0, 0, .635);
        addMesh(craft, new THREE.BoxGeometry(.22, .56, .04), material.bright, .38, .02, .63);
        for (let i = -3; i <= 3; i += 1) {
            addMesh(craft, new THREE.BoxGeometry(.022, .48, .028), material.steel, .38 + i * .026, .02, .655);
        }
        decal(craft, 'MAMTA SCRO', -.04, .31, .672, .44, '#d9ffa0');
    }

    // Dual Star Trackers (angled optical star-field navigation hoods)
    for (const side of [-1, 1]) {
        const tracker = new THREE.Group();
        tracker.position.set(side * .48, .38, .38);
        tracker.rotation.set(.56, side * .45, 0);
        addMesh(tracker, new THREE.CylinderGeometry(.055, .072, .16, 18), material.dark);
        addMesh(tracker, new THREE.CylinderGeometry(.045, .045, .02, 18), laserLensMat, 0, .075, 0);
        craft.add(tracker);
    }

    // 4 Corner Cold-Gas RCS Attitude Thruster Quads
    for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
            const quad = addMesh(craft, new THREE.CylinderGeometry(.026, .038, .07, 12), material.steel, sx * .58, sy * .44, .44);
            quad.rotation.x = Math.PI / 2;
            quad.rotation.z = -sx * .45;
        }
    }

    // ------------------------------------------------------------------
    // 2. MODERN EARTH-OBSERVATION TELESCOPE + SAR PHASED-ARRAY PAYLOAD
    // ------------------------------------------------------------------
    // Primary Multispectral Telescope Aperture (front nadir bay)
    const optics = new THREE.Group();
    optics.position.set(-.08, -.06, .66);
    optics.rotation.x = Math.PI / 2;
    craft.add(optics);
    addMesh(optics, new THREE.CylinderGeometry(.175, .215, .32, 48), material.dark, 0, .08);
    addMesh(optics, new THREE.CylinderGeometry(.16, .16, .28, 40, 1, true), material.steel, 0, .10);
    ring(optics, .184, .016, .22, material.bright);
    ring(optics, .178, .009, .24, material.accent);
    // Deep sapphire optical lens + secondary mirror tripod spider inside baffle
    addMesh(optics, new THREE.SphereGeometry(.142, 28, 18), material.solar, 0, .07);
    addMesh(optics, new THREE.CylinderGeometry(.042, .042, .03, 18), material.foil, 0, .20);
    for (let s = 0; s < 3; s += 1) {
        const a = s * fullTurn / 3;
        const vane = addMesh(optics, new THREE.BoxGeometry(.010, .016, .14), material.bright,
            Math.sin(a) * .09, .20, Math.cos(a) * .09);
        vane.rotation.y = a;
    }

    // Deployable SAR Phased-Array Radar Wing (mounted on lower nadir deck, angled downward)
    const sarPanel = new THREE.Group();
    sarPanel.position.set(0, -.58, .38);
    sarPanel.rotation.x = .32;
    addMesh(sarPanel, new THREE.BoxGeometry(1.08, .038, .44), material.dark);
    addMesh(sarPanel, new THREE.BoxGeometry(1.02, .042, .38), material.steel);
    for (let col = -4; col <= 4; col += 1) {
        addMesh(sarPanel, new THREE.BoxGeometry(.075, .048, .34), copperMat, col * .11, 0, 0);
    }
    addMesh(sarPanel, new THREE.CylinderGeometry(.024, .024, .22, 12), material.bright, -.28, .12, -.12);
    addMesh(sarPanel, new THREE.CylinderGeometry(.024, .024, .22, 12), material.bright, .28, .12, -.12);
    craft.add(sarPanel);

    // ------------------------------------------------------------------
    // 3. TOP PAYLOAD DECK: KA-BAND DISH + DUAL LASER ISL TERMINALS + S-BAND
    // ------------------------------------------------------------------
    const dish = new THREE.Group();
    dish.position.set(.04, .54, .06);
    dish.rotation.x = .58;
    craft.add(dish);
    craft.userData.dish = dish;
    addMesh(dish, new THREE.CylinderGeometry(.07, .12, .22, 28), material.dark, 0, .02, 0);
    lathe(dish, [[0, .14], [.21, .17], [.35, .24], [.47, .35], [.47, .37],
        [.35, .29], [.21, .21], [0, .18]], material.bright, 72);
    ring(dish, .47, .016, .36, material.bright);
    for (let i = 0; i < 3; i += 1) {
        const a = i * fullTurn / 3;
        const strut = addMesh(dish, new THREE.CylinderGeometry(.011, .011, .40, 8), material.steel,
            Math.sin(a) * .21, .36, Math.cos(a) * .21);
        strut.rotation.z = Math.sin(a) * .56;
        strut.rotation.x = -Math.cos(a) * .56;
    }
    addMesh(dish, new THREE.CylinderGeometry(.032, .036, .28, 18), material.dark, 0, .33, 0);
    addMesh(dish, new THREE.SphereGeometry(.065, 18, 12), material.foil, 0, .49, 0);
    ring(dish, .074, .01, .46, material.accent);

    // Dual Optical Laser Inter-Satellite Link (ISL) Turrets on top deck corners
    for (const side of [-1, 1]) {
        const laser = new THREE.Group();
        laser.position.set(side * .42, .58, -.16);
        laser.rotation.y = side * .45;
        addMesh(laser, new THREE.CylinderGeometry(.055, .075, .14, 18), material.dark);
        const head = addMesh(laser, new THREE.SphereGeometry(.072, 18, 14), material.bright, 0, .10, 0);
        head.scale.set(1, .85, 1.15);
        addMesh(laser, new THREE.CylinderGeometry(.044, .048, .08, 18), material.dark, 0, .10, .06).rotation.x = Math.PI / 2;
        addMesh(laser, new THREE.CylinderGeometry(.034, .034, .02, 16), laserLensMat, 0, .10, .10).rotation.x = Math.PI / 2;
        craft.add(laser);
    }

    // S-Band Helical TT&C Telemetry Antenna Mast
    addMesh(craft, new THREE.CylinderGeometry(.018, .024, .34, 12), material.steel, -.42, .68, .22);
    for (let h = 0; h < 4; h += 1) {
        ring(craft, .038, .007, .64 + h * .05, material.accent).position.set(-.42, .64 + h * .05, .22);
    }

    // ------------------------------------------------------------------
    // 4. AFT LAUNCH ADAPTER RING & HALL-EFFECT ION THRUSTER + PLASMA RING
    // ------------------------------------------------------------------
    const aftY = -busHeight / 2 - .06;
    ring(craft, .38, .034, aftY - .02, material.steel);
    ring(craft, .40, .014, aftY - .05, material.dark);
    addMesh(craft, new THREE.CylinderGeometry(.22, .26, .16, 32), material.dark, 0, aftY - .08, 0);
    addMesh(craft, new THREE.TorusGeometry(.16, .032, 12, 32), material.bright, 0, aftY - .15, 0).rotation.x = Math.PI / 2;

    // Glowing Hall-Effect Ion Thruster Plasma Ring
    const ionGlowMat = new THREE.MeshBasicMaterial({
        color: '#5ce8ff', transparent: true, opacity: .88, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const ionPlumeMat = new THREE.MeshBasicMaterial({
        color: '#2aa8ff', transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const ionRing = addMesh(craft, new THREE.TorusGeometry(.13, .022, 12, 32), ionGlowMat, 0, aftY - .17, 0);
    ionRing.rotation.x = Math.PI / 2;
    const ionCore = addMesh(craft, new THREE.CylinderGeometry(.14, .24, .34, 24, 1, true), ionPlumeMat, 0, aftY - .34, 0);
    craft.userData.ionMaterials = [ionGlowMat, ionPlumeMat];
    craft.userData.ionCore = ionCore;

    // ------------------------------------------------------------------
    // 5. ARTICULATED SADA SOLAR ARRAY WINGS (3-PANEL GAAS ARRAYS)
    // ------------------------------------------------------------------
    for (const side of [-1, 1]) {
        // Solar Array Drive Assembly (SADA) rotary actuator & deployable truss yoke
        addMesh(craft, new THREE.CylinderGeometry(.075, .085, .16, 20), material.dark, side * .72, 0, 0).rotation.z = Math.PI / 2;
        addMesh(craft, new THREE.CylinderGeometry(.045, .045, .18, 16), material.accent, side * .84, 0, 0).rotation.z = Math.PI / 2;

        const wingRoot = new THREE.Group();
        wingRoot.position.set(side * .88, 0, 0);
        wingRoot.rotation.x = .48;
        craft.add(wingRoot);

        // Carbon-fiber V-yoke boom connecting SADA to inner solar panel
        for (const zOff of [-.18, .18]) {
            const strut = addMesh(wingRoot, new THREE.CylinderGeometry(.014, .014, .34, 8), material.steel,
                side * .15, 0, zOff * .5);
            strut.rotation.z = Math.PI / 2;
            strut.rotation.y = side * (zOff > 0 ? -.45 : .45);
        }

        let parentGroup = wingRoot;
        const segments = [];
        for (let section = 0; section < 3; section += 1) {
            const pivot = new THREE.Group();
            pivot.position.set(section === 0 ? side * .28 : side * .62, 0, 0);
            parentGroup.add(pivot);

            const center = side * .30;
            addMesh(pivot, new THREE.BoxGeometry(.58, .036, .92), material.bright, center, 0, 0);
            addMesh(pivot, new THREE.BoxGeometry(.55, .042, .88), material.dark, center, .006, 0);
            addMesh(pivot, new THREE.BoxGeometry(.53, .014, .84), material.solar, center, .028, 0);
            // Copper power busbar along panel spine
            addMesh(pivot, new THREE.BoxGeometry(.56, .016, .028), copperMat, center, -.020, 0);

            if (section < 2) {
                addMesh(pivot, new THREE.CylinderGeometry(.022, .022, .22, 12), material.accent, side * .61, 0, 0).rotation.x = Math.PI / 2;
            }
            segments.push({ pivot, side, section });
            parentGroup = pivot;
        }
        craft.userData.wings.push({ wingRoot, segments, side });
    }

    return craft;
}
