// Start before the remote ASCII module downloads.
(() => {
    const loader = document.querySelector(".loader");
    if (!loader) return;

    const canvas = loader.querySelector("canvas");
    const preview = Number(new URLSearchParams(location.search).get("loader"));
    const names = ["Infinity", "Decode", "Tide", "Orbit", "Signal", "Eclipse"];
    const isPreview = Number.isInteger(preview) && preview >= 1 && preview <= names.length;
    let mode = isPreview ? preview : 1 + Math.floor(Math.random() * names.length);
    let start = performance.now();
    let frame = 0;
    let finished = false;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let siteReady = false;
    let fadeAfter = mode === 2 && !reducedMotion ? Infinity : 0;
    let timeout = 0;

    document.documentElement.classList.add("is-loading");

    function releaseCanvas() {
        loader.classList.add("hidden");
        // Release the 960x480 GPU backing store once faded out.
        canvas.width = 0;
        canvas.height = 0;
    }

    function finishIfReady() {
        if (finished || !siteReady || performance.now() < fadeAfter) return false;
        finished = true;
        clearTimeout(timeout);
        if (frame) {
            cancelAnimationFrame(frame);
            frame = 0;
        }
        document.documentElement.classList.remove("is-loading");
        loader.classList.add("done");
        loader.addEventListener("transitionend", releaseCanvas, { once: true });
        setTimeout(releaseCanvas, 500);
        return true;
    }

    if (isPreview) {
        const nav = document.createElement("nav");
        nav.setAttribute("aria-label", "Loading screen previews");
        names.forEach((name, i) => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = `${i + 1} ${name}`;
            button.setAttribute("aria-pressed", String(mode === i + 1));
            button.onclick = () => {
                const active = nav.querySelector("[aria-pressed=true]");
                if (active) active.setAttribute("aria-pressed", "false");
                button.setAttribute("aria-pressed", "true");
                mode = i + 1;
                history.replaceState(null, "", `?loader=${mode}`);
                start = performance.now();
                draw(reducedMotion ? 1.4 : 0);
            };
            nav.append(button);
        });
        const link = document.createElement("a");
        link.href = "./";
        link.textContent = "View site ↗";
        nav.append(link);
        loader.append(nav);
        loader.removeAttribute("role");
        loader.addEventListener("click", (e) => e.stopPropagation());
    } else {
        // Never trap visitors on the loader if an asset, font, API, or engine hangs.
        timeout = setTimeout(() => {
            siteReady = true;
            fadeAfter = 0;
            finishIfReady();
        }, 4500);
        window.addEventListener("site-ready", () => {
            siteReady = true;
            finishIfReady();
        }, { once: true });
    }

    const ctx = canvas.getContext("2d", { alpha: false });
    ctx.scale(2, 2);
    ctx.translate(240, 109);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const BG = "#0c0c0b";
    const FG = "#eceae4";
    const { sin, cos, PI, abs, sqrt, floor, ceil } = Math;
    const chars = " .:-=+*#%@";

    // Cache canvas state to avoid hundreds of redundant font parses per frame.
    let currentFont = "";
    let currentAlpha = -1;

    function setFont(font) {
        if (currentFont !== font) {
            ctx.font = font;
            currentFont = font;
        }
    }

    function print(text, x, y, opacity = 1, font = "12px monospace") {
        if (text === " " || opacity <= 0.01) return;
        const clamped = opacity >= 1 ? 1 : opacity;
        // Quantize alpha to 2 decimals to reduce state churn while keeping smooth gradients.
        const qAlpha = ((clamped * 100 + 0.5) | 0) / 100;
        if (qAlpha !== currentAlpha) {
            ctx.globalAlpha = qAlpha;
            currentAlpha = qAlpha;
        }
        setFont(font);
        ctx.fillText(text, x, y);
    }

    function draw(t) {
        ctx.globalAlpha = 1;
        currentAlpha = 1;
        ctx.fillStyle = BG;
        ctx.fillRect(-240, -109, 480, 240);
        ctx.fillStyle = FG;

        if (mode === 1) {
            // Two opposing highlights trace the same figure eight.
            setFont("bold 15px monospace");
            for (let i = 0; i < 88; i++) {
                const a = i * PI / 44;
                const light = (0.5 + 0.5 * cos(2 * a - t * 4)) ** 3;
                print(
                    light > 0.82 ? "@" : light > 0.35 ? "#" : "+",
                    103 * sin(a),
                    43 * sin(2 * a),
                    0.27 + light,
                    "bold 15px monospace"
                );
            }
        } else if (mode === 2) {
            const word = "infinite";
            // Only the gallery loops. Keep the final word intact on slow loads.
            const phase = isPreview ? t % 3 : t;
            const font = '800 48px "Unbounded", monospace';
            setFont(font);
            const step = floor(t * 15);
            for (let i = 0; i < word.length; i++) {
                const locked = phase > 0.14 * i && (!isPreview || phase < 2.9 - 0.04 * i);
                const glyph = chars[1 + (step + i * 7) % 9];
                print(locked ? word[i] : glyph, (i - 3.5) * 36, 0, locked ? 1 : 0.44, font);
            }
            if (!isPreview && fadeAfter === Infinity && phase > 0.14 * (word.length - 1)) {
                // Hold the fully drawn word briefly before allowing the fade.
                fadeAfter = performance.now() + 400;
            }
        } else if (mode === 3) {
            setFont("12px monospace");
            for (let i = -25; i <= 25; i++) {
                const taper = cos(i * PI / 52);
                const x = i * 8;
                const baseCos = cos(i / 4 + t) * 11;
                for (let j = -6; j <= 6; j++) {
                    const wave = sin(i / 6 - t * 2 + j / 6) * 30 + baseCos;
                    const intensity = taper * (1 - abs(j) / 7);
                    print(chars[ceil(intensity * 9)], x, wave * taper + j * 8, intensity, "12px monospace");
                }
            }
        } else if (mode === 4) {
            setFont("16px monospace");
            for (let j = 0; j < 3; j++) {
                const tilt = j * PI / 3 + t * 0.23;
                const ct = cos(tilt);
                const st = sin(tilt);
                for (let i = 0; i < 60; i++) {
                    const a = i * PI / 30 + t * 2 + j;
                    const x = 86 * cos(a);
                    const y = 29 * sin(a);
                    print(i ? "·" : "✦", x * ct - y * st, x * st + y * ct, i ? 0.3 + i / 110 : 1, "16px monospace");
                }
            }
            print("∞", 0, 0, 1, "bold 26px Georgia");
        } else if (mode === 5) {
            setFont("12px monospace");
            for (let i = -14; i <= 14; i++) {
                const height = 1 + floor(7 * cos(i / 10) * (0.5 + 0.5 * sin(t * 5 - i * 0.65)));
                const x = i * 10;
                for (let j = -height; j <= height; j++) {
                    print(abs(j) === height ? "+" : "▬", x, j * 8, 1 - abs(j) / 11, "12px monospace");
                }
            }
        } else {
            setFont("10px monospace");
            const ct = cos(t * 2);
            const st = sin(t * 2);
            for (let x = -14; x <= 14; x++) {
                const xn = x / 14;
                const xn2 = xn * xn;
                const px = x * 6;
                for (let y = -9; y <= 9; y++) {
                    const yn = y / 9;
                    const rad = 1 - xn2 - yn * yn;
                    if (rad <= 0) continue;
                    const z = sqrt(rad);
                    const light = 0.5 + 0.5 * (xn * ct + z * st);
                    print(chars[1 + floor(light * 8)], px, y * 9, 0.2 + light, "10px monospace");
                }
            }
        }
        print(mode === 2 ? "L O A D I N G" : "I N F I N I T E  _.", 0, 108, 0.72, "11px monospace");
    }

    if (reducedMotion) {
        draw(1.4);
    } else {
        let last = -Infinity;
        function tick(now) {
            frame = 0;
            if (finished) return;
            if (!document.hidden && now - last >= 33) {
                draw((now - start) / 1000);
                last = now;
            }
            if (siteReady && finishIfReady()) return;
            frame = requestAnimationFrame(tick);
        }
        document.addEventListener("visibilitychange", () => {
            if (!document.hidden && !finished && !frame) {
                last = -Infinity;
                frame = requestAnimationFrame(tick);
            }
        });
        tick(start);
    }
})();
