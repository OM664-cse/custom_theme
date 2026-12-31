
(function () {
    "use strict";

    // BEGIN: New Year Celebration Schedule

    const NEW_YEAR_TEST_MODE = false;

    const START_DATE = new Date(2027, 0, 1, 0, 0, 0);
    const END_DATE = new Date(2027, 0, 2, 0, 0, 0);

    function getNewYearGreeting(now) {
        const isActive =
            now >= START_DATE && now < END_DATE;

        if (!NEW_YEAR_TEST_MODE && !isActive) {
            return null;
        }

        return __("Happy New Year") + " "
            + START_DATE.getFullYear() + "! 🎉";
    }

    // END: New Year Celebration Schedule

    function getGreeting(hour) {
        if (hour < 12) return __("Good Morning");
        if (hour < 17) return __("Good Afternoon");
        return __("Good Evening");
    }

    function getFullName() {
        return frappe.boot?.user?.full_name
            || frappe.session?.user_fullname
            || frappe.user?.full_name?.()
            || frappe.session?.user
            || "";
    }

    function updateDesktopHome() {
        const root = document.documentElement;

        const enabled =
            root.hasAttribute("data-ct-wallpaper");

        document.querySelectorAll(".desktop-wrapper")
            .forEach(wrapper => {

                const container = wrapper.querySelector(
                    ".desktop-container"
                );

                if (!container) return;

                let header = container.querySelector(
                    ".ct-home-header"
                );

                if (!enabled) {
                    header?.remove();
                    wrapper.classList.remove("ct-home-active");
                    return;
                }

                wrapper.classList.add("ct-home-active");

                if (!header) {
                    header = document.createElement("section");
                    header.className = "ct-home-header";

                    header.innerHTML = `
                        <div class="ct-home-welcome">
                            <div class="ct-home-greeting"></div>
                            <div class="ct-home-user"></div>
                            <div class="ct-home-message"></div>
                            <div class="ct-home-line"></div>
                        </div>

                        <div class="ct-home-date">
                            <span aria-hidden="true">📅</span>
                            <span class="ct-home-date-value"></span>
                        </div>
                    `;

                    container.prepend(header);
                }

                const now = new Date();
                const newYear = getNewYearGreeting(now);

                header.classList.toggle(
                    "ct-new-year",
                    Boolean(newYear)
                );

                const date = new Intl.DateTimeFormat(
                    undefined,
                    {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        year: "numeric"
                    }
                ).format(now);

                const values = {
                    ".ct-home-greeting":
                        newYear || getGreeting(now.getHours()) + ",",

                    ".ct-home-user":
                        getFullName() + (newYear ? " ✨" : " 👋"),

                    ".ct-home-message":
                        newYear
                            ? __("Wishing you a year filled with success, happiness and new opportunities.")
                            : __("Let's make today productive!"),

                    ".ct-home-date-value": date
                };

                Object.entries(values).forEach(
                    ([selector, value]) => {
                        const element = header.querySelector(selector);

                        if (element && element.textContent !== value) {
                            element.textContent = value;
                        }
                    }
                );
            });
    }

    let scheduled = false;

    function scheduleUpdate() {
        if (scheduled) return;

        scheduled = true;

        requestAnimationFrame(() => {
            scheduled = false;
            updateDesktopHome();
        });
    }

    $(document).on(
        "app_ready desktop_screen",
        scheduleUpdate
    );

    const observer = new MutationObserver(scheduleUpdate);

    observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: [
            "data-custom-theme",
            "data-ct-wallpaper"
        ]
    });

    function initialize() {
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });

        scheduleUpdate();

        setInterval(scheduleUpdate, 30000);
    }

    if (document.body) {
        initialize();
    } else {
        $(initialize);
    }
})();


/* BEGIN: Company Branding */
(function () {
    function addCompanyBranding() {
        document.querySelectorAll(".ct-home-header").forEach(header => {
            if (header.querySelector(".ct-company-branding")) return;

            const date = header.querySelector(".ct-home-date");
            const right = document.createElement("div");
            right.className = "ct-company-right";

            right.innerHTML = `
                <div class="ct-company-branding">
                    <img src="/assets/custom_theme/images/assimilate-logo.webp"
                         alt="Assimilate">
                    <div class="ct-company-details">
                        <div class="ct-company-name">Assimilate</div>
                        <div class="ct-company-tagline">
                            Innovate &bull; Automate &bull; Grow
                        </div>
                    </div>
                </div>
            `;

            header.appendChild(right);
            if (date) right.appendChild(date);
        });
    }

    $(document).on("app_ready desktop_screen", addCompanyBranding);

    new MutationObserver(addCompanyBranding).observe(
        document.body,
        {childList: true, subtree: true}
    );

    addCompanyBranding();
})();
/* END: Company Branding */
