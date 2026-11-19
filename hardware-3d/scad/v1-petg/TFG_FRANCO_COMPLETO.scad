// ============================================================
// Carcasa + Tapa para dispositivo wearable (¡Con Orejitas!)
// + Seguro a presión (snap-fit) para que la tapa trabe sin pegamento
// ============================================================

// ---------- Chasis principal ----------
ancho_ext    = 30;  // eje X
largo_ext    = 45;  // eje Y
alto_ext     = 15;  // eje Z
grosor_pared = 2;   // paredes y piso

// ---------- Orejitas para correa elástica ----------
correa_ancho = 22;  // Ancho de la cinta (espacio interno)
oreja_grosor = 5;   // Cuánto sobresale hacia afuera
oreja_alto   = 5;   // Alto de la orejita desde el piso

// ---------- Ventana USB-C ----------
usb_ancho = 12; // eje X
usb_alto  = 7;  // eje Z

// ---------- Tapa a presión ----------
tapa_base_alto = 2;
labio_ancho    = 25.5;
labio_largo    = 40.5;
labio_alto     = 2;

// ---------- Seguro a presión (snap-fit) ----------
// Dos topes en las paredes internas del chasis que encajan en
// una muesca tallada en el labio de la tapa. Eso es lo que hace
// que "trabe" al cerrar, sin depender solo de la fricción.
seguro_ancho       = 3;    // ancho del tope, a lo largo del eje Y
seguro_protrusion  = 0.6;  // cuánto invade el tope la holgura del labio (eje X)
seguro_alto        = 1.2;  // alto del tope (eje Z)
seguro_prof        = 1;    // profundidad desde el borde superior hasta el centro del tope

// Holgura de la muesca respecto al tope (para que entre sin trabarse de más)
seguro_holgura_ancho = 0.6; // se reparte 0.3 mm de cada lado en Y
seguro_holgura_alto  = 0.4; // se reparte 0.2 mm de cada lado en Z
seguro_holgura_prof  = 0.2; // profundidad extra de la muesca respecto al tope

// ---------- Hebilla ajustadora del elástico ----------
// Pieza tipo "ladder-lock": un marco con una barra central. El elástico
// sube por una ventana, pasa por encima de la barra y baja por la otra,
// quedando trabado por fricción y permitiendo ajustar el largo.
hebilla_holgura       = 1.5; // holgura para que la cinta deslice sin atascarse
hebilla_ancho_interno = correa_ancho + hebilla_holgura; // ancho libre interior
hebilla_grosor_marco  = 2;   // grosor de los bordes del marco
hebilla_grosor_barra  = 3;   // grosor de la barra central (la que hace de traba)
hebilla_ventana_largo = 8;   // largo de cada ventana, en la dirección en que corre la cinta
hebilla_alto          = 3;   // espesor de la hebilla (eje Z)

hebilla_ancho_total = hebilla_ancho_interno + 2*hebilla_grosor_marco;
hebilla_largo_total = 2*hebilla_ventana_largo + hebilla_grosor_barra + 2*hebilla_grosor_marco;

// ---------- Redondeo de esquinas ----------
// Solo se redondean las 4 aristas verticales (look menos "caja de zapatos");
// el piso, el techo abierto y las paredes rectas quedan igual que antes.
radio_esquina       = 4;   // radio en chasis y tapa (piezas grandes)
radio_esquina_pieza = 1.5; // radio en orejitas y hebilla (piezas chicas)
$fn = 32;                  // suavidad de las curvas

// Para que el grosor de pared se mantenga constante en las esquinas,
// la cavidad interior se redondea con un radio más chico
radio_cavidad = max(radio_esquina - grosor_pared, 0);

// Caja con las 4 aristas verticales redondeadas (plana arriba y abajo).
// Si radio = 0, devuelve un cubo normal.
module caja_redondeada(ancho, largo, alto, radio) {
    if (radio <= 0) {
        cube([ancho, largo, alto]);
    } else {
        hull() {
            for (x = [radio, ancho - radio])
                for (y = [radio, largo - radio])
                    translate([x, y, 0])
                        cylinder(r = radio, h = alto);
        }
    }
}

// ---------- Ajustes 3D ----------
espacio_entre_piezas = 25;
e = 1; // Margen para cortes booleanos limpios

// Módulo exclusivo para fabricar los pasadores externos
module orejitas() {
    // Orejita Izquierda
    difference() {
        // Bloque sólido (con esquinas redondeadas)
        translate([-oreja_grosor, (largo_ext - (correa_ancho + 4))/2, 0])
            caja_redondeada(oreja_grosor, correa_ancho + 4, oreja_alto, radio_esquina_pieza);
        // Hueco pasante para la cinta
        translate([-oreja_grosor + 2, (largo_ext - correa_ancho)/2, -e])
            cube([oreja_grosor, correa_ancho, oreja_alto + 2*e]);
    }

