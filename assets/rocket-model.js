import * as THREE from './vendor/three.module.min.js';

const fullTurn = Math.PI * 2;
const cutAngle = Math.PI * .34;

function addMesh(parent, geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
}

function lathe(parent, profile, material, segments = 72, phiStart = 0, phiLength = fullTurn) {
    return addMesh(parent, new THREE.LatheGeometry(
        profile.map(([radius, elevation]) => new THREE.Vector2(radius, elevation)),
        segments, phiStart, phiLength
    ), material);
}

function ring(parent, radius, width, elevation, material, phiStart = 0, phiLength = fullTurn) {
    const band = addMesh(parent, new THREE.TorusGeometry(radius, width, 9, 72, phiLength), material, 0, elevation);
    band.rotation.x = Math.PI / 2;
    if (phiLength < fullTurn) band.rotation.z = phiStart - Math.PI / 2;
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

function curvedDecal(parent, lines, radius, y, height, arc, fgColor, bgColor = null) {
    const textureCanvas = document.createElement('canvas');
    textureCanvas.width = 768;
    textureCanvas.height = 256;
    const context = textureCanvas.getContext('2d');
    if (bgColor) {
        context.fillStyle = bgColor;
        context.fillRect(0, 0, 768, 256);
        context.fillStyle = '#d3fa56';
        context.fillRect(24, 16, 720, 8);
        context.fillRect(24, 232, 720, 8);
    }
    context.fillStyle = fgColor;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    if (lines.length === 1) {
        context.font = '800 84px Arial';
        context.fillText(lines[0], 384, 132);
    } else {
        context.font = '800 78px Arial';
        context.fillText(lines[0], 384, 90);
        context.fillText(lines[1], 384, 174);
    }
    const map = new THREE.CanvasTexture(textureCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    addMesh(
        parent,
        new THREE.CylinderGeometry(radius, radius, height, 32, 1, true, -arc / 2, arc),
        new THREE.MeshBasicMaterial({ map, transparent: !bgColor, depthWrite: Boolean(bgColor) }),
        0, y, 0
    );
}

function addCutShell(parent, outer, thickness, shellMat, edgeMat, sectioned, start, sweep) {
    if (!sectioned) {
        lathe(parent, outer, shellMat, 84, 0, fullTurn);
        return;
    }
    const inner = outer.map(([radius, height]) => [Math.max(0, radius - thickness), height]).reverse();
    const profile = outer.concat(inner, [outer[0]]);
    lathe(parent, profile, shellMat, 72, start, sweep);

    const shape = new THREE.Shape(profile.map(([r, y]) => new THREE.Vector2(r, y)));
    const face = new THREE.ShapeGeometry(shape);
    const faceA = addMesh(parent, face, edgeMat);
    faceA.rotation.y = start - Math.PI / 2 - .001;
    const faceB = addMesh(parent, face, edgeMat);
    faceB.rotation.y = start + sweep - Math.PI / 2 + .001;
}

export function createRocketAssembly(material, sectioned = false) {
    const vehicle = new THREE.Group();
    const start = sectioned ? cutAngle : 0;
    const sweep = sectioned ? fullTurn - 2 * cutAngle : fullTurn;

    const edgeMat = new THREE.MeshStandardMaterial({
        color: '#c9af82', roughness: .38, metalness: .72, side: THREE.DoubleSide,
    });
    const boardMat = new THREE.MeshStandardMaterial({
        color: '#9bd448', roughness: .28, metalness: .52, emissive: '#3e5e14', emissiveIntensity: .32, side: THREE.DoubleSide,
    });
    const copperMat = new THREE.MeshStandardMaterial({
        color: '#b86b3d', roughness: .36, metalness: .78, side: THREE.DoubleSide,
    });

    // 3 modular reusable sections (tankless architecture): Fairing, Avionics & Airframe, Aft Propulsion
    const fairingGroup = new THREE.Group();
    const airframeGroup = new THREE.Group();
    const aftGroup = new THREE.Group();
    vehicle.add(fairingGroup, airframeGroup, aftGroup);

    // ------------------------------------------------------------------
    // SECTION 01: PAYLOAD FAIRING & ENCLOSED RESEARCH SATELLITE PAYLOAD
    // ------------------------------------------------------------------
    addCutShell(fairingGroup, [
        [.57, 1.35], [.55, 1.56], [.47, 1.83], [.33, 2.15], [.17, 2.39], [.06, 2.47], [0, 2.49],
    ], .038, material.ceramic, edgeMat, sectioned, start, sweep);
    addCutShell(fairingGroup, [
        [.557, 1.46], [.561, 1.46], [.552, 1.54], [.548, 1.54],
    ], .012, material.accent, edgeMat, sectioned, start, sweep);

    if (sectioned) {
        // Payload Adapter Cone & Simultaneous Satellite + Space Telescope Payloads inside Fairing
        lathe(fairingGroup, [[.32, 1.36], [.22, 1.48], [.22, 1.51], [0, 1.51]], material.dark, 40);
        // Satellite payload (lower deck)
        const payload = new THREE.Group();
        payload.position.set(0, 1.66, 0);
        addMesh(payload, new THREE.BoxGeometry(.30, .24, .26), material.foil);
        addMesh(payload, new THREE.BoxGeometry(.32, .05, .28), material.dark, 0, .12, 0);
        for (const side of [-1, 1]) {
            addMesh(payload, new THREE.BoxGeometry(.032, .24, .22), material.solar, side * .18, 0, 0);
        }
        fairingGroup.add(payload);

        // Space Telescope optical module stacked above satellite for simultaneous deployment
        const telescope = new THREE.Group();
        telescope.position.set(0, 1.98, 0);
        addMesh(telescope, new THREE.CylinderGeometry(.125, .145, .26, 28), material.bright);
        ring(telescope, .135, .014, .11, material.accent);
        addMesh(telescope, new THREE.CylinderGeometry(.11, .11, .03, 24), material.solar, 0, .135, 0);
        fairingGroup.add(telescope);
    }

    // ------------------------------------------------------------------
    // SECTION 02: AVIONICS BAY, GRID FINS & TANKLESS COMPOSITE AIRFRAME
    // ------------------------------------------------------------------
    addCutShell(airframeGroup, [
        [.57, -1.36], [.57, 1.35],
    ], .042, material.ceramic, edgeMat, sectioned, start, sweep);
    addCutShell(airframeGroup, [
        [.571, .22], [.576, .22], [.576, .49], [.571, .49],
    ], .008, material.dark, edgeMat, sectioned, start, sweep);
    ring(airframeGroup, .571, .014, -1.11, material.bright, start, sweep);
    ring(airframeGroup, .571, .014, .91, material.bright, start, sweep);
    ring(airframeGroup, .573, .012, 1.34, material.dark, start, sweep);

    // Side structural raceways
    for (const side of [-1, 1]) {
        addMesh(airframeGroup, new THREE.BoxGeometry(.052, 2.05, .048), material.bright, side * .578, -.32, 0);
    }

    if (!sectioned) {
        decal(airframeGroup, 'MAMTA', 0, .35, .584, .53, '#d9ffa0');
        curvedDecal(airframeGroup, ['BHAGAT', 'SINGH'], .576, -.36, .42, 1.32, '#f2f7ee', '#151e19');
    } else {
        // Avionics Flight Computer Deck, Telemetry Ring & Control Modules
        addMesh(airframeGroup, new THREE.CylinderGeometry(.48, .48, .035, 36, 1, false, start, sweep), material.dark, 0, .82, 0);
        addMesh(airframeGroup, new THREE.CylinderGeometry(.48, .48, .035, 36, 1, false, start, sweep), material.dark, 0, 1.24, 0);
        addMesh(airframeGroup, new THREE.BoxGeometry(.42, .30, .22), material.dark, 0, 1.03, -.06);
        for (let i = -1; i <= 1; i += 1) {
            addMesh(airframeGroup, new THREE.BoxGeometry(.035, .24, .18), boardMat, i * .11, 1.03, .02);
        }
        addMesh(airframeGroup, new THREE.BoxGeometry(.26, .08, .04), material.accent, 0, 1.18, .07);

        // Tankless Composite Airframe: internal structural ring frames, stringers & central spine (no fuel tanks)
        for (const ribY of [.46, .04, -.38, -.80, -1.20]) {
            ring(airframeGroup, .505, .020, ribY, material.steel, start, sweep);
        }
        for (const angle of [Math.PI * .78, Math.PI, Math.PI * 1.22]) {
            addMesh(airframeGroup, new THREE.BoxGeometry(.032, 2.06, .042), material.dark,
                Math.sin(angle) * .495, -.27, Math.cos(angle) * .495).rotation.y = angle;
        }
        addMesh(airframeGroup, new THREE.CylinderGeometry(.052, .052, 2.12, 20), material.steel, 0, -.26, -.08);
        addMesh(airframeGroup, new THREE.CylinderGeometry(.12, .12, .04, 24), material.accent, 0, -.26, -.08);
    }

    for (let index = 0; index < 4; index += 1) {
        const angle = index * Math.PI / 2 + Math.PI / 4;
        const pod = new THREE.Group();
        pod.rotation.y = angle;
        addMesh(pod, new THREE.CylinderGeometry(.044, .048, .12, 12), material.dark, 0, 1.22, .58);
        const finFrame = new THREE.Group();
        finFrame.position.set(0, 1.22, .74);
        finFrame.rotation.x = .08;
        addMesh(finFrame, new THREE.BoxGeometry(.24, .022, .26), material.steel, 0, .09, 0);
        addMesh(finFrame, new THREE.BoxGeometry(.24, .022, .26), material.steel, 0, -.09, 0);
        addMesh(finFrame, new THREE.BoxGeometry(.022, .20, .26), material.steel, -.11, 0, 0);
        addMesh(finFrame, new THREE.BoxGeometry(.022, .20, .26), material.steel, .11, 0, 0);
        for (const offset of [-.05, 0, .05]) {
            addMesh(finFrame, new THREE.BoxGeometry(.009, .18, .24), material.bright, offset, 0, 0);
            addMesh(finFrame, new THREE.BoxGeometry(.22, .009, .24), material.bright, 0, offset, 0);
        }
        pod.add(finFrame);
        addMesh(pod, new THREE.BoxGeometry(.085, .14, .045), material.dark, 0, 1.38, .572);
        addMesh(pod, new THREE.CylinderGeometry(.016, .016, .04, 8), material.accent, -.024, 1.40, .595).rotation.x = Math.PI / 2;
        addMesh(pod, new THREE.CylinderGeometry(.016, .016, .04, 8), material.accent, .024, 1.40, .595).rotation.x = Math.PI / 2;
        airframeGroup.add(pod);
    }

    // ------------------------------------------------------------------
    // SECTION 03: PROPULSION BAY, THRUST SKIRT, NOZZLE & LANDING LEGS
    // ------------------------------------------------------------------
    addCutShell(aftGroup, [
        [.46, -2.25], [.54, -2.03], [.57, -1.54], [.57, -1.36],
    ], .042, material.dark, edgeMat, sectioned, start, sweep);
    ring(aftGroup, .554, .025, -2.07, material.accent, start, sweep);

    // Main Propulsion Nozzle Bell
    addCutShell(aftGroup, [
        [.31, -2.50], [.34, -2.43], [.27, -2.28], [.19, -2.14], [.21, -2.02],
    ], .028, sectioned ? copperMat : material.steel, edgeMat, sectioned, start, sweep);
    if (!sectioned) {
        addMesh(aftGroup, new THREE.CylinderGeometry(.26, .27, .023, 48), material.shadow, 0, -2.48);
    } else {
        // Internal Aft Thrust Dome, Propulsion Core & Actuator Mounts
        addMesh(aftGroup, new THREE.CylinderGeometry(.50, .50, .04, 36, 1, false, start, sweep), material.steel, 0, -1.42, 0);
        addMesh(aftGroup, new THREE.CylinderGeometry(.17, .21, .28, 24), material.titanium, 0, -1.86, 0);
        addMesh(aftGroup, new THREE.TorusGeometry(.11, .026, 10, 20), material.bright, -.16, -1.68, .05);
        addMesh(aftGroup, new THREE.TorusGeometry(.11, .026, 10, 20), material.bright, .16, -1.68, .05);
        addMesh(aftGroup, new THREE.CylinderGeometry(.15, .17, .22, 24, 1, false, start, sweep), copperMat, 0, -2.04, 0);
    }

    // 4 sculpted aft landing leg fairings + telescoping struts
    for (let index = 0; index < 4; index += 1) {
        const angle = index * Math.PI / 2;
        if (sectioned && (angle < start - .1 || angle > start + sweep + .1)) {
            if (Math.cos(angle) > .6) continue;
        }
        const rail = new THREE.Group();
        const fairing = addMesh(rail, new THREE.BoxGeometry(.10, .82, .085), material.dark, 0, -1.78, .595);
        fairing.rotation.x = .095;
        const strut = addMesh(rail, new THREE.CylinderGeometry(.024, .028, .54, 12), material.bright, 0, -1.48, .595);
        strut.rotation.x = -.16;
        addMesh(rail, new THREE.BoxGeometry(.048, .14, .024), material.accent, 0, -1.36, .635);
        addMesh(rail, new THREE.CylinderGeometry(.065, .082, .045, 16), material.steel, 0, -2.21, .645);
        rail.rotation.y = angle;
        aftGroup.add(rail);
    }

    if (!sectioned) {
        decal(aftGroup, 'SCRO', 0, -1.81, .642, .39, '#e0e9e0');
    }

    vehicle.userData.sections = {
        fairing: fairingGroup,
        airframe: airframeGroup,
        aft: aftGroup,
    };
    return vehicle;
}
