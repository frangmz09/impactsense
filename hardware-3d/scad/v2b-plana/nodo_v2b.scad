// ============================================================
// ImpactSense - carcasa del nodo v2b (plana, en linea)
//   Todo en un solo piso, a lo largo de la tibia:
//     [zona electronica: TP4056 + SuperMini | GY-521] [bateria]
//   BASE rigida (ABS; PLA o PETG tambien sirven): piso de 3 mm, GY-521
//        atornillado (M2 desde abajo, cabeza rebajada), dos pares de orejas
//        para el elastico (una en cada extremo).
//   TAPA: "tapa_tpu" (flexible, calza a presion) o "tapa_rigida" (mismo
//        material que la base, con holgura + traba).
//   LLAVE: va acostada contra la pared larga, al costado del GY-521, con la
//        palanca asomando por una ranura; la sostienen topes del piso y una
//        gota de silicona caliente.
//   Los modulos sin tornillo (TP4056, SuperMini, bateria) van pegados al
//   piso con cinta doble faz; el cableado es punto a punto.
//
// Medidas tomadas por Fran con calibre el 2/12 (nodo 47A4). [MEDIR] = no medido, valor tipico.
// pieza = "base" | "tapa_tpu" | "tapa_rigida" | "conjunto"
// ============================================================

pieza = "conjunto";

// ---------- Componentes [MEDIR] ----------
bat   = [34, 50, 6.0];   // LP503450 (ancho x largo; midio 5-6 mm de espesor, se toma 6)
tp    = [18, 28, 3.5];   // TP4056 (USB-C en el borde corto, hacia y = 0; largo con el USB)
tp_usb_z     = 2.0;      // centro del USB-C desde la cara de abajo de la placa
usb_c_ancho  = 9.0;      // conector USB-C del TP4056 [MEDIR]
usb_c_alto   = 3.3;
sm    = [18, 22, 3.0];   // SuperMini (con el USB-C)
gy    = [20, 15, 2.6];   // GY-521 acostado de canto a canto (x = 20)
// Los 8 pines (VCC...INT) quedan sobre el borde y = 0, mirando a la SuperMini;
// los dos agujeros, en las esquinas del borde opuesto (foto del 1/12).
gy_agujeros = [[2, 12.5], [18, 12.5]]; // agujeros de 3 mm, 16 mm entre centros, a 1 mm del borde largo (centro a 2,5 mm)
gy_desplazo = -7;      // el GY-521 se corre hacia el TP4056 para dejar lugar a la llave
// Las soldaduras de los cables quedaron del lado liso del GY-521: una ranura en
// el piso, bajo la fila de pines, deja que el modulo apoye plano igual.
ranura_ancho = 4;     // a lo ancho de la fila de pines (eje y)
ranura_prof  = 1.4;   // las gotas de estano miden ~1 mm
cinta = 1.0;             // cinta doble faz de espuma bajo TP4056, SuperMini y bateria
espuma = 1.5;            // goma eva pegada al techo de la tapa: aprieta todo contra el piso

// ---------- Alojamientos (que nada se mueva aunque falle la cinta) ----------
aloj_alto   = 2.5;  // alto de los bordes que rodean cada modulo
aloj_pared  = 1.2;
aloj_juego  = 0.4;  // aire entre el modulo y su alojamiento

// ---------- Distribucion (interior) ----------
sep      = 3;    // separacion entre modulos (lugar para los bordes de los alojamientos)
holgura  = 0.8;  // aire contra las paredes
fila1    = max(tp[1], sm[1]);                 // TP4056 + SuperMini lado a lado
zona_gy  = gy[1];
zona_elec = fila1 + sep + zona_gy + sep;
int_x = max(bat[0], tp[0] + sep + sm[0], gy[0]) + 2*holgura;
int_y = zona_elec + bat[1] + 2*holgura;
alto_int = max(tp[2], sm[2], bat[2]) + cinta + espuma;

