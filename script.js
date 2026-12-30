const hero = document.querySelector("#hero");
const footerMarkEl = document.querySelector("#footer-wordmark");
const previewParam = Number(new URLSearchParams(location.search).get("loader"));
const isLoaderPreview = Number.isInteger(previewParam) && previewParam >= 1 && previewParam <= 6;

let bg = null;
let footerMark = null;
let wordmarkObserver = null;
let trackTimer = null;
let isDestroyed = false;

function withTimeout(promise, ms) {
    if (!promise) return Promise.resolve();
    return new Promise((resolve) => {
        const timer = setTimeout(resolve, ms);
        Promise.resolve(promise).then(
            (value) => { clearTimeout(timer); resolve(value); },
            () => { clearTimeout(timer); resolve(); },
        );
    });
}

function attachContextLossGuard(container) {
    const canvas = container?.querySelector("canvas");
    if (!canvas) return;
    canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
    }, false);
}

async function initHeroAscii(kitPromise) {
    try {
        const { background, estuary } = await kitPromise;
        if (isDestroyed) return;
        bg = background(hero, {
            preset: estuary,
            lazy: false,
            clear: document.querySelector("#hero .copy"),
            cellSize: 12,
            cursor: "lantern",
        });
        attachContextLossGuard(hero);
        await withTimeout(bg.field?.ready, 2500);
    } catch (err) {
        console.warn("ASCII background unavailable:", err);
    }
}

async function mountWordmark(kitPromise) {
    if (footerMark || isDestroyed || !footerMarkEl) return;
    const font = '"Unbounded", sans-serif';
    const fontWeight = 800;
    try {
        const [{ wordmark }] = await Promise.all([
            kitPromise,
            withTimeout(document.fonts.load(`${fontWeight} 100px ${font}`, "infinite"), 3000),
        ]);
        if (isDestroyed || footerMark) return;
        const artContainer = footerMarkEl.querySelector(".wordmark-art");
        footerMark = wordmark(artContainer, {
            lazy: true,
            text: "infinite",
            font,
            fontWeight,
            look: {
                cellSize: Math.max(4, Math.min(8, footerMarkEl.clientWidth / 190)),
                hover: "none",
            },
        });
        attachContextLossGuard(artContainer);
        await withTimeout(footerMark.field?.ready, 4000);
        if (footerMark?.supported) {
            footerMarkEl.classList.add("live");
            footerMark.field?.redraw();
        }
    } catch (err) {
        console.warn("Using static footer lettering:", err);
    }
}

function setupLazyWordmark(kitPromise) {
    if (!footerMarkEl) return;
    if (!("IntersectionObserver" in window)) {
        mountWordmark(kitPromise);
        return;
    }
    wordmarkObserver = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
            wordmarkObserver.disconnect();
            wordmarkObserver = null;
            mountWordmark(kitPromise);
        }
    }, { rootMargin: "300px 0px" });
    wordmarkObserver.observe(footerMarkEl);
}

async function prepareSite() {
    if (isLoaderPreview) return;

    const kitPromise = import("asciify-engine/kit");

    // Fetch and decode Discord presence before fading the loader so the status pill never pops in blank.
    const presenceReady = withTimeout(renderPresence(), 3500);

    // Defer below-the-fold ASCII wordmark until approaching viewport to cut startup GPU load in half.
    setupLazyWordmark(kitPromise);

    const heroImg = document.querySelector(".image-thing");
    const heroImgReady = heroImg
        ? withTimeout(heroImg.decode().catch(() => {}), 1500)
        : Promise.resolve();

    const displayFontReady = withTimeout(
        document.fonts.load('800 54px "Kanit"', "INFINITE_."),
        1500
    );

    await Promise.allSettled([
        initHeroAscii(kitPromise),
        presenceReady,
        heroImgReady,
        displayFontReady,
    ]);

    bg?.field?.redraw();
}

if (!isLoaderPreview) {
    prepareSite()
        .catch((error) => console.warn("Using available site assets:", error))
        .finally(() => {
            requestAnimationFrame(() => requestAnimationFrame(() => {
                window.dispatchEvent(new Event("site-ready"));
            }));
        });
}

