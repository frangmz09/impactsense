// ============================================================
// ImpactSense - carcasa del nodo v2
//   BASE en PETG (rigida, siempre): piso donde va atornillado el
//        GY-521 y orejas para el elastico. Es la pieza que apoya
//        sobre la tibia y por donde pasa la fuerza de la correa.
//   TAPA, dos opciones con la misma base:
//        "tapa_tpu"  - TPU, calza a presion (estira) y traba.
//        "tapa_petg" - PETG, con holgura y traba a presion.
//   La base tiene dos topes en las paredes largas; las dos tapas
//   tienen la muesca donde trabajan esos topes.
//
// Apilado, de abajo hacia arriba:
//   piso (3 mm) -> GY-521 atornillado -> placa perforada (sobre los
//   pines del GY-521) con SuperMini y TP4056 -> bateria -> techo.
//
// Las medidas marcadas [MEDIR] son valores tipicos de los modulos:
// hay que medirlas en el nodo armado antes de imprimir.
//
// pieza = "base" | "tapa_tpu" | "tapa_petg" | "conjunto"
// ============================================================

pieza = "conjunto";

// ---------- Componentes [MEDIR] ----------
bat_largo  = 50;    // bateria LP503450
bat_ancho  = 34;
bat_alto   = 5.5;   // 5 mm nominal + cinta doble faz

placa_largo = 50;   // trozo de placa perforada (igual a la bateria)
placa_ancho = 35;
placa_esp   = 1.6;

gy_largo   = 21;    // GY-521 [MEDIR]
gy_ancho   = 16;
gy_esp     = 1.6;
// centros de los dos agujeros, desde la esquina del GY-521 que queda
// hacia el origen [MEDIR]
gy_agujeros = [[2.5, 2.5], [2.5, 13.5]];
gy_pos      = [4, 9.5];   // donde queda el GY-521 dentro de la base (x, y)

separador_pines  = 2.5; // plastico de la tira de pines entre GY-521 y placa
alto_componentes = 7;   // lo mas alto sobre la placa (SuperMini con USB) [MEDIR]

// ---------- Tornillos M2 ----------
m2_paso        = 2.3;  // agujero pasante
m2_cabeza_d    = 4.2;  // cabeza del tornillo
m2_cabeza_alto = 1.8;  // rebaje para que la cabeza no sobresalga del piso

// ---------- Carcasa ----------
holgura   = 0.6;   // aire alrededor de bateria y placa
pared     = 2.0;   // paredes de la base
piso      = 3.0;   // piso de la base: 100 % de relleno
pared_tapa = 1.6;  // paredes y techo de la tapa
solape    = 4.0;   // cuanto baja la tapa por fuera de la base
radio     = 4;     // redondeo de esquinas verticales
chaflan   = 1.0;   // borde inferior de la base, el que toca la pierna

ajuste_tpu  = 0.15; // TPU: interferencia (la tapa estira sobre la base)
ajuste_petg = -0.2; // PETG: holgura (rigido contra rigido)

// Traba: tope en la pared larga de la base + muesca en la tapa
traba_largo = 12;
traba_sale  = 0.4;  // cuanto sobresale el tope (PETG flexa poco: no subir de 0.5)
traba_alto  = 1.2;
traba_z     = 1.5;  // distancia desde el borde superior de la base al centro del tope
traba_juego = 0.25; // la muesca es un poco mas grande que el tope

// ---------- Orejas para el elastico ----------
correa_ancho   = 25;
correa_holgura = 1.5;
oreja_salida   = 7;    // cuanto sobresale la oreja
oreja_pared    = 3;    // costillas y barra exterior (mas gruesas que en la v1)
oreja_alto     = 4;    // queda por debajo de donde empieza la tapa
oreja_radio    = 1.2;  // redondeo de todas las aristas de la oreja
oreja_bisel    = 0.8;  // bisel en los bordes del hueco donde roza el elastico
oreja_refuerzo = 3;    // refuerzo triangular en la union con la caja

// ---------- Aberturas de la tapa ----------
usb_ancho = 13;     // USB-C del TP4056 (cara corta, lado y = 0)
usb_alto  = 7.5;
usb_x     = 0;      // desplazamiento lateral respecto del centro [MEDIR]

llave_ancho = 9;    // llave deslizante (cara corta opuesta)
llave_alto  = 4.5;
llave_x     = 0;    // [MEDIR]

