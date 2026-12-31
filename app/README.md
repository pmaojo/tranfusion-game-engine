# Tranfusion, app nativa

Una ventana con Kenji y Ren, los luchadores de Budopath, en guardia sobre el tatami. bbox3d mueve los objetos a 60 pasos por segundo y bgpu
lo dibuja todo con sombras. Todo es Blood. Los luchadores aún no se mueven.

Necesita Blood 0.0.25 en el PATH. Desde la raíz del repositorio:

```sh
git submodule update --init
mkdir -p target
blood build tranfusion_app.main -o target/tranfusion-app
./target/tranfusion-app
```

Ábrela desde la raíz del repositorio, porque lee los modelos de `app/assets`. `./target/tranfusion-app laboratory` abre la escena de bloques y
esferas, la única con algo que mover con el teclado.

| Control | Qué hace |
|---|---|
| WASD o flechas | En el laboratorio, empuja la esfera naranja pequeña, según hacia dónde mira la cámara |
| Espacio | En el laboratorio, salta si la esfera está apoyada |
| Arrastrar con el botón izquierdo | Gira la cámara |
| Arrastrar con el botón derecho | Desplaza la cámara |
| Rueda | Acerca y aleja |
| P, N | Pausa, y un paso cada vez en pausa |
| R, H | Reinicia la escena, y la cámara |
| Escape | Sale |

Pruebas: `blood test app`. Para ver un fotograma sin ventana, `./target/tranfusion-app shot salida.rgba 90` escribe los píxeles tras 90 pasos
(1280 × 720, 4 bytes por píxel). Con `laboratory` detrás, los del laboratorio.

## Los luchadores

`assets/budopath` tiene un GLB de cada uno, ya vestido y en reposo, y `guard.json` con su guardia: cómo está girado cada hueso y dónde lo pone
Godot. Las pruebas comparan con eso los 65 huesos y una muestra de la piel, con un margen de 0,1 mm. Todo sale de Budopath con
`tools/budopath/export_fighters.gd`, sobre una copia del juego. Los cuerpos son de Quaternius, CC0 (`LICENSE-models.txt`).
