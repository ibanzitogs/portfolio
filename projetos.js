const controls = document.querySelector(".filtros");
const buttons = [...controls.querySelectorAll("button")];
const groups = [...document.querySelectorAll(".destaques, .catalogo")];
const status = document.querySelector("#estado-filtro");

controls.hidden = false;
for (const button of buttons) {
  button.addEventListener("click", () => {
    const category = button.dataset.filtro;
    let count = 0;
    for (const group of groups) {
      let groupCount = 0;
      for (const project of group.querySelectorAll("article")) {
        project.hidden = category !== "todos" && project.dataset.categoria !== category;
        if (!project.hidden) groupCount++;
      }
      group.hidden = groupCount === 0;
      count += groupCount;
    }
    for (const item of buttons) item.setAttribute("aria-pressed", String(item === button));
    status.textContent = count === 1 ? "1 projeto exibido." : count + " projetos exibidos.";
  });
}
