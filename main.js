/**
 * ═══════════════════════════════════════════════════════════
 *  CASA MODELO — Recorrido Guiado 3D
 *  MVP de Tour Inmobiliario con Three.js
 *
 *  Arquitectura:
 *   1. SceneBuilder   → construye geometría de la casa
 *   2. WaypointSystem → define puntos de recorrido
 *   3. ZoneSystem     → detecta en qué habitación está la cámara
 *   4. NarrationSystem→ TTS + UI de curiosidades
 *   5. TourController → orquesta el movimiento automático
 *   6. MinimapRenderer→ mini-mapa 2D top-down
 *   7. App            → init, loop y eventos
 * ═══════════════════════════════════════════════════════════
 */

'use strict';

/* ── Constantes globales ───────────────────────────────── */
const FLOOR_SIZE = 17;   // Reducido para evitar espacios vacíos excesivos
const WALL_H = 3.4;      // Altura de paredes (techos altos estilo contemporáneo)
const LERP_SPEED = 0.028; // Suavidad del movimiento (0 = inmóvil, 1 = instantáneo)
const ZONE_DWELL = 2200;  // ms que debe estar en zona antes de narrar

/* ╔══════════════════════════════════════════════════════════
   ║  1. SCENE BUILDER — Geometría de la casa (Modern Redesign)
   ╚══════════════════════════════════════════════════════════ */
