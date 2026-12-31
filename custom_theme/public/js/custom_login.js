(function () {
    function setupLoginPage() {
        if (window.location.pathname.replace(/\/$/, "") !== "/login") {
            return;
        }

        const section = document.querySelector("section.for-login");

        if (!section) return;

        const layout = section.parentElement;

        if (layout.classList.contains("ct-login-layout")) {
            return;
        }

        document.body.classList.add("ct-login");
        layout.classList.add("ct-login-layout");

        const brand = document.createElement("aside");
        brand.className = "ct-login-brand";

        brand.innerHTML = `
            <img class="ct-login-building"
                src="/assets/custom_theme/images/assimilate-login-building.webp"
                alt="">

            <div>
                <img class="ct-login-logo"
                    src="/assets/custom_theme/images/assimilate-logo.webp"
                    alt="Assimilate Technologies">

                <div class="ct-login-tagline">
                    Innovate &bull; Automate &bull; Grow
                </div>
            </div>

            <div class="ct-login-welcome">
                <h1>
                    Welcome to<br>
                    Assimilate <span>Technologies</span>
                </h1>

                <p>
                    Empowering businesses<br>
                    through technology.
                </p>

                <div class="ct-login-features">
                    <div class="ct-login-feature">
                        <svg width="32" height="32"
                            viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" stroke-width="1.7">
                            <path d="M12 2L4 13h7l-1 9 10-13h-8z"/>
                        </svg>
                        Innovative<br>Solutions
                    </div>

                    <div class="ct-login-feature">
                        <svg width="32" height="32"
                            viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" stroke-width="1.7">
                            <circle cx="12" cy="12" r="9"/>
                            <circle cx="12" cy="12" r="4"/>
                            <path d="M12 0v5M12 19v5M0 12h5M19 12h5"/>
                        </svg>
                        Smart<br>Automation
                    </div>

                    <div class="ct-login-feature">
                        <svg width="32" height="32"
                            viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" stroke-width="1.7">
                            <path d="M3 21V13h4v8M10 21V9h4v12M17 21V4h4v17"/>
                        </svg>
                        Business<br>Growth
                    </div>
                </div>
            </div>

            <div class="ct-login-copyright">
                &copy; ${new Date().getFullYear()}
                Assimilate Technologies. All rights reserved.
            </div>
        `;

        layout.prepend(brand);

        layout.querySelectorAll(".page-card").forEach(card => {
            const head = card.querySelector(".page-card-head");

            if (head) {
                const lock = document.createElement("div");
                lock.className = "ct-login-lock";

                lock.innerHTML = `
                    <svg width="36" height="36"
                        viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" stroke-width="1.8"
                        stroke-linecap="round"
                        stroke-linejoin="round">
                        <rect x="4" y="10" width="16"
                            height="12" rx="2"/>
                        <path d="M8 10V6a4 4 0 0 1 8 0v4"/>
                        <path d="M12 15v3"/>
                    </svg>
                `;

                head.prepend(lock);
            }

            const powered = document.createElement("div");

            powered.className = "ct-login-powered";
            powered.innerHTML = "Powered by <strong>ERPNext</strong>";

            card.appendChild(powered);
        });

        layout.querySelectorAll(
            ".form-login button[type='submit']:not(.btn-ldap-login)"
        ).forEach(button => {
            button.textContent = "Sign In";
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", setupLoginPage);
    } else {
        setupLoginPage();
    }
})();

/* BEGIN: Dynamic Login Themes */

(function () {
    async function loadLoginTheme() {
        if (window.location.pathname.replace(/\/$/, "") !== "/login") {
            return;
        }

        try {
            const response = await fetch(
                "/api/method/custom_theme.login_theme.get_active_theme",
                { cache: "no-store" }
            );

            if (!response.ok) return;

            const result = await response.json();
            const theme = result.message;

            if (!theme || !theme.value) return;

            Object.entries(theme).forEach(([key, value]) => {
                if (
                    typeof value === "string" &&
                    /^#[0-9a-f]{6}$/i.test(value)
                ) {
                    document.body.style.setProperty(
                        "--lt-" + key.replaceAll("_", "-"),
                        value
                    );
                }
            });

            document.body.setAttribute(
                "data-login-theme", theme.value
            );

            const images = {
                ".ct-login-logo": theme.company_logo,
                ".ct-login-building": theme.background_image
            };

            Object.entries(images).forEach(([selector, url]) => {
                const element = document.querySelector(selector);

                if (
                    element &&
                    typeof url === "string" &&
                    /^\/(?:assets\/custom_theme\/images\/|files\/)[a-zA-Z0-9_.-]+\.(webp|png|jpe?g)$/i.test(url)
                ) {
                    element.src = url;
                }
            });

        } catch (error) {
            console.warn("Login theme could not be loaded", error);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", loadLoginTheme);
    } else {
        loadLoginTheme();
    }
})();

/* END: Dynamic Login Themes */
