import * as THREE from './vendor/three.module.min.js';

const fullTurn = Math.PI * 2;
const cutAngle = Math.PI * .34;
const vertical = new THREE.Vector3(0, 1, 0);
const forward = new THREE.Vector3(0, 0, 1);

function brushedSurface() {
    const width = 128;
    const height = 256;
    const data = new Uint8Array(width * height);
    let seed = 47;

    for (let y = 0; y < height; y += 1) {
        // Fine LPBF 3D-printed metal micro-layer striations + subtle powder grain
        const layerWave = Math.sin(y * 1.45) * 22 + Math.sin(y * 0.42) * 10;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const grain = 107 + (seed >>> 26);
        for (let x = 0; x < width; x += 1) {
            data[y * width + x] = THREE.MathUtils.clamp(Math.round(grain + layerWave + 5 * Math.sin(x * .39 + y)), 0, 255);
        }
    }

    const texture = new THREE.DataTexture(data, width, height, THREE.RedFormat);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2, 4);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
}

export function engineFinishes() {
    const brush = brushedSurface();
    const metal = (color, roughness, metalness = .76, bumpScale = .012) => new THREE.MeshStandardMaterial({
        color, roughness, metalness, bumpMap: brush, bumpScale,
    });

    return {
        bell: metal('#3f4b51', .40),
        alloy: metal('#a8b5b9', .28, .88),
        titanium: metal('#778287', .36, .81),
        rib: metal('#687980', .46, .67),
        dark: metal('#263235', .47, .64),
        edge: Object.assign(metal('#c9af82', .38, .72), { side: THREE.DoubleSide }),
        copper: metal('#b86b3d', .36, .78),
        brass: metal('#d4a756', .30, .84),
        insulation: metal('#48775f', .48, .46),
        chrome: metal('#dce6e4', .16, .95),
        accent: new THREE.MeshStandardMaterial({
            color: '#c6ec62', roughness: .4, metalness: .37, emissive: '#536a15', emissiveIntensity: .3,
        }),
    };
}

function mesh(group, geometry, material, position) {
    const part = new THREE.Mesh(geometry, material);
    if (position) part.position.copy(position);
    group.add(part);
    return part;
}

function circularPoint(radius, height, angle) {
    return new THREE.Vector3(radius * Math.sin(angle), height, radius * Math.cos(angle));
}

function buildImpeller(finishes, bladeColorMaterial) {
    const rotor = new THREE.Group();
    mesh(rotor, new THREE.CylinderGeometry(.042, .052, .09, 20), finishes.chrome);
    mesh(rotor, new THREE.CylinderGeometry(.13, .13, .022, 24), finishes.titanium, new THREE.Vector3(0, -.026, 0));
    const bladeGeom = new THREE.BoxGeometry(.095, .048, .012);
    for (let i = 0; i < 6; i += 1) {
        const blade = new THREE.Mesh(bladeGeom, bladeColorMaterial);
        const angle = i * fullTurn / 6;
        blade.position.set(Math.cos(angle) * .072, .006, Math.sin(angle) * .072);
        blade.rotation.y = -angle + .42;
        rotor.add(blade);
    }
    mesh(rotor, new THREE.ConeGeometry(.045, .055, 16), finishes.chrome, new THREE.Vector3(0, .062, 0));
    return rotor;
}