const SceneBuilder = {

    /**
     * Crea todos los materiales reutilizables.
     * Paleta: blanco cálido, maderas claras/medias, concreto, vidrio.
     */
    createMaterials() {
        return {
            floor: new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.7, metalness: 0.1 }), // Madera cálida
            concrete: new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.95, metalness: 0.0 }),
            wallExt: new THREE.MeshStandardMaterial({ color: 0xfbd38d, roughness: 0.8 }), // Crema anaranjado exterior
            woodAccent: new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.8, metalness: 0.05 }),
            woodLight: new THREE.MeshStandardMaterial({ color: 0xc4b8a0, roughness: 0.8 }),
            tileBath: new THREE.MeshStandardMaterial({ color: 0xa8c4b8, roughness: 0.4, metalness: 0.1 }),
            countertop: new THREE.MeshStandardMaterial({ color: 0xe2d9ce, roughness: 0.25, metalness: 0.3 }),
            sofa: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 }),
            bed: new THREE.MeshStandardMaterial({ color: 0xc4a882, roughness: 0.95 }),
            glass: new THREE.MeshStandardMaterial({ color: 0x88aabb, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.3 }),
            glassPrivate: new THREE.MeshStandardMaterial({ color: 0x88aabb, transparent: true, opacity: 0.75, roughness: 0.1, metalness: 0.2 }), // Más opaco para privacidad
            door: new THREE.MeshStandardMaterial({ color: 0x3a2f1f, roughness: 0.7 }),
            metal: new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.2, metalness: 0.8 }),
            slatWall: new THREE.MeshStandardMaterial({ color: 0x9c7a5b, roughness: 0.8 }),
            stone: new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 1.0 }),
            carpet: new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 1.0 }), // Alfombra beige
            bathWhite: new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.2 }),
            art2: new THREE.MeshStandardMaterial({ color: 0x336699, roughness: 0.5 }),
            curtain: new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, roughness: 1.0 }),

            // Nuevos materiales modernos (User provided)
            modernWood: new THREE.MeshStandardMaterial({ color: 0xb38b5f, roughness: 0.75, metalness: 0.05 }),
            darkWood: new THREE.MeshStandardMaterial({ color: 0x3f2a1e, roughness: 0.7 }),
            blackMetal: new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4, metalness: 0.85 }),
            goldAccent: new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.9 }),
            fabricLight: new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.9 }),
            rug: new THREE.MeshStandardMaterial({ color: 0x6b5c47, roughness: 1.0 }),
            glassTable: new THREE.MeshStandardMaterial({ color: 0x99bbdd, transparent: true, opacity: 0.25, roughness: 0.1, metalness: 0.1 }),
            sink: new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.6, roughness: 0.2 }),
            toilet: new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.1 }),
            bathtub: new THREE.MeshStandardMaterial({ color: 0xf8f8f8, roughness: 0.15 }),
            grass: new THREE.MeshStandardMaterial({ color: 0x5a8c40, roughness: 1.0 }), 
            plants: new THREE.MeshStandardMaterial({ color: 0x2e4d23, roughness: 0.9 }), 
            stoneColumn: new THREE.MeshStandardMaterial({ color: 0x7a7a7a, roughness: 1.0 }), // Piedra
            asphalt: new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.9 }), // Calle
            cement: new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.8 }), // Piso marquesina
        };
    },

    /**
     * Helper: Crea una ventana con marco.
     */
    window(scene, w, h, x, y, z, orientation = 'z', M) {
        const frameSize = 0.12;
        const thickness = 0.06;
        const b = this.box.bind(this, scene);

        // Cristal
        b(orientation === 'x' ? thickness : w - frameSize, h - frameSize, orientation === 'x' ? h - frameSize : thickness, x, y, z, M.glass, false);

        // Marcos
        if (orientation === 'z') {
            b(w, frameSize, frameSize, x, y + h / 2, z, M.metal); // top
            b(w, frameSize, frameSize, x, y - h / 2, z, M.metal); // bottom
            b(frameSize, h, frameSize, x - w / 2, y, z, M.metal); // left
            b(frameSize, h, frameSize, x + w / 2, y, z, M.metal); // right
        } else {
            b(frameSize, frameSize, w, x, y + h / 2, z, M.metal);
            b(frameSize, frameSize, w, x, y - h / 2, z, M.metal);
            b(frameSize, h, frameSize, x, y, z - w / 2, M.metal);
            b(frameSize, h, frameSize, x, y, z + w / 2, M.metal);
        }
    },

    /**
     * Helper para cilindros (lámparas, floreros, etc.)
     */
    cylinder(scene, radiusTop, radiusBottom, height, radialSegments, x, y, z, mat, castShadow = true) {
        const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(x, y, z);
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
        scene.add(mesh);
        return mesh;
    },

    // Helper para TV moderna delgada
    createTV(scene, w, h, x, y, z) {
        const M = this.createMaterials();
        // Pantalla
        this.box(scene, w, h, 0.08, x, y, z, new THREE.MeshStandardMaterial({ color: 0x111111 }), false);
        // Marco negro delgado
        this.box(scene, w + 0.15, h + 0.15, 0.12, x, y, z, M.blackMetal, false);
    },

    // Helper para lámpara de techo / pendant
    createPendantLight(scene, x, y, z, scale = 1) {
        const M = this.createMaterials();
        // Cable
        const cable = new THREE.Mesh(
            new THREE.CylinderGeometry(0.02, 0.02, 1.8, 8),
            M.blackMetal
        );
        cable.position.set(x, y + 0.9, z);
        scene.add(cable);

        // Lámpara principal (forma moderna)
        this.cylinder(scene, 0.6 * scale, 0.4 * scale, 0.4 * scale, 32, x, y, z, M.goldAccent);
        this.cylinder(scene, 0.65 * scale, 0.65 * scale, 0.08, 32, x, y - 0.25 * scale, z, M.blackMetal);
    },

    /**
     * Helper: crea una caja y la añade a la escena.
     */
    box(scene, w, h, d, x, y, z, mat, castShadow = true) {
        const geo = new THREE.BoxGeometry(w, h, d);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(x, y, z);
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
        scene.add(mesh);
        return mesh;
    },

    /** Construye la escena completa */
    build(scene) {
        const M = this.createMaterials();
        const b = this.box.bind(this, scene);
        const w = this.window.bind(this, scene);
        const c = this.cylinder.bind(this, scene);

        /* ── ENTORNO EXTERIOR (ESTILO RESIDENCIAL AMERICANO) ── */
        b(200, 0.1, 200, 0, -0.1, 0, M.grass, false); 
        
        // Calle y Acera
        b(200, 0.1, 8, 0, 0.01, 15, M.asphalt, false);   // Calle
        b(200, 0.1, 2, 0, 0.02, 10, M.concrete, false); // Acera
        
        const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 });
        for (let i = 0; i < 20; i++) {
            const cx = (Math.random() - 0.5) * 120, cz = (Math.random() - 0.5) * 120;
            const cy = 15 + Math.random() * 10, cw = 4 + Math.random() * 8;
            b(cw, cw * 0.4, cw * 0.6, cx, cy, cz, cloudMat, false);
        }

        /* ── ESTRUCTURA PB (RED DISEÑO FRONTAL REFINADO) ── */
        const pbW = 17, pbD = 15;
        const frontZ = pbD / 2; // 7.5
        b(pbW, 0.2, pbD, 0, 0, 0, M.floor, false);
        
        // Paredes Exteriores (Norte, Oeste, Este)
        b(pbW, WALL_H, 0.25, 0, WALL_H / 2, -pbD / 2, M.wallExt); // Norte
        b(0.25, WALL_H, pbD, -pbW / 2, WALL_H / 2, 0, M.wallExt); // Oeste
        b(0.25, WALL_H, pbD, pbW / 2, WALL_H / 2, 0, M.wallExt);  // Este

        // Fachada SUR SEGMENTADA (Para que se vean puerta y ventanal)
        // Segmento Izquierdo
        b(2.0, WALL_H, 0.25, -7.5, WALL_H/2, frontZ, M.wallExt);
        // Segmento entre Ventana y Puerta
        b(0.5, WALL_H, 0.25, 0, WALL_H/2, frontZ, M.wallExt);
        // Segmento Derecho (detrás de la marquesina)
        b(5.0, WALL_H, 0.25, 6, WALL_H/2, frontZ, M.wallExt);
        // Dintel (parte superior de ventanas y puertas)
        b(10, 0.6, 0.25, -1.5, WALL_H - 0.3, frontZ, M.wallExt);

        // Marquesina (Carport) al FRENTE-DERECHA (Ajustada para no tocar la calle)
        const marqW = 5, marqD = 3.5;
        const marqZ = frontZ + marqD/2; // 7.5 + 1.75 = 9.25 (Termina en 11, justo en la acera)
        b(marqW, 0.2, marqD, 7, WALL_H - 0.2, marqZ, M.concrete, false); 
        b(marqW, 0.05, marqD, 7, 0.05, marqZ, M.stoneColumn, false); // Piso de piedra solicitado
        b(0.2, WALL_H, 0.2, 9.2, WALL_H/2, 10.8, M.metal);             
        b(0.2, WALL_H, 0.2, 4.8, WALL_H/2, 10.8, M.metal);

        // Columnas de Piedra en la Entrada (Enmarcando la puerta)
        b(0.8, WALL_H, 0.8, 0.2, WALL_H/2, frontZ + 0.3, M.stoneColumn);
        b(0.8, WALL_H, 0.8, 3.8, WALL_H/2, frontZ + 0.3, M.stoneColumn);

        // Camino de piedra y Arbustos pequeños acompañando la entrada (Solo en el jardín)
        b(3, 0.05, 1.5, 2, 0.06, 8.25, M.concrete); // Camino en el jardín
        for(let i=0; i<3; i++) {
            const sz = 7.8 + i*0.5; // Solo 3 arbustos por lado en la zona de jardín
            c(0.2, 0.2, 0.3, 8, 0.3, 0.15, sz, M.plants); 
            c(0.2, 0.2, 0.3, 8, 3.7, 0.15, sz, M.plants); 
        }

        // Jardín Frontal Restante (Ajustado para NO cubrir la acera)
        b(17, 0.1, 1.5, 0, 0.05, 8.25, M.grass, false); 

        // Pared interna: División Sala / Cocina
        b(0.2, WALL_H, 6, 0, WALL_H / 2, -pbD / 2 + 3, M.wallExt);

        // Techo PB / Suelo PA
        b(12, 0.25, 15, 2.5, WALL_H, 0, M.concrete, false);
        b(5, 0.25, 6, -6, WALL_H, -4.5, M.concrete, false);

        /* ── MOBILIARIO Y VENTANAS PB ── */
        // Fachada: [Ventanal Grande] [Columna] [Puerta Madera] [Columna] [Marquesina]
        b(2.2, 3.0, 0.2, 2, 1.5, frontZ, M.door); // Puerta de madera entre columnas
        w(6.5, 3.2, -3.5, 1.6, frontZ, 'z', M);    // Ventanal grande a la izquierda
        
        // Ventanas laterales
        w(4, 2.2, -pbW/2, 1.8, 4, 'x', M); 
        w(4, 2.2, pbW/2, 1.8, -4, 'x', M); 
        w(6, 2.5, 4, 1.5, -pbD/2, 'z', M); 

        b(3.5, 0.02, 3, -3, 0.11, -4, M.rug, false);
        b(3.2, 0.7, 1.1, -3, 0.45, -5, M.sofa);
        b(1.1, 0.7, 2.2, -5, 0.45, -3.5, M.sofa);
        this.createTV(scene, 2.2, 1.2, -8.3, 1.8, -6);
        
        // Cocina
        b(3.0, 0.9, 1.2, 5, 0.45, -2, M.woodAccent);
        b(3.2, 0.08, 1.4, 5, 0.94, -2, M.countertop);
        this.createPendantLight(scene, 5, WALL_H - 1.0, -2, 0.6);

        // Escalera (Vuelta a x=-7, pero con el hueco exacto en el techo)
        for (let i = 0; i < 14; i++) {
            // Empieza en z=-4 y sube hacia el sur (hacia z=1.0)
            b(2.5, 0.15, 0.6, -7, 0.1 + i * 0.25, -4 + i * 0.38, M.woodAccent);
        }

        /* ── PLANTA ALTA (SUITE + BALCON) ── */
        const uY = WALL_H + 0.1;
        const paW = 11, paD = 9;
        const paX = -3, paZ = -3;

        // Suelo PA COMPLETO (Suelo Suite + Gran Balcón)
        b(17, 0.2, 6, 0, uY, 4.5, M.floor, false); // Balcón
        b(14, 0.2, 9, 1.5, uY, -3, M.floor, false); // Suite derecha
        b(3, 0.2, 3.5, -7, uY, -5.75, M.floor, false); // Suite izq atrás hueco
        b(3, 0.2, 2, -7, uY, 1.5, M.floor, false);   // Suite izq frente hueco
        
        // Techo PA (Solo sobre la Suite)
        b(paW, 0.25, paD, paX, uY + WALL_H, paZ, M.concrete, false);

        // Paredes Exteriores PA (Segmentadas para el Ventanal)
        b(paW, WALL_H, 0.25, paX, uY + WALL_H / 2, paZ - paD / 2, M.wallExt); // Norte
        b(0.25, WALL_H, paD, paX - paW / 2, uY + WALL_H / 2, paZ, M.wallExt); // Oeste
        b(0.25, WALL_H, paD, paX + paW / 2, uY + WALL_H / 2, paZ, M.wallExt); // Este
        
        // Fachada SUR PA (Segmentada para el gran ventanal)
        b(1.0, WALL_H, 0.25, paX - 5, uY + WALL_H/2, paZ + paD/2, M.wallExt); // Esq Izq
        b(1.0, WALL_H, 0.25, paX + 5, uY + WALL_H/2, paZ + paD/2, M.wallExt); // Esq Der
        b(paW, 0.4, 0.25, paX, uY + WALL_H - 0.2, paZ + paD/2, M.wallExt);    // Dintel

        // VENTANAL GRANDE DEL SEGUNDO NIVEL (Acceso al Balcón)
        // He creado este gran ventanal de cristal de piso a techo para el aposento
        w(9, 3.2, paX, uY + 1.6, paZ + paD/2, 'z', M); 
        b(2.0, 3.0, 0.15, paX + 2, uY + 1.5, paZ + paD/2, M.glassPrivate); // Puerta integrada más opaca

        // Barandilla de Cristal (Muro de cristal) alrededor del balcón
        const railH = 1.1;
        // Frontal
        b(17, railH, 0.05, 0, uY + railH/2, 7.5, M.glass, false);
        // Lateral Derecho
        b(0.05, railH, 15, 8.5, uY + railH/2, 0, M.glass, false);
        // Trasero (parte no cubierta por suite)
        b(6, railH, 0.05, 5.5, uY + railH/2, -7.5, M.glass, false);

        // PÉRGOLA (Semi-techado) en la parte derecha del balcón
        for(let i=0; i<3; i++) {
            b(0.12, WALL_H, 0.12, 8.2, uY + WALL_H/2, -6 + i*6, M.woodAccent); // Columnas madera finas
            b(0.12, WALL_H, 0.12, 3.5, uY + WALL_H/2, -6 + i*6, M.woodAccent);
        }
        // Techo de lamas (slats) y Techo Translucido
        for(let i=0; i<15; i++) {
            b(5, 0.05, 0.1, 5.8, uY + WALL_H, -7 + i*1, M.woodAccent);
        }
        // Cubierta de cristal sobre la pérgola (Aun más opaca)
        const glassDark = M.glass.clone();
        glassDark.opacity = 0.85;
        b(5.5, 0.05, 15, 5.8, uY + WALL_H + 0.05, 0, glassDark, false);

        // Pared Interna Baño PA
        b(0.2, WALL_H, 4, paX + 1.5, uY + WALL_H / 2, paZ, M.wallExt);

        b(4, 0.02, 3, paX - 1, uY + 0.02, paZ - 1, M.rug, false);
        b(2.4, 0.4, 1.8, paX - 1, uY + 0.3, paZ - 2, M.bed);
        w(3.5, 2.2, paX - paW / 2, uY + 1.5, paZ - 1, 'x', M);

        // Baño Suite
        b(1.6, 0.15, 0.6, paX + 3.5, uY + 1.1, paZ - 1, M.countertop);
        c(0.35, 0.35, 0.15, 32, paX + 3.5, uY + 1.3, paZ - 1, M.sink);
        b(1.8, 0.6, 1.1, paX + 3.5, uY + 0.3, paZ + 2.5, M.bathtub);
        
        this.createPendantLight(scene, paX - 3, (uY + WALL_H) - 1.2, paZ, 0.7);

        console.log('%c✅ Escena Residencial Americana Completa', 'color:#c9a84c; font-size:14px');
    }
}


