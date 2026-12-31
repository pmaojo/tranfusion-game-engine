# Tranfusion, app nativa

Una ventana con Kenji y Ren, los luchadores de Budopath, en guardia sobre el tatami. bbox3d mueve los objetos a 60 pasos por segundo y bgpu
lo dibuja todo con sombras. Todo es Blood. Con F se quedan sin fuerza y caen:
son cuerpos simulados que aún no saben tenerse en pie.

Necesita Blood 0.0.25 en el PATH. Desde la raíz del repositorio:

```sh
git submodule update --init
mkdir -p target
blood build tranfusion_app.main -o target/tranfusion-app
./target/tranfusion-app
```

Ábrela desde la raíz del repositorio, porque lee los modelos de `app/assets`. `./target/tranfusion-app fall` empieza con la caída. `./target/tranfusion-app laboratory` abre la escena de bloques y
esferas, la única con algo que mover con el teclado.

| Control | Qué hace |
|---|---|
| WASD o flechas | En el laboratorio, empuja la esfera naranja pequeña, según hacia dónde mira la cámara |
| Espacio | En el laboratorio, salta si la esfera está apoyada |
| Arrastrar con el botón izquierdo | Gira la cámara |
| Arrastrar con el botón derecho | Desplaza la cámara |
| Rueda | Acerca y aleja |
| F | Suelta a los luchadores: se quedan sin fuerza y caen |
| P, N | Pausa, y un paso cada vez en pausa |
| R, H | Reinicia la escena, y la cámara |
| Escape | Sale |

Pruebas: `blood test app`. Para ver un fotograma sin ventana, `./target/tranfusion-app shot salida.rgba 90` escribe los píxeles tras 90 pasos
(1280 × 720, 4 bytes por píxel). Detrás puede ir `fall` o `laboratory`.

## Los luchadores

`assets/budopath` tiene un GLB de cada uno, ya vestido y en reposo, y `guard.json` con su guardia: cómo está girado cada hueso y dónde lo pone
Godot. Las pruebas comparan con eso los 65 huesos y una muestra de la piel, con un margen de 0,1 mm. Todo sale de Budopath con
`tools/budopath/export_fighters.gd`, sobre una copia del juego. Los cuerpos son de Quaternius, CC0 (`LICENSE-models.txt`).

## El cuerpo

Cada luchador son 16 segmentos con masa ([anatomy.blood](anatomy.blood)), unidos por articulaciones con los límites de una persona
([judoka.blood](judoka.blood)). Solo los mueven sus músculos, el tatami y lo que los toca. Cada eje tiene dos grupos de músculos opuestos
([muscle.blood](muscle.blood)): tardan en activarse, tiran menos si están muy cortos, muy largos o rápidos, y se cansan.

Las pruebas miden que cae a 9,81 m/s² haga lo que haga con los músculos, que no gana energía, que las articulaciones no se abren más de 5 mm en
una caída ni pasan de su rango más de 6°, y que acaba quieto. Con todos los músculos al 60 % en el aire, el error de cálculo le da un giro de
unos 10° por segundo, que debería ser cero.

Las proporciones de masa son de Winter, y la fuerza de cadera, rodilla, tobillo, tronco y hombro, de los estudios que reunió Budopath. Son
propuestas, sin fuente: los pesos (81 y 63 kg), el resto de fuerzas y todas las velocidades.

## Datos para el movimiento

Budopath ya reunió y midió datos (`docs/memoria-biomecanica.md` de ese repositorio). Sirven para comparar y para entrenar, no para reproducirlos.

| Datos | Qué tienen | Licencia |
|---|---|---|
| [Kyokushin, Szczęsna 2021](https://doi.org/10.6084/m9.figshare.c.4981073) | 37 karatekas, 3229 golpes a 250 Hz, también con oponente; 9,9 GB en C3D | CC0 |
| [Katas de Shotokan, InfoMus](http://www.infomus.org/karate/eyesweb_dataset_karate_eng.php) | 7 karatekas, Bassai Dai y Heian Yondan a 250 Hz | CC BY 4.0, por confirmar |
| [AI4Animation](https://github.com/sebastianstarke/AI4Animation) | Capturas y redes de movimiento | CC BY-NC 4.0, sin redistribuir |
| [InterGen](https://github.com/tr3e/InterGen), [Inter-X](https://github.com/liangxuy/Inter-X), [Harmony4D](https://huggingface.co/datasets/Jyun-Ting/Harmony4D), [ReMoCap](https://vcai.mpi-inf.mpg.de/projects/remos/) | Movimiento de dos personas | Sin comprobar |
