// ============================================================
// Carcasa + Tapa + Hebilla — dispositivo wearable
// ============================================================

// Chasis
ancho_ext    = 35;
largo_ext    = 55;
alto_ext     = 15;
grosor_pared = 2;

// Orejitas para correa elástica: una pieza en forma de "U" por lado.
// El hueco abre directo contra la caja (esa pared la cierra el propio
// chasis al unirse, no hace falta duplicarla); la punta exterior queda
// cerrada y redondeada; las dos costillas laterales son macizas.
correa_ancho       = 30; // ancho de la cinta
oreja_grosor_pared = 3;  // espesor de las costillas y de la punta
oreja_hueco_prof   = 5;  // profundidad del hueco (eje X)
oreja_protrusion   = oreja_hueco_prof + oreja_grosor_pared; // largo total
oreja_alto         = 7;  // alto de la oreja
oreja_radio_punta  = 1.5; // radio de redondeo, solo en la punta exterior

// Ventana USB-C
usb_ancho = 12;
usb_alto  = 4;

// Hueco switch slider (pared derecha, mirando al USB-C)
switch_ancho    = 8;
switch_alto     = 3;
switch_y_centro = largo_ext / 2;
switch_z_centro = 11;

// Tapa (el labio se calcula a partir de la cavidad, para que
// siempre calce aunque cambien las medidas del chasis)
tapa_base_alto = 2;
labio_holgura  = 0.5;
labio_ancho    = (ancho_ext - 2*grosor_pared) - labio_holgura;
labio_largo    = (largo_ext - 2*grosor_pared) - labio_holgura;
labio_alto     = 2;

// Seguro a presión (snap-fit tapa/chasis)
seguro_ancho          = 3;
seguro_protrusion     = 0.6;
seguro_alto           = 1.2;
seguro_prof           = 1;
seguro_holgura_ancho  = 0.6;
seguro_holgura_alto   = 0.4;
seguro_holgura_prof   = 0.2;

// Hebilla ajustadora (ladder-lock)
hebilla_holgura       = 1.5;
hebilla_ancho_interno = correa_ancho + hebilla_holgura;
hebilla_grosor_marco  = 2;
hebilla_grosor_barra  = 3;
hebilla_ventana_largo = 8;
hebilla_alto          = 3;
hebilla_ancho_total   = hebilla_ancho_interno + 2*hebilla_grosor_marco;
hebilla_largo_total   = 2*hebilla_ventana_largo + hebilla_grosor_barra + 2*hebilla_grosor_marco;

// Redondeo de esquinas (chasis, tapa, hebilla)
radio_esquina       = 4;
radio_esquina_pieza = 1.5;
$fn = 32;
radio_cavidad = max(radio_esquina - grosor_pared, 0);

// Render / cortes
espacio_entre_piezas = 25;
e = 1;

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

// Pieza en U de una oreja: local x=0 es el lado que toca la caja
// (el hueco abre directo ahí, la caja lo cierra al unirse); local
// x=profundidad es la punta exterior, cerrada y redondeada
module oreja_pieza(profundidad, largo, alto, grosor_pared, hueco_prof, hueco_ancho, radio) {
    difference() {
        hull() {
            translate([0, 0, 0]) cylinder(r = 0.05, h = alto);
            translate([0, largo, 0]) cylinder(r = 0.05, h = alto);
            translate([profundidad - radio, radio, 0]) cylinder(r = radio, h = alto);
            translate([profundidad - radio, largo - radio, 0]) cylinder(r = radio, h = alto);
        }
        translate([-e, (largo - hueco_ancho)/2, -e])
            cube([hueco_prof + e, hueco_ancho, alto + 2*e]);
    }
}

module orejitas() {
    bloque_largo = correa_ancho + 2*oreja_grosor_pared;
    y0 = (largo_ext - bloque_largo) / 2;

