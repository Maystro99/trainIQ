// Drawing a phone screen, plus the effects that run inside it.

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const composer = () => `
  <form class="composer" data-form="chat">
    <input name="text" maxlength="2000" autocomplete="off" placeholder="Ask KITO anything…" aria-label="Message KITO">
    <button aria-label="Send" ${state.chat.thinking ? "disabled" : ""}>↑</button>
  </form>`;

/**
 * Redraws one phone.
 * enter: play the entrance animation, for when the view changes.
 * toEnd: scroll to the bottom, for new chat messages.
 * Otherwise the scroll positions are kept.
 */
function render(id, { enter = false, toEnd = false } = {}) {
  const app = document.getElementById(`app-${id}`);
  const scrollers = () => app.querySelectorAll(".scroll, [data-keep]");
  const positions = [...scrollers()].map((el) => [el.scrollTop, el.scrollLeft]);

  app.innerHTML = `
    <div class="scroll ${enter ? "enter" : ""}">${SCREENS[id]()}</div>
    ${id === "kito" ? composer() : ""}`;

  if (!enter) {
    scrollers().forEach((el, i) => {
      if (positions[i]) [el.scrollTop, el.scrollLeft] = positions[i];
    });
  }
  if (toEnd) {
    const screen = app.querySelector(".scroll");
    screen.scrollTop = screen.scrollHeight;
  }
  if (enter) countUp(app);
}

// Counts numbers marked with data-count up from zero.
function countUp(root) {
  if (reducedMotion.matches) return;

  root.querySelectorAll("[data-count]").forEach((el) => {
    const target = Number(el.dataset.count);
    let start;
    const frame = (time) => {
      start ??= time;
      const progress = Math.min((time - start) / 900, 1);
      el.textContent = Math.round(target * progress).toLocaleString();
      if (progress < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

function celebrate(id) {
  if (reducedMotion.matches) return;

  const colors = ["#2563eb", "#60a5fa", "#1e40af", "#93c5fd", "#22c55e"];
  const app = document.getElementById(`app-${id}`);
  for (let i = 0; i < 36; i++) {
    const piece = document.createElement("i");
    piece.className = "confetti";
    piece.style.setProperty("--color", colors[i % colors.length]);
    piece.style.setProperty("--x", `${Math.random() * 300 - 150}px`);
    piece.style.setProperty("--y", `${Math.random() * 380 - 190}px`);
    piece.addEventListener("animationend", () => piece.remove());
    app.append(piece);
  }
}