window.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !bg?.field?.canvas) return;
    const rect = bg.field.canvas.getBoundingClientRect();
    bg.field.pulse({ x: e.clientX - rect.left, y: e.clientY - rect.top });
}, { passive: true });

window.addEventListener("pagehide", () => {
    isDestroyed = true;
    if (trackTimer) {
        clearInterval(trackTimer);
        trackTimer = null;
    }
    wordmarkObserver?.disconnect();
    bg?.destroy?.();
    footerMark?.destroy?.();
}, { once: true });

function fixlink(link) {
    if (typeof link !== "string") return "";
    if (link.includes("/https/")) {
        const match = link.match(/\/https\/(.+)\.png/);
        if (match) {
            return decodeURIComponent(`https://${match[1]}`);
        }
        console.error("Invalid URL format for external URL");
    }
    return link;
}

async function fetchPresence() {
    try {
        const response = await fetch("https://fatbotproject-9826f501d8ba.herokuapp.com/infinite", {
            signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) throw new Error("Network response was not ok");
        return await response.json();
    } catch (error) {
        console.error("Error fetching presence:", error);
        return null;
    }
}

function formatTime(seconds) {
    const safe = Math.max(0, Math.floor(seconds));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
}

const STATUS_BORDER = {
    Online: "2px solid #d8d6cf",
    Offline: "2px solid #54534e",
    Idle: "2px solid #9a9890",
    Dnd: "2px solid #78766f",
};

async function renderPresence() {
    if (trackTimer) {
        clearInterval(trackTimer);
        trackTimer = null;
    }

    const data = await fetchPresence();
    if (!data || isDestroyed) return;

    const stleft = document.querySelector(".stleft");
    const stdown = document.querySelector(".stdown");
    const stpresence = document.querySelector(".stpresence");
    if (!stleft || !stdown || !stpresence) return;

    // Reset card slots cleanly so in-place refreshes never duplicate nodes.
    stdown.replaceChildren();
    stpresence.replaceChildren();
    stpresence.style.display = "";

    if (data.avatar) {
        const img = document.createElement("img");
        img.src = data.avatar;
        img.alt = "INFINITE_. avatar";
        img.width = 40;
        img.height = 40;
        img.decoding = "async";
        if (STATUS_BORDER[data.status]) {
            img.style.border = STATUS_BORDER[data.status];
        }
        try {
            await img.decode();
            if (!isDestroyed) stleft.replaceChildren(img);
        } catch {
            // Keep the local profile image if the remote avatar is unavailable.
        }
    }

    const mar = document.createElement("div");
    mar.className = "marquee-text";

    let timeEl = null;
    let durationEl = null;

    if (data.status === "Offline") {
        const p = document.createElement("p");
        p.className = "marquee";
        p.textContent = `Offline | Last seen ${data.delta}`;
        stpresence.style.display = "none";
        mar.appendChild(p);
        stdown.appendChild(mar);
    } else if (data.return === "None") {
        const p = document.createElement("p");
        p.className = "marquee";
        p.textContent = "...";
        stpresence.style.display = "none";
        mar.appendChild(p);
        stdown.appendChild(mar);
    } else if (data.return === "status") {
        const p = document.createElement("p");
        p.className = "marquee";
        p.textContent = data.name;
        stpresence.style.display = "none";
        mar.appendChild(p);
        stdown.appendChild(mar);
    } else if (data.return === "presence") {
        if (data.image == null) {
            stpresence.style.display = "none";
        } else {
            const art = document.createElement("img");
            art.src = fixlink(data.image);
            art.alt = data.name || "Activity artwork";
            art.width = 45;
            art.height = 45;
            art.decoding = "async";
            try {
                await art.decode();
                if (!isDestroyed) stpresence.replaceChildren(art);
            } catch {
                stpresence.style.display = "none";
            }
        }

        const p = document.createElement("p");
        p.className = "marquee";

        if (data.type === "Listening to") {
            const icon = document.createElement("i");
            icon.className = "fa-solid fa-music";
            stdown.appendChild(icon);

            if (data.duration > 0) {
                timeEl = document.createElement("p");
                timeEl.className = "time";
                timeEl.style.fontWeight = "500";
                timeEl.style.marginLeft = "5px";
                timeEl.style.width = "28px";
                timeEl.textContent = formatTime(data.currentTime);
                stdown.appendChild(timeEl);

                durationEl = document.createElement("p");
                durationEl.className = "duration";
                durationEl.style.fontWeight = "500";
                durationEl.style.marginLeft = "5px";
                durationEl.textContent = ` / ${formatTime(data.duration)}`;
                stdown.appendChild(durationEl);
            }
        } else if (data.type === "Playing") {
            const icon = document.createElement("i");
            icon.className = "fa-solid fa-gamepad";
            stdown.appendChild(icon);
        } else if (data.type === "Watching") {
            const icon = document.createElement("i");
            icon.className = "fa-solid fa-film";
            stdown.appendChild(icon);
        }

        p.textContent = `${data.type} ${data.name}`;
        mar.appendChild(p);
        stdown.appendChild(mar);
    }

    const marqueeText = mar.querySelector(".marquee");
    if (marqueeText) {
        requestAnimationFrame(() => {
            const containerWidth = mar.offsetWidth;
            if ((marqueeText.scrollWidth - containerWidth) > containerWidth) {
                marqueeText.style.animation = "marquee 10s linear infinite";
            } else {
                marqueeText.style.animation = "none";
                marqueeText.style.paddingLeft = "0px";
            }
        });
    }

    if (data.type === "Listening to" && data.duration > 0 && timeEl) {
        const startedBelowDuration = data.currentTime < data.duration;
        const baseTime = data.currentTime;
        const startedAt = performance.now();

        trackTimer = setInterval(() => {
            const elapsed = baseTime + Math.floor((performance.now() - startedAt) / 1000);
            if (elapsed < data.duration) {
                timeEl.textContent = formatTime(elapsed);
            } else {
                timeEl.textContent = formatTime(data.duration);
                clearInterval(trackTimer);
                trackTimer = null;
                // Refresh presence in place instead of reloading the whole page.
                if (startedBelowDuration && !isDestroyed) {
                    setTimeout(() => renderPresence(), 1500);
                }
            }
        }, 1000);
    }
}

const bgMusic = document.getElementById("bg-music");
const muteBtn = document.getElementById("mute-btn");
const muteIcon = muteBtn.querySelector("i");
const volumeSlider = document.getElementById("volume-slider");
const volumeText = document.getElementById("volume-text");

bgMusic.volume = 0.5;

const updateVolumeIcon = () => {
    if (bgMusic.muted || bgMusic.volume === 0 || bgMusic.paused) {
        muteIcon.className = "fa-solid fa-volume-xmark";
    } else if (bgMusic.volume < 0.5) {
        muteIcon.className = "fa-solid fa-volume-low";
    } else {
        muteIcon.className = "fa-solid fa-volume-high";
    }
};

const startAudio = () => {
    if (!bgMusic.paused) {
        document.removeEventListener("click", startAudio);
        return;
    }
    bgMusic.play().then(() => {
        updateVolumeIcon();
        document.removeEventListener("click", startAudio);
    }).catch(() => {
        muteIcon.className = "fa-solid fa-volume-xmark";
    });
};

document.addEventListener("click", startAudio);

muteBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (bgMusic.paused) {
        bgMusic.muted = false;
        if (bgMusic.volume === 0) {
            bgMusic.volume = 0.5;
            volumeSlider.value = "50";
            volumeText.textContent = "50%";
        }
        startAudio();
    } else {
        bgMusic.muted = !bgMusic.muted;
        updateVolumeIcon();
    }
});

volumeSlider.addEventListener("input", (e) => {
    const val = Number(e.target.value);
    bgMusic.volume = val / 100;
    volumeText.textContent = `${val}%`;
    if (val > 0) {
        bgMusic.muted = false;
        if (bgMusic.paused) startAudio();
    }
    updateVolumeIcon();
});