// posiciones (desde la esquina interior, y = 0 es el lado del USB-C)
tp_pos  = [holgura, holgura];
sm_pos  = [holgura + tp[0] + sep, holgura];
gy_pos  = [(int_x - gy[0]) / 2 + gy_desplazo, holgura + fila1 + sep];
bat_pos = [(int_x - bat[0]) / 2, holgura + zona_elec];

// ---------- Tornillos M2 ----------
m2_paso        = 2.3;
m2_cabeza_d    = 4.2;
m2_cabeza_alto = 1.8;

// ---------- Carcasa ----------
pared      = 2.0;
piso       = 3.0;
pared_tapa = 1.6;
radio      = 4;
chaflan    = 1.0;
alto_base  = 4.8;   // paredes de la base por encima del piso
solape     = 3.0;   // cuanto baja la tapa por fuera de la base
// ajuste > 0: la tapa queda mas chica que la base (calza a presion); < 0: con holgura
ajuste_tpu    = 0.25;  // la base de ABS se contrae ~0,7 % al enfriarse; el TPU casi nada
ajuste_rigida = -0.25; // ABS/PLA/PETG sobre la misma base

traba_largo = 14;   // un tope por pared larga, en cada mitad
traba_sale  = 0.4;
traba_alto  = 1.2;
traba_z     = 1.2;  // desde el borde de la base al centro del tope
traba_juego = 0.25;

// Orejas: dos pares, uno sobre el GY-521 y otro sobre la bateria
correa_ancho   = 25;
correa_holgura = 1.5;
oreja_salida   = 7;
oreja_pared    = 3.5;   // mas gruesa que en PETG: ABS y PLA son mas quebradizos
oreja_alto     = 4;
oreja_radio    = 1.2;
oreja_bisel    = 0.8;
oreja_refuerzo = 3;

// Abertura del USB-C del TP4056 (pared y = 0): deja pasar la ficha del cable
usb_ancho = max(13, usb_c_ancho + 4);
usb_alto  = max(8.5, usb_c_alto + 5);   // alto de sobra: la altura del conector es dudosa

// Llave SS12 acostada: la cara de la palanca contra la pared x = ext_x,
// las patas (con los cables soldados) hacia el GY-521. [MEDIR]
llave_largo     = 11;   // largo del cuerpo (queda a lo largo de la pared)
llave_ancho     = 5.0;  // ancho del cuerpo (queda vertical)
llave_cuerpo    = 9.0;  // alto del cuerpo, de la base de las patas a la cara de la palanca (queda perpendicular a la pared)
llave_patas     = 4.5;  // patas + soldaduras + curva de los cables
palanca_ancho   = 3.0;
palanca_espesor = 3.0;
palanca_sale    = 4.0;  // cuanto sobresale la palanca del cuerpo
palanca_recorrido = 3.0; // ventana de 6 mm - palanca de 3 mm
llave_juego     = 0.3;

$fn = 40;

// ---------- Derivadas ----------
ext_x = int_x + 2*pared;
ext_y = int_y + 2*pared;
z_base_top = piso + alto_base;
z_techo    = piso + alto_int;
alto_total = z_techo + pared_tapa;
z_tapa     = z_base_top - solape;
z_traba    = z_base_top - traba_z;
z_usb      = piso + cinta + tp_usb_z;
z_llave    = piso + llave_ancho/2;               // centro de la palanca
// Llave al costado del GY-521: ahi queda el unico hueco libre junto a la pared
llave_y    = gy_pos[1] + gy[1]/2;                 // centro, desde la pared interior del USB
// Si la palanca es corta, la pared se afina por dentro para que asome ~1,5 mm
pared_llave = max(0.8, min(pared, palanca_sale - 1.5));
ranura_llave = [palanca_recorrido + palanca_ancho + 1.0, palanca_espesor + 1.0];