/* ╔══════════════════════════════════════════════════════════
   ║  2. WAYPOINT SYSTEM — Ruta del recorrido
   ╚══════════════════════════════════════════════════════════
   Cada waypoint define:
     pos     → posición objetivo de la cámara (THREE.Vector3)
     lookAt  → punto al que mira la cámara al llegar
     zone    → ID de zona para la narración
     label   → nombre visible en el HUD
     icon    → emoji del HUD
     dwell   → ms que la cámara "pausa" aquí (0 = sin pausa)
*/
const WAYPOINTS = [
    {
        pos: new THREE.Vector3(0, 1.8, 22),
        lookAt: new THREE.Vector3(0, 1.6, 7.5),
        zone: 'entrada',
        label: 'Vista desde la Calle',
        icon: '🏘️',
        dwell: 6000,
    },
    {
        pos: new THREE.Vector3(7, 1.7, 15),
        lookAt: new THREE.Vector3(7, 1.6, 10.5),
        zone: 'marquesina',
        label: 'Marquesina Frontal',
        icon: '🚗',
        dwell: 7500,
    },
    {
        pos: new THREE.Vector3(2, 1.7, 11),
        lookAt: new THREE.Vector3(2, 1.6, 7.5),
        zone: 'entrada',
        label: 'Fachada Principal',
        icon: '🚪',
        dwell: 7000,
    },
    {
        pos: new THREE.Vector3(-4, 1.7, -2.5),
        lookAt: new THREE.Vector3(-6, 1.5, -4.5),
        zone: 'sala',
        label: 'Sala Principal',
        icon: '🛋️',
        dwell: 8500,
    },
    {
        pos: new THREE.Vector3(4, 1.7, -1),
        lookAt: new THREE.Vector3(5, 1.5, -3),
        zone: 'cocina',
        label: 'Cocina',
        icon: '🍳',
        dwell: 8500,
    },
    {
        pos: new THREE.Vector3(-4, WALL_H + 1.75, -4),
        lookAt: new THREE.Vector3(-4, WALL_H + 1.5, -6),
        zone: 'habitacion',
        label: 'Habitación Principal',
        icon: '🛏️',
        dwell: 8500,
    },
    {
        pos: new THREE.Vector3(1, WALL_H + 1.75, -2.5),
        lookAt: new THREE.Vector3(1, WALL_H + 1.3, -1),
        zone: 'bano',
        label: 'Baño Principal',
        icon: '🛁',
        dwell: 6000,
    },
    {
        pos: new THREE.Vector3(5, WALL_H + 1.8, 4),
        lookAt: new THREE.Vector3(0, WALL_H + 1.6, 0),
        zone: 'balcon',
        label: 'Gran Balcón',
        icon: '🌅',
        dwell: 8000,
    },
];

