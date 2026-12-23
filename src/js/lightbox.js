// Full-screen photo viewer for posts. No libraries.
// Every photo in a post is a link to its large (2000px) copy; without JavaScript that link
// just opens the picture. With JavaScript, clicking opens this viewer instead, with
// < > buttons, left/right keys, swiping on phones, Esc or × to close, and a "3 / 12" counter.
// Each [data-lightbox] block (one post) gets its own viewer, so a page listing several posts keeps them apart.
const setUpLightbox = (body) => {
  if (!body || typeof HTMLDialogElement === "undefined") return;

  // The photo links in this post, in page order.
  const links = [...body.querySelectorAll("a[href]")].filter((a) => a.querySelector("img") && /\/img\/[^/]+\.(jpe?g|webp|png|gif)$/i.test(a.getAttribute("href")));
  if (!links.length) return;

  // Best large file for each photo: the biggest WebP copy if the browser offers WebP, else the link's JPEG.
  const largest = (srcset) => {
    const items = srcset.split(",").map((s) => s.trim().split(/\s+/)).map(([url, w]) => ({ url, w: parseInt(w, 10) || 0 }));
    return items.sort((a, b) => b.w - a.w)[0]?.url;
  };
  const photos = links.map((a) => {
    const img = a.querySelector("img");
    const webp = a.querySelector('source[type="image/webp"]');
    const alt = img.alt || "";
    // Old WordPress "titles" are often just camera file names (e.g. WP20150725103155Pro): don't show those as captions.
    return { src: (webp && largest(webp.srcset)) || a.href, alt, caption: / /.test(alt) ? alt : "" };
  });

  const dialog = document.createElement("dialog");
  dialog.className = "lightbox";
  dialog.setAttribute("aria-label", "Photo viewer");
  dialog.innerHTML = `
    <div class="lb-stage">
      <img class="lb-img" alt="">
      <div class="lb-spinner" role="status" aria-live="polite"><span class="lb-visually-hidden">Loading photo…</span></div>
    </div>
    <p class="lb-caption"></p>
    <p class="lb-counter" aria-live="polite"></p>
    <button type="button" class="lb-btn lb-close" aria-label="Close photo viewer">×</button>
    <button type="button" class="lb-btn lb-prev" aria-label="Previous photo">‹</button>
    <button type="button" class="lb-btn lb-next" aria-label="Next photo">›</button>`;
  document.body.append(dialog);

  const $ = (sel) => dialog.querySelector(sel);
  const imgEl = $(".lb-img"), spinner = $(".lb-spinner"), counter = $(".lb-counter"), caption = $(".lb-caption");
  const prevBtn = $(".lb-prev"), nextBtn = $(".lb-next");
  const single = photos.length === 1;
  prevBtn.hidden = nextBtn.hidden = single;

  let index = 0, opener = null;

  function show(i) {
    index = (i + photos.length) % photos.length;
    const p = photos[index];
    spinner.hidden = false;
    imgEl.classList.add("lb-loading");
    const target = index;
    const loader = new Image();
    loader.onload = loader.onerror = () => {
      if (target !== index) return; // user already moved on
      imgEl.src = p.src;
      imgEl.alt = p.alt;
      imgEl.classList.remove("lb-loading");
      spinner.hidden = true;
    };
    loader.src = p.src;
    caption.textContent = p.caption;
    caption.hidden = !p.caption;
    counter.textContent = `${index + 1} / ${photos.length}`;
    // Fetch the neighbours in the background so arrows feel instant.
    if (!single) [index + 1, index - 1].forEach((n) => { new Image().src = photos[(n + photos.length) % photos.length].src; });
  }

  function open(i, from) {
    opener = from;
    show(i);
    dialog.showModal(); // modal: the page behind is inert, focus stays in the viewer
    (single ? $(".lb-close") : nextBtn).focus();
    document.documentElement.classList.add("lb-open");
  }

  links.forEach((a, i) => a.addEventListener("click", (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return; // let "open in new tab" work
    e.preventDefault();
    open(i, a);
  }));

  prevBtn.addEventListener("click", () => show(index - 1));
  nextBtn.addEventListener("click", () => show(index + 1));
  $(".lb-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    document.documentElement.classList.remove("lb-open");
    opener?.focus();
  });
  // Click on the dark background (not the photo or a button) closes.
  dialog.addEventListener("click", (e) => { if (e.target === dialog || e.target.classList.contains("lb-stage")) dialog.close(); });

  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); show(index + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); show(index - 1); }
    else if (e.key === "Tab") {
      // Keep Tab cycling among the viewer's buttons.
      const items = [...dialog.querySelectorAll("button:not([hidden])")];
      const at = items.indexOf(document.activeElement);
      e.preventDefault();
      items[(at + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
    }
    // Esc is handled by <dialog> itself.
  });

  // Swipe left/right on touch screens.
  let startX = null, startY = null;
  dialog.addEventListener("touchstart", (e) => { if (e.touches.length === 1) { startX = e.touches[0].clientX; startY = e.touches[0].clientY; } }, { passive: true });
  dialog.addEventListener("touchend", (e) => {
    if (startX === null || single) return;
    const dx = e.changedTouches[0].clientX - startX, dy = e.changedTouches[0].clientY - startY;
    startX = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(index + (dx < 0 ? 1 : -1));
  });
};
document.querySelectorAll("[data-lightbox]").forEach(setUpLightbox);