// Orejas en los extremos, lejos de la llave (el elastico no la empuja)
m_oreja  = (correa_ancho + correa_holgura)/2 + oreja_pared + oreja_refuerzo;
y_oreja1 = m_oreja + 2;            // extremo del USB
y_oreja2 = ext_y - m_oreja - 2;    // extremo de la bateria

assert(oreja_alto < z_tapa - 0.3, "La oreja choca con la tapa");
assert(z_techo > z_base_top + 0.5, "La base es mas alta que el interior");
assert(z_techo - piso >= llave_ancho + 0.3, "La llave no entra de alto");
m_correa = (correa_ancho + correa_holgura)/2 + oreja_bisel;   // por donde pasa el elastico
assert(pared + llave_y - ranura_llave[0]/2 > y_oreja1 + m_correa + 1, "El elastico de la oreja 1 roza la llave");
assert(pared + llave_y + ranura_llave[0]/2 < y_oreja2 - m_correa - 1, "El elastico de la oreja 2 roza la llave");
assert(int_x - (gy_pos[0] + gy[0]) >= llave_cuerpo + llave_patas - (pared - pared_llave) + 1,
       "No hay lugar para la llave al costado del GY-521");

echo(str("Base: ", ext_x, " x ", ext_y, " mm (", ext_x + 2*oreja_salida, " con orejas)"));
echo(str("Tapa: ", ext_x + 2*pared_tapa, " x ", ext_y + 2*pared_tapa, " mm; alto total ", alto_total, " mm"));

// ---------- Formas auxiliares ----------
module caja_redondeada(x, y, z, r) {
    rr = min(r, x/2 - 0.01, y/2 - 0.01);
    hull() for (i = [rr, x - rr], j = [rr, y - rr])
        translate([i, j, 0]) cylinder(r = rr, h = z);
}
module caja_biselada(x, y, z, r, c) {
    hull() {
        translate([c, c, 0]) caja_redondeada(x - 2*c, y - 2*c, 0.01, max(r - c, 0.5));
        translate([0, 0, c]) caja_redondeada(x, y, z - c, r);
    }
}
module bloque_redondo(x, y, z, r) {
    hull() for (i = [r, x - r], j = [r, y - r], k = [r, z - r])
        translate([i, j, k]) sphere(r = r, $fn = 20);
}

// ============================ BASE (PETG) ============================
module oreja(lado, yc) {
    hueco = correa_ancho + correa_holgura;
    largo = hueco + 2*oreja_pared;
    entra = 2;
    sale  = oreja_salida + entra;
    espejo = lado < 0 ? [1, 0, 0] : [0, 0, 0];
    translate([lado < 0 ? 0 : ext_x, 0, 0]) mirror(espejo)
        translate([-entra, yc - largo/2, 0]) difference() {
            union() {
                bloque_redondo(sale, largo, oreja_alto, oreja_radio);
                for (j = [0, 1]) {
                    yy = j == 0 ? 0 : largo;
                    s  = j == 0 ? -1 : 1;
                    hull() {
                        translate([entra - 0.01, yy, 0]) cube([0.01, 0.01, oreja_alto - oreja_radio]);
                        translate([entra - 0.01, yy + s*oreja_refuerzo, 0]) cube([0.01, 0.01, oreja_alto - oreja_radio]);
                        translate([entra + oreja_refuerzo, yy, 0]) cube([0.01, 0.01, oreja_alto - oreja_radio]);
                    }
                }
            }
            hx = sale - entra - oreja_pared;
            for (zb = [0, 1]) hull() {
                translate([entra, oreja_pared, oreja_bisel]) cube([hx, hueco, oreja_alto - 2*oreja_bisel]);
                translate([entra, oreja_pared - oreja_bisel, zb == 0 ? -0.01 : oreja_alto])
                    cube([hx + oreja_bisel, hueco + 2*oreja_bisel, 0.01]);
            }
        }
}