/* ╔══════════════════════════════════════════════════════════
   ║  3. ZONE SYSTEM — Bounding boxes de habitaciones
   ╚══════════════════════════════════════════════════════════
   Cada zona tiene un Box3 (caja invisible) y los datos de
   narración asociados.
*/
const ZoneSystem = {

    zones: [
        {
            id: 'entrada',
            box: new THREE.Box3(
                new THREE.Vector3(-8.5, 0, 3),
                new THREE.Vector3(8.5, 4, 11)
            ),
            text: 'Observa la imponente fachada con su puerta de madera entre columnas de piedra y el gran ventanal que invita a ver el acogedor interior.',
            spoken: false,
        },
        {
            id: 'marquesina',
            box: new THREE.Box3(
                new THREE.Vector3(4.5, 0, 7.5),
                new THREE.Vector3(12, 4, 15)
            ),
            text: 'La marquesina frontal, integrada perfectamente en el diseño, ofrece un espacio techado y cómodo justo al frente de la propiedad.',
            spoken: false,
        },
        {
            id: 'sala',
            box: new THREE.Box3(
                new THREE.Vector3(-8.5, 0, -7.5),
                new THREE.Vector3(0, 4, 3)
            ),
            text: 'La sala de estar, ahora más acogedora, integra perfectamente el sofá de diseño con una vista limpia hacia el exterior.',
            spoken: false,
        },
        {
            id: 'cocina',
            box: new THREE.Box3(
                new THREE.Vector3(0, 0, -7.5),
                new THREE.Vector3(8.5, 4, 3)
            ),
            text: 'La zona de cocina y comedor optimiza cada metro cuadrado, manteniendo la isla central como el corazón social de la planta baja.',
            spoken: false,
        },
        {
            id: 'habitacion',
            box: new THREE.Box3(
                new THREE.Vector3(-8.5, 3.4, -7.5),
                new THREE.Vector3(2.5, 8, 1.5)
            ),
            text: 'En la planta alta, la suite principal ofrece un refugio privado con acceso directo al gran balcón exterior.',
            spoken: false,
        },
        {
            id: 'balcon',
            box: new THREE.Box3(
                new THREE.Vector3(-8.5, 3.4, 1.5),
                new THREE.Vector3(8.5, 8, 7.5)
            ),
            text: 'Este espacioso balcón combina zonas de sol con una pérgola de madera, todo protegido por una elegante barandilla de cristal.',
            spoken: false,
        },
    ],

    /**
     * Devuelve la zona en la que se encuentra un punto (Vector3).
     * @param {THREE.Vector3} point
     * @returns {object|null}
     */
    getZoneAt(point) {
        for (const zone of this.zones) {
            if (zone.box.containsPoint(point)) return zone;
        }
        return null;
    },

    /** Resetea el estado "spoken" para poder reiniciar recorrido */
    reset() {
        this.zones.forEach(z => z.spoken = false);
    },
};