    // Izquierda: espejada para que el lado abierto quede contra la caja
    translate([0, y0, 0])
        mirror([1, 0, 0])
            oreja_pieza(oreja_protrusion, bloque_largo, oreja_alto, oreja_grosor_pared, oreja_hueco_prof, correa_ancho, oreja_radio_punta);

    // Derecha
    translate([ancho_ext, y0, 0])
        oreja_pieza(oreja_protrusion, bloque_largo, oreja_alto, oreja_grosor_pared, oreja_hueco_prof, correa_ancho, oreja_radio_punta);
}

module seguro_chasis() {
    z_centro = alto_ext - seguro_prof;

    translate([grosor_pared, largo_ext/2 - seguro_ancho/2, z_centro - seguro_alto/2])
        cube([seguro_protrusion, seguro_ancho, seguro_alto]);

    translate([ancho_ext - grosor_pared - seguro_protrusion, largo_ext/2 - seguro_ancho/2, z_centro - seguro_alto/2])
        cube([seguro_protrusion, seguro_ancho, seguro_alto]);
}

module chasis() {
    union() {
        difference() {
            caja_redondeada(ancho_ext, largo_ext, alto_ext, radio_esquina);

            translate([grosor_pared, grosor_pared, grosor_pared])
                caja_redondeada(
                    ancho_ext - 2*grosor_pared,
                    largo_ext - 2*grosor_pared,
                    alto_ext - grosor_pared + e,
                    radio_cavidad
                );

            translate([(ancho_ext - usb_ancho)/2, -e, grosor_pared])
                cube([usb_ancho, grosor_pared + 2*e, usb_alto]);

            translate([
                ancho_ext - grosor_pared - e,
                switch_y_centro - switch_ancho/2,
                switch_z_centro - switch_alto/2
            ])
                cube([grosor_pared + 2*e, switch_ancho, switch_alto]);
        }

        orejitas();
        seguro_chasis();
    }
}

module tapa() {
    lip_x0 = (ancho_ext - labio_ancho) / 2;
    lip_x1 = (ancho_ext + labio_ancho) / 2;

    groove_ancho = seguro_ancho + seguro_holgura_ancho;
    groove_alto  = seguro_alto  + seguro_holgura_alto;
    groove_prof  = seguro_protrusion + seguro_holgura_prof;
    groove_z     = tapa_base_alto + labio_alto - seguro_prof;

    difference() {
        union() {
            caja_redondeada(ancho_ext, largo_ext, tapa_base_alto, radio_esquina);
            translate([lip_x0, (largo_ext - labio_largo) / 2, tapa_base_alto])
                caja_redondeada(labio_ancho, labio_largo, labio_alto, radio_cavidad);
        }

        translate([lip_x0 - e, largo_ext/2 - groove_ancho/2, groove_z - groove_alto/2])
            cube([groove_prof + e, groove_ancho, groove_alto]);

        translate([lip_x1 - groove_prof, largo_ext/2 - groove_ancho/2, groove_z - groove_alto/2])
            cube([groove_prof + e, groove_ancho, groove_alto]);
    }
}

module hebilla() {
    difference() {
        caja_redondeada(hebilla_ancho_total, hebilla_largo_total, hebilla_alto, radio_esquina_pieza);

        translate([hebilla_grosor_marco, hebilla_grosor_marco, -e])
            cube([hebilla_ancho_interno, hebilla_ventana_largo, hebilla_alto + 2*e]);

        translate([
            hebilla_grosor_marco,
            hebilla_grosor_marco + hebilla_ventana_largo + hebilla_grosor_barra,
            -e
        ])
            cube([hebilla_ancho_interno, hebilla_ventana_largo, hebilla_alto + 2*e]);
    }
}

// Render
color("SteelBlue")
chasis();

translate([ancho_ext + espacio_entre_piezas, 0, 0])
  color("LightSlateGray")
    tapa();

translate([ancho_ext + espacio_entre_piezas, largo_ext + espacio_entre_piezas, 0])
color("Goldenrod")
hebilla();
