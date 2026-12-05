"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

document.documentElement.classList.add("js");

/* ================= NAVIGATION ================= */
const topbar = $(".topbar");
const menu = $("#sidemenu");
const toggle = $(".menu-toggle");

function setMenu(open) {
    menu.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
}

toggle.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
document.addEventListener("click", (e) => { if (!topbar.contains(e.target)) setMenu(false); });
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.classList.contains("open")) {
        setMenu(false);
        toggle.focus();
    }
});

/* Active link: the last section whose top has passed a third of the screen */
const navLinks = $$("a", menu);
const sections = navLinks.map((link) => $(link.getAttribute("href")));

function updateNav() {
    const atBottom = window.innerHeight + window.scrollY >= document.body.scrollHeight - 2;
    const line = window.innerHeight / 3;
    let current = 0;

    sections.forEach((section, i) => {
        if (section.getBoundingClientRect().top <= line) current = i;
    });
    if (atBottom) current = sections.length - 1;

    navLinks.forEach((link, i) => {
        if (i === current) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
    });
    topbar.classList.toggle("scrolled", window.scrollY > 20);
}

window.addEventListener("scroll", updateNav, { passive: true });
window.addEventListener("resize", updateNav);
updateNav();

/* ================= SCROLL REVEAL ================= */
if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
        });
    }, { threshold: 0.08 });

    $$(".reveal").forEach((el) => observer.observe(el));
} else {
    $$(".reveal").forEach((el) => el.classList.add("visible"));
}

/* ================= CARD POINTER LIGHT ================= */
$$(".card").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
        const box = card.getBoundingClientRect();
        card.style.setProperty("--x", `${e.clientX - box.left}px`);
        card.style.setProperty("--y", `${e.clientY - box.top}px`);
    });
});

/* ================= REQUEST TRACE ================= */
const trace = $(".trace");
const sendButton = $("#send-request");
const steps = $$(".trace-path li");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function sendRequest() {
    if (reducedMotion) {
        steps.forEach((step) => step.classList.add("hit"));
        return;
    }

    const status = $(".status", trace);
    sendButton.disabled = true;
    trace.classList.add("loading");
    status.textContent = "Sending...";
    steps.forEach((step) => step.classList.remove("hit"));

    for (const step of steps) {
        step.classList.add("hit");
        await wait(320);
    }

    trace.classList.remove("loading");
    status.textContent = "200 OK";
    sendButton.disabled = false;
}

sendButton.addEventListener("click", sendRequest);
sendRequest();

/* ================= SKILL FILTERS ================= */
const filterButtons = $$(".filters button");
const skillCards = $$(".skill-card");

filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
        const filter = button.dataset.filter;

        filterButtons.forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
        skillCards.forEach((card) => {
            card.hidden = filter !== "all" && card.dataset.category !== filter;
            card.classList.add("visible");
        });
        $(".skill-grid").classList.toggle("filtered", filter !== "all");
    });
});

/* ================= MISSING IMAGE FALLBACK ================= */
function markMissing(img) {
    const holder = img.parentElement;
    img.hidden = true;

    if (holder.classList.contains("portrait")) {
        holder.classList.add("missing");
    } else {
        const note = document.createElement("span");
        note.className = "missing-note";
        note.textContent = "Image not found";
        img.after(note);
    }
}

$$("main img").forEach((img) => {
    img.addEventListener("error", () => markMissing(img), { once: true });
});

/* ================= CERTIFICATE VIEWER ================= */
const viewer = $(".viewer");
const viewerImage = $("img", viewer);

$$("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
        const img = $("img", button);
        if (img.hidden) return;

        $("#viewer-title").textContent = button.dataset.title;
        viewerImage.src = img.src;
        viewerImage.alt = img.alt;
        viewer.showModal();
    });
});

$(".viewer-close").addEventListener("click", () => viewer.close());
viewer.addEventListener("click", (e) => { if (e.target === viewer) viewer.close(); });

/* ================= CONTACT FORM (GOOGLE SHEETS) ================= */
/*
 * Google Apps Script web app URL:
 * Deploy > Manage deployments > Web app. It must end with /exec
 */
const scriptURL =
    "https://script.google.com/macros/s/AKfycbyJpCUGIr8MDjbWZB8E33Bbv1JnTDBIlP7ao4izwIiSyejrQgYFXnERv-3gLlG1Oic3/exec";

const form = document.forms["submit-to-google-sheet"];
const formStatus = $(".form-status", form);
const submitButton = $("button[type='submit']", form);

function showStatus(message, isError = false) {
    formStatus.textContent = message;
    formStatus.classList.toggle("error", isError);
}

form.addEventListener("submit", async (e) => {
    e.preventDefault();

    /* "required" accepts spaces only, so check for real text */
    const blank = $$("input, textarea", form).find((field) => !field.value.trim());
    if (blank) {
        showStatus("Please fill in every field.", true);
        blank.focus();
        return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Sending...";
    showStatus("");

    try {
        /* no-cors: Google's reply cannot be read, so only network failures are detected */
        await fetch(scriptURL, { method: "POST", body: new FormData(form), mode: "no-cors" });
        form.reset();
        showStatus("Message sent. If you don't hear back, please email me directly.");
    } catch (error) {
        console.error("Form submission error:", error);
        showStatus("Your message was not sent. Check your connection and try again, or email me.", true);
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Send message";
    }
});
