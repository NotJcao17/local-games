import { Dices, DoorOpen, Layers3, Smartphone, UsersRound } from "lucide-react";
import { games } from "../data/games.mjs";
import { Brand, Button, GameCard, GameMeta, Rulebook } from "./shared.jsx";

export function Home() {
  function goToGames() {
    const section = document.getElementById("juegos");
    section.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    section.focus({ preventScroll: true });
  }
  return <>
    <header className="site-header"><div className="container topline">
      <Brand />
      <nav aria-label="Principal"><button className="nav-text" onClick={goToGames}>Los juegos</button><a className="button outline join-link" href="#/unirme"><DoorOpen size={18} aria-hidden="true" /> Unirme a una sala</a></nav>
    </div></header>
    <main className="container home">
      <section className="hero">
        <div className="hero-copy">
          <h1>Que empiece<br />la <em>ronda.</em></h1>
          <p>Juegos de sobremesa para armar la partida con tus amigos. Un celular o uno por persona. Ustedes deciden.</p>
          <Button icon={Dices} onClick={goToGames}>Elegir un juego</Button>
        </div>
        <div className="hero-art"><img fetchPriority="high" src="/art/hero.webp" alt="" width="1200" height="800" /></div>
      </section>
      <section id="juegos" className="shelf" tabIndex={-1} aria-labelledby="shelf-title">
        <div className="shelf-title"><h2 id="shelf-title">Elige tu juego</h2><span><Layers3 size={18} aria-hidden="true" /> 4 juegos</span></div>
        <div className="game-grid">{Object.entries(games).map(([id, game]) => <GameCard key={id} id={id} game={game} />)}</div>
      </section>
      <section className="ways" aria-label="Formas de jugar">
        <div><Smartphone size={24} aria-hidden="true" /><div><h3>Un solo celular</h3><p>Compartan el teléfono y jueguen juntos en la misma mesa.</p></div></div>
        <div><UsersRound size={25} aria-hidden="true" /><div><h3>Una sala, varios celulares</h3><p>Compartan el código. A cada quien le toca su propia pantalla.</p></div></div>
      </section>
    </main>
    <footer className="site-footer"><div className="container"><Brand small /><span>Juegos para la sobremesa</span></div></footer>
  </>;
}

export function GameMenu({ id }) {
  const game = games[id];
  return <main className={"container game-menu " + game.theme}>
    <div className="menu-art"><img src={"/art/" + id + ".webp"} alt="" width="764" height="508" /></div>
    <div className="menu-copy">
      <h1>{game.name}</h1><GameMeta game={game} /><p>{game.intro}</p>
      <fieldset className="mode-list"><legend>¿Cómo van a jugar?</legend>
        <a className="mode-link" href={"#/local/" + id}><Smartphone size={26} aria-hidden="true" /><span><strong>Un solo celular</strong><small>{game.tableMode ?? "Pasen el teléfono por turnos."}</small></span></a>
        <a className="mode-link" href={"#/crear/" + id}><UsersRound size={26} aria-hidden="true" /><span><strong>Crear una sala</strong><small>Cada persona juega desde su pantalla.</small></span></a>
      </fieldset>
      <Rulebook id={id} />
    </div>
  </main>;
}
