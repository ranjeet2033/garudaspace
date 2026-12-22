import * as THREE from './vendor/three.module.min.js';

const fullTurn = Math.PI * 2;
const cutAngle = Math.PI * .34;
const vertical = new THREE.Vector3(0, 1, 0);

function lpbfPrintSurface() {
    const width = 128;
    const height = 256;
    const data = new Uint8Array(width * height);
    let seed = 109;

    for (let y = 0; y < height; y += 1) {
        // Horizontal DMLS/LPBF laser-sintered micro-layer striations + powder grain
        const layerRidge = Math.sin(y * 1.45) * 26 + Math.sin(y * 0.42) * 12;
        for (let x = 0; x < width; x += 1) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            const powderGrain = ((seed >>> 24) - 128) * 0.24;
            const hatch = Math.sin(x * 0.65 + y * 0.35) * 7;
            data[y * width + x] = THREE.MathUtils.clamp(Math.round(128 + layerRidge + powderGrain + hatch), 0, 255);
        }
    }

    const texture = new THREE.DataTexture(data, width, height, THREE.RedFormat);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 5);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
}

export function nozzleFinishes(clipPlanes = null) {
    const lpbf = lpbfPrintSurface();
    const sintered = (color, roughness, metalness = .82, bumpScale = .018) => new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        bumpMap: lpbf,
        bumpScale,
        clippingPlanes: clipPlanes,
        clipShadows: true,
    });

    return {
        inconel: sintered('#58656a', .42, .84, .020),
        inconelDark: sintered('#2f3b3f', .48, .76, .018),
        lattice: sintered('#7a898f', .36, .86, .016),
        alloy: sintered('#aab8bc', .30, .90, .012),
        copper: sintered('#c26e3c', .32, .82, .015),
        copperHot: sintered('#d99254', .28, .84, .014),
        edge: Object.assign(sintered('#d6b984', .34, .78, .012), { side: THREE.DoubleSide }),
        sensor: sintered('#38574c', .44, .58, .010),
        accent: new THREE.MeshStandardMaterial({
            color: '#c6ec62',
            roughness: .38,
            metalness: .40,
            emissive: '#536a15',
            emissiveIntensity: .28,
            clippingPlanes: clipPlanes,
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

export function createNozzleAssembly(finishes, sectioned = false) {
    const assembly = new THREE.Group();
    const start = sectioned ? cutAngle : 0;
    const sweep = fullTurn - 2 * start;

    function wall(outer, thickness, finish) {
        const inner = outer.map(([radius, height]) => [Math.max(0, radius - thickness), height]).reverse();
        const profile = outer.concat(inner, [outer[0]]).map(([radius, height]) => new THREE.Vector2(radius, height));
        mesh(assembly, new THREE.LatheGeometry(profile, 84, start, sweep), finish);
        if (!sectioned) return;

        const face = new THREE.ShapeGeometry(new THREE.Shape(profile));
        const opening = mesh(assembly, face, finishes.edge);
        opening.rotation.y = start - Math.PI / 2 - .001;
        const opposite = mesh(assembly, face, finishes.edge);
        opposite.rotation.y = start + sweep - Math.PI / 2 + .001;
    }

    function printedFlange(radius, y, height, depth, finish) {
        const bevel = Math.min(height * .26, .03);
        wall([
            [radius - bevel, y - height / 2],
            [radius, y - height / 2 + bevel],
            [radius, y + height / 2 - bevel],
            [radius - bevel, y + height / 2],
        ], depth, finish);
    }

    // Parabolic Rao-style De Laval Contour (Throat at y = +0.72, Exit at y = -1.62)
    const contour = [
        [1.46, -1.62],
        [1.44, -1.46],
        [1.34, -1.26],
        [1.19, -1.02],
        [1.02, -.76],
        [.85, -.48],
        [.69, -.18],
        [.56, .12],
        [.47, .40],
        [.43, .62],
        [.43, .76],
        [.51, .98],
        [.63, 1.24],
        [.66, 1.46],
    ];

    // 1. Bi-Metallic Printed Nozzle Wall: Outer Inconel-718 Jacket + Inner GRCop-42 Copper Liner
    wall(contour, .068, finishes.inconel);
    wall(contour.map(([r, y]) => [r - .072, y]), .044, finishes.copper);

    // 2. Printed Upper Chamber Flange + Bolt Bosses + Throat Reinforcement Collar
    printedFlange(.78, 1.43, .14, .21, finishes.alloy);
    printedFlange(.72, 1.28, .09, .14, finishes.inconelDark);
    printedFlange(.55, .69, .13, .13, finishes.alloy);
    printedFlange(.58, .58, .05, .10, finishes.accent);

    // 3. Integrated 3D-Printed Lower Exit Collector Manifold (Toroidal Coolant Plenum)
    printedFlange(1.52, -1.56, .16, .15, finishes.inconelDark);
    printedFlange(1.55, -1.60, .06, .10, finishes.alloy);
    const exitPlenumCurve = new THREE.CatmullRomCurve3(
        Array.from({ length: 48 }, (_, i) => circularPoint(1.535, -1.46, (i / 48) * fullTurn)),
        true
    );
    if (!sectioned) {
        mesh(assembly, new THREE.TubeGeometry(exitPlenumCurve, 84, .058, 12, true), finishes.alloy);
    } else {
        const segPoints = Array.from({ length: 40 }, (_, i) => {
            const a = start + .03 + (i / 39) * (sweep - .06);
            return circularPoint(1.535, -1.46, a);
        });
        mesh(assembly, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(segPoints), 56, .058, 12, false), finishes.alloy);
    }

    // 4. Printed Hoop Stiffening Rings (with organic tapered fillets)
    for (const [r, y, h] of [
        [1.41, -1.27, .055],
        [1.24, -.98, .052],
        [1.06, -.68, .050],
        [.88, -.38, .048],
        [.71, -.06, .046],
        [.59, .26, .048],
    ]) {
        printedFlange(r, y, h, .062, finishes.lattice);
    }

    // 5. 3D-Printed Helical Diamond Iso-Grid Lattice Jacket (left & right cross-spirals)
    for (const dir of [-1, 1]) {
        const helixCurve = new THREE.CatmullRomCurve3(
            contour.slice(0, -2).map(([r, y], idx) => circularPoint(r + .014, y, dir * idx * .105))
        );
        const helixGeom = new THREE.TubeGeometry(helixCurve, 28, .016, 6, false);
        const ribAngles = Array.from({ length: 24 }, (_, i) => i * fullTurn / 24)
            .filter((a) => !sectioned || (a > start + .05 && a < start + sweep - .05));
        const helixMesh = new THREE.InstancedMesh(helixGeom, finishes.lattice, ribAngles.length);
        ribAngles.forEach((a, i) => helixMesh.setMatrixAt(i, new THREE.Matrix4().makeRotationY(a)));
        assembly.add(helixMesh);
    }

    // 6. 48 Printed Conformal Regenerative Cooling Channels (visible inside cutaway + subtle outer flutes)
    const channelCount = 48;
    const channelCurve = new THREE.CatmullRomCurve3(
        contour.map(([r, y]) => circularPoint(r - .120, y, 0))
    );
    const channelGeom = new THREE.TubeGeometry(channelCurve, 32, .012, 6, false);
    const channelAngles = Array.from({ length: channelCount }, (_, i) => i * fullTurn / channelCount)
        .filter((a) => !sectioned || (a > start + .035 && a < start + sweep - .035));
    const channels = new THREE.InstancedMesh(channelGeom, finishes.copperHot, channelAngles.length);
    channelAngles.forEach((a, i) => channels.setMatrixAt(i, new THREE.Matrix4().makeRotationY(a)));
    assembly.add(channels);

    // Printed upper & lower manifold distribution rings exposed in cutaway
    if (sectioned) {
        printedFlange(1.37, -1.50, .075, .065, finishes.copperHot);
        printedFlange(.58, 1.32, .075, .060, finishes.copperHot);
    }

    // 7. Printed Regenerative Coolant Return Risers & Sensor Bosses
    const riserAngles = [.82, 2.38, 3.92, 5.46]
        .filter((a) => !sectioned || (a > start + .12 && a < start + sweep - .12));
    for (const a of riserAngles) {
        const riserCurve = new THREE.CatmullRomCurve3([
            circularPoint(1.54, -1.44, a),
            circularPoint(1.40, -1.06, a + .04),
            circularPoint(1.02, -.42, a + .06),
            circularPoint(.68, .34, a + .04),
            circularPoint(.62, .74, a),
            circularPoint(.72, 1.24, a),
        ]);
        mesh(assembly, new THREE.TubeGeometry(riserCurve, 34, .036, 10, false), finishes.alloy);

        // Printed organic mounting gussets along each riser
        for (const t of [.18, .48, .82]) {
            const pt = riserCurve.getPointAt(t);
            const boss = mesh(assembly, new THREE.CylinderGeometry(.052, .062, .048, 12), finishes.inconelDark, pt);
            boss.quaternion.setFromUnitVectors(vertical, riserCurve.getTangentAt(t));
        }

        // Inlet flange coupling on exit manifold
        mesh(assembly, new THREE.CylinderGeometry(.065, .078, .09, 12), finishes.inconelDark,
            circularPoint(1.54, -1.44, a));
    }

    // Bolt collars on upper flange & exit collector
    for (const [radius, y, count, size] of [
        [.725, 1.505, 20, .026],
        [1.47, -1.50, 28, .022],
    ]) {
        const angles = Array.from({ length: count }, (_, i) => i * fullTurn / count)
            .filter((a) => !sectioned || (a > start + .06 && a < start + sweep - .06));
        const boltGeom = new THREE.CylinderGeometry(size * .82, size, .045, 6);
        const bolts = new THREE.InstancedMesh(boltGeom, finishes.alloy, angles.length);
        const marker = new THREE.Object3D();
        angles.forEach((a, i) => {
            marker.position.copy(circularPoint(radius, y, a));
            marker.rotation.y = a;
            marker.updateMatrix();
            bolts.setMatrixAt(i, marker.matrix);
        });
        assembly.add(bolts);
    }

    // Printed instrumentation / thermocouple ports near throat
    for (const a of [1.55, 4.70]) {
        if (sectioned && (a < start + .1 || a > start + sweep - .1)) continue;
        const port = mesh(assembly, new THREE.CylinderGeometry(.034, .046, .14, 12), finishes.sensor,
            circularPoint(.56, .69, a));
        port.rotation.z = Math.PI / 2;
        port.rotation.y = -a;
    }

    return assembly;
}