/* ╔══════════════════════════════════════════════════════════
   ║  4. NARRATION SYSTEM — TTS + UI overlay
   ╚══════════════════════════════════════════════════════════ */
const NarrationSystem = {

    panel: null,
    textEl: null,
    isSpeaking: false,
    utterance: null,

    init() {
        this.panel = document.getElementById('narration-panel');
        this.textEl = document.getElementById('narration-text');

        // Precarga de voces (algunos navegadores la necesitan)
        if ('speechSynthesis' in window) {
            window.speechSynthesis.getVoices();
            window.speechSynthesis.onvoiceschanged = () => {
                window.speechSynthesis.getVoices();
            };
        }
    },

    /**
     * Muestra el panel con un texto y lo narra con TTS.
     * Respeta el flag zone.spoken para no repetir.
     * @param {object} zone
     */
    speak(zone) {
        if (zone.spoken) return;        // ya narrado → ignorar
        zone.spoken = true;

        const text = zone.text;

        // Mostrar UI
        this.showPanel(text);

        // SpeechSynthesis (Web API nativa)
        if ('speechSynthesis' in window) {
            // Cancelar cualquier audio previo para no encolar
            window.speechSynthesis.cancel();

            const utter = new SpeechSynthesisUtterance(text);
            utter.lang = 'es';
            utter.rate = 0.88;
            utter.pitch = 1.0;

            // Selección de voz mejorada
            const voices = window.speechSynthesis.getVoices();
            const esVoice = voices.find(v => v.lang.includes('es') && v.name.includes('Google'))
                || voices.find(v => v.lang.includes('es') && v.name.includes('Helena'))
                || voices.find(v => v.lang.startsWith('es'));

            if (esVoice) {
                utter.voice = esVoice;
                utter.lang = esVoice.lang;
            }

            utter.onstart = () => {
                console.log('Reproduciendo audio:', text);
                this.isSpeaking = true;
            };

            utter.onend = () => {
                this.isSpeaking = false;
            };

            utter.onerror = (e) => {
                console.error('Error de audio TTS:', e);
                this.isSpeaking = false;
            };

            window.speechSynthesis.speak(utter);
        } else {
            console.warn('SpeechSynthesis not supported in this browser.');
        }
    },

    showPanel(text) {
        this.textEl.textContent = text;
        this.panel.classList.remove('hidden');
        // Pequeño delay para que la transición CSS funcione
        requestAnimationFrame(() => {
            this.panel.classList.add('visible');
        });
    },

    hidePanel() {
        this.panel.classList.remove('visible');
        setTimeout(() => {
            this.panel.classList.add('hidden');
        }, 600);
        // Quitamos el cancel() de aquí para que no interrumpa el audio
        // si el panel se oculta por otras razones.
        this.isSpeaking = false;
    },
};

