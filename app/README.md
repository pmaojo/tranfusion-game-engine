# Tranfusion, app nativa

Una ventana con la escena del laboratorio: bbox3d la mueve a 60 pasos por segundo y bgpu la dibuja con sombras. Todo es Blood.

Necesita Blood 0.0.25 en el PATH. Desde la raíz del repositorio:

```sh
git submodule update --init
mkdir -p target
blood build tranfusion_app.main -o target/tranfusion-app
./target/tranfusion-app
```

| Control | Qué hace |
|---|---|
| WASD o flechas | Empuja la esfera naranja pequeña, según hacia dónde mira la cámara |
| Espacio | Salta, si la esfera está apoyada |
| Arrastrar con el botón izquierdo | Gira la cámara |
| Arrastrar con el botón derecho | Desplaza la cámara |
| Rueda | Acerca y aleja |
| P, N | Pausa, y un paso cada vez en pausa |
| R, H | Reinicia la escena, y la cámara |
| Escape | Sale |

Pruebas: `blood test app`. Para ver un fotograma sin ventana, `./target/tranfusion-app shot salida.rgba 90` escribe los píxeles tras 90 pasos
(1280 × 720, 4 bytes por píxel).