$fn = 40;

// ---------- Medidas derivadas ----------
int_x = max(bat_ancho, placa_ancho) + 2*holgura;   // ancho interior
int_y = max(bat_largo, placa_largo) + 2*holgura;   // largo interior
ext_x = int_x + 2*pared;
ext_y = int_y + 2*pared;

z_placa     = piso + gy_esp + separador_pines;     // cara inferior de la placa
z_base_top  = z_placa + placa_esp;                 // la base llega hasta la placa
z_bat       = z_base_top + alto_componentes;       // cara inferior de la bateria
z_techo_int = z_bat + bat_alto + 0.5;
alto_total  = z_techo_int + pared_tapa;
z_tapa      = z_base_top - solape;                 // donde arranca la tapa
z_traba     = z_base_top - traba_z;
z_usb       = z_base_top + 1.6;                    // centro aprox. del USB-C

assert(oreja_alto < z_tapa - 0.3, "La oreja choca con la tapa: bajar oreja_alto o solape");

echo(str("Base: ", ext_x + 2*oreja_salida, " x ", ext_y, " mm con orejas"));
echo(str("Tapa: ", ext_x + 2*pared_tapa, " x ", ext_y + 2*pared_tapa,
         " mm; alto total ", alto_total, " mm"));

// ---------- Formas auxiliares ----------
module caja_redondeada(x, y, z, r) {
    rr = min(r, x/2 - 0.01, y/2 - 0.01);
    hull() for (i = [rr, x - rr], j = [rr, y - rr])
        translate([i, j, 0]) cylinder(r = rr, h = z);
}

// caja redondeada con el borde inferior biselado (comodidad contra la piel)
module caja_biselada(x, y, z, r, c) {
    hull() {
        translate([c, c, 0]) caja_redondeada(x - 2*c, y - 2*c, 0.01, max(r - c, 0.5));
        translate([0, 0, c]) caja_redondeada(x, y, z - c, r);
    }
}

// bloque con todas las aristas redondeadas
module bloque_redondo(x, y, z, r) {
    hull() for (i = [r, x - r], j = [r, y - r], k = [r, z - r])
        translate([i, j, k]) sphere(r = r, $fn = 20);
}

// ============================ BASE (PETG) ============================
module oreja(lado) {
    // "U" pegada a la pared larga. El elastico entra por abajo, rodea la
    // barra exterior y vuelve: la correa tira del piso rigido contra la tibia.
    hueco = correa_ancho + correa_holgura;
    largo = hueco + 2*oreja_pared;
    y0 = (ext_y - largo) / 2;
    entra = 2;                          // se mete en la pared para fundirse
    sale  = oreja_salida + entra;
    espejo = lado < 0 ? [1, 0, 0] : [0, 0, 0];
    centro = lado < 0 ? 0 : ext_x;