/* ╔══════════════════════════════════════════════════════════
   ║  5. TOUR CONTROLLER — Movimiento automático de cámara
   ╚══════════════════════════════════════════════════════════
   El recorrido opera con una máquina de estados simple:
     IDLE      → esperando inicio
     MOVING    → interpolando hacia el siguiente waypoint
     DWELLING  → pausa en el waypoint, detectando zona
     FINISHED  → último waypoint alcanzado
*/
const TourController = {

    state: 'IDLE',  // IDLE | MOVING | DWELLING | FINISHED
    currentWP: 0,       // índice del waypoint objetivo actual
    dwellTimer: 0,       // ms acumulados en estado DWELLING
    zoneTimer: 0,       // ms en la misma zona (para narración)
    lastZoneId: null,    // zona anterior (evita re-trigger)
    camera: null,
    targetPos: new THREE.Vector3(),
    targetLookAt: new THREE.Vector3(),
    currentLookAt: new THREE.Vector3(),  // suavizado de la dirección

    /* Rotación manual */
    manualPhi: 0,    // horizontal
    manualTheta: 0,  // vertical
    isDragging: false,
    lastMouse: { x: 0, y: 0 },

    /* Callbacks que el App registra */
    onZoneEnter: null,
    onWaypointChange: null,
    onFinish: null,

    init(camera) {
        this.camera = camera;
        // Posicionar la cámara en el primer waypoint de arranque
        const wp0 = WAYPOINTS[0];
        this.camera.position.copy(wp0.pos);
        this.currentLookAt.copy(wp0.lookAt);
        this.camera.lookAt(wp0.lookAt);
    },

    start() {
        this.currentWP = 0;
        this.state = 'MOVING';
        this._goToWaypoint(0);
    },

    reset() {
        this.state = 'IDLE';
        this.currentWP = 0;
        this.dwellTimer = 0;
        this.zoneTimer = 0;
        this.lastZoneId = null;
        const wp0 = WAYPOINTS[0];
        this.camera.position.copy(wp0.pos);
        this.currentLookAt.copy(wp0.lookAt);
        this.camera.lookAt(wp0.lookAt);
    },

    /** Configura el objetivo del movimiento para el waypoint i */
    _goToWaypoint(i) {
        const wp = WAYPOINTS[i];
        this.targetPos.copy(wp.pos);
        this.targetLookAt.copy(wp.lookAt);
        this.state = 'MOVING';
        if (this.onWaypointChange) this.onWaypointChange(i, wp);
    },

    /**
     * Llamado en cada frame desde el loop principal.
     * @param {number} delta — tiempo en ms desde el último frame
     */
    update(delta) {
        if (this.state === 'IDLE' || this.state === 'FINISHED') return;

        const cam = this.camera;
        const wp = WAYPOINTS[this.currentWP];

        /* ── MOVING: interpolación suave de posición y lookat ── */
        if (this.state === 'MOVING') {
            // Lerp posición
            cam.position.lerp(this.targetPos, LERP_SPEED);

            // Lerp lookat (interpolamos un Vector3 intermedio)
            this.currentLookAt.lerp(this.targetLookAt, LERP_SPEED * 1.5);

            // Aplicar lookAt base + rotación manual
            this._applyCameraLookAt();

            // ¿Llegamos suficientemente cerca?
            const dist = cam.position.distanceTo(this.targetPos);
            if (dist < 0.08) {
                cam.position.copy(this.targetPos);
                this.dwellTimer = 0;
                this.state = 'DWELLING';
            }
        }

        /* ── DWELLING: espera en el waypoint ─────────────────── */
        if (this.state === 'DWELLING') {
            this.dwellTimer += delta;

            // Detección de zona para narración
            const zone = ZoneSystem.getZoneAt(cam.position);
            if (zone) {
                if (zone.id !== this.lastZoneId) {
                    // Entró en zona nueva → resetear timer
                    this.zoneTimer = 0;
                    this.lastZoneId = zone.id;
                    if (this.onZoneEnter) this.onZoneEnter(zone, false);
                } else {
                    this.zoneTimer += delta;
                    // Si lleva más de ZONE_DWELL ms → narrar
                    if (this.zoneTimer >= ZONE_DWELL && !zone.spoken) {
                        if (this.onZoneEnter) this.onZoneEnter(zone, true);
                    }
                }
            }

            // ¿Terminó la pausa mínima? 
            // CONDICIÓN CRÍTICA: Solo avanzamos si se cumplió el dwell Y el audio terminó.
            if (this.dwellTimer >= wp.dwell && !NarrationSystem.isSpeaking) {
                const next = this.currentWP + 1;
                if (next < WAYPOINTS.length) {
                    this.currentWP = next;
                    this._goToWaypoint(next);
                } else {
                    this.state = 'FINISHED';
                    if (this.onFinish) this.onFinish();
                }
            }

            // Seguir aplicando la rotación manual durante la pausa
            this._applyCameraLookAt();
        }
    },

    /**
     * Calcula y aplica el lookAt final combinando la ruta automática con el offset manual.
     */
    _applyCameraLookAt() {
        // 1. Obtener dirección base hacia el objetivo actual
        const dir = new THREE.Vector3().subVectors(this.currentLookAt, this.camera.position).normalize();

        // 2. Convertir a coordenadas esféricas
        const sphere = new THREE.Spherical().setFromVector3(dir);

        // 3. Aplicar offset manual (ajustamos phi y theta)
        sphere.theta += this.manualPhi;
        sphere.phi = Math.max(0.1, Math.min(Math.PI - 0.1, sphere.phi + this.manualTheta));

        // 4. Convertir de vuelta a un punto de "mira" y aplicar
        const target = new THREE.Vector3().setFromSpherical(sphere).add(this.camera.position);
        this.camera.lookAt(target);
    },

    /** Manejo de eventos de ratón para rotación */
    handleMouseDown(x, y) {
        this.isDragging = true;
        this.lastMouse.x = x;
        this.lastMouse.y = y;
    },

    handleMouseMove(x, y) {
        if (!this.isDragging) return;
        const dx = x - this.lastMouse.x;
        const dy = y - this.lastMouse.y;

        // Sensibilidad
        this.manualPhi -= dx * 0.005;
        this.manualTheta -= dy * 0.005;

        this.lastMouse.x = x;
        this.lastMouse.y = y;
    },

    handleMouseUp() {
        this.isDragging = false;
    }
};

/* ╔══════════════════════════════════════════════════════════
   ║  6. MINIMAP RENDERER — Vista top-down 2D
   ╚══════════════════════════════════════════════════════════ */
