// The opening screen shrinks into the top bar as the visitor scrolls, while the
// logo and name travel to their place in the corner.

const BAR_HEIGHT = 64;

const mix = (from, to, amount) => from + (to - from) * amount;
const clamp01 = (value) => Math.min(Math.max(value, 0), 1);

function startMasthead() {
  const masthead = document.getElementById("masthead");
  const logo = document.getElementById("logo");
  const title = document.getElementById("title");
  const intro = document.getElementById("intro");
  const nav = document.getElementById("nav");
  const bar = document.getElementById("scroll-bar");

  const update = () => {
    const width = document.documentElement.clientWidth;
    const travel = innerHeight - BAR_HEIGHT;
    const raw = clamp01(scrollY / travel);
    const t = raw * raw * (3 - 2 * raw); // ease in and out

    masthead.style.height = `${Math.max(innerHeight - scrollY, BAR_HEIGHT)}px`;

    // Start centered and large, end small in the top left corner.
    const logoSize = mix(logo.offsetWidth, 36, t);
    const logoX = mix((width - logoSize) / 2, 24, t);
    const logoY = mix(innerHeight * 0.18, 14, t);
    logo.style.transform = `translate(${logoX}px, ${logoY}px) scale(${logoSize / logo.offsetWidth})`;

    // The name starts under the logo and ends beside it. It moves across first
    // and up second, so the two never overlap on the way.
    const titleEnd = 22 / parseFloat(getComputedStyle(title).fontSize);
    const titleScale = mix(1, titleEnd, t);
    const titleWidth = title.offsetWidth * titleScale;
    const titleHeight = title.offsetHeight * titleScale;
    const across = clamp01(t * 2);
    const up = clamp01(t * 2 - 1);
    const titleX = logoX + mix((logoSize - titleWidth) / 2, logoSize + 10, across);
    const titleY = logoY + mix(logoSize + 20, (logoSize - titleHeight) / 2, up);
    title.style.transform = `translate(${titleX}px, ${titleY}px) scale(${titleScale})`;

    const introOpacity = clamp01(1 - raw * 2.5);
    intro.style.opacity = introOpacity;
    intro.style.transform = `translateY(${-raw * 80}px)`;
    intro.style.visibility = introOpacity ? "visible" : "hidden";

    const navOpacity = clamp01((raw - 0.75) * 4);
    nav.style.opacity = navOpacity;
    nav.style.visibility = navOpacity ? "visible" : "hidden";

    const scrollable = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${scrollY / scrollable})`;
  };

  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
  update();
}
