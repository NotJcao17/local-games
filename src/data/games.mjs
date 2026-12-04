export const games = {
  wolf: { name: "Luna de Lobos", genre: "DEDUCCIÓN SOCIAL", min: 5, max: 24, time: "20–45 min", theme: "wolf", description: "La aldea duerme. Los lobos salen a cazar.", intro: "Reparte roles secretos y salva a la aldea antes de que la manada tome el control.", rules: ["Cada quien recibe un rol secreto. Los lobos se conocen; la aldea tiene que descubrirlos.", "De noche, todos pasan por su pantalla privada. Los lobos eligen una víctima y los roles especiales actúan.", "De día, discutan y voten. La aldea gana si elimina a la manada. La manada gana si alcanza la paridad con el resto. Algunos roles tienen su propia victoria."] },
  impostor: {
    name: "El Impostor", genre: "PALABRAS Y ENGAÑO", min: 3, max: 24, time: "5–15 min", theme: "impostor",
    description: "Todos tienen la palabra. Alguien está fingiendo.",
    intro: "Dale al grupo una pista de tu palabra sin delatarla. Si no la tienes, disimula.",
    tableMode: "Pasen el celular para ver sus tarjetas y señalen en persona.",
    rules: [
      "Todos menos los impostores reciben la misma palabra. Según el ajuste, los impostores reciben una pista o nada.",
      "Den una pista en voz alta por turno. Con un celular, señalen en persona y registren a quien recibió más señalamientos. En sala, cada quien vota en su pantalla.",
      "El grupo debe descubrir a todos los impostores. Si está activado el último intento, los impostores aún ganan si alguno adivina la palabra.",
    ],
  },
  music: {
    name: "Pista Oculta", genre: "TRIVIA MUSICAL", min: 2, max: 24, time: "10–25 min", theme: "music",
    description: "Suena el primer fragmento. ¿Ya sabes cuál es?",
    intro: "Escuchen un fragmento y compitan para reconocer la canción y el artista.",
    tableMode: "El DJ controla el celular. Todos adivinan en voz alta.",
    rules: [
      "Con un celular, el DJ reproduce el fragmento. Cualquiera puede contestar en voz alta. El DJ comprueba la respuesta y da un punto a quien acertó primero.",
      "En sala, cada quien escucha y responde en su pantalla. Se suma un punto por el título y otro por el artista.",
      "Gana quien sume más puntos. Si falla el audio, pueden cambiar el fragmento sin perder la ronda.",
    ],
  },
  circle: { name: "Círculo", genre: "ASOCIACIÓN DE PALABRAS", min: 2, max: 12, time: "10–20 min", theme: "circle", description: "Una palabra conecta a otras dos. Encuentra el hueco.", intro: "Encuentren dónde encaja cada pista en un círculo que crece con cada acierto.", rules: ["El círculo empieza con tres palabras. En cada turno, una persona ve una posición secreta entre dos palabras vecinas.", "Esa persona escribe una sola palabra que conecte a las dos vecinas. El resto del grupo discute y escoge el hueco que mejor encaja.", "Un acierto añade la pista al círculo. Un error cuesta una vida. Completen la meta antes de agotar las vidas."] }
};

export const defaults = {
  wolf: { wolves: 0, roles: ["seer"], moderator: false, revealDead: true, firstSafe: true, seconds: 90 },
  impostor: { categories: ["all"], custom: "", hint: "category", impostors: 1, laps: 1, rounds: 3, seconds: 90, lastGuess: true },
  music: { playlist: "mix", rounds: 8, seconds: 45, musicMode: "choice", oralAnswer: "both", clip: 20 },
  circle: { goal: 7, lives: 3, seconds: 60, seeds: "" },
};

export const MAX_PLAYERS = 24;
