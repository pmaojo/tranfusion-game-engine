# Tranfusion 0.1

Editor experimental de escenas 3D con Three.js y simulación nativa de bbox3d. Usa Node.js 22 o posterior, npm, Blood 0.0.25, Clang 19 y un navegador moderno. El script de compilación reconoce la instalación de Blood y Clang del entorno de la nube. En otras máquinas, incluye ambos en PATH.

Desde la raíz del repositorio ejecuta

```sh
cd editor
npm ci --cache /tmp/tf-npm
npm run build
npm test
npm start
```

El servidor escucha en 127.0.0.1, puerto 4173. Puedes cambiar el puerto con PORT. Repite la compilación si modificas el código Blood. Las pruebas comprueban que cajas y esferas caen sobre la plataforma, se detienen y producen los mismos datos al repetir la simulación.

## Escena

- Selecciona desde la jerarquía o haciendo clic en una figura. Arrastra los ejes para moverla. Arrastra el fondo para orbitar, usa el botón derecho para desplazar y la rueda para acercar.
- Crea hasta 32 cuerpos estáticos o dinámicos. El tamaño expresa dimensiones completas en metros. Las esferas mantienen un diámetro uniforme.
- Play envía únicamente los parámetros físicos al servidor local. El programa de pkg/tranfusion calcula 360 pasos a 60 Hz con cuatro subpasos. El navegador reproduce las posiciones y cuaterniones. La escena inicial corresponde al fotograma cero.
- Pausa y usa la barra o los botones de un fotograma para revisar contactos. La cámara exporta el fotograma actual a PNG sin guías. Detener restaura la escena editable.
- Guardar descarga la escena inicial en formato JSON versión 1. Abrir la reemplaza. Guarda antes de recargar o abrir otro archivo.

El inspector muestra los valores iniciales durante la reproducción. El editor todavía carece de rotación inicial, scripts de propósito general, importación de proyectos de Godot y exportación de ejecutables independientes.

## Comportamientos visuales

Selecciona un cuerpo dinámico y pulsa **Grafo**. Arrastra los títulos para ordenar los nodos. Pulsa una salida derecha y después la entrada izquierda de otro nodo. Pulsar una entrada sin seleccionar una salida elimina su conexión.

- **Al iniciar → Impulso** aplica el impulso antes del primer paso.
- **Al iniciar → Esperar → Impulso** lo aplica tras 0 a 359 pasos a 60 Hz. «Conectar cadena» crea esta ruta. El valor inicial de 30 equivale a medio segundo.
- Ajusta el vector en N·s. El motor lo aplica una sola vez en el centro del cuerpo. Para probarlo selecciona Esfera, conecta la cadena y pulsa Play.

Cada cuerpo guarda su propio grafo. Esta versión admite una única ruta por cuerpo, sin bucles, eventos de teclado ni condiciones de colisión. Los cuerpos estáticos conservan el grafo pero lo ignoran.

## Modelos y luz

Importar GLB acepta modelos rígidos glTF 2.0 autocontenidos de hasta 16 MiB por recurso. Usa geometría sin compresión, sin esqueletos ni archivos externos. La caja delimitadora aproxima la colisión, incluso en los huecos. La escena guarda los modelos incrustados una sola vez por recurso y tiene un límite de 32 MiB. Los controles Sol y Ambiente afectan a toda la escena.

Sin WebGL 2 se utiliza SVG con geometría simplificada, sin texturas ni sombras proyectadas. En este modo la cámara exporta SVG. Para usar materiales completos y exportar PNG activa WebGL 2.