    // Orejita Derecha
    difference() {
        // Bloque sólido (con esquinas redondeadas)
        translate([ancho_ext, (largo_ext - (correa_ancho + 4))/2, 0])
            caja_redondeada(oreja_grosor, correa_ancho + 4, oreja_alto, radio_esquina_pieza);
        // Hueco pasante para la cinta
        translate([ancho_ext - 2, (largo_ext - correa_ancho)/2, -e])
            cube([oreja_grosor, correa_ancho, oreja_alto + 2*e]);
    }
}

// Topes internos del seguro a presión (van pegados a las paredes
// internas del chasis, cerca del borde superior)
module seguro_chasis() {
    z_centro = alto_ext - seguro_prof;

    // Tope en la pared interna x = grosor_pared (apunta hacia +X)
    translate([
        grosor_pared,
        largo_ext/2 - seguro_ancho/2,
        z_centro - seguro_alto/2
    ])
        cube([seguro_protrusion, seguro_ancho, seguro_alto]);

    // Tope en la pared interna x = ancho_ext - grosor_pared (apunta hacia -X)
    translate([
        ancho_ext - grosor_pared - seguro_protrusion,
        largo_ext/2 - seguro_ancho/2,
        z_centro - seguro_alto/2
    ])
        cube([seguro_protrusion, seguro_ancho, seguro_alto]);
}

// Chasis completo = Caja ahuecada + Orejitas + Topes del seguro
module chasis() {
    union() {
        difference() {
            // Bloque exterior (esquinas redondeadas)
            caja_redondeada(ancho_ext, largo_ext, alto_ext, radio_esquina);
            // Cavidad interior sellada (sin techo)
            translate([grosor_pared, grosor_pared, grosor_pared])
                caja_redondeada(
                    ancho_ext - 2*grosor_pared,
                    largo_ext - 2*grosor_pared,
                    alto_ext - grosor_pared + e,
                    radio_cavidad
                );
            // Ventana USB-C (en la pared corta de abajo)
            translate([
                (ancho_ext - usb_ancho) / 2,
                -e,
                grosor_pared
            ])
                cube([
                    usb_ancho,
                    grosor_pared + 2*e,
                    usb_alto
                ]);
        }

        // Le pegamos las orejitas a los laterales de la caja
        orejitas();

        // Topes del seguro a presión
        seguro_chasis();
    }
}

module tapa() {
    lip_x0 = (ancho_ext - labio_ancho) / 2;        // cara izquierda del labio
    lip_x1 = (ancho_ext + labio_ancho) / 2;        // cara derecha del labio

    groove_ancho = seguro_ancho + seguro_holgura_ancho;
    groove_alto  = seguro_alto  + seguro_holgura_alto;
    groove_prof  = seguro_protrusion + seguro_holgura_prof;

    // Centro de la muesca en el sistema de coordenadas LOCAL de la tapa.
    // (el tope, visto desde el chasis, está a "seguro_prof" del borde
    // superior; trasladado al labio -que ocupa los últimos "labio_alto"
    // mm de la tapa- da este valor)
    groove_z_centro = tapa_base_alto + labio_alto - seguro_prof;

    difference() {
        union() {
            // Base plana (esquinas redondeadas, igual que el chasis)
            caja_redondeada(ancho_ext, largo_ext, tapa_base_alto, radio_esquina);
            // Labio interno de encastre (redondeado igual que la cavidad
            // para que calce bien en las esquinas)
            translate([lip_x0, (largo_ext - labio_largo) / 2, tapa_base_alto])
                caja_redondeada(labio_ancho, labio_largo, labio_alto, radio_cavidad);
        }

        // Muesca que recibe el tope izquierdo del chasis
        translate([
            lip_x0 - e,
            largo_ext/2 - groove_ancho/2,
            groove_z_centro - groove_alto/2
        ])
            cube([groove_prof + e, groove_ancho, groove_alto]);

        // Muesca que recibe el tope derecho del chasis
        translate([
            lip_x1 - groove_prof,
            largo_ext/2 - groove_ancho/2,
            groove_z_centro - groove_alto/2
        ])
            cube([groove_prof + e, groove_ancho, groove_alto]);
    }
}

module hebilla() {
    difference() {
        // Marco macizo (esquinas redondeadas)
        caja_redondeada(hebilla_ancho_total, hebilla_largo_total, hebilla_alto, radio_esquina_pieza);

        // Ventana 1: por donde entra el elástico
        translate([hebilla_grosor_marco, hebilla_grosor_marco, -e])
            cube([
                hebilla_ancho_interno,
                hebilla_ventana_largo,
                hebilla_alto + 2*e
            ]);

        // Ventana 2: por donde vuelve el elástico, ya ajustado
        translate([
            hebilla_grosor_marco,
            hebilla_grosor_marco + hebilla_ventana_largo + hebilla_grosor_barra,
            -e
        ])
            cube([
                hebilla_ancho_interno,
                hebilla_ventana_largo,
                hebilla_alto + 2*e
            ]);
    }
}

// ---------- Render Final ----------
color("SteelBlue")
    chasis();

translate([ancho_ext + espacio_entre_piezas, 0, 0])
    color("LightSlateGray")
        tapa();

translate([ancho_ext + espacio_entre_piezas, largo_ext + espacio_entre_piezas, 0])
    color("Goldenrod")
        hebilla();
