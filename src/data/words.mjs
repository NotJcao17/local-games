export function normalize(value) {
  return String(value ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

const groups = {
  comida: ["Comida", {
    "antojitos": "taco al pastor,quesadilla,tamal,tostada,elote,esquite,sope,gordita,pambazo,tlacoyo,chilaquiles,flauta",
    "dulces": "churro,mazapán,paleta de hielo,arroz con leche,flan,gelatina,brownie,donas,cajeta,concha,merengue,obleas",
    "platillos": "sushi,pizza,hamburguesa,lasaña,spaghetti,ramen,mole,pescado empanizado,pozole,paella,ceviche,enchiladas",
    "frutas y verduras": "aguacate,piña,papaya,guayaba,sandía,nopal,jícama,cebolla,jitomate,kiwi,granada,coco",
  }],
  animales: ["Animales", {
    "de granja": "burro,gallina,pavo,cerdo,chivo,oveja,vaca,caballo,conejo,patito,ganso,gallo",
    "del mar": "pulpo,tiburón,medusa,cangrejo,ballena,delfín,mantarraya,estrella de mar,caballito de mar,orca,calamar,erizo",
    "salvajes": "mapache,jaguar,zorro,elefante,jirafa,hipopótamo,rinoceronte,canguro,perezoso,gorila,oso hormiguero,lince",
    "pequeños": "mariposa,luciérnaga,abeja,ciempiés,escarabajo,grillo,libélula,ajolote,iguana,caracol,hormiga,mantis",
  }],
  lugares: ["Lugares", {
    "en la ciudad": "aeropuerto,mercado,biblioteca,acuario,planetario,lavandería,estación de metro,gasolinera,museo,azotea,cafetería,florería",
    "al aire libre": "volcán,playa,desierto,cenote,barranca,cascada,isla,cueva,bosque,glaciar,arrecife,laguna",
    "de paseo": "parque acuático,circo,zoológico,feria,galería,pista de patinaje,observatorio,boliche,balneario,invernadero,estadio,autocinema",
  }],
  objetos: ["Objetos", {
    "de la casa": "escoba,almohada,abrelatas,colador,exprimidor,mandil,ventilador,cortina,tostador,termómetro,urna,maceta",
    "para llevar": "sombrilla,mochila,brújula,cartera,pluma,botella,maleta,impermeable,monedero,lentes de sol,estuche,linterna",
    "para arreglar": "martillo,tornillo,lija,taladro,engrapadora,destornillador,bisagra,cinta métrica,pinzas,pegamento,escalera,brocha",
  }],
  deportes: ["Deportes", {
    "con pelota": "fútbol,voleibol,básquetbol,tenis,squash,ping pong,béisbol,billar,balonmano,pádel,críquet,rugby",
    "con agua o hielo": "surf,remo,natación,buceo,polo acuático,salto de trampolín,esquí acuático,kayak,curling,snowboard,hockey sobre hielo,patinaje artístico",
    "individuales": "boxeo,esgrima,atletismo,judo,ciclismo,tiro con arco,escalada,yoga,halterofilia,lucha libre,parkour,gimnasia",
  }],
  cultura: ["Cine y cultura", {
    "del cine": "claqueta,palomitas,tráiler,documental,escena poscréditos,doblaje,subtítulos,marquesina,alfombra roja,guion,proyector,efectos especiales",
    "personajes": "vaquero,zombi,detective,astronauta,pirata,superhéroe,bruja,robot,dragón,extraterrestre,unicorno,espía",
    "arte y baile": "acuarela,escultura,mural,grafiti,tango,cumbia,ballet,serigrafía,origami,collage,grabado,cerámica",
  }],
  mexico: ["Muy de México", {
    "fiesta": "piñata,papel picado,posada,grito,calaverita,alebrije,ofrenda,cempasúchil,marimba,mariachi,zarape,jarana",
    "del mercado": "tianguis,canasta,molinillo,metate,molcajete,comal,huarache,petate,rebozo,paliacate,barro negro,talavera",
    "de viaje": "trajineras,bellas artes,chapulín,caballito de tequila,penacho,atlante,pirámide,agave,chile en nogada,nahual,guacamole,xoloitzcuintle",
  }],
  musica: ["Música", {
    "instrumentos": "guitarra,batería,bajo,teclado,flauta,violín,ukelele,acordeón,trompeta,arpa,saxofón,conga",
    "escuchar": "vinilo,casete,audífonos,tocadiscos,parlante,disco compacto,playlist,pódcast,radio,sintonizador,ecualizador,mezcladora",
    "tocadas": "coro,karaoke,concierto,festival,ensayo,solo de guitarra,micrófono,partitura,metrónomo,escenario,desafinación,baterista",
  }],
  profesiones: ["Profesiones", {
    "servicios": "bombero,paramédica,guía turístico,piloto,periodista,chef,repartidor,cartero,barbero,traductora,mecánico,maestra",
    "ciencia": "veterinaria,astrónomo,arqueóloga,geólogo,paleontóloga,bióloga,cirujano,químico,meteoróloga,odontólogo,óptica,nutrióloga",
    "creativos": "fotógrafa,caricaturista,sastre,bailarina,arquitecto,diseñadora,escultor,actriz,artesana,locutor,compositora,editor",
  }],
  tecnologia: ["Tecnología", {
    "pantallas": "contraseña,emoticón,videojuego,selfi,teclado,control remoto,monitor,notificación,videollamada,pantallazo,filtro,puntero",
    "equipo": "cargador,antena,consola,impresora,tableta,memoria USB,dron,proyector,reloj inteligente,cámara web,escaner,cámara instantánea",
    "internet": "módem,blog,meme,correo electrónico,nube,navegador,transmisión en vivo,descarga,perfil,modo avión,código QR,grupo de chat",
  }],
  viajes: ["Viajes", {
    "en el camino": "parabrisas,peaje,glorieta,cofre,gasolina,patineta,tráfico,acotamiento,semáforo,abordaje,boleto,crucero",
    "de vacaciones": "hostal,pasaporte,mapa,linterna,casa de campaña,guía,hamaca,postal,llavero,deslizador,bronceador,caravana",
    "transporte": "bicicleta,ferry,teleférico,tren suburbano,tráiler,lancha,autobús,avioneta,motocicleta,helicóptero,funicular,globo aerostático",
  }],
  noche: ["Plan con amigos", {
    "en la mesa": "dominó,lotería,baraja,ajedrez,dado,rompecabezas,jenga,trivia,mímica,botella giratoria,torre de bloques,memorama",
    "para compartir": "limonada,michelada,papas fritas,queso fundido,nachos,agua fresca,ponche,cubeta,refresco,alitas,botana,malteada",
    "de fiesta": "disfraz,confeti,serpentina,farol,brindis,foto grupal,baile,luces de colores,megáfono,estroboscopio,proyector,envite",
  }],
};

export const categories = Object.fromEntries(Object.entries(groups).map(([id, [label]]) => [id, label]));
export const words = Object.entries(groups).flatMap(([group, [category, lists]]) =>
  Object.entries(lists).flatMap(([hint, list]) => list.split(",").map(word => ({ word, category, group, hint })))
);

export function customWords(value) {
  const seen = new Set();
  return String(value ?? "").split(/[\n;,]+/).slice(0, 250).flatMap(line => {
    const [rawWord, rawHint] = line.split("|");
    const word = rawWord.trim().slice(0, 60);
    const key = normalize(word);
    if (!key || seen.has(key)) return [];
    seen.add(key);
    return [{ word, category: "Palabras del grupo", group: "custom", hint: rawHint?.trim().slice(0, 85) }];
  });
}

export const seedSets = [
  ["Pan", "Luna", "Montaña"], ["Radio", "Arena", "Tigre"], ["Papel", "Café", "Tren"],
  ["Mar", "Lámpara", "Helado"], ["Fruta", "Sol", "Reloj"], ["Sombrero", "Volcán", "Agua"],
  ["Puente", "Fuego", "Música"], ["Paraguas", "Nube", "Espejo"],
];
