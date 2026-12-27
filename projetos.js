const root = document.documentElement;
const cards = [...document.querySelectorAll(".card")];
const groups = [...document.querySelectorAll(".grade")];
const filters = document.querySelectorAll("[data-filtro]");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const theme = document.querySelector("#tema");
const hero = document.querySelector(".hero");
const viewer = document.querySelector("#visor");
const screenArea = viewer.querySelector(".tela");
const preview = screenArea.querySelector("img");
const zoom = viewer.querySelector("#zoom");
let selected = null;

function setTheme(light) {
  root.classList.toggle("claro", light);
  theme.setAttribute("aria-label", light ? "Ativar tema escuro" : "Ativar tema claro");
  document.querySelector('meta[name="theme-color"]').content = light ? "#f7f8ff" : "#0a0b13";
}
try {
  setTheme(localStorage.getItem("tema-ivan") === "claro");
} catch { setTheme(false); }
theme.addEventListener("click", () => {
  setTheme(!root.classList.contains("claro"));
  try { localStorage.setItem("tema-ivan", root.classList.contains("claro") ? "claro" : "escuro"); }
  catch { /* O tema também funciona quando o armazenamento local está bloqueado. */ }
});

hero.addEventListener("pointermove", event => {
  if (event.pointerType !== "mouse" || reduced.matches) return;
  const bounds = hero.getBoundingClientRect();
  hero.style.setProperty("--dx", ((event.clientX / bounds.width) - .5) * 20 + "px");
  hero.style.setProperty("--dy", ((event.clientY - bounds.top) / bounds.height - .5) * 16 + "px");
});
hero.addEventListener("pointerleave", () => {
  hero.style.removeProperty("--dx");
  hero.style.removeProperty("--dy");
});

function updateNavigation() {
  const nearEnd = scrollY + innerHeight >= root.scrollHeight - 3;
  const section = nearEnd || document.querySelector("#sobre").getBoundingClientRect().top < innerHeight / 3
    ? "#sobre" : document.querySelector("#projetos").getBoundingClientRect().top < innerHeight / 3 ? "#projetos" : "#inicio";
  for (const link of document.querySelectorAll(".links a")) {
    if (link.hash === section) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
window.addEventListener("scroll", updateNavigation, { passive: true });
updateNavigation();

// Reservar a própria fileira mantém as anteriores no lugar, inclusive após filtrar.
function positionCard() {
  if (!selected) return;
  const group = selected.parentElement;
  const columns = Number(getComputedStyle(group).getPropertyValue("--cols"));
  const visible = [...group.querySelectorAll(".card:not([hidden])")];
  selected.style.setProperty("--linha", Math.floor(visible.indexOf(selected) / columns) + 1);
}

function updatePhotoAction(card, expanded) {
  const photo = card.querySelector(".foto");
  if (!photo) return;
  const name = card.querySelector(".abrir").textContent.trim();
  photo.setAttribute("aria-label", expanded ? "Ampliar captura do " + name : "Expandir projeto " + name);
  if (expanded) photo.setAttribute("aria-haspopup", "dialog");
  else photo.removeAttribute("aria-haspopup");
  photo.tabIndex = expanded ? 0 : -1;
}

function collapse() {
  if (!selected) return;
  selected.querySelector(".detalhes").hidden = true;
  selected.querySelector(".abrir").setAttribute("aria-expanded", "false");
  selected.classList.remove("selecionado");
  selected.classList.remove("modo-teatro");
  const theater = selected.querySelector(".sidc-theater");
  theater?.setAttribute("aria-pressed", "false");
  theater?.setAttribute("aria-label", "Ativar modo teatro");
  theater?.setAttribute("title", "Modo teatro: vídeo ampliado sem tela cheia");
  updatePhotoAction(selected, false);
  selected.style.removeProperty("--linha");
  selected = null;
}

function toggleProject(card) {
  const closing = selected === card;
  const visible = cards.filter(item => !item.hidden);
  const previous = reduced.matches ? [] : visible.map(item => item.getBoundingClientRect());
  const startY = scrollY;
  collapse();
  if (!closing) {
    selected = card;
    positionCard();
    card.classList.add("selecionado");
    updatePhotoAction(card, true);
    card.querySelector(".detalhes").hidden = false;
    card.querySelector(".abrir").setAttribute("aria-expanded", "true");
  }

  const bounds = visible.map(item => item.getBoundingClientRect());
  const endY = scrollY;
  previous.forEach((before, index) => {
    const after = bounds[index];
    const dx = before.left - after.left;
    const dy = before.top - after.top + startY - endY;
    if (!dx && !dy && before.width === after.width && before.height === after.height) return;
    visible[index].animate([
      { translate: dx + "px " + dy + "px", scale: before.width / after.width + " " + before.height / after.height, transformOrigin: "top left" },
      { translate: "0px 0px", scale: "1 1", transformOrigin: "top left" }
    ], { duration: 280, easing: "cubic-bezier(.22,.75,.25,1)" });
  });

  const box = bounds[visible.indexOf(card)];
  const top = parseFloat(getComputedStyle(root).scrollPaddingTop) + 16;
  if (box.top < top || box.bottom > innerHeight - 12) {
    window.scrollTo({top: endY + box.top - top, behavior: reduced.matches ? "instant" : "smooth"});
  }
  card.querySelector(".abrir").focus({preventScroll:true});
}

for (const card of cards) {
  const photo = card.querySelector(".foto");
  updatePhotoAction(card, false);
  card.querySelector(".abrir").addEventListener("click", () => toggleProject(card));
  photo?.addEventListener("click", () => {
    if (card === selected) showCapture(card, photo);
    else toggleProject(card);
  });
}
window.addEventListener("resize", positionCard);
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !viewer.open && selected) toggleProject(selected);
});