const MinimapRenderer = {

    canvas: null,
    ctx: null,
    scale: 6.0,  // px por unidad de world-space
    offsetX: 80,
    offsetY: 80,

    init() {
        this.canvas = document.getElementById('minimap');
        this.ctx = this.canvas.getContext('2d');
    },

    /**
     * Convierte coordenada world → pixel en el minimap
     */
    toMap(x, z) {
        return {
            mx: this.offsetX + x * this.scale,
            my: this.offsetY + z * this.scale,
        };
    },

    draw(cameraPos, cameraDirection) {
        const ctx = this.ctx;
        const W = this.canvas.width;
        const H = this.canvas.height;

        ctx.clearRect(0, 0, W, H);

        // Fondo
        ctx.fillStyle = 'rgba(10,10,12,0.0)';
        ctx.fillRect(0, 0, W, H);

        // ── Habitaciones ──
        const rooms = [
            { x: -8.5, z: -7.5, w: 8.5, d: 10.5, color: '#1e1a15', label: 'Sala' },
            { x: 0, z: -7.5, w: 8.5, d: 10.5, color: '#151a1a', label: 'Cocina' },
            { x: -8.5, z: -7.5, w: 11, d: 9, color: '#1a1815', label: 'Suite' },
            { x: -8.5, z: 1.5, w: 17, d: 6, color: '#2a2825', label: 'Balcón' },
            { x: -2, z: 3, w: 10.5, d: 4.5, color: '#181512', label: 'Entrada' },
            { x: 4.5, z: 7.5, w: 5, d: 6, color: '#1a1a1c', label: 'Marq.' },
            { x: -20, z: 12, w: 40, d: 8, color: '#111111', label: 'Calle' },
            { x: -20, z: 9, w: 40, d: 3, color: '#222222', label: 'Acera' },
        ];

        rooms.forEach(r => {
            const { mx, my } = this.toMap(r.x, r.z);
            ctx.fillStyle = r.color;
            ctx.strokeStyle = 'rgba(201,168,76,0.25)';
            ctx.lineWidth = 1;
            ctx.fillRect(mx, my, r.w * this.scale, r.d * this.scale);
            ctx.strokeRect(mx, my, r.w * this.scale, r.d * this.scale);
            // Label
            ctx.fillStyle = 'rgba(201,168,76,0.5)';
            ctx.font = '8px DM Sans, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(r.label,
                mx + (r.w * this.scale) / 2,
                my + (r.d * this.scale) / 2 + 3
            );
        });

        // ── Cámara (punto dorado con dirección) ──
        const { mx: cx, my: cz } = this.toMap(cameraPos.x, cameraPos.z);
        // Triángulo indicando dirección
        ctx.save();
        ctx.translate(cx, cz);
        ctx.rotate(Math.atan2(cameraDirection.x, cameraDirection.z));
        ctx.fillStyle = '#c9a84c';
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(-4, 5);
        ctx.lineTo(4, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Halo
        ctx.beginPath();
        ctx.arc(cx, cz, 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(201,168,76,0.25)';
        ctx.fill();
    },
};

/* ╔══════════════════════════════════════════════════════════
   ║  7. APP — Init, loop principal, eventos UI
   ╚══════════════════════════════════════════════════════════ */
const App = {

    scene: null,
    camera: null,
    renderer: null,
    clock: new THREE.Clock(),

    /* Luces */
    lights: {},

    /* UI refs */
    ui: {
        splash: null,
        hud: null,
        canvas3d: null,
        zoneName: null,
        zoneIcon: null,
        progressFill: null,
        waypointDots: null,
        btnRestart: null,
        minimap: null,
    },

    init() {
        /* ── Referencias UI ─────────────────────────────────── */
        this.ui.splash = document.getElementById('splash');
        this.ui.hud = document.getElementById('hud');
        this.ui.canvas3d = document.getElementById('canvas3d');
        this.ui.zoneName = document.getElementById('zone-name');
        this.ui.zoneIcon = document.getElementById('zone-icon');
        this.ui.progressFill = document.getElementById('progress-fill');
        this.ui.waypointDots = document.getElementById('waypoint-dots');
        this.ui.btnRestart = document.getElementById('btn-restart');
        this.ui.minimap = document.getElementById('minimap');

        /* ── Three.js setup ─────────────────────────────────── */
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0xaaccff); // Azul cielo claro
        this.scene.fog = new THREE.FogExp2(0xaaccff, 0.015);

        this.camera = new THREE.PerspectiveCamera(
            72,                              // FOV amplio = sensación inmersiva
            window.innerWidth / window.innerHeight,
            0.1,
            80
        );

        this.renderer = new THREE.WebGLRenderer({
            canvas: this.ui.canvas3d,
            antialias: true,
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.1;

        /* ── Iluminación ─────────────────────────────────────── */
        this._setupLights();

        /* ── Construir escena ───────────────────────────────── */
        SceneBuilder.build(this.scene);

        /* ── Sistemas ───────────────────────────────────────── */
        TourController.init(this.camera);
        NarrationSystem.init();
        MinimapRenderer.init();

        /* ── Waypoint dots en HUD ───────────────────────────── */
        this._buildWaypointDots();

        /* ── Eventos ────────────────────────────────────────── */
        this._bindEvents();

        /* ── Callbacks del TourController ───────────────────── */
        TourController.onZoneEnter = (zone, shouldNarrate) => {
            this._updateZoneBar(zone);
            if (shouldNarrate) NarrationSystem.speak(zone);
        };

        TourController.onWaypointChange = (i, wp) => {
            this._updateWaypointDots(i);
            this._updateProgress(i);
            this.ui.zoneName.textContent = wp.label;
            this.ui.zoneIcon.textContent = wp.icon;

            // Solo ocultamos el panel si estamos en MOVING y vamos a un waypoint 
            // que NO es de la misma zona, o si el controlador lo decide.
            // Para simplificar: lo ocultamos solo si el siguiente waypoint NO tiene narración.
            if (TourController.state === 'MOVING') {
                NarrationSystem.hidePanel();
            }
        };

        TourController.onFinish = () => {
            this._onTourFinished();
        };

        /* ── Resize ──────────────────────────────────────────── */
        window.addEventListener('resize', () => this._onResize());

        /* ── Iniciar loop ───────────────────────────────────── */
        this._loop();
    },

    /* ── Luces de la escena ──────────────────────────────── */
    _setupLights() {
        // Luz ambiente general (tenue)
        const ambient = new THREE.AmbientLight(0xfff0e0, 0.35);
        this.scene.add(ambient);

        // Luz direccional principal (simula ventana)
        const sun = new THREE.DirectionalLight(0xffeedd, 1.2);
        sun.position.set(-8, 10, -6);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        sun.shadow.camera.near = 0.5;
        sun.shadow.camera.far = 50;
        sun.shadow.camera.left = sun.shadow.camera.bottom = -20;
        sun.shadow.camera.right = sun.shadow.camera.top = 20;
        sun.shadow.bias = -0.0005;
        this.scene.add(sun);

        // Luz de relleno (lado opuesto)
        const fill = new THREE.DirectionalLight(0xc0d8f0, 0.3);
        fill.position.set(10, 8, 8);
        this.scene.add(fill);

        // Point lights (simulan lámparas interiores)
        const makePoint = (x, y, z, intensity, color = 0xfff0c0) => {
            const pl = new THREE.PointLight(color, intensity, 10);
            pl.position.set(x, y, z);
            pl.castShadow = false;
            this.scene.add(pl);
            return pl;
        };
        makePoint(-6, 2.8, -6, 0.6);  // sala
        makePoint(7, 2.8, -4, 0.5);  // cocina
        makePoint(0, 2.8, 8, 0.5);   // entrada

        // Planta Alta
        makePoint(-7, 6, -7, 0.6);   // habitación suite
        makePoint(2, 6, -4, 0.5);    // baño suite

        // Luz cálida de lámpara de mesa (habitación suite)
        makePoint(-6.0, 4.4, -4.5, 1.2, 0xffcc66);
        makePoint(-10.0, 4.4, -4.5, 1.2, 0xffcc66);
    },

    /* ── Construir dots de waypoints ─────────────────────── */
    _buildWaypointDots() {
        const container = this.ui.waypointDots;
        container.innerHTML = '';
        WAYPOINTS.forEach((_, i) => {
            const dot = document.createElement('div');
            dot.className = 'wp-dot';
            dot.dataset.index = i;
            container.appendChild(dot);
        });
    },

    _updateWaypointDots(activeIndex) {
        const dots = this.ui.waypointDots.querySelectorAll('.wp-dot');
        dots.forEach((dot, i) => {
            dot.classList.toggle('active', i === activeIndex);
            dot.classList.toggle('visited', i < activeIndex);
        });
    },

    _updateProgress(waypointIndex) {
        const pct = (waypointIndex / (WAYPOINTS.length - 1)) * 100;
        this.ui.progressFill.style.width = pct + '%';
    },

    _updateZoneBar(zone) {
        // El label/icon ya se actualiza en onWaypointChange; aquí
        // podríamos añadir efectos si fuera necesario.
    },

    /* ── Fin del recorrido ──────────────────────────────────── */
    _onTourFinished() {
        this.ui.btnRestart.classList.remove('hidden');
        // Actualizar zona bar
        this.ui.zoneName.textContent = 'Recorrido completo';
        this.ui.zoneIcon.textContent = '🏁';
        this._updateProgress(WAYPOINTS.length - 1);
    },

    /* ── Eventos de botones ─────────────────────────────────── */
    _bindEvents() {
        /* Botón "Iniciar recorrido" en el splash */
        document.getElementById('btn-start').addEventListener('click', () => {
            // Ya no pedimos micrófono, solo iniciamos el audio manager si fuera necesario
            // pero para TTS basta con la interacción del usuario.

            // Precarga de voces TTS
            if ('speechSynthesis' in window) {
                window.speechSynthesis.getVoices();
            }

            this._startTour();
        });

        /* Eventos de ratón para rotación manual en el canvas */
        const canvas = this.ui.canvas3d;

        canvas.addEventListener('mousedown', (e) => {
            TourController.handleMouseDown(e.clientX, e.clientY);
        });

        window.addEventListener('mousemove', (e) => {
            TourController.handleMouseMove(e.clientX, e.clientY);
        });

        window.addEventListener('mouseup', () => {
            TourController.handleMouseUp();
        });

        // Soporte táctil
        canvas.addEventListener('touchstart', (e) => {
            if (e.touches.length > 0) {
                TourController.handleMouseDown(e.touches[0].clientX, e.touches[0].clientY);
            }
        }, { passive: true });

        window.addEventListener('touchmove', (e) => {
            if (e.touches.length > 0) {
                TourController.handleMouseMove(e.touches[0].clientX, e.touches[0].clientY);
            }
        }, { passive: true });

        window.addEventListener('touchend', () => {
            TourController.handleMouseUp();
        });

        /* Botón reiniciar */
        this.ui.btnRestart.addEventListener('click', () => {
            this._restartTour();
        });
    },

    /* ── Iniciar el recorrido ───────────────────────────────── */
    _startTour() {
        // Fade out splash
        this.ui.splash.classList.add('fade-out');
        setTimeout(() => {
            this.ui.splash.style.display = 'none';
        }, 900);

        // Fade in canvas
        this.ui.canvas3d.classList.add('visible');

        // Mostrar HUD y minimap
        this.ui.hud.classList.remove('hidden');
        this.ui.minimap.classList.remove('hidden');
        this.ui.minimap.classList.add('visible');

        // Inicializar dots
        this._updateWaypointDots(0);
        this._updateProgress(0);

        // Arrancar recorrido
        TourController.start();
    },

    /* ── Reiniciar el recorrido ─────────────────────────────── */
    _restartTour() {
        // Resetear sistemas
        TourController.reset();
        ZoneSystem.reset();
        NarrationSystem.hidePanel();

        // UI
        this.ui.btnRestart.classList.add('hidden');
        this.ui.zoneName.textContent = 'Entrada';
        this.ui.zoneIcon.textContent = '🚪';
        this._updateWaypointDots(0);
        this._updateProgress(0);

        // Pequeño delay para que la cámara "repose" antes de iniciar
        setTimeout(() => {
            TourController.start();
        }, 400);
    },

    /* ── Resize ─────────────────────────────────────────────── */
    _onResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    },

    /* ═══════════════════════════════════════════════════════
       LOOP PRINCIPAL — requestAnimationFrame
    ════════════════════════════════════════════════════════ */
    _loop() {
        requestAnimationFrame(() => this._loop());

        // Delta time en ms
        const delta = this.clock.getDelta() * 1000;

        // Actualizar recorrido
        TourController.update(delta);

        // Render 3D
        this.renderer.render(this.scene, this.camera);

        // Minimap (solo si el HUD está activo)
        if (!this.ui.hud.classList.contains('hidden')) {
            const dir = new THREE.Vector3();
            this.camera.getWorldDirection(dir);
            MinimapRenderer.draw(this.camera.position, dir);
        }
    },
};

/* ── Arrancar la aplicación cuando el DOM esté listo ───── */
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});