// Transparent, client-rendered CoachLink workout stickers.
// Only workout title and timestamps are rendered. The current Hevy workout
// payload does not expose aggregate set/repetition/volume totals or PR flags.
type StickerWorkout = {
  title?: string | null;
  start_time?: string | null;
  end_time?: string | null;
};

export function renderWorkoutStickerPage(
  workout: StickerWorkout,
  lang: string,
  esc: (value: unknown) => string,
) {
  const pt = lang === "pt";
  const validDate = workout.start_time && Number.isFinite(Date.parse(workout.start_time ?? ""));
  const date = validDate
    ? new Date(workout.start_time ?? "").toLocaleDateString(pt ? "pt-BR" : "en-US", { day: "2-digit", month: "short", year: "numeric" })
    : "";
  const start = Date.parse(workout.start_time ?? "");
  const end = Date.parse(workout.end_time ?? "");
  const durationMinutes = Number.isFinite(start) && Number.isFinite(end) && end > start
    ? Math.round((end - start) / 60000)
    : null;
  const duration = durationMinutes !== null
    ? (durationMinutes >= 60
      ? Math.floor(durationMinutes / 60) + "h " + String(durationMinutes % 60).padStart(2, "0") + "min"
      : durationMinutes + " min")
    : "";
  const title = String(workout.title || (pt ? "Treino" : "Workout")).slice(0, 80);
  const data = JSON.stringify({ title, date, duration, pt }).replace(/</g, "\\u003c");
  const labels = pt
    ? { eyebrow: "SEU TREINO. SUA FOTO.", intro: "Escolha uma assinatura, um badge ou uma peça editorial para compartilhar.", minimal: "Minimal", athlete: "Athlete", social: "Social", generate: "Gerar sticker", generating: "Gerando…", download: "Salvar PNG", share: "Compartilhar", back: "Voltar", empty: "Não há dados suficientes deste treino para gerar o sticker." }
    : { eyebrow: "YOUR WORKOUT. YOUR PHOTO.", intro: "Choose a signature, a performance badge or an editorial story piece.", minimal: "Minimal", athlete: "Athlete", social: "Social", generate: "Generate sticker", generating: "Generating…", download: "Save PNG", share: "Share", back: "Back", empty: "There is not enough workout data to create a sticker." };
  return `
    <section class="hero"><span class="eyebrow">${labels.eyebrow}</span><h2>${pt ? "Sticker do último treino" : "Last workout sticker"}</h2><p>${labels.intro}</p></section>
    <section class="share-panel sticker-workspace">
      <div class="section-head"><h3>${esc(title)}</h3><span class="section-note">${esc(date)}</span></div>
      <div class="sticker-style-picker" role="group" aria-label="${pt ? "Estilo do sticker" : "Sticker style"}">
        <button type="button" class="sticker-style" data-style="minimal">${labels.minimal}</button>
        <button type="button" class="sticker-style" data-style="athlete">${labels.athlete}</button>
        <button type="button" class="sticker-style active" data-style="social" aria-pressed="true">${labels.social}</button>
      </div>
      <p class="small sticker-style-description" id="sticker-style-description">${pt ? "Social: composição editorial vertical, feita para Stories." : "Social: a vertical editorial composition, made for Stories."}</p>
      <div class="sticker-preview-wrap" id="sticker-preview-wrap"><img id="sticker-preview" alt="${pt ? "Prévia do sticker transparente" : "Transparent sticker preview"}"></div>
      <div class="action-row"><button type="button" id="generate-sticker">${labels.generate}</button><a class="btn secondary" href="/sticker?refresh=1" id="refresh-sticker" data-loading-label="${pt ? "Buscando treino…" : "Loading workout…"}">${pt ? "↻ Buscar treino novo" : "↻ Check for a new workout"}</a><a class="btn secondary" href="/report">${esc(labels.back)}</a></div>
      <div class="action-row" id="sticker-actions"><button type="button" id="share-sticker">${labels.share}</button><a class="btn secondary" id="download-sticker" download="coachlink-workout.png">${labels.download}</a></div>
      <p class="small" id="sticker-status" aria-live="polite"></p>
    </section>
    <script id="sticker-data" type="application/json">${data}</script>
    <style>
      .sticker-workspace{overflow:hidden}
      .sticker-style-picker{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:16px 0 8px}
      .sticker-style{min-height:44px;padding:9px 10px;background:#101d2b;border:1px solid var(--line);color:var(--muted);font-size:13px;font-weight:750;letter-spacing:.02em}
      .sticker-style.active{border-color:#3b82f6;color:#f8fafc;background:#142b46;box-shadow:inset 0 -2px #3b82f6}
      .sticker-style-description{min-height:20px}
      .sticker-preview-wrap{min-height:300px;margin:16px 0;padding:18px;display:grid;place-items:center;border:1px solid var(--line);border-radius:16px;background-color:#111923;background-image:linear-gradient(45deg,#1a2633 25%,transparent 25%),linear-gradient(-45deg,#1a2633 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#1a2633 75%),linear-gradient(-45deg,transparent 75%,#1a2633 75%);background-size:24px 24px;background-position:0 0,0 12px,12px -12px,-12px 0}
      #sticker-preview{display:block;width:auto;height:auto;max-width:100%;max-height: min(72vh,760px);object-fit:contain}
      #sticker-actions{display:flex}
      #download-sticker{display:inline-flex;align-items:center;justify-content:center}
      @media(max-width:520px){.sticker-preview-wrap{min-height:260px;padding:10px}.sticker-style{font-size:12px;padding:8px 4px}#sticker-preview{max-height:68vh}}
    </style>
    <script>
      (() => {
        const data = JSON.parse(document.getElementById("sticker-data").textContent);
        const preview = document.getElementById("sticker-preview");
        const generate = document.getElementById("generate-sticker");
        const download = document.getElementById("download-sticker");
        const status = document.getElementById("sticker-status");
        const styleButtons = [...document.querySelectorAll("[data-style]")];
        const styleDescription = document.getElementById("sticker-style-description");
        const refreshSticker = document.getElementById("refresh-sticker");
        const descriptions = {
          minimal: "${pt ? "Minimal: uma assinatura leve, sem moldura e sem excesso." : "Minimal: a light signature, without a frame or clutter."}",
          athlete: "${pt ? "Athlete: badge compacto, com presença e linguagem de performance." : "Athlete: a compact badge with a bold performance identity."}",
          social: "${pt ? "Social: composição editorial vertical, otimizada para Stories." : "Social: a vertical editorial composition, optimized for Stories."}"
        };
        let style = "social";
        let currentBlob = null;
        let currentUrl = null;

        refreshSticker?.addEventListener("click", event => {
          if (refreshSticker.dataset.loading) { event.preventDefault(); return; }
          refreshSticker.dataset.loading = "1";
          refreshSticker.setAttribute("aria-disabled", "true");
          refreshSticker.style.pointerEvents = "none";
          refreshSticker.style.opacity = ".7";
          refreshSticker.textContent = refreshSticker.dataset.loadingLabel;
          setTimeout(() => {
            refreshSticker.dataset.loading = "";
            refreshSticker.removeAttribute("aria-disabled");
            refreshSticker.style.pointerEvents = "";
            refreshSticker.style.opacity = "";
            refreshSticker.textContent = "${pt ? "↻ Buscar treino novo" : "↻ Check for a new workout"}";
          }, 20000);
        });

        const escXml = value => String(value).replace(/[&<>"']/g, char => ({
          "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"
        })[char]);
        const fit = (value, max) => {
          const text = String(value);
          if (text.length <= max) return text;
          return text.slice(0, max - 1).trimEnd() + "…";
        };
        const svgFor = () => {
          const title = escXml(fit(data.title, style === "social" ? 25 : 30));
          const date = escXml(data.date.toUpperCase());
          const duration = escXml(data.duration);
          const hasDuration = Boolean(data.duration);
          const durationLabel = data.pt ? "TEMPO DE TREINO" : "WORKOUT DURATION";
          const completed = data.pt ? "TREINO CONCLUÍDO" : "WORKOUT COMPLETE";
          if (style === "minimal") {
            return '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="300" viewBox="0 0 1080 300"><defs><filter id="shadow" x="-20%" y="-30%" width="140%" height="170%"><feGaussianBlur stdDeviation="5"/></filter></defs>' +
              '<circle cx="48" cy="82" r="9" fill="#3B82F6"/><text x="78" y="94" fill="#F8FAFC" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="58" font-weight="850" letter-spacing="-2">' + title + '</text>' +
              (hasDuration ? '<text x="80" y="178" fill="#F8FAFC" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="54" font-weight="800">' + duration + '</text>' : '') +
              '<text x="82" y="220" fill="#B8C7D8" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="18" font-weight="700" letter-spacing="3">' + (hasDuration ? durationLabel : completed) + '</text>' +
              '<text x="82" y="270" fill="#9AABBE" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="19" font-weight="600" letter-spacing="1">' + date + '</text>' +
              '<text x="1000" y="270" text-anchor="end" fill="#B8C7D8" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="17" font-weight="800" letter-spacing="3">COACHLINK</text></svg>';
          }
          if (style === "athlete") {
            return '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="540" viewBox="0 0 1080 540"><path d="M30 48H1050V492H30Z" fill="#0B1420" stroke="#FF713F" stroke-width="5"/><path d="M30 48H1050L980 112H30Z" fill="#111827"/>' +
              '<path d="M76 140h58m-48-18v36m38-36v36" stroke="#FF713F" stroke-width="10" stroke-linecap="square"/>' +
              '<text x="170" y="154" fill="#F8FAFC" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="24" font-weight="850" letter-spacing="5">COACHLINK / PERFORMANCE</text>' +
              '<text x="76" y="250" fill="#F8FAFC" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="66" font-weight="950" font-style="italic" letter-spacing="-2">' + title + '</text>' +
              (hasDuration ? '<text x="76" y="362" fill="#FF713F" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="72" font-weight="950" font-style="italic">' + duration + '</text>' : '') +
              '<text x="80" y="410" fill="#C2CDDA" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="18" font-weight="800" letter-spacing="4">' + (hasDuration ? durationLabel : completed) + '</text>' +
              '<path d="M76 444H1000" stroke="#FF713F" stroke-width="2" opacity=".75"/><text x="78" y="476" fill="#AFC0D2" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="20" font-weight="700" letter-spacing="2">' + date + '</text>' +
              '<text x="1000" y="476" text-anchor="end" fill="#FF713F" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="17" font-weight="900" letter-spacing="3">BUILT TO SHOW UP</text></svg>';
          }
          return '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920"><path d="M72 166H1008" stroke="#3B82F6" stroke-width="5"/><path d="M72 166h170" stroke="#F8FAFC" stroke-width="5"/>' +
            '<text x="76" y="112" fill="#DCE8F6" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="24" font-weight="850" letter-spacing="7">COACHLINK <tspan fill="#3B82F6">/</tspan> TRAINING LOG</text>' +
            '<text x="72" y="330" fill="#F8FAFC" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="104" font-weight="950" letter-spacing="-5">' + title + '</text>' +
            '<text x="78" y="420" fill="#AFC0D2" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="25" font-weight="700" letter-spacing="4">' + (data.pt ? "SESSÃO REGISTRADA" : "SESSION LOGGED") + '</text>' +
            (hasDuration ? '<text x="68" y="875" fill="#F8FAFC" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="280" font-weight="950" letter-spacing="-14">' + duration + '</text><text x="82" y="966" fill="#3B82F6" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="28" font-weight="850" letter-spacing="7">' + durationLabel + '</text>' : '<text x="78" y="860" fill="#F8FAFC" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="62" font-weight="900">' + completed + '</text>') +
            '<path d="M78 1110H1002" stroke="#6B7F95" stroke-width="2" opacity=".65"/>' +
            '<path d="M78 1110H370" stroke="#3B82F6" stroke-width="8"/>' +
            '<text x="80" y="1210" fill="#F8FAFC" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="25" font-weight="850" letter-spacing="5">' + completed + '</text>' +
            '<text x="80" y="1270" fill="#AFC0D2" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="27" font-weight="600" letter-spacing="2">' + date + '</text>' +
            '<path d="M78 1715l90-90 90 90m-90-90v170" fill="none" stroke="#3B82F6" stroke-width="9" opacity=".85"/>' +
            '<text x="1000" y="1800" text-anchor="end" fill="#F8FAFC" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="25" font-weight="900" letter-spacing="6">COACHLINK</text>' +
            '<text x="1000" y="1845" text-anchor="end" fill="#AFC0D2" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="17" font-weight="700" letter-spacing="4">YOUR WORK. YOUR STORY.</text></svg>';
        };
        const createPng = async () => {
          const svg = svgFor();
          const svgUrl = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
          const image = new Image();
          image.decoding = "async";
          image.src = svgUrl;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = style === "social" ? 1080 : 1080;
          canvas.height = style === "social" ? 1920 : style === "athlete" ? 540 : 300;
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Canvas unavailable");
          context.clearRect(0, 0, canvas.width, canvas.height);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          return await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG export failed")), "image/png"));
        };
        const render = async () => {
          generate.disabled = true;
          generate.textContent = "${labels.generating}";
          try {
            currentBlob = await createPng();
            if (currentUrl) URL.revokeObjectURL(currentUrl);
            currentUrl = URL.createObjectURL(currentBlob);
            preview.src = currentUrl;
            download.href = currentUrl;
            download.download = "coachlink-" + style + ".png";
            status.textContent = "";
          } catch (error) {
            status.textContent = String(error.message || error);
          } finally {
            generate.disabled = false;
            generate.textContent = "${labels.generate}";
          }
        };
        styleButtons.forEach(button => button.addEventListener("click", () => {
          style = button.dataset.style;
          styleButtons.forEach(item => {
            const active = item === button;
            item.classList.toggle("active", active);
            item.setAttribute("aria-pressed", String(active));
          });
          styleDescription.textContent = descriptions[style];
          render();
        }));
        generate.addEventListener("click", render);
        document.getElementById("share-sticker").addEventListener("click", async () => {
          if (!currentBlob) return;
          const file = new File([currentBlob], "coachlink-" + style + ".png", { type: "image/png" });
          try {
            if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
              await navigator.share({ files: [file], title: "CoachLink — Workout" });
              status.textContent = "";
              return;
            }
          } catch (error) {
            if (error.name === "AbortError") return;
            status.textContent = String(error.message || error);
            return;
          }
          download.click();
          status.textContent = "${pt ? "Este navegador não oferece compartilhamento de arquivos. A imagem foi preparada para salvar." : "This browser does not support file sharing. The image is ready to save."}";
        });
        render();
      })();
    </script>`;
}