for (const filter of filters) {
  filter.addEventListener("click", () => {
    collapse();
    const category = filter.dataset.filtro;
    for (const item of filters) item.setAttribute("aria-pressed", String(item === filter));
    for (const card of cards) card.hidden = category !== "todos" && card.dataset.categoria !== category;
    for (const group of groups) {
      const count = group.querySelectorAll(".card:not([hidden])").length;
      group.hidden = count === 0;
      if (category === "todos") delete group.dataset.count;
      else group.dataset.count = count;
    }
    document.querySelector("#estado-filtro").textContent = cards.filter(c => !c.hidden).length + " projetos exibidos.";
  });
}

function showCapture(card, trigger) {
  const image = card.querySelector(".foto img");
  preview.src = image.getAttribute("src");
  preview.alt = image.alt;
  viewer.querySelector("#nome-captura").textContent = card.querySelector(".abrir").textContent.trim();
  viewer.querySelector("#legenda").textContent = image.alt;
  setZoom(false);
  viewer.showModal();
  viewer.addEventListener("close", () => trigger.focus({preventScroll:true}), {once:true});
}

function setZoom(enlarge, x = .5, y = .5) {
  screenArea.classList.toggle("zoomed", enlarge);
  zoom.setAttribute("aria-pressed", String(enlarge));
  zoom.setAttribute("aria-label", enlarge ? "Ajustar à janela" : "Ampliar imagem");
  screenArea.scrollLeft = screenArea.scrollWidth * x - screenArea.clientWidth / 2;
  screenArea.scrollTop = screenArea.scrollHeight * y - screenArea.clientHeight / 2;
}
zoom.addEventListener("click", () => setZoom(!screenArea.classList.contains("zoomed")));
screenArea.addEventListener("click", event => {
  const box = preview.getBoundingClientRect();
  setZoom(!screenArea.classList.contains("zoomed"), (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
});
viewer.querySelector("#sair").addEventListener("click", () => viewer.close());
viewer.addEventListener("click", event => {
  if (event.target !== viewer) return;
  const box = viewer.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) viewer.close();
});

for (const player of document.querySelectorAll("[data-video-player]")) {
  const video = player.querySelector(".sidc-video");
  const progress = player.querySelector(".sidc-progress");
  const fullscreen = player.querySelector(".sidc-fullscreen");
  const theater = player.querySelector(".sidc-theater");
  const choices = [...player.querySelectorAll("[data-video-src]")];
  let savedOverflow = "";
  let savedScroll = 0;

  function refreshPlayer() {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const position = duration ? video.currentTime / duration : 0;
    progress.value = String(Math.round(position * 1000));
    progress.style.setProperty("--value", (position * 100) + "%");
    const active = choices.find(choice => choice.getAttribute("aria-pressed") === "true");
    const name = active?.dataset.videoLabel || "vídeo";
    video.setAttribute("aria-label", (video.paused ? "Reproduzir " : "Pausar ") + "demonstração: " + name);
  }

  video.addEventListener("click", () => video.paused ? video.play().catch(() => {}) : video.pause());
  video.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    video.paused ? video.play().catch(() => {}) : video.pause();
  });
  video.addEventListener("timeupdate", refreshPlayer);
  video.addEventListener("loadedmetadata", refreshPlayer);
  video.addEventListener("play", refreshPlayer);
  video.addEventListener("pause", refreshPlayer);
  video.addEventListener("ended", refreshPlayer);
  progress.addEventListener("input", () => {
    if (!Number.isFinite(video.duration)) return;
    video.currentTime = video.duration * Number(progress.value) / 1000;
    refreshPlayer();
  });
  for (const choice of choices) {
    choice.addEventListener("click", () => {
      const sameVideo = video.getAttribute("src") === choice.dataset.videoSrc;
      if (sameVideo) {
        video.currentTime = 0;
      } else {
        video.pause();
        video.src = choice.dataset.videoSrc;
      }
      for (const option of choices) option.setAttribute("aria-pressed", String(option === choice));
      if (!sameVideo) video.load();
      refreshPlayer();
      video.play().catch(() => {});
    });
  }
  theater.addEventListener("click", () => {
    const card = player.closest(".sidc-feature");
    const enabled = !card.classList.contains("modo-teatro");
    const targets = [card, card.querySelector(".resumo"), player, card.querySelector(".sidc-copy")].filter(Boolean);
    const before = new Map(targets.map(element => [element, element.getBoundingClientRect()]));
    card.classList.toggle("modo-teatro", enabled);
    theater.setAttribute("aria-pressed", String(enabled));
    theater.setAttribute("aria-label", enabled ? "Sair do modo teatro" : "Ativar modo teatro");
    theater.setAttribute("title", enabled ? "Sair do modo teatro e restaurar o layout" : "Modo teatro: vídeo ampliado sem tela cheia");
    if (!reduced.matches) {
      const options = {duration:460, easing:"cubic-bezier(.22,.75,.25,1)"};
      const after = new Map(targets.map(element => [element, element.getBoundingClientRect()]));
      const oldCard = before.get(card);
      const newCard = after.get(card);
      card.style.overflow = "hidden";
      const cardAnimation = card.animate([
        {height:oldCard.height + "px"},
        {height:newCard.height + "px"}
      ], options);
      const clearCardAnimation = () => {
        card.style.removeProperty("height");
        card.style.removeProperty("overflow");
      };
      cardAnimation.onfinish = clearCardAnimation;
      cardAnimation.oncancel = clearCardAnimation;
      for (const element of targets) {
        if (element === card) continue;
        const first = before.get(element);
        const last = after.get(element);
        if (!first.width || !first.height || !last.width || !last.height) continue;
        const dx = first.left - last.left;
        const dy = first.top - last.top;
        const sx = first.width / last.width;
        const sy = first.height / last.height;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < .01 && Math.abs(sy - 1) < .01) continue;
        element.animate([
          {transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`,transformOrigin:"top left"},
          {transform:"none",transformOrigin:"top left"}
        ], options);
      }
    }
    if (enabled) {
      requestAnimationFrame(() => {
        const headerHeight = document.querySelector("header")?.getBoundingClientRect().height || 0;
        const top = Math.max(0, window.scrollY + card.getBoundingClientRect().top - headerHeight - 16);
        window.scrollTo({top, behavior:reduced.matches ? "instant" : "smooth"});
      });
    }
  });
  function leaveFallbackFullscreen() {
    if (!player.classList.contains("is-fullscreen")) return;
    player.classList.remove("is-fullscreen");
    document.body.style.overflow = savedOverflow;
    window.scrollTo({top:savedScroll,behavior:"instant"});
    fullscreen.setAttribute("aria-label", "Exibir vídeo em tela cheia");
  }

  fullscreen.addEventListener("click", async () => {
    if (document.fullscreenElement === player) {
      await document.exitFullscreen?.();
      return;
    }
    if (player.classList.contains("is-fullscreen")) {
      leaveFallbackFullscreen();
      return;
    }
    try { await player.requestFullscreen?.(); } catch { /* Alguns hosts bloqueiam a Fullscreen API. */ }
    if (document.fullscreenElement !== player) {
      savedScroll = window.scrollY;
      savedOverflow = document.body.style.overflow;
      player.classList.add("is-fullscreen");
      document.body.style.overflow = "hidden";
      fullscreen.setAttribute("aria-label", "Sair da tela cheia");
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") leaveFallbackFullscreen();
  });
  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement === player) fullscreen.setAttribute("aria-label", "Sair da tela cheia");
    else if (!player.classList.contains("is-fullscreen")) fullscreen.setAttribute("aria-label", "Exibir vídeo em tela cheia");
  });
  refreshPlayer();
}
