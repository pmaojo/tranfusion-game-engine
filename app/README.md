# Tranfusion, app nativa

Una ventana con Kenji y Ren, los luchadores de Budopath, en guardia sobre el tatami. bbox3d mueve los objetos a 60 pasos por segundo y bgpu
lo dibuja todo con sombras. Todo es Blood. Son cuerpos simulados que se tienen en pie con sus músculos: con E los empujas y con F se quedan
sin fuerza y caen.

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
| W, S, D | Kenji avanza en tsugi-ashi, retrocede, o anda en ayumi-ashi, mientras se mantenga la tecla |
| A, Q | Kenji da media vuelta en tenkan, o en tenkai |
| Flechas | Lo mismo que W, S, D y A, Ren |
| Espacio, J | Kenji salta hacia arriba, o hacia delante |
| K | Ren salta hacia arriba |
| 1 a 9 | Kenji pasa a la guardia, zenkutsu, kokutsu, kiba, neko-ashi, sanchin, fudo, hachiji o moto |
| E | Empuja a los luchadores hacia atrás por el pecho |
| F | Los deja sin fuerza, y caen |
| P, N | Pausa, y un paso cada vez en pausa |
| R, H | Reinicia la escena, y la cámara |
| Escape | Sale |

Pruebas: `blood test app`. Para ver un fotograma sin ventana, `./target/tranfusion-app shot salida.rgba 90` escribe los píxeles tras 90 pasos
(1280 × 720, 4 bytes por píxel). Detrás puede ir la escena (`dojo`, `fall` o `laboratory`) y lo que hacen los dos, un movimiento o una postura: `shot salida.rgba 200 dojo zenkutsu`.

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
unos 12° por segundo, que debería ser cero.

Las proporciones de masa son de Winter, y la fuerza de cadera, rodilla, tobillo, tronco y hombro, de los estudios que reunió Budopath. Son
propuestas, sin fuente: los pesos (81 y 63 kg), el resto de fuerzas y todas las velocidades.

## El equilibrio

Nada los sujeta. En cada instante ([balance.blood](balance.blood)) el luchador nota hacia dónde está cayendo y elige dónde apretar con cada pie, siempre
dentro de la planta. Luego calcula de una vez el esfuerzo de todas las articulaciones ([effort.blood](effort.blood)), porque lo que levanta el
pecho gira la pelvis al revés, y se lo pide a los músculos. Si las plantas no bastan, da un paso hacia donde cae.

Ese paso ([recovery.blood](recovery.blood)) lo da el pie que mejor frena la caída, y mientras va por el aire se corrige dónde pisa. Da los que
hagan falta. Cuando recupera el equilibrio vuelve solo a la guardia y sigue con lo que estuviera haciendo, si lo ha interrumpido dos veces como mucho.

`./target/tranfusion-app measure` mide cuánto aguantan: 20 segundos en guardia, y el mayor empujón en el pecho, de 0,2 s, que resisten hacia cada
lado. `./target/tranfusion-app learn 1 12` busca mejores números para el controlador probando, sin ventana, desde la semilla 1 y en 12 rondas. Es
una búsqueda al azar que se queda con lo que mejor aguanta. Cada uno tiene los suyos ([practised.blood](practised.blood)), y encima Kenji lleva una red.

| Empujón que aguanta | Atrás | Adelante | Izquierda | Derecha |
|---|---|---|---|---|
| Kenji, 81 kg, con red | 640 N | 720 N | 420 N | 320 N |
| Ren, 63 kg, sin red | 260 N | 180 N | 240 N | 180 N |

Se para en la primera caída, y cerca de esos límites el resultado cambia con muy poco. Las pruebas exigen 1,5 N por kilo hacia cualquier lado.