module topes_traba() {
    for (lado = [0, 1], yc = [ext_y * 0.25, ext_y * 0.75])
        translate([lado == 0 ? -traba_sale : ext_x, yc - traba_largo/2, z_traba - traba_alto/2])
            hull() {
                translate([lado == 0 ? traba_sale : 0, 0, 0]) cube([0.01, traba_largo, traba_alto]);
                translate([lado == 0 ? 0 : traba_sale - 0.01, 0, traba_alto*0.25])
                    cube([0.01, traba_largo, traba_alto*0.5]);
            }
}

module aberturas(extra) {
    // USB-C del TP4056 (pared y = 0) y llave (pared x = ext_x)
    translate([pared + tp_pos[0] + tp[0]/2 - usb_ancho/2, -extra - 0.01, z_usb - usb_alto/2])
        cube([usb_ancho, pared + extra + 0.02, usb_alto]);
    translate([ext_x - pared - 0.01, pared + llave_y - ranura_llave[0]/2, z_llave - ranura_llave[1]/2])
        cube([pared + extra + 0.02, ranura_llave[0], ranura_llave[1]]);
}

// Rebaje interior de la pared (si la palanca es corta) y topes que sujetan la llave
module rebaje_llave() {
    if (pared_llave < pared)
        translate([ext_x - pared - 0.01, pared + llave_y - llave_largo/2 - llave_juego, piso])
            cube([pared - pared_llave + 0.01, llave_largo + 2*llave_juego, llave_ancho + 1]);
}
module topes_llave() {
    xc = ext_x - pared_llave - llave_cuerpo - llave_juego;   // cara de las patas
    alto = min(llave_ancho, aloj_alto + 0.5);
    for (s = [-1, 1]) {
        y_borde = pared + llave_y + s*(llave_largo/2 + llave_juego);
        // tope en cada punta del cuerpo
        translate([xc - aloj_pared, s < 0 ? y_borde - aloj_pared : y_borde, piso - 0.01])
            cube([ext_x - pared - xc + aloj_pared + 0.01, aloj_pared, alto]);
        // gancho detras del cuerpo, solo en las puntas (el centro queda para las patas)
        translate([xc - aloj_pared, s < 0 ? y_borde : y_borde - 1.6, piso - 0.01])
            cube([aloj_pared, 1.6, alto]);
    }
}

// Bordes bajos alrededor de cada modulo, con cortes para los cables y
// para el USB-C del TP4056, que apoya contra la pared.
// abiertos = [y0, y1, x0, x1]: 1 = ese lado queda sin borde
module marco(pos, tam, abiertos) {
    x0 = pos[0] - aloj_juego; y0 = pos[1] - aloj_juego;
    lx = tam[0] + 2*aloj_juego; ly = tam[1] + 2*aloj_juego;
    translate([pared, pared, piso - 0.01]) {
        if (!abiertos[0]) translate([x0 - aloj_pared, y0 - aloj_pared, 0]) cube([lx + 2*aloj_pared, aloj_pared, aloj_alto]);
        if (!abiertos[1]) translate([x0 - aloj_pared, y0 + ly, 0]) cube([lx + 2*aloj_pared, aloj_pared, aloj_alto]);
        // lados x: solo los extremos; el centro queda libre para pasar cables
        for (sx = [0, 1]) if (!abiertos[2 + sx])
            for (sy = [0, 1])
                translate([sx == 0 ? x0 - aloj_pared : x0 + lx,
                           sy == 0 ? y0 - aloj_pared : y0 + ly*0.7 + aloj_pared, 0])
                    cube([aloj_pared, ly*0.3, aloj_alto]);
    }
}

module alojamientos() {
    marco(tp_pos, tp, [1, 0, 1, 0]);    // TP4056: abierto hacia el USB y hacia la pared lateral
    marco(sm_pos, sm, [1, 0, 0, 1]);    // SuperMini: abierto hacia el USB y hacia la pared de la llave
    marco(bat_pos, bat, [0, 1, 1, 1]);  // bateria: tope del lado de la electronica; las paredes hacen el resto
}