    translate([centro, 0, 0]) mirror(espejo) translate([-entra, y0, 0]) difference() {
        union() {
            bloque_redondo(sale, largo, oreja_alto, oreja_radio);
            // refuerzos triangulares en planta, del lado de afuera de cada costilla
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
        // hueco para la cinta, con bisel arriba y abajo donde roza el elastico
        hx0 = entra;
        hx  = sale - entra - oreja_pared;
        hull() {
            translate([hx0, oreja_pared, oreja_bisel]) cube([hx, hueco, oreja_alto - 2*oreja_bisel]);
            translate([hx0, oreja_pared - oreja_bisel, -0.01]) cube([hx + oreja_bisel, hueco + 2*oreja_bisel, 0.01]);
        }
        hull() {
            translate([hx0, oreja_pared, oreja_bisel]) cube([hx, hueco, oreja_alto - 2*oreja_bisel]);
            translate([hx0, oreja_pared - oreja_bisel, oreja_alto]) cube([hx + oreja_bisel, hueco + 2*oreja_bisel, 0.01]);
        }
    }
}

module topes_traba() {
    // dos topes, uno en cada pared larga, centrados en el largo
    for (lado = [0, 1])
        translate([lado == 0 ? -traba_sale : ext_x, (ext_y - traba_largo)/2, z_traba - traba_alto/2])
            hull() {
                translate([lado == 0 ? traba_sale : 0, 0, 0]) cube([0.01, traba_largo, traba_alto]);
                translate([lado == 0 ? 0 : traba_sale - 0.01, 0, traba_alto*0.25])
                    cube([0.01, traba_largo, traba_alto*0.5]);
            }
}

module base() {
    difference() {
        union() {
            caja_biselada(ext_x, ext_y, z_base_top, radio, chaflan);
            oreja(-1);
            oreja(1);
            topes_traba();
        }
        // cavidad
        translate([pared, pared, piso])
            caja_redondeada(int_x, int_y, z_base_top, radio - pared);
        // agujeros del GY-521, con rebaje para la cabeza por debajo
        for (a = gy_agujeros)
            translate([pared + holgura + gy_pos[0] + a[0], pared + holgura + gy_pos[1] + a[1], 0]) {
                translate([0, 0, -0.01]) cylinder(d = m2_paso, h = piso + 0.02);
                translate([0, 0, -0.01]) cylinder(d = m2_cabeza_d, h = m2_cabeza_alto + 0.01);
            }
    }
    // apoyos de la placa perforada en las 4 esquinas
    for (i = [0, 1], j = [0, 1])
        translate([pared + i*(int_x - 4), pared + j*(int_y - 4), piso])
            cube([4, 4, z_placa - piso]);
}

// ============================ TAPAS ============================
module tapa(ajuste) {
    tx = ext_x + 2*pared_tapa;
    ty = ext_y + 2*pared_tapa;
    h  = alto_total - z_tapa;
    translate([-pared_tapa, -pared_tapa, z_tapa]) difference() {
        caja_redondeada(tx, ty, h, radio + pared_tapa);
        // interior que abraza la base (interferencia si ajuste > 0, holgura si < 0)
        translate([pared_tapa + ajuste, pared_tapa + ajuste, -0.01])
            caja_redondeada(ext_x - 2*ajuste, ext_y - 2*ajuste, solape + 0.01, radio);
        // interior por encima de la base
        translate([pared_tapa + pared, pared_tapa + pared, solape - 0.01])
            caja_redondeada(int_x, int_y, z_techo_int - z_base_top + 0.01, radio - pared);
        // muescas de la traba (paredes largas)
        for (lado = [0, 1])
            translate([lado == 0 ? pared_tapa - traba_sale - traba_juego : pared_tapa + ext_x - 0.01,
                       pared_tapa + (ext_y - traba_largo)/2 - traba_juego,
                       z_traba - z_tapa - traba_alto/2 - traba_juego])
                cube([traba_sale + traba_juego + 0.01, traba_largo + 2*traba_juego, traba_alto + 2*traba_juego]);
        // ventana USB-C (cara y = 0)
        translate([tx/2 + usb_x - usb_ancho/2, -0.01, z_usb - z_tapa - usb_alto/2])
            cube([usb_ancho, pared_tapa + pared + 0.02, usb_alto]);
        // llave (cara opuesta)
        translate([tx/2 + llave_x - llave_ancho/2, ty - pared_tapa - pared - 0.01, z_usb - z_tapa - llave_alto/2])
            cube([llave_ancho, pared_tapa + pared + 0.02, llave_alto]);
    }
}

// ============================ SALIDA ============================
module fantasmas() {
    // componentes, solo para la vista de armado
    color("dodgerblue", 0.8)
        translate([pared + holgura + gy_pos[0], pared + holgura + gy_pos[1], piso])
            cube([gy_largo, gy_ancho, gy_esp]);
    color("darkgreen", 0.6)
        translate([pared + (int_x - placa_ancho)/2, pared + (int_y - placa_largo)/2, z_placa])
            cube([placa_ancho, placa_largo, placa_esp]);
    color("silver", 0.8)
        translate([pared + (int_x - bat_ancho)/2, pared + (int_y - bat_largo)/2, z_bat])
            cube([bat_ancho, bat_largo, bat_alto]);
}

// Para imprimir, las tapas salen con el techo apoyado en la cama.
if (pieza == "base") base();
else if (pieza == "tapa_tpu")  translate([0, 0, alto_total]) rotate([180, 0, 0]) tapa(ajuste_tpu);
else if (pieza == "tapa_petg") translate([0, 0, alto_total]) rotate([180, 0, 0]) tapa(ajuste_petg);
else {
    color("orange") base();
    fantasmas();
    color("gray", 0.35) tapa(ajuste_tpu);
}
