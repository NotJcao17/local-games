# Ronda

Cuatro juegos de sobremesa en español. Jueguen pasando un celular o con varios dispositivos en una sala con código.

## Ejecutar

Requiere Node.js 24 o posterior.

```sh
npm ci
npm run dev
```

Vite imprime la dirección local y las de red. Los dispositivos en una misma red pueden usar la dirección de red del equipo anfitrión. La partida de un solo celular vive en el navegador. Las salas del servidor local se guardan en `.ronda/rooms.sqlite`; usa `RONDA_DB_PATH` para cambiar la ubicación. Las salas caducan después de doce horas sin cambios.

```sh
npm test
npm run build
npm start
```

`npm start` sirve el build en el puerto 4173 o el que indique `PORT`. El mismo build produce un Worker en `dist/server/index.js` para Sites. Usa una base Cloudflare D1 con el binding `DB` y la migración `drizzle/0000_rooms.sql`.

## Juegos

- **Luna de Lobos.** La opción guiada resuelve las acciones, los votos y la partida. La opción con narrador admite roles avanzados y añade reparto privado, guía de activación, notas, cambios de rol y registro de bajas. En sala, el anfitrión actúa como narrador; en un celular, el narrador se queda fuera de la lista.
- **El Impostor.** Jueguen con categorías y palabras propias (`palabra | pista`). En un celular, pasen el teléfono para el reparto. Después señalen en persona y registren a quien recibió más señalamientos o a quienes empataron. El último intento también es en voz alta. En sala, cada quien vota desde su pantalla.
- **Pista Oculta.** En un celular, el DJ reproduce el fragmento, comprueba la respuesta oral y otorga un punto a quien acierte primero. El acierto puede requerir el título, el título y el artista, o cualquiera de los dos. En sala se mantienen las respuestas de opción múltiple o texto y se puntúan el título y el artista por separado. Los fragmentos de Deezer requieren conexión y pueden cambiarse si fallan.
- **Círculo.** Asociación cooperativa con posiciones secretas, pistas de una palabra, votos simultáneos cuando cada quien usa su pantalla, y un tablero que crece con los aciertos. Ajusta las palabras de inicio, la meta, el reloj y las vidas.

El catálogo de Luna de Lobos toma como referencia el manual de Ultimate Edition. Las fichas con etiqueta «Guiado» tienen lógica integrada; el resto usa el modo de narrador. El Amuleto y las Almas gemelas se aplican como elementos adicionales del reparto.

## Referencias

- [Ultimate Werewolf — Bézier Games](https://beziergames.com/products/ultimate-werewolf)
- [Manual de Ultimate Werewolf: Ultimate Edition](https://board-game-rules.com/wp-content/uploads/2025/01/ultimate-werewolf-ultimate-edition_Official-Rules.pdf#page=14)
- [Hitster — Reglamento oficial](https://hitstergame.com/es-es/pages/como-jugar-original)
- [One Round? — Devir](https://devirgames.com/one-round-the-party-game-where-everything-connects)
- [We make it — Risograph, Graphics & Publishing](https://we-make.it/)
- [Risolve Studio — Risograph Printing & Design](https://risolvestudio.com/)

Las ilustraciones de Ronda se generaron para esta app. El catálogo musical parte de identificadores de Deezer seleccionados del proyecto vecino `music-guessr`.