module base() {
    difference() {
        union() {
            caja_biselada(ext_x, ext_y, z_base_top, radio, chaflan);
            for (yc = [y_oreja1, y_oreja2]) { oreja(-1, yc); oreja(1, yc); }
            topes_traba();
        }
        translate([pared, pared, piso])
            caja_redondeada(int_x, int_y, z_base_top, radio - pared);
        for (a = gy_agujeros)
            translate([pared + gy_pos[0] + a[0], pared + gy_pos[1] + a[1], 0]) {
                translate([0, 0, -0.01]) cylinder(d = m2_paso, h = piso + 0.02);
                translate([0, 0, -0.01]) cylinder(d = m2_cabeza_d, h = m2_cabeza_alto + 0.01);
            }
        aberturas(0);
        rebaje_llave();
        // ranura para las soldaduras del GY-521
        translate([pared + gy_pos[0] - 1, pared + gy_pos[1] - 0.5, piso - ranura_prof])
            cube([gy[0] + 2, ranura_ancho, ranura_prof + 0.01]);
    }
    alojamientos();
    topes_llave();
}

// ============================ TAPAS ============================
module tapa(ajuste) {
    tx = ext_x + 2*pared_tapa;
    ty = ext_y + 2*pared_tapa;
    h  = alto_total - z_tapa;
    difference() {
        translate([-pared_tapa, -pared_tapa, z_tapa]) difference() {
            caja_redondeada(tx, ty, h, radio + pared_tapa);
            translate([pared_tapa + ajuste, pared_tapa + ajuste, -0.01])
                caja_redondeada(ext_x - 2*ajuste, ext_y - 2*ajuste, solape + 0.01, radio);
            translate([pared_tapa + pared, pared_tapa + pared, solape - 0.01])
                caja_redondeada(int_x, int_y, z_techo - z_base_top + 0.01, radio - pared);
            for (lado = [0, 1], yc = [ext_y * 0.25, ext_y * 0.75])
                translate([lado == 0 ? pared_tapa - traba_sale - traba_juego
                                     : pared_tapa + ext_x - max(ajuste, 0) - 0.01,
                           pared_tapa + yc - traba_largo/2 - traba_juego,
                           z_traba - z_tapa - traba_alto/2 - traba_juego])
                    cube([traba_sale + traba_juego + max(ajuste, 0) + 0.01, traba_largo + 2*traba_juego, traba_alto + 2*traba_juego]);
        }
        aberturas(pared_tapa);
    }
}

// ============================ SALIDA ============================
module fantasmas() {
    translate([pared, pared, piso]) {
        color("royalblue", 0.8)  translate([tp_pos[0], tp_pos[1], cinta]) cube(tp);
        color("black", 0.7)      translate([sm_pos[0], sm_pos[1], cinta]) cube(sm);
        color("dodgerblue", 0.8) translate([gy_pos[0], gy_pos[1], 0]) cube(gy);
        color("silver", 0.8)     translate([bat_pos[0], bat_pos[1], cinta]) cube(bat);
        color("white", 0.9)
            translate([int_x - (pared - pared_llave) - llave_cuerpo, llave_y - llave_largo/2, 0])
                cube([llave_cuerpo, llave_largo, llave_ancho]);
        color("white", 0.9)
            translate([int_x - (pared - pared_llave), llave_y - palanca_ancho/2, llave_ancho/2 - palanca_espesor/2])
                cube([palanca_sale, palanca_ancho, palanca_espesor]);
    }
}

if (pieza == "base") base();
else if (pieza == "tapa_tpu")  translate([0, 0, alto_total]) rotate([180, 0, 0]) tapa(ajuste_tpu);
else if (pieza == "tapa_rigida" || pieza == "tapa_petg")
    translate([0, 0, alto_total]) rotate([180, 0, 0]) tapa(ajuste_rigida);
else {
    color("orange") base();
    fantasmas();
    color("gray", 0.3) tapa(ajuste_tpu);
}
