// Start before the remote ASCII module downloads.
(() => {
    const loader = document.querySelector(".loader");
    const preview = Number(new URLSearchParams(location.search).get("loader"));
    const names = ["Infinity", "Decode", "Tide", "Orbit", "Signal", "Eclipse"];
    const isPreview = Number.isInteger(preview) && preview >= 1 && preview <= names.length;
    let mode = isPreview ? preview : 1 + Math.floor(Math.random() * names.length);
    let start = performance.now();
    let frame;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let siteReady = false;
    let fadeAfter = mode === 2 && !reducedMotion ? Infinity : 0;

    function finishIfReady() {
        if (!siteReady || performance.now() < fadeAfter) return;
        cancelAnimationFrame(frame);
        loader.classList.add("done");
    }
    if (isPreview) {
        const nav = document.createElement("nav");
        nav.setAttribute("aria-label", "Loading screen previews");
        names.forEach((name, i) => {
            const button = document.createElement("button");
            button.textContent = (i + 1) + " " + name;
            button.setAttribute("aria-pressed", mode === i + 1);
            button.onclick = () => {
                nav.querySelector("[aria-pressed=true]").setAttribute("aria-pressed", false);
                button.setAttribute("aria-pressed", true);
                mode = i + 1;
                history.replaceState(null, "", "?loader=" + mode);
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
        loader.addEventListener("click", e => e.stopPropagation());
    } else {
        window.addEventListener("site-ready", () => {
            siteReady = true;
            finishIfReady();
        }, { once: true });
    }

    const ctx = loader.querySelector("canvas").getContext("2d");
    ctx.scale(2, 2);
    ctx.translate(240, 109);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#eceae4";
    const { sin, cos, PI } = Math;
    const chars = " .:-=+*#%@";
    function print(text, x, y, opacity = 1, font = "12px monospace") {
        ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
        ctx.font = font;
        ctx.fillText(text, x, y);
    }
    function draw(t) {
        ctx.clearRect(-240, -109, 480, 240);
        if (mode === 1) {
            // Two opposing highlights trace the same figure eight.
            for (let i = 0; i < 88; i++) {
                const a = i * PI / 44;
                const light = (.5 + .5 * cos(2 * a - t * 4)) ** 3;
                print(light > .82 ? "@" : light > .35 ? "#" : "+",
                    103 * sin(a), 43 * sin(2 * a), .27 + light, "bold 15px monospace");
            }
        } else if (mode === 2) {
            const word = "infinite";
            // Only the gallery loops. Keep the final word intact on slow loads.
            const phase = isPreview ? t % 3 : t;
            for (let i = 0; i < word.length; i++) {
                const locked = phase > .14 * i && (!isPreview || phase < 2.9 - .04 * i);
                const glyph = chars[1 + (Math.floor(t * 15) + i * 7) % 9];
                print(locked ? word[i] : glyph, (i - 3.5) * 36, 0,
                    locked ? 1 : .44, '800 48px "Unbounded", monospace');
            }
            if (!isPreview && fadeAfter === Infinity && phase > .14 * (word.length - 1)) {
                // Hold the fully drawn word briefly before allowing the fade.
                fadeAfter = performance.now() + 400;
            }
        } else if (mode === 3) {
            for (let i = -25; i <= 25; i++) {
                const taper = cos(i * PI / 52);
                for (let j = -6; j <= 6; j++) {
                    const wave = sin(i / 6 - t * 2 + j / 6) * 30 + cos(i / 4 + t) * 11;
                    const intensity = taper * (1 - Math.abs(j) / 7);
                    print(chars[Math.ceil(intensity * 9)], i * 8, wave * taper + j * 8, intensity);
                }
            }
        } else if (mode === 4) {
            for (let j = 0; j < 3; j++) {
                const tilt = j * PI / 3 + t * .23;
                for (let i = 0; i < 60; i++) {
                    const a = i * PI / 30 + t * 2 + j;
                    const x = 86 * cos(a), y = 29 * sin(a);
                    print(i ? "·" : "✦", x * cos(tilt) - y * sin(tilt),
                        x * sin(tilt) + y * cos(tilt), i ? .3 + i / 110 : 1, "16px monospace");
                }
            }
            print("∞", 0, 0, 1, "bold 26px Georgia");
        } else if (mode === 5) {
            for (let i = -14; i <= 14; i++) {
                const height = 1 + Math.floor(7 * cos(i / 10) * (.5 + .5 * sin(t * 5 - i * .65)));
                for (let j = -height; j <= height; j++) {
                    print(Math.abs(j) === height ? "+" : "▬", i * 10, j * 8, 1 - Math.abs(j) / 11);
                }
            }
        } else {
            for (let x = -14; x <= 14; x++) {
                for (let y = -9; y <= 9; y++) {
                    const z = Math.sqrt(1 - (x / 14) ** 2 - (y / 9) ** 2);
                    if (!z) continue;
                    const light = .5 + .5 * (x / 14 * cos(t * 2) + z * sin(t * 2));
                    print(chars[1 + Math.floor(light * 8)], x * 6, y * 9, .2 + light, "10px monospace");
                }
            }
        }
        print(mode === 2 ? "L O A D I N G" : "I N F I N I T E  _.", 0, 108, .72, "11px monospace");
    }
    if (reducedMotion) {
        draw(1.4);
    } else {
        let last = -Infinity;
        function tick(now) {
            if (now - last >= 33) {
                draw((now - start) / 1000);
                last = now;
            }
            frame = requestAnimationFrame(tick);
            if (siteReady) finishIfReady();
        }
        tick(start);
    }
})();
