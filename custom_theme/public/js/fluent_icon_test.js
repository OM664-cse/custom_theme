(() => {
    "use strict";

    const selector = ".sidebar-item-icon, .dock-item-icon";

    const rules = [
        [/account|finance|payment|salary|payroll|invoice/, "wallet"],
        [/employee|human resource|hr|people|user/, "people"],
        [/stock|inventory|warehouse|item/, "box"],
        [/sales|selling|purchase|buying/, "cart"],
        [/manufactur|production/, "building-factory"],
        [/project|task/, "clipboard-task"],
        [/crm|customer|contact/, "person"],
        [/report|analytics|dashboard/, "chart-multiple"],
        [/setting|configuration|administration/, "settings"],
        [/attendance|leave|calendar/, "calendar"],
        [/home|desktop/, "home"],
        [/support|help/, "chat"],
        [/integration|connection/, "plug-connected"]
    ];

    fetch("/assets/custom_theme/fluent-test-icons.json")
        .then(response => {
            if (!response.ok) throw new Error("Fluent icons unavailable");
            return response.json();
        })
        .then(data => {
            const icons = data.icons;
            const names = Object.keys(icons);

            function findIcon(name) {
                return [
                    name + "-24",
                    name + "-20",
                    name + "-32",
                    name
                ].find(key => icons[key]) ||
                names.find(key => key.startsWith(name + "-"));
            }

            function render() {
                document.querySelectorAll(selector).forEach(element => {
                    const container = element.closest(
                        ".sidebar-item-container, .dock-item"
                    );

                    if (!container) return;

                    const label = (
                        container.getAttribute("item-name") ||
                        container.getAttribute("aria-label") ||
                        container.textContent || ""
                    ).trim().toLowerCase();

                    const rule = rules.find(([pattern]) =>
                        pattern.test(label)
                    );

                    const name = findIcon(rule ? rule[1] : "folder");

                    if (!name) return;

                    const existing = element.querySelector(
                        ":scope > .ct-fluent-test"
                    );

                    if (existing?.dataset.icon === name) return;

                    existing?.remove();

                    const icon = icons[name];

                    const width = icon.width || data.width || 24;
                    const height = icon.height || data.height || 24;

                    const svg = `<svg xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 ${width} ${height}">
                        ${icon.body}
                    </svg>`;

                    const image = document.createElement("img");

                    image.className = "ct-fluent-test";
                    image.dataset.icon = name;
                    image.alt = "";

                    image.src = "data:image/svg+xml;charset=utf-8," +
                        encodeURIComponent(svg);

                    element.appendChild(image);
                    element.classList.add("ct-fluent-testing");
                });
            }

            const style = document.createElement("style");

            style.textContent = `
                .ct-fluent-testing > :not(.ct-fluent-test) {
                    display: none !important;
                }

                .ct-fluent-testing > .ct-fluent-test {
                    display: inline-block !important;
                    width: var(--ct-icon-size, 24px) !important;
                    height: var(--ct-icon-size, 24px) !important;
                    object-fit: contain;
                    flex-shrink: 0;
                    filter: none !important;
                    pointer-events: none;
                }
            `;

            document.head.appendChild(style);

            let scheduled = false;

            const observer = new MutationObserver(() => {
                if (scheduled) return;

                scheduled = true;

                requestAnimationFrame(() => {
                    scheduled = false;
                    render();
                });
            });

            observer.observe(document.body, {
                childList: true,
                subtree: true
            });

            render();
        })
        .catch(console.error);
})();