`./target/tranfusion-app shoves` los empuja desde doce lados con cinco fuerzas, de 2 a 6 N por kilo, 120 empujones en total. Kenji aguanta 55
de 60, y Ren 39: los dos, los 24 de 2 N por kilo, 23 de 3, 21 de 4, 16 de 5 y 10 de 6.
`shove 0 3 4` cuenta paso a paso cómo encaja Kenji uno de 4 N por kilo desde el lado 3, y `harden 0 1 6` hace que Kenji
(0) o Ren (1) practique a la vez empujones, movimientos, posturas y saltos, desde la semilla 1 y en 6 rondas.

## La red neuronal

Kenji lleva una red pequeña ([mind.blood](mind.blood)) que corrige el equilibrio 30 veces por segundo. Siente 65 cosas de su cuerpo y pide nueve: dónde
apretar y dónde pisar, hacia delante y de lado, cuánto agacharse, cuánto inclinarse hacia cada lado, cuánto apresurar el paso y cuánto atreverse a levantar el pie.
Solo pide, y con topes: lo que mueve el cuerpo siguen siendo los músculos. Con todos los pesos a cero no cambia nada, y sin
`assets/minds/<nombre>.mind` el luchador funciona sin red. Al descansar deja de corregir la altura.

Aprende por refuerzo, con PPO ([training.blood](training.blood)), también en Blood y en 8 hilos de la CPU. En el entrenamiento
([gym.blood](gym.blood)) se le mandan movimientos, saltos y posturas al azar y se le empuja de vez en cuando. Se premia ir deprisa, terminar bien puesto y
seguir erguido, y cuestan las caídas, los pasos para no caerse, esperar y corregir a tirones.

```sh
./target/tranfusion-app train 0 1 30 target/minds/kenji
```

Eso entrena a Kenji (0) o a Ren (1) 30 minutos desde la semilla 1. Sigue con lo que haya en `target/minds/kenji.mind`, `.critic` y `.wild`, y lo deja ahí:
para usarlo hay que copiar el `.mind` a `assets/minds`. La de Kenji ha entrenado unos 67 minutos. Con las mismas pruebas y los mismos números debajo:

| Kenji | Sin red | Con red |
|---|---|---|
| Movimientos de uno en uno que acaba en pie | 62 de 64 | 64 de 64 |
| De dos en dos | 57 de 64 | 63 de 64 |
| Empujones que aguanta | 47 de 60 | 55 de 60 |
| Posturas en su sitio | 15 de 16 | 16 de 16 |
| Saltos que caen de pie | 12 de 16 | 13 de 16 |
| Tsugi-ashi sin parar | 0,38 m/s, 8 de 8 en pie | 0,64 m/s, 7 de 8 |
| Ayumi-ashi sin parar | 0,58 m/s, 3 de 8 | 0,71 m/s, 7 de 8 |
| Tenkan sin parar | 62° por segundo, 6 de 8 | 90° por segundo, 8 de 8 |

`./target/tranfusion-app rush` mide lo de sin parar: la tecla apretada cuatro segundos, tras ocho empujones suaves.

## Los desplazamientos

Un movimiento se escribe como intención, no como una animación: qué parte va a dónde y entre qué segundos. Están en `assets/waza`:

```
# Tsugi-ashi: el pie de delante avanza, y el de atrás recupera la guardia.
0.00-0.34  front foot ahead 0.25
0.35-0.69  rear foot to guard
```

Un pie puede ir `ahead` y `aside` unos metros, volver `to guard`, pasar al otro (`passes`) o girar sobre su bola (`pivots`). `face 180` gira la
guardia, `face 90 switches` hace que el pie de atrás quede delante, y `stance zenkutsu` cambia la postura. Las medias vueltas se hacen por
partes, un pie cada vez: girar los dos a la vez sobre el tatami los tira. Los tiempos son lo que se quiere: antes de levantar un pie, el luchador lleva el peso al otro y espera a
tenerlo ([walk.blood](walk.blood)). Las formas de las posturas están en [dachi.blood](dachi.blood).

`./target/tranfusion-app walk 2` hace cada movimiento dos veces seguidas, ocho veces: una tal cual y siete tras un empujón suave (0,25 N por kilo)
desde distintos lados. Una sola prueba engaña, porque el resultado cambia con muy poco. Veces que acaba en pie, de 8:

| Movimiento | Kenji, una | Kenji, dos seguidas | Ren, una | Ren, dos seguidas |
|---|---|---|---|---|
| Tsugi-ashi, adelante y atrás | 8 | 8 | 8 | 8 |
| Ayumi-ashi | 8 | 8 | 8 | 8 |
| Irimi | 8 | 8 | 8 | 8 |
| Tenkai | 8 | 8 | 8 | 8 |
| Tenkan | 8 | 8 | 8 | 6 |
| Irimi-tenkan | 8 | 7 | 8 | 8 |
| Kaiten | 8 | 8 | 8 | 7 |

De una en una, 127 de las 128 acaban además en guardia, con los pies en su sitio y mirando a donde toca. Un paso dura entre 0,6 y 1 segundo, tenkai
algo menos de 2, tenkan alrededor de 2, y las otras dos vueltas siguen lentas: unos 4. Con la tecla apretada, cada paso se planea para caer ya hacia el
siguiente. `pace 0 tenkan 2 3` cuenta paso a paso cómo hace Kenji dos seguidos tras el tercer empujón.

`./target/tranfusion-app stances` mide las 16 posturas: entrar, sostenerla dos segundos y volver a la guardia. Las 32 quedan a 10 cm o menos
de donde se piden, con el peso a un 5 % y la altura a un 3 %.
`./target/tranfusion-app stroll 1 7` practica los números del paso desde la semilla 1, en 7 rondas.

## Los saltos

```
# Se agacha, empuja con las piernas y cae de pie.
0.00-0.30  jump 0.20 ahead 0.40
```

Dice cuánto sube el centro del cuerpo y cuánto avanza. Todo sale de las piernas ([leap.blood](leap.blood)): se agacha, empuja procurando no
despegar girando, porque en el aire ya no tiene remedio, lleva los pies a donde podrán frenar y amortigua con las rodillas. `./target/tranfusion-app jumps`
los mide tras ocho empujones suaves. Caen de pie 29 de 32 veces y suben los pies de 10 a 18 cm. Los tres fallos son de Kenji hacia delante. De los
40 cm que se piden avanzan 45 y 39.

El tsuki no se ha vuelto a practicar desde que cambió el equilibrio, y se queda corto: el puño de Kenji llega a 3,0 m/s y el de Ren a 5,2, y
los karatecas medidos pasan de 7.

## Datos para el movimiento

Budopath ya reunió y midió datos (`docs/memoria-biomecanica.md` de ese repositorio). Sirven para comparar y para entrenar, no para reproducirlos.

| Datos | Qué tienen | Licencia |
|---|---|---|
| [Kyokushin, Szczęsna 2021](https://doi.org/10.6084/m9.figshare.c.4981073) | 37 karatekas, 3229 golpes a 250 Hz, también con oponente; 9,9 GB en C3D | CC0 |
| [Katas de Shotokan, InfoMus](http://www.infomus.org/karate/eyesweb_dataset_karate_eng.php) | 7 karatekas, Bassai Dai y Heian Yondan a 250 Hz | CC BY 4.0, por confirmar |
| [AI4Animation](https://github.com/sebastianstarke/AI4Animation) | Capturas y redes de movimiento | CC BY-NC 4.0, sin redistribuir |
| Caminar y girar, 23 personas (`dataset.zip`, aportado el 31-12-2026) | 254 grabaciones de 23 articulaciones a 60 Hz, sin fuerzas ni golpes. Un pie tarda 0,53 s en dar el paso (mediana de 26 480) y avanza 1,34 m | Sin comprobar: no trae ninguna |
| [InterGen](https://github.com/tr3e/InterGen), [Inter-X](https://github.com/liangxuy/Inter-X), [Harmony4D](https://huggingface.co/datasets/Jyun-Ting/Harmony4D), [ReMoCap](https://vcai.mpi-inf.mpg.de/projects/remos/) | Movimiento de dos personas | Sin comprobar |