export function createEngineAssembly(finishes, sectioned = false) {
    const assembly = new THREE.Group();
    assembly.userData.impellers = [];
    const start = sectioned ? cutAngle : 0;
    const sweep = fullTurn - 2 * start;

    function wall(outer, thickness, finish) {
        const inner = outer.map(([radius, height]) => [radius - thickness, height]).reverse();
        const profile = outer.concat(inner, [outer[0]]).map(([radius, height]) => new THREE.Vector2(radius, height));
        mesh(assembly, new THREE.LatheGeometry(profile, 84, start, sweep), finish);
        if (!sectioned) return;

        const face = new THREE.ShapeGeometry(new THREE.Shape(profile));
        const opening = mesh(assembly, face, finishes.edge);
        opening.rotation.y = start - Math.PI / 2 - .001;
        const opposite = mesh(assembly, face, finishes.edge);
        opposite.rotation.y = start + sweep - Math.PI / 2 + .001;
    }

    function band(radius, y, height, depth, finish) {
        const bevel = Math.min(height * .24, .028);
        wall([
            [radius - bevel, y - height / 2],
            [radius, y - height / 2 + bevel],
            [radius, y + height / 2 - bevel],
            [radius - bevel, y + height / 2],
        ], depth, finish);
    }

    function collars(radius, y, count, radiusOfBolt = .044) {
        const angles = Array.from({ length: count }, (_, index) => index * fullTurn / count)
            .filter((angle) => !sectioned || (angle > start + .08 && angle < start + sweep - .08));
        const geometry = new THREE.CylinderGeometry(radiusOfBolt * .82, radiusOfBolt, .068, 6);
        const fasteners = new THREE.InstancedMesh(geometry, finishes.alloy, angles.length);
        const marker = new THREE.Object3D();

        angles.forEach((angle, index) => {
            marker.position.copy(circularPoint(radius, y, angle));
            marker.rotation.y = angle;
            marker.updateMatrix();
            fasteners.setMatrixAt(index, marker.matrix);
        });
        assembly.add(fasteners);
    }

    // Convergent-divergent De Laval nozzle bell
    const bellProfile = [
        [1.34, -1.78], [1.335, -1.66], [1.255, -1.54], [1.105, -1.40],
        [.93, -1.24], [.778, -1.065], [.645, -.89], [.546, -.71],
        [.484, -.53], [.485, -.42], [.529, -.30],
    ];
    wall(bellProfile, .075, finishes.bell);
    wall(bellProfile.map(([r, y]) => [r - .078, y]), .051, finishes.copper);

    // Outer stiffening bands & regenerative coolant exit manifold
    for (const [radius, y, height] of [
        [1.385, -1.737, .11], [1.343, -1.625, .054], [1.183, -1.468, .05],
        [1.013, -1.310, .057], [.837, -1.127, .043], [.597, -.774, .046],
    ]) {
        band(radius, y, height, .065, finishes.titanium);
    }

    // Outer 3D-printed helical diamond iso-grid lattice ribs
    for (const dir of [-1, 1]) {
        const stiffener = new THREE.CatmullRomCurve3(bellProfile.slice(1, -2)
            .map(([radius, height], idx) => circularPoint(radius + .016, height, dir * idx * .10)));
        const ribMesh = new THREE.TubeGeometry(stiffener, 22, .014, 5, false);
        const turns = Array.from({ length: 24 }, (_, index) => index * fullTurn / 24)
            .filter((angle) => !sectioned || (angle > start + .045 && angle < start + sweep - .045));
        const ribs = new THREE.InstancedMesh(ribMesh, finishes.rib, turns.length);
        turns.forEach((angle, index) => ribs.setMatrixAt(index, new THREE.Matrix4().makeRotationY(angle)));
        assembly.add(ribs);
    }

    // Internal copper regenerative cooling channels (48 printed conformal channels)
    if (sectioned) {
        const channelCurve = new THREE.CatmullRomCurve3(
            bellProfile.map(([radius, height]) => circularPoint(radius - .132, height, 0))
        );
        const channelGeom = new THREE.TubeGeometry(channelCurve, 26, .011, 5, false);
        const channelAngles = Array.from({ length: 48 }, (_, index) => index * fullTurn / 48)
            .filter((angle) => angle > start + .04 && angle < start + sweep - .04);
        const channels = new THREE.InstancedMesh(channelGeom, finishes.brass, channelAngles.length);
        channelAngles.forEach((angle, index) => channels.setMatrixAt(index, new THREE.Matrix4().makeRotationY(angle)));
        assembly.add(channels);

        // Lower regenerative coolant distribution ring
        band(1.24, -1.66, .065, .06, finishes.brass);
    }

    // Main Combustion Chamber & Throat Collar
    wall([[.521, -.40], [.607, -.245], [.628, -.12], [.633, .36], [.68, .51], [.70, .61]], .13, finishes.titanium);
    wall([[.391, -.40], [.474, -.245], [.495, -.11], [.501, .35], [.548, .51], [.568, .61]], .038, finishes.copper);
    band(.70, -.145, .13, .102, finishes.alloy);
    band(.705, .36, .07, .076, finishes.alloy);
    band(.705, -.217, .032, .071, finishes.insulation);
    band(.749, .56, .072, .10, finishes.accent);

    // Upper Powerhead & Turbopump Housing
    wall([[.71, .525], [.756, .607], [.762, .82], [.72, 1.21], [.67, 1.36], [.69, 1.50]], .155, finishes.dark);
    band(.792, .753, .11, .098, finishes.titanium);
    band(.763, 1.11, .065, .088, finishes.insulation);
    band(.876, 1.45, .21, .252, finishes.alloy);
    band(.894, 1.528, .058, .215, finishes.titanium);
    band(.69, 1.60, .15, .242, finishes.dark);
    collars(1.26, -1.677, 24, .034);
    collars(.806, 1.563, 18);
    collars(.65, .625, 14, .036);

    // Coaxial Swirl Injector Plate & Orifices (exposed in cutaway, seated at top of chamber)
    if (sectioned) {
        const injectorPlate = mesh(assembly, new THREE.CylinderGeometry(.535, .535, .065, 48, 1, false, start, sweep), finishes.brass);
        injectorPlate.position.y = .545;
        // Cut face edge for injector plate
        mesh(assembly, new THREE.BoxGeometry(.49, .065, .022), finishes.edge, circularPoint(.25, .545, start + .02));
        const plateSide1 = mesh(assembly, new THREE.BoxGeometry(.535, .065, .012), finishes.edge);
        plateSide1.position.set(Math.sin(start) * .267, .545, Math.cos(start) * .267);
        plateSide1.rotation.y = start - Math.PI / 2;
        const plateSide2 = mesh(assembly, new THREE.BoxGeometry(.535, .065, .012), finishes.edge);
        plateSide2.position.set(Math.sin(start + sweep) * .267, .545, Math.cos(start + sweep) * .267);
        plateSide2.rotation.y = start + sweep - Math.PI / 2;

        // Visible coaxial injector nozzles protruding into upper chamber
        const nozzlePinGeom = new THREE.CylinderGeometry(.024, .032, .085, 12);
        const rings = [
            { r: .12, count: 5 },
            { r: .26, count: 10 },
            { r: .40, count: 14 },
        ];
        for (const ringSpec of rings) {
            for (let i = 0; i < ringSpec.count; i += 1) {
                const a = i * fullTurn / ringSpec.count;
                if (a > start - .05 && a < start + sweep + .05) {
                    mesh(assembly, nozzlePinGeom, finishes.copper, circularPoint(ringSpec.r, .488, a));
                } else if (Math.cos(a) < .28) {
                    mesh(assembly, nozzlePinGeom, finishes.copper, circularPoint(ringSpec.r, .488, a));
                }
            }
        }

        // Preburner / Gas Generator Chamber (center-top powerhead)
        const preburner = mesh(assembly, new THREE.CylinderGeometry(.17, .19, .30, 28, 1, false, Math.PI * .3, Math.PI * 1.4), finishes.titanium);
        preburner.position.set(0, 1.38, -.08);
        mesh(assembly, new THREE.CylinderGeometry(.135, .145, .24, 24, 1, false, Math.PI * .3, Math.PI * 1.4), finishes.copper,
            new THREE.Vector3(0, 1.38, -.08));

        // Central Drive Shaft & Turbine Rotor Wheel
        const turbineShaft = new THREE.Group();
        turbineShaft.position.set(0, 1.15, -.04);
        mesh(turbineShaft, new THREE.CylinderGeometry(.032, .032, .48, 16), finishes.chrome);
        const turbineDisc = buildImpeller(finishes, finishes.brass);
        turbineDisc.position.y = .02;
        turbineShaft.add(turbineDisc);
        assembly.add(turbineShaft);
        assembly.userData.turbineShaft = turbineShaft;

        // Horizontal Gear Drive Cross-Shaft connecting central turbine to left/right turbopumps
        mesh(assembly, new THREE.CylinderGeometry(.024, .024, .72, 14), finishes.chrome,
            new THREE.Vector3(0, 1.13, .04)).rotation.z = Math.PI / 2;

        // Left (LOX) & Right (Fuel) Turbopump Volutes + Spinning Impellers + Injector Feed Ducts
        for (const side of [-1, 1]) {
            const px = side * .33;
            const py = 1.13;
            const pz = .06;

            // Open-front machined volute housing
            const volute = mesh(assembly, new THREE.TorusGeometry(.16, .048, 14, 28, Math.PI * 1.45), finishes.titanium,
                new THREE.Vector3(px, py, pz));
            volute.rotation.z = side === -1 ? .45 : 2.3;
            mesh(assembly, new THREE.CylinderGeometry(.155, .155, .04, 24), finishes.dark,
                new THREE.Vector3(px, py, pz - .055)).rotation.x = Math.PI / 2;

            // Spinning centrifugal impeller inside each turbopump
            const impeller = buildImpeller(finishes, side === -1 ? finishes.alloy : finishes.copper);
            impeller.position.set(px, py, pz + .01);
            impeller.rotation.x = Math.PI / 2;
            assembly.add(impeller);
            assembly.userData.impellers.push({ group: impeller, dir: side });

            // Top propellant inlet flange feeding the turbopump
            const inletCurve = new THREE.CatmullRomCurve3([
                new THREE.Vector3(side * .42, 1.66, .08),
                new THREE.Vector3(side * .38, 1.45, .12),
                new THREE.Vector3(px, py + .14, pz + .04),
            ]);
            mesh(assembly, new THREE.TubeGeometry(inletCurve, 16, .052, 12, false), finishes.alloy);
            mesh(assembly, new THREE.CylinderGeometry(.074, .074, .045, 16), finishes.dark,
                new THREE.Vector3(side * .42, 1.66, .08));

            // Discharge duct routing pressurized propellant from turbopump down into the injector manifold
            const feedCurve = new THREE.CatmullRomCurve3([
                new THREE.Vector3(px - side * .06, py - .14, pz + .04),
                new THREE.Vector3(side * .28, .86, .09),
                new THREE.Vector3(side * .22, .62, .05),
            ]);
            mesh(assembly, new THREE.TubeGeometry(feedCurve, 16, .045, 12, false), finishes.alloy);

            // Actuator valve housing beside turbopump + butterfly valve flange with indicator ring
            mesh(assembly, new THREE.CylinderGeometry(.055, .055, .13, 14), finishes.insulation,
                new THREE.Vector3(side * .44, .88, .12));
            mesh(assembly, new THREE.CylinderGeometry(.072, .072, .048, 16), finishes.dark,
                new THREE.Vector3(side * .38, 1.48, .12)).rotation.z = side * .22;
            mesh(assembly, new THREE.TorusGeometry(.068, .012, 8, 18), finishes.accent,
                new THREE.Vector3(side * .38, 1.48, .12)).rotation.x = Math.PI / 2;
        }

        // Turbine Exhaust Dump Duct (routes preburner exhaust down along outer chamber jacket)
        const dumpCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 1.15, -.14),
            new THREE.Vector3(-.22, .92, -.24),
            new THREE.Vector3(-.44, .46, -.28),
            new THREE.Vector3(-.52, -.12, -.22),
            new THREE.Vector3(-.46, -.52, -.14),
        ]);
        mesh(assembly, new THREE.TubeGeometry(dumpCurve, 24, .036, 10, false), finishes.titanium);

        // Chamber Spark Igniter & Pressure Sensor Probe entering upper chamber
        const igniter = mesh(assembly, new THREE.CylinderGeometry(.024, .028, .26, 14), finishes.chrome,
            new THREE.Vector3(.42, .35, .16));
        igniter.rotation.z = 1.05;
        mesh(assembly, new THREE.SphereGeometry(.026, 10, 8), finishes.accent,
            new THREE.Vector3(.31, .30, .16));
    } else {
        const cap = mesh(assembly, new THREE.CylinderGeometry(.57, .635, .10, 64), finishes.titanium);
        cap.position.y = 1.65;
        const inset = mesh(assembly, new THREE.CylinderGeometry(.34, .38, .08, 48), finishes.dark);
        inset.position.y = 1.72;
    }

    // Gimbal Mount & Thrust Vector Control (TVC) Hydraulic Actuators (visible in both views)
    const gimbalBase = mesh(assembly, new THREE.CylinderGeometry(.22, .32, .18, 32), finishes.dark, new THREE.Vector3(0, 1.74, 0));
    gimbalBase.castShadow = false;
    mesh(assembly, new THREE.SphereGeometry(.14, 24, 16), finishes.chrome, new THREE.Vector3(0, 1.88, 0));
    const thrustRing = mesh(assembly, new THREE.TorusGeometry(.56, .042, 12, 48), finishes.alloy, new THREE.Vector3(0, 2.02, 0));
    thrustRing.rotation.x = Math.PI / 2;

    for (const side of [-1, 1]) {
        const topAnchor = new THREE.Vector3(side * .54, 2.00, -.12);
        const botAnchor = new THREE.Vector3(side * .76, 1.50, -.12);
        const dir = new THREE.Vector3().subVectors(botAnchor, topAnchor);
        const len = dir.length();
        const mid = new THREE.Vector3().addVectors(topAnchor, botAnchor).multiplyScalar(.5);
        const cyl = mesh(assembly, new THREE.CylinderGeometry(.038, .038, len * .55, 14), finishes.dark,
            new THREE.Vector3().lerpVectors(topAnchor, botAnchor, .32));
        cyl.quaternion.setFromUnitVectors(vertical, dir.clone().normalize());
        const rod = mesh(assembly, new THREE.CylinderGeometry(.021, .021, len * .55, 14), finishes.chrome,
            new THREE.Vector3().lerpVectors(topAnchor, botAnchor, .70));
        rod.quaternion.setFromUnitVectors(vertical, dir.clone().normalize());
        mesh(assembly, new THREE.SphereGeometry(.045, 12, 10), finishes.accent, mid);
    }

    // External propellant transfer manifolds & ferrules
    const clampShape = new THREE.TorusGeometry(.119, .028, 9, 20);
    const connectorShape = new THREE.CylinderGeometry(.095, .13, .205, 10);
    for (const angle of [.98, 2.23, 4.02, 5.31]) {
        const pipe = new THREE.CatmullRomCurve3([
            circularPoint(.70, 1.57, angle),
            circularPoint(.97, 1.42, angle + .055),
            circularPoint(1.04, 1.13, angle + .085),
            circularPoint(.999, .80, angle + .075),
            circularPoint(.84, .54, angle + .044),
            circularPoint(.68, .453, angle),
        ]);
        mesh(assembly, new THREE.TubeGeometry(pipe, 28, .071, 12, false), finishes.alloy);

        for (const progress of [.24, .63, .85]) {
            const ferrule = mesh(assembly, clampShape, finishes.dark, pipe.getPointAt(progress));
            ferrule.quaternion.setFromUnitVectors(forward, pipe.getTangentAt(progress));
        }

        const connector = mesh(assembly, connectorShape, finishes.titanium, pipe.getPointAt(.03));
        connector.quaternion.setFromUnitVectors(vertical, pipe.getTangentAt(.03));
    }

    // External avionics & sensor manifolds
    const block = new THREE.BoxGeometry(.47, .31, .235);
    for (const angle of [1.34, 3.10, 4.90]) {
        const plate = mesh(assembly, block, finishes.dark, circularPoint(.766, 1.01, angle));
        plate.rotation.y = angle;
        const insert = mesh(assembly, new THREE.BoxGeometry(.325, .146, .020),
            finishes.titanium, circularPoint(.889, 1.01, angle));
        insert.rotation.y = angle;
    }

    return assembly;
}
